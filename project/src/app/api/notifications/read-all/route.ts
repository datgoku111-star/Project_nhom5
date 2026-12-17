import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { markAllNotificationsRead } from "@/lib/notifications";

export async function PATCH() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updatedCount = await markAllNotificationsRead(user.sub);
    return NextResponse.json({ success: true, updatedCount });
  } catch (error) {
    console.error("PATCH all notifications read failed:", error);
    return NextResponse.json(
      { error: "Unable to update notifications" },
      { status: 500 }
    );
  }
}
