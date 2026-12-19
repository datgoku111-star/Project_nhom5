import { NextResponse } from "next/server";
import {
  createServiceOrder,
  getCompletedOrdersPage,
  getPendingOrders,
  getOrdersByBooking,
} from "@/lib/db/services";
import { getCurrentUser } from "@/lib/auth-server";

function resolveDatePresetBounds(datePreset: string | null): {
  startIso?: string;
  endIso?: string;
} {
  if (!datePreset || datePreset === "all" || datePreset === "custom") return {};

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (datePreset === "today") {
    return {
      startIso: startOfToday.toISOString(),
      endIso: endOfToday.toISOString(),
    };
  }
  if (datePreset === "yesterday") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 1);
    const end = new Date(endOfToday);
    end.setDate(end.getDate() - 1);
    return { startIso: start.toISOString(), endIso: end.toISOString() };
  }
  if (datePreset === "last7") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return { startIso: start.toISOString(), endIso: endOfToday.toISOString() };
  }
  return {};
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("booking_id");
    const statusParams = searchParams.get("status");
    const scope = searchParams.get("scope");

    // Staff scoped & server-paginated completed orders endpoint
    if (scope === "completed") {
      if (!["ADMIN", "KITCHEN", "RECEPTIONIST"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const fromParam = Number(searchParams.get("from") || "0");
      const limitParam = Number(searchParams.get("limit") || "10");
      const search = searchParams.get("search") || "";
      const categoryParam = searchParams.get("category");
      const datePreset = searchParams.get("datePreset");
      const explicitStart = searchParams.get("startIso");
      const explicitEnd = searchParams.get("endIso");
      const startDate = searchParams.get("startDate");
      const endDate = searchParams.get("endDate");

      let startIso: string | undefined;
      let endIso: string | undefined;

      if (explicitStart || explicitEnd) {
        if (explicitStart && !Number.isNaN(Date.parse(explicitStart))) {
          startIso = new Date(explicitStart).toISOString();
        }
        if (explicitEnd && !Number.isNaN(Date.parse(explicitEnd))) {
          endIso = new Date(explicitEnd).toISOString();
        }
      } else if (startDate || endDate) {
        if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
          startIso = new Date(`${startDate}T00:00:00.000`).toISOString();
        }
        if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          endIso = new Date(`${endDate}T23:59:59.999`).toISOString();
        }
      } else {
        const bounds = resolveDatePresetBounds(datePreset);
        startIso = bounds.startIso;
        endIso = bounds.endIso;
      }

      const categories = categoryParam
        ? categoryParam
            .split(",")
            .map((c) => c.trim().toUpperCase())
            .filter(Boolean)
        : user.role === "KITCHEN"
        ? ["FOOD", "BEVERAGE"]
        : undefined;

      const page = await getCompletedOrdersPage({
        from: Number.isFinite(fromParam) ? fromParam : 0,
        limit: Number.isFinite(limitParam) ? limitParam : 10,
        startIso,
        endIso,
        search,
        categories,
      });

      return NextResponse.json(page);
    }

    // Staff wants active/pending queue
    if (["ADMIN", "KITCHEN", "RECEPTIONIST"].includes(user.role)) {
      const statuses = statusParams
        ? statusParams.split(",").map((s) => s.trim().toUpperCase())
        : ["PENDING", "IN_PROGRESS"];
      let orders = await getPendingOrders(statuses);

      // Filter out car rental & laundry service orders from regular service orders queue
      orders = orders.filter((order: any) => {
        try {
          if (!order.notes) return true;
          const notesObj = JSON.parse(order.notes);
          return notesObj.is_car_rental !== true && notesObj.is_laundry_service !== true;
        } catch (e) {
          return true;
        }
      });

      // Food/Beverage Segmentation for Chef / Kitchen role or explicit query parameter
      const categoryParam = searchParams.get("category");
      if (categoryParam || user.role === "KITCHEN") {
        const allowedCategories = categoryParam
          ? categoryParam.split(",").map((c) => c.trim().toUpperCase())
          : ["FOOD", "BEVERAGE"];

        orders = orders
          .map((order: any) => {
            const filteredItems = (order.items || []).filter(
              (item: any) =>
                item.service?.category &&
                allowedCategories.includes(item.service.category.toUpperCase())
            );
            return {
              ...order,
              items: filteredItems,
            };
          })
          .filter((order: any) => order.items && order.items.length > 0);
      }

      // If viewing specifically as KITCHEN role, hide PENDING orders that have not yet been approved/forwarded by Receptionist
      if (user.role === "KITCHEN") {
        orders = orders.filter((order: any) => {
          if (order.status === "PENDING") {
            return order.notes && order.notes.includes("[FORWARDED_TO_KITCHEN]");
          }
          return true;
        });
      }

      return NextResponse.json(orders);
    }

    // specific booking orders
    if (bookingId) {
      const orders = await getOrdersByBooking(bookingId);
      return NextResponse.json(orders);
    }

    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });

  } catch (error) {
    console.error("GET orders error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const data = await request.json();
    
    if (!data.booking_id || !data.items || data.items.length === 0) {
      return NextResponse.json({ error: "Missing booking_id or items" }, { status: 400 });
    }

    const order = await createServiceOrder(data);
    return NextResponse.json(order, { status: 201 });

  } catch (error) {
    console.error("POST order error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
