import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";

    if (!fullName) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (fullName.length > 255 || phone.length > 20) {
      return NextResponse.json({ error: "Profile field is too long" }, { status: 400 });
    }

    const { data, error } = await supabaseServer
      .from("users")
      .update({
        full_name: fullName,
        phone: phone || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.sub)
      .select("id, email, full_name, phone")
      .single();

    if (error) {
      console.error("PATCH account profile error:", error);
      return NextResponse.json(
        { error: "Could not update account information" },
        { status: 500 }
      );
    }

    return NextResponse.json({ user: data });
  } catch (error) {
    console.error("PATCH account profile error:", error);
    return NextResponse.json(
      { error: "Could not update account information" },
      { status: 500 }
    );
  }
}