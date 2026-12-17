import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";
import { hydrateWishlistDetails } from "@/lib/wishlist-details";
import {
  createWishlistSchema,
  wishlistItemTypeSchema,
  WishlistRecord,
} from "@/types/wishlist";

const WISHLIST_COLUMNS = "id, user_id, item_type, item_id, created_at";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.sub) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawItemType = searchParams.get("item_type");
    const includeDetails =
      searchParams.get("includeDetails") === "true" ||
      searchParams.get("include_details") === "true";

    let filterItemType: string | undefined;
    if (rawItemType !== null && rawItemType !== "") {
      const parsedType = wishlistItemTypeSchema.safeParse(rawItemType);
      if (!parsedType.success) {
        return NextResponse.json(
          { error: "Invalid item_type. Must be one of: stay, experience, car" },
          { status: 400 }
        );
      }
      filterItemType = parsedType.data;
    }

    let query = supabaseServer
      .from("wishlists")
      .select(WISHLIST_COLUMNS)
      .eq("user_id", user.sub);

    if (filterItemType) {
      query = query.eq("item_type", filterItemType);
    }

    const { data, error } = await query.order("created_at", {
      ascending: false,
    });

    if (error) {
      console.error("GET /api/wishlists database error:", error.message);
      return NextResponse.json(
        { error: "Failed to fetch wishlists" },
        { status: 500 }
      );
    }

    const records = (data ?? []) as WishlistRecord[];
    if (includeDetails) {
      const hydrated = await hydrateWishlistDetails(records);
      return NextResponse.json({
        items: hydrated.items,
        count: hydrated.items.length,
        ...(hydrated.detailsError ? { detailsError: true } : {}),
      });
    }

    return NextResponse.json({
      items: records,
      count: records.length,
    });
  } catch (error) {
    console.error("GET /api/wishlists error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user?.sub) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parsed = createWishlistSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Invalid wishlist payload";
      return NextResponse.json(
        {
          error: firstError,
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { item_type, item_id } = parsed.data;
    const userId = user.sub;

    // Check if the item is already saved by this authenticated user
    const { data: existing, error: findError } = await supabaseServer
      .from("wishlists")
      .select(WISHLIST_COLUMNS)
      .eq("user_id", userId)
      .eq("item_type", item_type)
      .eq("item_id", item_id)
      .maybeSingle();

    if (findError) {
      console.error("POST /api/wishlists lookup error:", findError.message);
      return NextResponse.json(
        { error: "Failed to check wishlist status" },
        { status: 500 }
      );
    }

    if (existing) {
      const { error: deleteError } = await supabaseServer
        .from("wishlists")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", userId);

      if (deleteError) {
        console.error("POST /api/wishlists delete error:", deleteError.message);
        return NextResponse.json(
          { error: "Failed to remove item from wishlist" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        liked: false,
        action: "removed",
        item: null,
        removedId: existing.id,
      });
    }

    // Insert new wishlist item scoped to authenticated userId
    let { data: inserted, error: insertError } = await supabaseServer
      .from("wishlists")
      .insert({
        user_id: userId,
        item_type,
        item_id,
      })
      .select(WISHLIST_COLUMNS)
      .single();

    // Handle concurrent duplicate insert gracefully (PostgreSQL unique_violation 23505)
    if (insertError?.code === "23505") {
      const { data: concurrentRecord, error: refetchError } =
        await supabaseServer
          .from("wishlists")
          .select(WISHLIST_COLUMNS)
          .eq("user_id", userId)
          .eq("item_type", item_type)
          .eq("item_id", item_id)
          .maybeSingle();

      if (refetchError) {
        console.error(
          "POST /api/wishlists 23505 refetch error:",
          refetchError.message
        );
        return NextResponse.json(
          { error: "Failed to verify wishlist conflict" },
          { status: 500 }
        );
      }

      if (concurrentRecord) {
        return NextResponse.json({
          liked: true,
          action: "added",
          item: concurrentRecord,
        });
      }

      return NextResponse.json(
        { error: "Wishlist item conflict, please retry" },
        { status: 409 }
      );
    }

    if (insertError || !inserted) {
      console.error(
        "POST /api/wishlists insert error:",
        insertError?.message || "Unknown error"
      );
      return NextResponse.json(
        { error: "Failed to save item to wishlist" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        liked: true,
        action: "added",
        item: inserted,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/wishlists error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
