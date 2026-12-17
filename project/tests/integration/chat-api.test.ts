import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { POST as chatPOST } from "@/app/api/chat/route";
import { POST as chatRequestPOST } from "@/app/api/chat/request/route";

const mockInsertSingle = vi.fn();
const mockSendMail = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: vi.fn(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: mockInsertSingle,
        })),
      })),
    })),
  },
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

describe("Chatbox AI API & Middleware Integration Tests", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it("allows /api/chat as a public path in middleware so guests can chat", () => {
    const middlewareSrc = readFileSync(
      join(process.cwd(), "src", "middleware.ts"),
      "utf8"
    );
    expect(middlewareSrc).toContain('"/api/chat"');
  });

  describe("POST /api/chat", () => {
    it("returns 400 when message is missing or blank", async () => {
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "   ", language: "vn" }),
      });

      const res = await chatPOST(req);
      expect(res.status).toBe(400);
    });

    it("falls back to rule-based reply in VN and triggers CSKH form for staff requests", async () => {
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Cho tôi gặp nhân viên CSKH", language: "vn" }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.triggerForm).toBe(true);
      expect(typeof data.reply).toBe("string");
      expect(data.reply.length).toBeGreaterThan(0);
    });

    it("answers English Wi-Fi queries when GEMINI_API_KEY is absent", async () => {
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "What is the wifi password?", language: "en" }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.triggerForm).toBe(false);
      expect(data.reply).toContain("Grand_Ocean_Guest");
    });

    it("sanitizes leading assistant history and parses fenced JSON from Gemini 3.5 Flash Lite", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    thought: true,
                    text: "Internal reasoning...",
                  },
                  {
                    text: '```json\n{"reply": "Dạ check-in sau 14:00 ạ.", "triggerForm": false}\n```',
                  },
                ],
              },
            },
          ],
        }),
      });
      global.fetch = fetchMock as any;

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Giờ check-in là mấy giờ?",
          history: [
            { role: "assistant", text: "Xin chào!" },
            { role: "user", text: "Giá phòng?" },
            { role: "assistant", text: "Từ 600.000đ/đêm" },
          ],
          language: "vn",
        }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toEqual({
        reply: "Dạ check-in sau 14:00 ạ.",
        triggerForm: false,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchMock.mock.calls[0];
      expect(calledUrl).toContain("/models/gemini-3.5-flash-lite:generateContent");
      expect(calledInit.headers["x-goog-api-key"]).toBe("test-gemini-key");
      const sentBody = JSON.parse(calledInit.body);
      expect(sentBody.contents[0].role).toBe("user");
      expect(sentBody.contents[sentBody.contents.length - 1].parts[0].text).toBe(
        "Giờ check-in là mấy giờ?"
      );
    });

    it("falls back gracefully to rule-based reply when Gemini API returns an error", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        text: async () => "Quota exceeded",
      }) as any;

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Giá phòng bao nhiêu?", language: "vn" }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.triggerForm).toBe(false);
      expect(data.reply).toContain("600.000");
    });
  });

  describe("POST /api/chat/request", () => {
    it("returns 400 when name or phone is missing", async () => {
      const req = new Request("http://localhost:3000/api/chat/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Nguyen Van A", phone: "" }),
      });

      const res = await chatRequestPOST(req);
      expect(res.status).toBe(400);
    });

    it("returns 200 when saved to DB even if SMTP fails", async () => {
      process.env.SMTP_HOST = "smtp.example.com";
      process.env.SMTP_USER = "bot@example.com";
      process.env.SMTP_PASS = "secret";
      process.env.ADMIN_EMAIL = "admin@example.com";

      mockInsertSingle.mockResolvedValue({ data: { id: "req-1" }, error: null });
      mockSendMail.mockRejectedValue(new Error("SMTP connection refused"));

      const req = new Request("http://localhost:3000/api/chat/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Nguyen Van A",
          phone: "0901234567",
          requestDetails: "Cần đặt phòng Deluxe",
        }),
      });

      const res = await chatRequestPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.dbSaved).toBe(true);
      expect(data.emailSent).toBe(false);
    });

    it("returns 503 when both DB insert and email delivery fail", async () => {
      delete process.env.SMTP_HOST;
      mockInsertSingle.mockResolvedValue({
        data: null,
        error: { message: "relation does not exist" },
      });

      const req = new Request("http://localhost:3000/api/chat/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Nguyen Van A",
          phone: "0901234567",
        }),
      });

      const res = await chatRequestPOST(req);
      expect(res.status).toBe(503);
    });
  });
});
