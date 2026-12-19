import { NextResponse } from "next/server";
import { clearAuthCookieOnResponse } from "@/lib/auth-server";

export async function POST() {
  const response = NextResponse.json({
    message: "Logged out successfully",
  });
  return clearAuthCookieOnResponse(response);
}
