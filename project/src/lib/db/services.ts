import { supabaseServer } from "@/lib/supabase";
import type { Service, ServiceOrder, OrderStatus, ServiceCategory } from "@/types/hotel";

export async function getServices(category?: string) {
  let query = supabaseServer
    .from("services")
    .select("*")
    .eq("is_available", true);

  if (category) {
    query = query.eq("category", category);
  }

  const { data, error } = await query.order("category").order("name");
  if (error) throw error;
  return data as Service[];
}

export async function getAllServices() {
  const { data, error } = await supabaseServer
    .from("services")
    .select("*")
    .order("category")
    .order("name");
  if (error) throw error;
  return data as Service[];
}

export async function createService(service: {
  name: string;
  category: ServiceCategory;
  price: number;
  description?: string;
  is_available?: boolean;
  image_url?: string;
}) {
  const { data, error } = await supabaseServer
    .from("services")
    .insert({
      name: service.name,
      category: service.category,
      price: service.price,
      description: service.description || "",
      is_available: service.is_available ?? true,
      image_url: service.image_url || "",
    })
    .select()
    .single();
  if (error) throw error;
  return data as Service;
}

export async function updateService(
  id: string,
  updates: Partial<{
    name: string;
    category: ServiceCategory;
    price: number;
    description: string;
    is_available: boolean;
    image_url: string;
  }>
) {
  const { data, error } = await supabaseServer
    .from("services")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Service;
}

export async function deleteService(id: string) {
  const { error } = await supabaseServer
    .from("services")
    .delete()
    .eq("id", id);
  if (error) throw error;
  return true;
}

export async function createServiceOrder(order: {
  booking_id: string;
  items: { service_id: string; quantity: number }[];
  notes?: string;
}) {
  // Fetch service prices
  const serviceIds = order.items.map((i) => i.service_id);
  const { data: services } = await supabaseServer
    .from("services")
    .select("id, price")
    .in("id", serviceIds);

  if (!services) throw new Error("Failed to fetch service prices");

  const priceMap = new Map(services.map((s) => [s.id, s.price]));
  let totalAmount = 0;
  const itemsWithPrices = order.items.map((item) => {
    const unitPrice = priceMap.get(item.service_id) || 0;
    const subtotal = unitPrice * item.quantity;
    totalAmount += subtotal;
    return { ...item, unit_price: unitPrice, subtotal };
  });

  // Create order
  const { data: orderData, error: orderError } = await supabaseServer
    .from("service_orders")
    .insert({
      booking_id: order.booking_id,
      status: "PENDING" as OrderStatus,
      total_amount: totalAmount,
      notes: order.notes,
    })
    .select()
    .single();
  if (orderError) throw orderError;

  // Create order items
  const orderItems = itemsWithPrices.map((item) => ({
    order_id: orderData.id,
    service_id: item.service_id,
    quantity: item.quantity,
    unit_price: item.unit_price,
    subtotal: item.subtotal,
  }));

  const { error: itemsError } = await supabaseServer
    .from("service_order_items")
    .insert(orderItems);
  if (itemsError) throw itemsError;

  return { ...orderData, items: orderItems } as ServiceOrder;
}

export async function getOrdersByBooking(bookingId: string) {
  const { data, error } = await supabaseServer
    .from("service_orders")
    .select("*, items:service_order_items(*, service:services(*))")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as ServiceOrder[];
}

export async function getPendingOrders(statuses?: string[]) {
  const filterStatuses = statuses && statuses.length > 0 ? statuses : ["PENDING", "IN_PROGRESS"];
  const { data, error } = await supabaseServer
    .from("service_orders")
    .select("*, items:service_order_items(*, service:services(*)), booking:bookings(*, room:rooms(room_number))")
    .in("status", filterStatuses)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as ServiceOrder[];
}

export interface CompletedOrdersQueryOptions {
  from?: number;
  limit?: number;
  startIso?: string;
  endIso?: string;
  search?: string;
  categories?: string[];
  requireKitchenForward?: boolean;
}

export interface CompletedOrdersPageResult {
  orders: ServiceOrder[];
  total: number;
  from: number;
  limit: number;
  hasMore: boolean;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REGULAR_SERVICE_NOTES_FILTER =
  "notes.is.null,and(notes.not.ilike.%is_car_rental%,notes.not.ilike.%is_laundry_service%)";

/**
 * Fetches a bounded, server-paginated slice of COMPLETED regular service orders
 * using Supabase .range(from, to) and exact count. Ordered newest-first by
 * updated_at (service_orders has no completed_at column) then created_at.
 */
export async function getCompletedOrdersPage(
  options: CompletedOrdersQueryOptions = {}
): Promise<CompletedOrdersPageResult> {
  const from = Math.max(0, Math.floor(Number(options.from) || 0));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(options.limit) || 10)));
  const to = from + limit - 1;
  const searchRaw = (options.search || "").trim();
  const normalizedSearch = searchRaw.replace(/^#/, "").trim().toLowerCase();
  const categories = (options.categories || [])
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

  const selectClause =
    categories.length > 0
      ? "*, items:service_order_items!inner(*, service:services!inner(*)), booking:bookings(*, room:rooms(room_number))"
      : "*, items:service_order_items(*, service:services(*)), booking:bookings(*, room:rooms(room_number))";

  let matchingIds: string[] | null = null;

  if (normalizedSearch) {
    if (UUID_REGEX.test(normalizedSearch)) {
      matchingIds = [normalizedSearch];
    } else {
      // Safe candidate lookup avoids invalid `ilike` on UUID columns in PostgREST.
      let candidateQuery = supabaseServer
        .from("service_orders")
        .select(
          "id, booking:bookings(room:rooms(room_number)), items:service_order_items(service:services(name, category))"
        )
        .eq("status", "COMPLETED")
        .or(REGULAR_SERVICE_NOTES_FILTER)
        .order("updated_at", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1000);

      if (options.startIso) {
        candidateQuery = candidateQuery.gte("updated_at", options.startIso);
      }
      if (options.endIso) {
        candidateQuery = candidateQuery.lte("updated_at", options.endIso);
      }

      const { data: candidates, error: candidateError } = await candidateQuery;
      if (candidateError) throw candidateError;

      matchingIds = (candidates || [])
        .filter((order: any) => {
          const idMatch = String(order.id || "")
            .toLowerCase()
            .includes(normalizedSearch);
          const roomMatch = String(order.booking?.room?.room_number || "")
            .toLowerCase()
            .includes(normalizedSearch);
          const items = Array.isArray(order.items) ? order.items : [];
          const scopedItems =
            categories.length > 0
              ? items.filter(
                  (it: any) =>
                    it?.service?.category &&
                    categories.includes(String(it.service.category).toUpperCase())
                )
              : items;
          const itemMatch = scopedItems.some((it: any) =>
            String(it?.service?.name || "")
              .toLowerCase()
              .includes(normalizedSearch)
          );
          if (categories.length > 0 && scopedItems.length === 0) return false;
          return idMatch || roomMatch || itemMatch;
        })
        .map((order: any) => order.id as string);

      if (matchingIds.length === 0) {
        return { orders: [], total: 0, from, limit, hasMore: false };
      }
    }
  }

  let query = supabaseServer
    .from("service_orders")
    .select(selectClause, { count: "exact" })
    .eq("status", "COMPLETED")
    .or(REGULAR_SERVICE_NOTES_FILTER)
    .order("updated_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (options.startIso) {
    query = query.gte("updated_at", options.startIso);
  }
  if (options.endIso) {
    query = query.lte("updated_at", options.endIso);
  }
  if (categories.length > 0) {
    query = query.in("items.service.category", categories);
  }
  if (matchingIds) {
    query = query.in("id", matchingIds);
  }

  const { data, error, count } = await query.range(from, to);
  if (error) throw error;

  const orders = (data || []) as ServiceOrder[];
  const total = typeof count === "number" ? count : orders.length;

  return {
    orders,
    total,
    from,
    limit,
    hasMore: from + orders.length < total,
  };
}

export async function updateOrderStatus(id: string, status: OrderStatus, notes?: string) {
  const updatePayload: any = { status, updated_at: new Date().toISOString() };
  if (notes !== undefined && notes !== null) {
    updatePayload.notes = notes;
  }
  const { data, error } = await supabaseServer
    .from("service_orders")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as ServiceOrder;
}
