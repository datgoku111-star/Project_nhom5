import { NextResponse } from "next/server";
import { getBookingById, updateBookingStatus } from "@/lib/db/bookings";
import { getCurrentUser } from "@/lib/auth-server";
import type { BookingStatus } from "@/types/hotel";

const ALLOWED_STATUSES: BookingStatus[] = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "CANCELLED",
];

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const booking = await getBookingById(params.id);
    
    // Authorization check: User must be staff or the owner of the booking
    if (!["ADMIN", "RECEPTIONIST"].includes(user.role) && booking.user_id !== user.sub) {
      return NextResponse.json({ error: "Unauthorized access to this booking" }, { status: 403 });
    }

    return NextResponse.json(booking);
  } catch (error) {
    console.error("GET booking error:", error);
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const status = String(body.status || "").toUpperCase() as BookingStatus;
    if (!ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid booking status" }, { status: 400 });
    }

    const updated = await updateBookingStatus(params.id, status);
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH booking error:", error);
    return NextResponse.json(
      { error: "Failed to update booking" },
      { status: 500 }
    );
  }
}
