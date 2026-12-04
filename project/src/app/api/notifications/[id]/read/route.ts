import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { markNotificationRead } from "@/lib/notifications";

export async function PATCH(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const notification = await markNotificationRead(params.id, user.sub);
    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, notification });
  } catch (error) {
    console.error("PATCH notification read failed:", error);
    return NextResponse.json(
      { error: "Unable to update notification" },
      { status: 500 }
    );
  }
}
