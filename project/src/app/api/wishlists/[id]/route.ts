import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";
import { wishlistIdSchema } from "@/types/wishlist";

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user?.sub) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsedId = wishlistIdSchema.safeParse(params?.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Invalid wishlist item ID" },
        { status: 400 }
      );
    }

    const wishlistId = parsedId.data;

    // Fetch record first to distinguish 404 (not found) vs 403 (not owner)
    const { data: existing, error: fetchError } = await supabaseServer
      .from("wishlists")
      .select("id, user_id")
      .eq("id", wishlistId)
      .maybeSingle();

    if (fetchError) {
      console.error("DELETE /api/wishlists/[id] lookup error:", fetchError.message);
      return NextResponse.json(
        { error: "Failed to verify wishlist item" },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Wishlist item not found" },
        { status: 404 }
      );
    }

    if (existing.user_id !== user.sub) {
      return NextResponse.json(
        { error: "Forbidden: You do not own this wishlist item" },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabaseServer
      .from("wishlists")
      .delete()
      .eq("id", wishlistId)
      .eq("user_id", user.sub);

    if (deleteError) {
      console.error("DELETE /api/wishlists/[id] delete error:", deleteError.message);
      return NextResponse.json(
        { error: "Failed to delete wishlist item" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      deletedId: wishlistId,
    });
  } catch (error) {
    console.error("DELETE /api/wishlists/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
