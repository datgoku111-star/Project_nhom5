import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resetRateLimit } from "@/lib/rate-limit";
import { sanitizeInternalHref, sanitizeChatActions } from "@/lib/chat-types";
import { getCurrentUser } from "@/lib/auth-server";
import { getAvailableRooms } from "@/lib/db/rooms";
import { getVietnamTodayDateString } from "@/lib/chat-tools";
import { POST as chatPOST } from "@/app/api/chat/route";
import { POST as chatRequestPOST } from "@/app/api/chat/request/route";

const mockGenerateContent = vi.fn();
const mockSupabaseFrom = vi.fn();
const mockInsertSingle = vi.fn();
const mockSendMail = vi.fn();

vi.mock("@google/genai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@google/genai")>();
  return {
    ...actual,
    GoogleGenAI: vi.fn().mockImplementation(function MockGoogleGenAI() {
      return {
        models: {
          generateContent: mockGenerateContent,
        },
      };
    }),
  };
});

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/db/rooms", () => ({
  getAvailableRooms: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: (...args: unknown[]) => mockSupabaseFrom(...args),
  },
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

function addDaysIso(baseDate: string, days: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

describe("Chatbox AI API, Tools, Security & Middleware Tests", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit("chat");
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;

    vi.mocked(getCurrentUser).mockResolvedValue(null);
    vi.mocked(getAvailableRooms).mockResolvedValue([]);

    mockSupabaseFrom.mockImplementation((table: string) => {
      if (table === "customer_requests") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: mockInsertSingle,
            })),
          })),
        };
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      };
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("allows /api/chat as a public path in middleware so guests can chat", () => {
    const middlewareSrc = readFileSync(
      join(process.cwd(), "src", "middleware.ts"),
      "utf8"
    );
    expect(middlewareSrc).toContain('"/api/chat"');
  });

  describe("sanitizeInternalHref & sanitizeChatActions", () => {
    it("allows safe guest-facing internal paths and blocks external/staff URLs", () => {
      expect(sanitizeInternalHref("/listing-stay-map")).toBe("/listing-stay-map");
      expect(
        sanitizeInternalHref("/listing-stay-detail?id=123&checkIn=2026-12-21")
      ).toBe("/listing-stay-detail?id=123&checkIn=2026-12-21");

      expect(sanitizeInternalHref("https://evil.example")).toBeNull();
      expect(sanitizeInternalHref("//evil.example/path")).toBeNull();
      expect(sanitizeInternalHref("javascript:alert(1)")).toBeNull();
      expect(sanitizeInternalHref("/\\evil")).toBeNull();
      expect(sanitizeInternalHref("/admin/payments")).toBeNull();
      expect(sanitizeInternalHref("/housekeeping")).toBeNull();
      expect(sanitizeInternalHref("/checkin")).toBeNull();
      expect(sanitizeInternalHref("/orders")).toBeNull();
      expect(sanitizeInternalHref("/api/bookings")).toBeNull();

      const cleaned = sanitizeChatActions([
        { label: "Bad", href: "/admin/users" },
        { label: "Rooms", href: "/listing-stay-map" },
        { label: "Dup", href: "/listing-stay-map" },
      ]);
      expect(cleaned).toHaveLength(1);
      expect(cleaned[0].href).toBe("/listing-stay-map");
    });
  });

  describe("POST /api/chat", () => {
    it("returns 400 when messages payload is invalid or exceeds 600 chars", async () => {
      const emptyReq = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [], locale: "vn" }),
      });
      expect((await chatPOST(emptyReq)).status).toBe(400);

      const tooLongReq = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", text: "a".repeat(601) }],
          locale: "en",
        }),
      });
      expect((await chatPOST(tooLongReq)).status).toBe(400);

      const lastAssistantReq = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "assistant", text: "Hello" }],
          locale: "en",
        }),
      });
      expect((await chatPOST(lastAssistantReq)).status).toBe(400);
    });

    it("falls back gracefully when GEMINI_API_KEY is absent", async () => {
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", text: "Check availability" }],
          locale: "en",
          currency: "USD",
        }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.triggerForm).toBe(false);
      expect(data.actions.length).toBeGreaterThan(0);
      expect(data.actions.some((a: any) => a.href === "/listing-stay-map")).toBe(true);
    });

    it("triggers support form on staff request even without GEMINI_API_KEY", async () => {
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", text: "Cho tôi gặp nhân viên CSKH" }],
          locale: "vn",
          currency: "VND",
        }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.triggerForm).toBe(true);
    });

    it("executes check_room_availability via @google/genai and returns validated booking cards", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      const today = getVietnamTodayDateString();
      const checkIn = addDaysIso(today, 1);
      const checkOut = addDaysIso(today, 3);

      vi.mocked(getAvailableRooms).mockResolvedValue([
        {
          id: "room-101",
          room_number: "101",
          floor: 1,
          room_type_id: "rt-1",
          hotel_room_id: "hr-1",
          status: "AVAILABLE",
          created_at: "",
          updated_at: "",
          room_type: {
            id: "rt-1",
            name: "Deluxe",
            base_price: 1200000,
            max_occupancy: 4,
            amenities: ["WiFi", "Breakfast"],
            images: [],
            created_at: "",
            updated_at: "",
          },
        },
      ]);

      mockSupabaseFrom.mockImplementation((table: string) => {
        if (table === "hotel_rooms") {
          return {
            select: vi.fn().mockResolvedValue({
              data: [
                {
                  id: "hr-1",
                  title: "Phòng Deluxe - Bell (Fis Hotel)",
                  location: "Hà Nội, Việt Nam",
                  price_per_night: 45,
                  image_url: "/images/rooms/deluxe-bell/1.jpg",
                  beds: 2,
                  guests: 4,
                },
              ],
              error: null,
            }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      });

      mockGenerateContent
        .mockResolvedValueOnce({
          functionCalls: [
            {
              id: "fc-1",
              name: "check_room_availability",
              args: { checkIn, checkOut, guests: 2 },
            },
          ],
          candidates: [
            {
              content: {
                role: "model",
                parts: [
                  {
                    functionCall: {
                      id: "fc-1",
                      name: "check_room_availability",
                      args: { checkIn, checkOut, guests: 2 },
                    },
                  },
                ],
              },
            },
          ],
        })
        .mockResolvedValueOnce({
          functionCalls: undefined,
          text: "Dạ hiện có phòng Deluxe - Bell trống cho ngày anh/chị chọn ạ.",
        });

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { role: "assistant", text: "Greeting ignored" },
            { role: "user", text: "Kiểm tra phòng trống ngày mai cho 2 người" },
          ],
          locale: "vn",
          currency: "VND",
          userId: "spoofed-user-id",
          role: "ADMIN",
        }),
      });

      const res = await chatPOST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-3.8-flash");
      expect(mockGenerateContent.mock.calls[0][0].contents[0].role).toBe("user");
      expect(getAvailableRooms).toHaveBeenCalledWith(
        checkIn,
        checkOut,
        undefined,
        undefined
      );
      expect(data.actions).toHaveLength(1);
      expect(data.actions[0].href).toContain("/listing-stay-detail?");
      expect(data.actions[0].href).toContain(`checkIn=${checkIn}`);
      expect(data.actions[0].href).toContain(`checkOut=${checkOut}`);
      expect(data.actions[0].href).toContain("adults=2");
      expect(data.actions[0].meta?.roomName).toBe(
        "Phòng Deluxe - Bell (Fis Hotel)"
      );
    });

    it("gates get_my_bookings when unauthenticated and isolates by session user when signed in", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";

      // Case 1: unauthenticated
      vi.mocked(getCurrentUser).mockResolvedValue(null);
      mockGenerateContent
        .mockResolvedValueOnce({
          functionCalls: [{ id: "fc-auth", name: "get_my_bookings", args: {} }],
        })
        .mockResolvedValueOnce({
          functionCalls: undefined,
          text: "Please sign in to view your bookings.",
        });

      const anonRes = await chatPOST(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", text: "Show my bookings" }],
            locale: "en",
            currency: "USD",
            userId: "someone-elses-id",
          }),
        })
      );
      const anonData = await anonRes.json();
      expect(anonRes.status).toBe(200);
      expect(mockSupabaseFrom).not.toHaveBeenCalledWith("bookings");
      expect(anonData.actions[0].href).toBe("/login?callbackUrl=%2Fbookings");

      // Case 2: authenticated user — strictly scoped to user.sub
      vi.mocked(getCurrentUser).mockResolvedValue({
        sub: "verified-user-42",
        email: "guest@example.com",
        role: "CUSTOMER",
        name: "Guest",
      });

      const bookingsEqSpy = vi.fn().mockReturnThis();
      mockSupabaseFrom.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: bookingsEqSpy,
            order: vi.fn().mockReturnThis(),
            limit: vi.fn().mockResolvedValue({
              data: [
                {
                  id: "abc12345-6789-4000-8000-000000000001",
                  check_in_date: "2026-12-25",
                  check_out_date: "2026-12-27",
                  num_guests: 2,
                  status: "CONFIRMED",
                  total_amount: 2400000,
                  special_requests: '{"secret":"should-not-leak"}',
                  room: { room_number: "102", room_type: { name: "Standard" } },
                },
              ],
              error: null,
            }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: [
              {
                booking_id: "abc12345-6789-4000-8000-000000000001",
                status: "COMPLETED",
              },
            ],
            error: null,
          }),
        };
      });

      mockGenerateContent
        .mockResolvedValueOnce({
          functionCalls: [
            {
              id: "fc-own",
              name: "get_my_bookings",
              args: { userId: "spoofed-other-user" },
            },
          ],
        })
        .mockResolvedValueOnce({
          functionCalls: undefined,
          text: "You have 1 confirmed booking (#ABC12345).",
        });

      const authRes = await chatPOST(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", text: "Show my bookings" }],
            locale: "en",
            currency: "VND",
          }),
        })
      );
      const authData = await authRes.json();

      expect(authRes.status).toBe(200);
      expect(bookingsEqSpy).toHaveBeenCalledWith("user_id", "verified-user-42");
      expect(authData.actions.some((a: any) => a.href === "/bookings")).toBe(true);
    });

    it("handles Gemini 429 errors gracefully and enforces per-IP rate limiting", async () => {
      process.env.GEMINI_API_KEY = "test-gemini-key";
      mockGenerateContent.mockRejectedValueOnce({ status: 429 });

      const errRes = await chatPOST(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "10.0.0.99",
          },
          body: JSON.stringify({
            messages: [{ role: "user", text: "Room prices?" }],
            locale: "en",
          }),
        })
      );
      const errData = await errRes.json();
      expect(errRes.status).toBe(200);
      expect(errData.reply.length).toBeGreaterThan(0);

      // Exhaust rate limit (20 req/min)
      delete process.env.GEMINI_API_KEY;
      let lastStatus = 200;
      for (let i = 0; i < 21; i++) {
        const res = await chatPOST(
          new Request("http://localhost:3000/api/chat", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-forwarded-for": "10.0.0.123",
            },
            body: JSON.stringify({
              messages: [{ role: "user", text: "hi" }],
              locale: "en",
            }),
          })
        );
        lastStatus = res.status;
      }
      expect(lastStatus).toBe(429);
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
