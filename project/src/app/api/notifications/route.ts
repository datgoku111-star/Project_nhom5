import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getNotificationsForUser } from "@/lib/notifications";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await getNotificationsForUser(user.sub);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET notifications failed:", error);
    return NextResponse.json(
      { error: "Unable to load notifications" },
      { status: 500 }
    );
  }
}
