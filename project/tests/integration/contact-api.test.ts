import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/contact/route";
import { sendEmail } from "@/lib/mail";
import { resetRateLimit } from "@/lib/rate-limit";

const mockInsert = vi.fn();
const mockFrom = vi.fn((_table: string) => ({
  insert: mockInsert,
}));

vi.mock("@/lib/mail", async () => {
  const actual = await vi.importActual<typeof import("@/lib/mail")>("@/lib/mail");
  return {
    ...actual,
    sendEmail: vi.fn(),
  };
});

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: (table: string) => mockFrom(table),
  },
}));

describe("Contact API Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit("contact");
    mockInsert.mockResolvedValue({ data: null, error: null });
    vi.mocked(sendEmail).mockResolvedValue(true);
    process.env.ADMIN_EMAIL = "admin@hsrmresort.vn";
    process.env.SMTP_USER = "smtp@hsrmresort.vn";
  });

  const buildRequest = (body: unknown, ip = "203.0.113.10") =>
    new Request("http://localhost:3000/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify(body),
    });

  it("should enforce rate limit after 5 submissions from the same IP", async () => {
    const validPayload = {
      full_name: "Lê Minh Tâm",
      email: "tam@example.com",
      message: "Xin tư vấn phòng hướng biển cuối tuần.",
    };

    for (let i = 0; i < 5; i++) {
      const res = await POST(buildRequest(validPayload, "198.51.100.77"));
      expect(res.status).toBe(200);
    }

    const blockedRes = await POST(buildRequest(validPayload, "198.51.100.77"));
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();

    // A different client IP should not be blocked
    const otherIpRes = await POST(buildRequest(validPayload, "198.51.100.88"));
    expect(otherIpRes.status).toBe(200);
  });

  it("should accept legacy `name` field and fallback to SMTP_USER when ADMIN_EMAIL is unset", async () => {
    delete process.env.ADMIN_EMAIL;

    const res = await POST(
      buildRequest({
        name: "Phạm Anh Tuấn",
        email: "tuan@example.com",
        message: "Mình muốn hỏi về dịch vụ đưa đón sân bay.",
      }),
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockInsert).toHaveBeenCalledWith([
      {
        full_name: "Phạm Anh Tuấn",
        email: "tuan@example.com",
        phone: null,
        subject: null,
        message: "Mình muốn hỏi về dịch vụ đưa đón sân bay.",
        status: "NEW",
      },
    ]);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "smtp@hsrmresort.vn" }),
    );
  });

  it("should still succeed with 200 if DB save succeeds even when SMTP fails", async () => {
    vi.mocked(sendEmail).mockResolvedValue(false);

    const res = await POST(
      buildRequest({
        full_name: "Nguyễn Hải Yến",
        email: "yen@example.com",
        message: "Tôi cần đặt phòng gia đình cho 4 người.",
      }),
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.savedToDatabase).toBe(true);
    expect(json.emailSent).toBe(false);
  });

  it("should return 503 if both database persistence and admin email delivery fail", async () => {
    mockInsert.mockResolvedValue({
      data: null,
      error: { message: "Database unavailable" },
    });
    vi.mocked(sendEmail).mockResolvedValue(false);

    const res = await POST(
      buildRequest({
        full_name: "Trần Quốc Bảo",
        email: "bao@example.com",
        message: "Xin báo giá đặt phòng hội nghị.",
      }),
    );
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
  });
});
