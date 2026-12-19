import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { signToken } from "@/lib/auth";
import {
  attachAuthCookie,
  clearAuthCookieOnResponse,
} from "@/lib/auth-server";

export async function POST(request: Request) {
  try {
    const { session } = await request.json();

    if (!session || !session.user) {
      const response = NextResponse.json({ message: "Session cleared" });
      return clearAuthCookieOnResponse(response);
    }

    const sbUser = session.user;
    const normalizedEmail = String(sbUser.email || "").trim().toLowerCase();

    // 1. Check by Supabase UUID first.
    const { data: userById } = await supabaseServer
      .from("users")
      .select("*")
      .eq("id", sbUser.id)
      .maybeSingle();

    let dbUser = userById;

    // 2. Fallback lookup by email in case a seeded account has a different UUID.
    if (!dbUser && normalizedEmail) {
      const { data: userByEmail } = await supabaseServer
        .from("users")
        .select("*")
        .eq("email", normalizedEmail)
        .maybeSingle();
      dbUser = userByEmail;
    }

    // 3. Create record if still missing.
    if (!dbUser) {
      const { data: newUser, error: insertError } = await supabaseServer
        .from("users")
        .insert({
          id: sbUser.id,
          email: normalizedEmail,
          full_name:
            sbUser.user_metadata?.full_name ||
            normalizedEmail.split("@")[0] ||
            "User",
          phone: sbUser.user_metadata?.phone || "",
          role: sbUser.user_metadata?.role || "CUSTOMER",
          is_active: true,
          password_hash: "SUPABASE_AUTH",
        })
        .select()
        .single();

      if (insertError) {
        // Recover from concurrent inserts triggered by auth state listeners.
        if (insertError.code === "23505" && normalizedEmail) {
          const { data: retryUser } = await supabaseServer
            .from("users")
            .select("*")
            .eq("email", normalizedEmail)
            .maybeSingle();
          dbUser = retryUser;
        }

        if (!dbUser) {
          console.error("Error syncing user to public.users:", insertError);
          return NextResponse.json(
            { error: "Failed to sync user database record" },
            { status: 500 }
          );
        }
      } else {
        dbUser = newUser;
      }
    }

    // 4. Generate signed JWT token and attach cookie directly on the NextResponse.
    const token = await signToken({
      sub: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      name: dbUser.full_name,
    });

    const { password_hash, ...safeUser } = dbUser;
    const response = NextResponse.json({
      message: "Session synced successfully",
      user: safeUser,
    });

    return attachAuthCookie(response, token, request);
  } catch (error) {
    console.error("Session sync error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
