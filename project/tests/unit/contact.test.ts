import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  buildContactNotificationEmail,
  buildContactAutoReplyEmail,
  sendEmail,
} from "@/lib/mail";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { POST } from "@/app/api/contact/route";

const mockInsert = vi.fn();
const mockFrom = vi.fn((_table: string) => ({
  insert: mockInsert,
}));

vi.mock("@/lib/mail", async () => {
  const actual = await vi.importActual<typeof import("@/lib/mail")>("@/lib/mail");
  return {
    ...actual,
    sendEmail: vi.fn().mockResolvedValue(true),
  };
});

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: (table: string) => mockFrom(table),
  },
}));

describe("Contact Feature Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit("contact");
    resetRateLimit("unit-test");
    mockInsert.mockResolvedValue({ data: null, error: null });
    vi.mocked(sendEmail).mockResolvedValue(true);
    process.env.ADMIN_EMAIL = "admin@hotel.com";
    process.env.SMTP_USER = "noreply@hotel.com";
  });

  describe("1. Email Template Generators", () => {
    it("should build proper notification email HTML for admin with all fields", () => {
      const html = buildContactNotificationEmail({
        name: "Nguyễn Văn A",
        email: "nguyenvana@example.com",
        phone: "0912345678",
        subject: "Hỏi về đặt phòng Deluxe",
        message: "Cho mình hỏi giá phòng Deluxe vào cuối tuần này bao nhiêu?",
      });

      expect(html).toContain("Nguyễn Văn A");
      expect(html).toContain("nguyenvana@example.com");
      expect(html).toContain("0912345678");
      expect(html).toContain("Hỏi về đặt phòng Deluxe");
      expect(html).toContain("Cho mình hỏi giá phòng Deluxe vào cuối tuần này bao nhiêu?");
      expect(html).toContain("mailto:nguyenvana@example.com");
    });

    it("should handle optional fields gracefully in admin email", () => {
      const html = buildContactNotificationEmail({
        name: "Trần Thị B",
        email: "tranthib@example.com",
        message: "Tôi muốn đặt tour trải nghiệm.",
      });

      expect(html).toContain("Trần Thị B");
      expect(html).toContain("tranthib@example.com");
      expect(html).toContain("Chưa cung cấp");
      expect(html).toContain("Yêu cầu liên hệ trực tiếp từ website");
      expect(html).toContain("Tôi muốn đặt tour trải nghiệm.");
    });

    it("should build confirmation email HTML for customer without sample phone placeholder", () => {
      const html = buildContactAutoReplyEmail({
        name: "Lê Văn C",
        email: "levanc@example.com",
        phone: "0987654321",
        subject: "Tư vấn dịch vụ",
        message: "Resort có dịch vụ đưa đón sân bay không?",
      });

      expect(html).toContain("Lê Văn C");
      expect(html).toContain("Tư vấn dịch vụ");
      expect(html).toContain("Resort có dịch vụ đưa đón sân bay không?");
      expect(html).toContain("+84 235 391 8888");
      expect(html).not.toContain("000-123-456-7890");
    });
  });

  describe("2. Rate Limiter Helper", () => {
    it("should allow requests up to the limit and block subsequent ones", () => {
      const now = 1_000_000;
      for (let i = 0; i < 3; i++) {
        const res = checkRateLimit("unit-test", "1.2.3.4", 3, 60_000, now + i * 100);
        expect(res.allowed).toBe(true);
      }

      const blocked = checkRateLimit("unit-test", "1.2.3.4", 3, 60_000, now + 500);
      expect(blocked.allowed).toBe(false);
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

      const allowedAfterWindow = checkRateLimit("unit-test", "1.2.3.4", 3, 60_000, now + 61_000);
      expect(allowedAfterWindow.allowed).toBe(true);
    });
  });

  describe("3. Contact API Zod Validation (POST /api/contact)", () => {
    const createMockRequest = (body: unknown) => {
      return new Request("http://localhost:3000/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      });
    };

    it("should return 400 for malformed JSON", async () => {
      const req = createMockRequest("{invalid-json");
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("should return 400 when full_name is missing or too short", async () => {
      const req = createMockRequest({
        full_name: "",
        email: "customer@example.com",
        message: "Hello world",
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("họ và tên");
    });

    it("should return 400 when full_name exceeds max length", async () => {
      const req = createMockRequest({
        full_name: "A".repeat(101),
        email: "customer@example.com",
        message: "Hello world",
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("should return 400 when email is missing or empty", async () => {
      const req = createMockRequest({
        full_name: "Khách hàng Test",
        email: "",
        message: "Hello world",
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("địa chỉ email");
    });

    it("should return 400 when email format is invalid", async () => {
      const req = createMockRequest({
        full_name: "Khách hàng Test",
        email: "not-an-email",
        message: "Hello world",
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("không đúng định dạng");
    });

    it("should return 400 when message is missing, too short, or exceeds max length", async () => {
      const emptyReq = createMockRequest({
        full_name: "Khách hàng Test",
        email: "valid@example.com",
        message: "   ",
      });
      const emptyRes = await POST(emptyReq);
      const emptyJson = await emptyRes.json();
      expect(emptyRes.status).toBe(400);
      expect(emptyJson.error).toContain("nội dung tin nhắn");

      const longReq = createMockRequest({
        full_name: "Khách hàng Test",
        email: "valid@example.com",
        message: "x".repeat(2001),
      });
      const longRes = await POST(longReq);
      expect(longRes.status).toBe(400);
    });

    it("should return 400 if anti-spam honeypot field is filled", async () => {
      const req = createMockRequest({
        full_name: "Bot User",
        email: "bot@example.com",
        message: "Buy cheap products now!",
        website: "https://spam.example.com",
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("should save to contact_messages and send admin + customer emails on valid request", async () => {
      const payload = {
        full_name: "Nguyễn Văn D",
        email: "nguyenvand@example.com",
        phone: "0909123456",
        subject: "Hỗ trợ đoàn du lịch",
        message: "Đoàn mình 20 người đi ngày 20/12, cần báo giá phòng.",
      };

      const req = createMockRequest(payload);
      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.savedToDatabase).toBe(true);
      expect(json.emailSent).toBe(true);
      expect(json.autoReplySent).toBe(true);
      expect(json.message).toContain("thành công");

      expect(mockFrom).toHaveBeenCalledWith("contact_messages");
      expect(mockInsert).toHaveBeenCalledWith([
        {
          full_name: "Nguyễn Văn D",
          email: "nguyenvand@example.com",
          phone: "0909123456",
          subject: "Hỗ trợ đoàn du lịch",
          message: "Đoàn mình 20 người đi ngày 20/12, cần báo giá phòng.",
          status: "NEW",
        },
      ]);

      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "admin@hotel.com",
          replyTo: "nguyenvand@example.com",
          subject: expect.stringContaining("Nguyễn Văn D"),
        }),
      );

      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "nguyenvand@example.com",
          subject: expect.stringContaining("HSRM Resort"),
        }),
      );
    });
  });
});
