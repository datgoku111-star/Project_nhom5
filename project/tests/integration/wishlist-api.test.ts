import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/wishlists/route";
import { DELETE } from "@/app/api/wishlists/[id]/route";
import { getCurrentUser } from "@/lib/auth-server";

const USER_A = {
  sub: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  email: "usera@example.com",
  role: "CUSTOMER" as const,
  name: "User A",
};

const USER_B = {
  sub: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  email: "userb@example.com",
  role: "CUSTOMER" as const,
  name: "User B",
};

const mockFrom = vi.fn();

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: (table: string) => mockFrom(table),
  },
}));

describe("Wishlist API Integration Tests (Mocked Supabase)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/wishlists", () => {
    it("should return 401 when user is not authenticated", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(null);

      const req = new Request("http://localhost:3000/api/wishlists");
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(401);
      expect(json.error).toBe("Unauthorized");
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should return authenticated user's wishlists and count", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const mockRows = [
        {
          id: "11111111-1111-4111-8111-111111111111",
          user_id: USER_A.sub,
          item_type: "stay",
          item_id: "22222222-2222-4222-8222-222222222222",
          created_at: "2026-12-01T10:00:00Z",
        },
        {
          id: "33333333-3333-4333-8333-333333333333",
          user_id: USER_A.sub,
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T09:00:00Z",
        },
      ];

      const orderMock = vi
        .fn()
        .mockResolvedValue({ data: mockRows, error: null });
      const eqUserMock = vi.fn(() => ({ order: orderMock }));
      const selectMock = vi.fn(() => ({ eq: eqUserMock }));
      mockFrom.mockReturnValue({ select: selectMock });

      const req = new Request("http://localhost:3000/api/wishlists");
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(mockFrom).toHaveBeenCalledWith("wishlists");
      expect(eqUserMock).toHaveBeenCalledWith("user_id", USER_A.sub);
      expect(json).toEqual({
        items: mockRows,
        count: 2,
      });
    });

    it("should filter wishlists by valid item_type", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const filteredRows = [
        {
          id: "33333333-3333-4333-8333-333333333333",
          user_id: USER_A.sub,
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T09:00:00Z",
        },
      ];

      const orderMock = vi
        .fn()
        .mockResolvedValue({ data: filteredRows, error: null });
      const eqTypeMock = vi.fn(() => ({ order: orderMock }));
      const eqUserMock = vi.fn(() => ({ eq: eqTypeMock }));
      const selectMock = vi.fn(() => ({ eq: eqUserMock }));
      mockFrom.mockReturnValue({ select: selectMock });

      const req = new Request(
        "http://localhost:3000/api/wishlists?item_type=car"
      );
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(eqUserMock).toHaveBeenCalledWith("user_id", USER_A.sub);
      expect(eqTypeMock).toHaveBeenCalledWith("item_type", "car");
      expect(json.count).toBe(1);
      expect(json.items).toEqual(filteredRows);
    });

    it("should return 400 when item_type filter is invalid", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const req = new Request(
        "http://localhost:3000/api/wishlists?item_type=invalid_type"
      );
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(400);
      expect(json.error).toContain("Invalid item_type");
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should hydrate item details when includeDetails=true", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const stayId = "22222222-2222-4222-8222-222222222222";
      const wishlistRows = [
        {
          id: "11111111-1111-4111-8111-111111111111",
          user_id: USER_A.sub,
          item_type: "stay",
          item_id: stayId,
          created_at: "2026-12-01T10:00:00Z",
        },
        {
          id: "33333333-3333-4333-8333-333333333333",
          user_id: USER_A.sub,
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T09:00:00Z",
        },
      ];

      mockFrom.mockImplementation((table: string) => {
        if (table === "wishlists") {
          return {
            select: () => ({
              eq: () => ({
                order: vi
                  .fn()
                  .mockResolvedValue({ data: wishlistRows, error: null }),
              }),
            }),
          };
        }
        if (table === "hotel_rooms") {
          return {
            select: () => ({
              in: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: stayId,
                    title: "Phòng Deluxe - Bell",
                    location: "Hà Nội",
                    price_per_night: 250,
                    image_url: "https://example.com/bell.jpg",
                    beds: 2,
                    guests: 4,
                    rating: 4.4,
                    available_rooms: 3,
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        return {};
      });

      const req = new Request(
        "http://localhost:3000/api/wishlists?includeDetails=true"
      );
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.count).toBe(2);
      expect(json.detailsError).toBeUndefined();
      expect(json.items[0].details).toMatchObject({
        id: stayId,
        title: "Phòng Deluxe - Bell",
      });
      expect(json.items[0].detailStatus).toBe("found");
      expect(json.items[1].details).toMatchObject({
        id: "carsListing_0_",
        title: "Porsche 911 GT3",
      });
      expect(json.items[1].detailStatus).toBe("found");
    });

    it("should signal detailsError when includeDetails=true encounters a DB hydration error", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const stayId = "22222222-2222-4222-8222-222222222222";
      const wishlistRows = [
        {
          id: "11111111-1111-4111-8111-111111111111",
          user_id: USER_A.sub,
          item_type: "stay",
          item_id: stayId,
          created_at: "2026-12-01T10:00:00Z",
        },
      ];

      mockFrom.mockImplementation((table: string) => {
        if (table === "wishlists") {
          return {
            select: () => ({
              eq: () => ({
                order: vi
                  .fn()
                  .mockResolvedValue({ data: wishlistRows, error: null }),
              }),
            }),
          };
        }
        if (table === "hotel_rooms") {
          return {
            select: () => ({
              in: vi.fn().mockResolvedValue({
                data: null,
                error: { message: "hotel_rooms query failed" },
              }),
            }),
          };
        }
        return {};
      });

      const req = new Request(
        "http://localhost:3000/api/wishlists?includeDetails=true"
      );
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.count).toBe(1);
      expect(json.detailsError).toBe(true);
      expect(json.items[0].details).toBeNull();
      expect(json.items[0].detailStatus).toBe("error");
    });

    it("should return 500 without leaking raw database errors when query fails", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            order: vi.fn().mockResolvedValue({
              data: null,
              error: { message: "secret internal postgres detail" },
            }),
          }),
        }),
      });

      const req = new Request("http://localhost:3000/api/wishlists");
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(500);
      expect(json.error).toBe("Failed to fetch wishlists");
      expect(JSON.stringify(json)).not.toContain("secret internal postgres");
    });
  });

  describe("POST /api/wishlists", () => {
    it("should return 401 when user is not authenticated", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(null);

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_type: "stay", item_id: "room-1" }),
      });

      const res = await POST(req);
      expect(res.status).toBe(401);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid input payloads", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const badJsonReq = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      });
      expect((await POST(badJsonReq)).status).toBe(400);

      const badTypeReq = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_type: "hotel", item_id: "123" }),
      });
      const badTypeRes = await POST(badTypeReq);
      expect(badTypeRes.status).toBe(400);

      const emptyIdReq = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_type: "car", item_id: "   " }),
      });
      const emptyIdRes = await POST(emptyIdReq);
      expect(emptyIdRes.status).toBe(400);
    });

    it("should add a new wishlist item using server user.sub and ignore spoofed user_id", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const createdRecord = {
        id: "44444444-4444-4444-8444-444444444444",
        user_id: USER_A.sub,
        item_type: "stay",
        item_id: "22222222-2222-4222-8222-222222222222",
        created_at: "2026-12-01T12:00:00Z",
      };

      const maybeSingleMock = vi
        .fn()
        .mockResolvedValue({ data: null, error: null });
      const insertSingleMock = vi
        .fn()
        .mockResolvedValue({ data: createdRecord, error: null });
      const insertMock = vi.fn(() => ({
        select: () => ({ single: insertSingleMock }),
      }));

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: maybeSingleMock }),
            }),
          }),
        }),
        insert: insertMock,
      });

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_type: "stay",
          item_id: "22222222-2222-4222-8222-222222222222",
          user_id: USER_B.sub, // Attempted spoofing
        }),
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(insertMock).toHaveBeenCalledWith({
        user_id: USER_A.sub,
        item_type: "stay",
        item_id: "22222222-2222-4222-8222-222222222222",
      });
      expect(json).toEqual({
        liked: true,
        action: "added",
        item: createdRecord,
      });
    });

    it("should toggle off (delete) when item is already in user's wishlist", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const existingRecord = {
        id: "44444444-4444-4444-8444-444444444444",
        user_id: USER_A.sub,
        item_type: "experience",
        item_id: "55555555-5555-4555-8555-555555555555",
        created_at: "2026-12-01T12:00:00Z",
      };

      const deleteEqUserMock = vi.fn().mockResolvedValue({ error: null });
      const deleteEqIdMock = vi.fn(() => ({ eq: deleteEqUserMock }));
      const deleteMock = vi.fn(() => ({ eq: deleteEqIdMock }));

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: vi
                  .fn()
                  .mockResolvedValue({ data: existingRecord, error: null }),
              }),
            }),
          }),
        }),
        delete: deleteMock,
      });

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_type: "experience",
          item_id: "55555555-5555-4555-8555-555555555555",
        }),
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(deleteMock).toHaveBeenCalled();
      expect(deleteEqIdMock).toHaveBeenCalledWith("id", existingRecord.id);
      expect(deleteEqUserMock).toHaveBeenCalledWith("user_id", USER_A.sub);
      expect(json).toEqual({
        liked: false,
        action: "removed",
        item: null,
        removedId: existingRecord.id,
      });
    });

    it("should handle unique constraint violation (23505) on concurrent POST without creating duplicates", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const existingRecord = {
        id: "44444444-4444-4444-8444-444444444444",
        user_id: USER_A.sub,
        item_type: "car",
        item_id: "carsListing_0_",
        created_at: "2026-12-01T12:00:00Z",
      };

      const maybeSingleMock = vi
        .fn()
        // First lookup sees nothing (race window)
        .mockResolvedValueOnce({ data: null, error: null })
        // Refetch after 23505 finds the winner's row
        .mockResolvedValueOnce({ data: existingRecord, error: null });

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: maybeSingleMock }),
            }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "23505", message: "duplicate key value" },
            }),
          }),
        }),
      });

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_type: "car",
          item_id: "carsListing_0_",
        }),
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toEqual({
        liked: true,
        action: "added",
        item: existingRecord,
      });
    });

    it("should return 500 if refetch after unique constraint violation (23505) fails", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const maybeSingleMock = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({
          data: null,
          error: { message: "refetch connection failed" },
        });

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: maybeSingleMock }),
            }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "23505", message: "duplicate key value" },
            }),
          }),
        }),
      });

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_type: "car",
          item_id: "carsListing_0_",
        }),
      });

      const res = await POST(req);
      const json = await res.json();

      expect(res.status).toBe(500);
      expect(json.error).toBe("Failed to verify wishlist conflict");
    });

    it("should return 409 only when 23505 occurs and refetch confirms record is absent", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const maybeSingleMock = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: null, error: null });

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: maybeSingleMock }),
            }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: "23505", message: "duplicate key value" },
            }),
          }),
        }),
      });

      const req = new Request("http://localhost:3000/api/wishlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_type: "car",
          item_id: "carsListing_0_",
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(409);
    });
  });

  describe("DELETE /api/wishlists/[id]", () => {
    const validWishlistId = "66666666-6666-4666-8666-666666666666";

    it("should return 401 when user is not authenticated", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(null);

      const req = new Request(
        `http://localhost:3000/api/wishlists/${validWishlistId}`,
        { method: "DELETE" }
      );
      const res = await DELETE(req, { params: { id: validWishlistId } });

      expect(res.status).toBe(401);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should return 400 when wishlist ID is not a valid UUID", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const req = new Request("http://localhost:3000/api/wishlists/bad-id", {
        method: "DELETE",
      });
      const res = await DELETE(req, { params: { id: "bad-id" } });

      expect(res.status).toBe(400);
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should return 404 when wishlist ID does not exist", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: vi
              .fn()
              .mockResolvedValue({ data: null, error: null }),
          }),
        }),
      });

      const req = new Request(
        `http://localhost:3000/api/wishlists/${validWishlistId}`,
        { method: "DELETE" }
      );
      const res = await DELETE(req, { params: { id: validWishlistId } });

      expect(res.status).toBe(404);
    });

    it("should return 403 when trying to delete another user's wishlist item", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const deleteMock = vi.fn();
      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: validWishlistId, user_id: USER_B.sub },
              error: null,
            }),
          }),
        }),
        delete: deleteMock,
      });

      const req = new Request(
        `http://localhost:3000/api/wishlists/${validWishlistId}`,
        { method: "DELETE" }
      );
      const res = await DELETE(req, { params: { id: validWishlistId } });
      const json = await res.json();

      expect(res.status).toBe(403);
      expect(json.error).toContain("Forbidden");
      expect(deleteMock).not.toHaveBeenCalled();
    });

    it("should delete wishlist item successfully when owned by authenticated user", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      const deleteEqUserMock = vi.fn().mockResolvedValue({ error: null });
      const deleteEqIdMock = vi.fn(() => ({ eq: deleteEqUserMock }));
      const deleteMock = vi.fn(() => ({ eq: deleteEqIdMock }));

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: validWishlistId, user_id: USER_A.sub },
              error: null,
            }),
          }),
        }),
        delete: deleteMock,
      });

      const req = new Request(
        `http://localhost:3000/api/wishlists/${validWishlistId}`,
        { method: "DELETE" }
      );
      const res = await DELETE(req, { params: { id: validWishlistId } });
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(deleteEqIdMock).toHaveBeenCalledWith("id", validWishlistId);
      expect(deleteEqUserMock).toHaveBeenCalledWith("user_id", USER_A.sub);
      expect(json).toEqual({
        success: true,
        deletedId: validWishlistId,
      });
    });

    it("should return 500 when database delete fails", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(USER_A);

      mockFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: validWishlistId, user_id: USER_A.sub },
              error: null,
            }),
          }),
        }),
        delete: () => ({
          eq: () => ({
            eq: vi.fn().mockResolvedValue({
              error: { message: "delete failed" },
            }),
          }),
        }),
      });

      const req = new Request(
        `http://localhost:3000/api/wishlists/${validWishlistId}`,
        { method: "DELETE" }
      );
      const res = await DELETE(req, { params: { id: validWishlistId } });

      expect(res.status).toBe(500);
    });
  });
});
