import { test, expect, Page, BrowserContext } from "@playwright/test";
import fs from "fs";
import path from "path";
import { SignJWT } from "jose";
import type { SafeUser } from "../../src/types/hotel";
import type {
  WishlistItemWithDetails,
  WishlistRecord,
} from "../../src/types/wishlist";

// Match Next.js server JWT_SECRET from .env.local when present (fallback matches src/lib/auth.ts)
function resolveJwtSecret(): Uint8Array {
  let secret = process.env.JWT_SECRET;
  if (!secret) {
    try {
      const envPath = path.resolve(__dirname, "../../.env.local");
      if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, "utf-8");
        const match = envContent.match(/^JWT_SECRET\s*=\s*(.+)$/m);
        if (match && match[1]) {
          secret = match[1].trim().replace(/^["']|["']$/g, "");
        }
      }
    } catch {
      // Ignore read errors and use project fallback secret
    }
  }
  return new TextEncoder().encode(
    secret || "fallback-secret-change-in-production",
  );
}

const TEST_USER: SafeUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "wishlist-e2e@example.com",
  full_name: "Wishlist E2E User",
  phone: "0901234567",
  role: "CUSTOMER",
  is_active: true,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
  loyalty_points: 0,
};

function createMockWishlistItems(): WishlistItemWithDetails[] {
  return [
    {
      id: "aaaaaaaa-1111-4111-8111-111111111111",
      user_id: TEST_USER.id,
      item_type: "stay",
      item_id: "22222222-2222-4222-8222-222222222222",
      created_at: "2026-12-02T10:00:00.000Z",
      detailStatus: "found",
      details: {
        id: "22222222-2222-4222-8222-222222222222",
        title: "E2E Oceanfront Deluxe Suite",
        location: "An Bang Beach, Hoi An",
        price_per_night: 180,
        image_url:
          "https://images.pexels.com/photos/5191371/pexels-photo-5191371.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
        beds: 2,
        guests: 4,
        rating: 4.9,
        available_rooms: 3,
      },
    },
    {
      id: "bbbbbbbb-1111-4111-8111-111111111111",
      user_id: TEST_USER.id,
      item_type: "experience",
      item_id: "33333333-3333-4333-8333-333333333333",
      created_at: "2026-12-02T09:00:00.000Z",
      detailStatus: "found",
      details: {
        id: "33333333-3333-4333-8333-333333333333",
        title: "E2E Sunset Lantern Kayaking",
        location: "Thu Bon River, Hoi An",
        price: 65,
        image_url:
          "https://images.pexels.com/photos/386009/pexels-photo-386009.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
        guests: 6,
        rating: 4.8,
        review_count: 42,
        city: "Hoi An",
      },
    },
    {
      id: "cccccccc-1111-4111-8111-111111111111",
      user_id: TEST_USER.id,
      item_type: "car",
      item_id: "carsListing_0_",
      created_at: "2026-12-02T08:00:00.000Z",
      detailStatus: "found",
      details: {
        id: "carsListing_0_",
        title: "Porsche 911 GT3",
        address: "100 Main Street, Tokyo",
        price: "$1.9",
        featuredImage:
          "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=compress&cs=tinysrgb&w=800",
        galleryImgs: [
          "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=compress&cs=tinysrgb&w=800",
        ],
        seats: 2,
        gearshift: "Auto gearbox",
        reviewStart: 4,
        reviewCount: 30,
        href: "/listing-car-detail",
        saleOff: null,
        isAds: null,
        type: "Luxury",
        map: { lat: 35.6012, lng: 139.5753 },
      },
    },
  ];
}

async function createTestAuthToken(): Promise<string> {
  return new SignJWT({
    sub: TEST_USER.id,
    email: TEST_USER.email,
    role: TEST_USER.role,
    name: TEST_USER.full_name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(resolveJwtSecret());
}

interface MockWishlistController {
  getItems: () => WishlistItemWithDetails[];
  setFailDetailsFetch: (fail: boolean) => void;
}

async function setupAuthenticatedMockEnvironment(
  page: Page,
  context: BrowserContext,
  initialItems: WishlistItemWithDetails[],
): Promise<MockWishlistController> {
  const token = await createTestAuthToken();

  await context.addCookies([
    {
      name: "auth_token",
      value: token,
      url: "http://localhost:3000",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  let store = structuredClone(initialItems);
  let failDetailsFetch = false;

  // Block all real Supabase network calls and mock user profile lookup if triggered
  await page.route("**/*.supabase.co/**", async (route) => {
    const reqUrl = route.request().url();
    if (reqUrl.includes("/rest/v1/users")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(TEST_USER),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  // Mock /api/auth/me so AuthContext resolves TEST_USER without DB
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: TEST_USER }),
    });
  });

  // Stateful mock for GET / POST /api/wishlists
  await page.route("**/api/wishlists*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    // Let /api/wishlists/:id fall through to the dedicated handler below
    if (url.pathname !== "/api/wishlists") {
      await route.fallback();
      return;
    }

    if (request.method() === "GET") {
      const includeDetails =
        url.searchParams.get("includeDetails") === "true" ||
        url.searchParams.get("include_details") === "true";
      const itemType = url.searchParams.get("item_type");

      if (includeDetails && failDetailsFetch) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Failed to fetch wishlists" }),
        });
        return;
      }

      const filtered = itemType
        ? store.filter((item) => item.item_type === itemType)
        : store;

      if (includeDetails) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items: filtered,
            count: filtered.length,
          }),
        });
      } else {
        const plainRecords: WishlistRecord[] = filtered.map(
          ({ details: _d, detailStatus: _s, ...record }) => record,
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items: plainRecords,
            count: plainRecords.length,
          }),
        });
      }
      return;
    }

    if (request.method() === "POST") {
      const payload = request.postDataJSON() as {
        item_type?: WishlistRecord["item_type"];
        item_id?: string;
      };
      const existingIndex = store.findIndex(
        (item) =>
          item.item_type === payload?.item_type &&
          item.item_id === payload?.item_id,
      );

      if (existingIndex !== -1) {
        const [removed] = store.splice(existingIndex, 1);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            liked: false,
            action: "removed",
            item: null,
            removedId: removed.id,
          }),
        });
        return;
      }

      const newRecord: WishlistItemWithDetails = {
        id: `dddddddd-1111-4111-8111-${String(Date.now()).slice(-12).padStart(12, "0")}`,
        user_id: TEST_USER.id,
        item_type: payload.item_type!,
        item_id: payload.item_id!,
        created_at: new Date().toISOString(),
        detailStatus: "not_found",
        details: null,
      };
      store = [newRecord, ...store];
      const { details: _d, detailStatus: _s, ...plain } = newRecord;

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          liked: true,
          action: "added",
          item: plain,
        }),
      });
      return;
    }

    await route.fallback();
  });

  // Stateful mock for DELETE /api/wishlists/:id
  await page.route("**/api/wishlists/*", async (route) => {
    const request = route.request();
    if (request.method() !== "DELETE") {
      await route.fallback();
      return;
    }

    const url = new URL(request.url());
    const wishlistId = url.pathname.split("/").pop() || "";
    const idx = store.findIndex((item) => item.id === wishlistId);

    if (idx === -1) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ error: "Wishlist item not found" }),
      });
      return;
    }

    store.splice(idx, 1);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        deletedId: wishlistId,
      }),
    });
  });

  return {
    getItems: () => store,
    setFailDetailsFetch: (fail: boolean) => {
      failDetailsFetch = fail;
    },
  };
}

test.describe("Account Savelists Page E2E Tests (Mocked API)", () => {
  test("1. authenticated user can open /account-savelists and view page heading", async ({
    page,
    context,
  }) => {
    await setupAuthenticatedMockEnvironment(
      page,
      context,
      createMockWishlistItems(),
    );

    await page.goto("/account-savelists");

    await expect(page).toHaveURL(/\/account-savelists/);
    await expect(
      page.getByRole("heading", { name: "Danh sách yêu thích" }),
    ).toBeVisible();
  });

  test("2 & 3. displays all three tabs (Lưu trú, Trải nghiệm, Thuê xe) with accurate counts", async ({
    page,
    context,
  }) => {
    await setupAuthenticatedMockEnvironment(
      page,
      context,
      createMockWishlistItems(),
    );

    await page.goto("/account-savelists");

    const stayTab = page.getByRole("tab", { name: /Lưu trú/i });
    const experienceTab = page.getByRole("tab", { name: /Trải nghiệm/i });
    const carTab = page.getByRole("tab", { name: /Thuê xe/i });

    await expect(stayTab).toBeVisible();
    await expect(experienceTab).toBeVisible();
    await expect(carTab).toBeVisible();

    await expect(stayTab).toContainText("1");
    await expect(experienceTab).toContainText("1");
    await expect(carTab).toContainText("1");
  });

  test("4. switching across the three tabs renders matching content for each category", async ({
    page,
    context,
  }) => {
    await setupAuthenticatedMockEnvironment(
      page,
      context,
      createMockWishlistItems(),
    );

    await page.goto("/account-savelists");

    // Default active tab: Lưu trú
    await expect(page.getByText("E2E Oceanfront Deluxe Suite")).toBeVisible();
    await expect(page.getByText("An Bang Beach, Hoi An")).toBeVisible();

    // Switch to Trải nghiệm
    await page.getByRole("tab", { name: /Trải nghiệm/i }).click();
    await expect(page.getByText("E2E Sunset Lantern Kayaking")).toBeVisible();
    await expect(page.getByText("Thu Bon River, Hoi An")).toBeVisible();

    // Switch to Thuê xe
    await page.getByRole("tab", { name: /Thuê xe/i }).click();
    await expect(page.getByText("Porsche 911 GT3")).toBeVisible();
    await expect(page.getByText("Auto gearbox")).toBeVisible();
  });

  test("5 & 6. deleting an item removes it immediately and persists across page reload", async ({
    page,
    context,
  }) => {
    const controller = await setupAuthenticatedMockEnvironment(
      page,
      context,
      createMockWishlistItems(),
    );

    await page.goto("/account-savelists");

    await expect(page.getByText("E2E Oceanfront Deluxe Suite")).toBeVisible();

    const deletePromise = page.waitForResponse(
      (res) =>
        res
          .url()
          .includes("/api/wishlists/aaaaaaaa-1111-4111-8111-111111111111") &&
        res.request().method() === "DELETE",
    );

    await page
      .locator('button:not([data-nc-id="BtnLikeIcon"])', { hasText: "Bỏ lưu" })
      .first()
      .click();
    const deleteRes = await deletePromise;
    expect(deleteRes.status()).toBe(200);
    expect(controller.getItems()).toHaveLength(2);

    // Item disappears immediately and tab count updates to 0
    await expect(
      page.getByText("E2E Oceanfront Deluxe Suite"),
    ).not.toBeVisible();
    await expect(page.getByRole("tab", { name: /Lưu trú/i })).toContainText(
      "0",
    );
    await expect(
      page.getByText("Chưa có nơi lưu trú nào được lưu."),
    ).toBeVisible();

    // Reload page and confirm deleted item does not reappear
    await page.reload();

    await expect(page.getByRole("tab", { name: /Lưu trú/i })).toContainText(
      "0",
    );
    await expect(
      page.getByText("E2E Oceanfront Deluxe Suite"),
    ).not.toBeVisible();
    await expect(
      page.getByText("Chưa có nơi lưu trú nào được lưu."),
    ).toBeVisible();
  });

  test("7. displays overall empty state when no saved items remain", async ({
    page,
    context,
  }) => {
    await setupAuthenticatedMockEnvironment(page, context, []);

    await page.goto("/account-savelists");

    await expect(
      page.getByRole("heading", { name: "Danh sách yêu thích đang trống" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Khám phá lưu trú" }),
    ).toBeVisible();
  });

  test("8. displays error state and retry button when API fails, then recovers on retry", async ({
    page,
    context,
  }) => {
    const controller = await setupAuthenticatedMockEnvironment(
      page,
      context,
      createMockWishlistItems(),
    );
    controller.setFailDetailsFetch(true);

    await page.goto("/account-savelists");

    const errorAlert = page.getByRole("alert");
    await expect(errorAlert).toBeVisible();
    await expect(
      errorAlert.getByRole("heading", {
        name: "Không thể tải danh sách yêu thích",
      }),
    ).toBeVisible();

    const retryButton = page.getByRole("button", { name: "Thử lại" });
    await expect(retryButton).toBeVisible();

    // Recover API and click Retry
    controller.setFailDetailsFetch(false);
    await retryButton.click();

    await expect(page.getByText("E2E Oceanfront Deluxe Suite")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Lưu trú/i })).toContainText(
      "1",
    );
  });

  test("9. heart button adds wishlist item, persists after reload, and removes it", async ({
    page,
    context,
  }) => {
    const mock = await setupAuthenticatedMockEnvironment(page, context, []);

    const mockHotelRoom = {
      id: "44444444-4444-4444-8444-444444444444",
      title: "E2E Wishlist Stay Card",
      name: "E2E Wishlist Stay Card",
      location: "Hoi An",
      address: "Hoi An, Quang Nam",
      image_url: "https://images.unsplash.com/photo-1566073771259-6a8506099945",
      images: [],
      price_per_night: 180,
      price: 180,
      beds: 2,
      bedrooms: 2,
      guests: 4,
      rating: 4.8,
      created_at: new Date().toISOString(),
    };

    await page.route("**/rest/v1/hotel_rooms**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          "content-range": "0-0/*",
        },
        body: JSON.stringify([mockHotelRoom]),
      });
    });

    await page.goto("/listing-stay-map");

    await expect(page.getByText("E2E Wishlist Stay Card")).toBeVisible();

    const heartButton = page.locator("button[aria-pressed]").first();

    await expect(heartButton).toHaveAttribute("aria-pressed", "false");

    // Thêm vào Wishlist
    const addResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes("/api/wishlists") &&
        response.request().method() === "POST",
    );

    await heartButton.click();

    const addResponse = await addResponsePromise;

    expect(addResponse.status()).toBe(201);
    expect(addResponse.request().postDataJSON()).toMatchObject({
      item_type: "stay",
      item_id: mockHotelRoom.id,
    });

    await expect(heartButton).toHaveAttribute("aria-pressed", "true");
    expect(mock.getItems()).toHaveLength(1);

    // Reload và kiểm tra vẫn còn được lưu
    await page.reload();

    await expect(page.getByText("E2E Wishlist Stay Card")).toBeVisible();

    const heartButtonAfterReload = page.locator("button[aria-pressed]").first();

    await expect(heartButtonAfterReload).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Bỏ lưu khỏi Wishlist
    const removeResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes("/api/wishlists") &&
        response.request().method() === "POST",
    );

    await heartButtonAfterReload.click();

    const removeResponse = await removeResponsePromise;

    expect(removeResponse.status()).toBe(200);
    expect(removeResponse.request().postDataJSON()).toMatchObject({
      item_type: "stay",
      item_id: mockHotelRoom.id,
    });

    await expect(heartButtonAfterReload).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    expect(mock.getItems()).toHaveLength(0);
  });
});
