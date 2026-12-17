import { INCIDENT_HISTORY_ACTIONS } from "@/contains/incident";
import { supabaseServer } from "@/lib/supabase";
import type { IncidentHistoryRecord, IncidentUserSummary, RoomIncident } from "@/types/incident";

export const CUSTOMER_INCIDENT_SELECT_QUERY =
  "id, incident_code, booking_id, room_id, customer_id, reported_by_user_id, incident_type, severity, description, status, incident_time, expected_completion_at, resolved_at, created_at, updated_at, room:rooms(id, room_number, floor, room_type:room_types(name)), booking:bookings(id, check_in_date, check_out_date, status)";

export const STAFF_INCIDENT_SELECT_QUERY =
  "*, room:rooms(id, room_number, floor, status, room_type:room_types(id, name)), booking:bookings(id, user_id, room_id, check_in_date, check_out_date, status, user:users(id, full_name, email, phone), guest:guests(id, full_name, email, phone))";

export function isHistoryEntryInternal(action: string): boolean {
  return ![
    INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE,
    INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC,
    INCIDENT_HISTORY_ACTIONS.CREATED,
  ].includes(action as any);
}

function sanitizeHistoryForCustomer(
  historyRows: any[],
  incident: any
): IncidentHistoryRecord[] {
  const sanitized: IncidentHistoryRecord[] = [];

  for (const h of historyRows) {
    // Ẩn hoàn toàn ghi chú nội bộ của nhân viên
    if (
      h.action === INCIDENT_HISTORY_ACTIONS.NOTE_ADDED ||
      h.action === INCIDENT_HISTORY_ACTIONS.INTERNAL_NOTE
    ) {
      continue;
    }

    if (h.action === INCIDENT_HISTORY_ACTIONS.CREATED) {
      const isCustomerCreated =
        incident.reported_by_user_id &&
        incident.customer_id &&
        incident.reported_by_user_id === incident.customer_id;

      sanitized.push({
        id: h.id,
        incident_id: h.incident_id,
        action: h.action,
        old_status: h.old_status ?? null,
        new_status: h.new_status ?? null,
        note: isCustomerCreated ? h.note ?? null : null,
        created_at: h.created_at,
        is_internal: false,
      });
      continue;
    }

    if (
      h.action === INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE ||
      h.action === INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC
    ) {
      sanitized.push({
        id: h.id,
        incident_id: h.incident_id,
        action: h.action,
        old_status: h.old_status ?? null,
        new_status: h.new_status ?? null,
        note: h.note ?? null,
        created_at: h.created_at,
        is_internal: false,
      });
      continue;
    }

    // Chuyển trạng thái thông thường (hoặc legacy STATUS_CHANGE): chỉ hiển thị tiến độ trạng thái, ẩn ghi chú nội bộ
    if (h.action === INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE) {
      sanitized.push({
        id: h.id,
        incident_id: h.incident_id,
        action: h.action,
        old_status: h.old_status ?? null,
        new_status: h.new_status ?? null,
        note: null,
        created_at: h.created_at,
        is_internal: false,
      });
    }
  }

  return sanitized;
}

export async function hydrateIncidents(
  rawIncidents: any[],
  viewerRole: string = "RECEPTIONIST"
): Promise<RoomIncident[]> {
  if (!rawIncidents || rawIncidents.length === 0) return [];

  const incidentIds = rawIncidents.map((inc) => inc.id).filter(Boolean);

  let historyRows: any[] = [];
  if (incidentIds.length > 0) {
    const { data: histories } = await supabaseServer
      .from("incident_history")
      .select("*")
      .in("incident_id", incidentIds)
      .order("created_at", { ascending: true });
    if (Array.isArray(histories)) {
      historyRows = histories;
    }
  }

  if (viewerRole === "CUSTOMER") {
    const historyByIncident = new Map<string, any[]>();
    for (const h of historyRows) {
      const list = historyByIncident.get(h.incident_id) || [];
      list.push(h);
      historyByIncident.set(h.incident_id, list);
    }

    return rawIncidents.map((inc) => ({
      id: inc.id,
      incident_code: inc.incident_code,
      booking_id: inc.booking_id ?? null,
      room_id: inc.room_id,
      incident_type: inc.incident_type,
      severity: inc.severity,
      description: inc.description,
      status: inc.status,
      incident_time: inc.incident_time,
      expected_completion_at: inc.expected_completion_at ?? null,
      resolved_at: inc.resolved_at ?? null,
      created_at: inc.created_at,
      updated_at: inc.updated_at,
      room: inc.room
        ? {
            id: inc.room.id,
            room_number: inc.room.room_number,
            floor: inc.room.floor,
            room_type: inc.room.room_type ? { name: inc.room.room_type.name } : null,
          }
        : null,
      booking: inc.booking
        ? {
            id: inc.booking.id,
            user_id: "",
            room_id: inc.room_id,
            check_in_date: inc.booking.check_in_date,
            check_out_date: inc.booking.check_out_date,
            status: inc.booking.status,
          }
        : null,
      history: sanitizeHistoryForCustomer(historyByIncident.get(inc.id) || [], inc),
    })) as RoomIncident[];
  }

  // Staff (RECEPTIONIST / ADMIN): cần đầy đủ thông tin nghiệp vụ để liên hệ khách & xử lý
  const customerIdsSet = new Set<string>();
  const staffIdsSet = new Set<string>();

  for (const inc of rawIncidents) {
    if (inc.customer_id) customerIdsSet.add(inc.customer_id);
    if (inc.reported_by_user_id) staffIdsSet.add(inc.reported_by_user_id);
    if (inc.assigned_to_user_id) staffIdsSet.add(inc.assigned_to_user_id);
  }
  for (const h of historyRows) {
    if (h.changed_by_user_id) staffIdsSet.add(h.changed_by_user_id);
  }

  const allUserIds = Array.from(
    new Set(Array.from(customerIdsSet).concat(Array.from(staffIdsSet)))
  );
  const usersMap = new Map<string, IncidentUserSummary>();

  if (allUserIds.length > 0) {
    const { data: users } = await supabaseServer
      .from("users")
      .select("id, full_name, email, phone, role")
      .in("id", allUserIds);
    if (Array.isArray(users)) {
      for (const u of users) {
        usersMap.set(u.id, u);
      }
    }
  }

  const pickStaffSummary = (userId?: string | null): IncidentUserSummary | null => {
    if (!userId) return null;
    const u = usersMap.get(userId);
    if (!u) return null;
    return {
      id: u.id,
      full_name: u.full_name,
      role: u.role,
    };
  };

  const pickCustomerSummary = (userId?: string | null): IncidentUserSummary | null => {
    if (!userId) return null;
    const u = usersMap.get(userId);
    if (!u) return null;
    return {
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
    };
  };

  const historyByIncident = new Map<string, IncidentHistoryRecord[]>();
  for (const h of historyRows) {
    const item: IncidentHistoryRecord = {
      ...h,
      is_internal: isHistoryEntryInternal(h.action),
      changed_by: pickStaffSummary(h.changed_by_user_id),
    };
    const list = historyByIncident.get(h.incident_id) || [];
    list.push(item);
    historyByIncident.set(h.incident_id, list);
  }

  return rawIncidents.map((inc) => ({
    ...inc,
    customer: pickCustomerSummary(inc.customer_id),
    reported_by: pickStaffSummary(inc.reported_by_user_id),
    assigned_to: pickStaffSummary(inc.assigned_to_user_id),
    history: historyByIncident.get(inc.id) || [],
  })) as RoomIncident[];
}

export async function getIncidentDetailById(
  id: string,
  viewerRole: string = "RECEPTIONIST"
): Promise<RoomIncident | null> {
  const selectQuery =
    viewerRole === "CUSTOMER" ? CUSTOMER_INCIDENT_SELECT_QUERY : STAFF_INCIDENT_SELECT_QUERY;

  const { data, error } = await supabaseServer
    .from("room_incidents")
    .select(selectQuery)
    .eq("id", id)
    .single();

  if (error || !data) {
    return null;
  }

  const [hydrated] = await hydrateIncidents([data], viewerRole);
  return hydrated || null;
}

export async function getIncidentDetailForUser(
  id: string,
  viewerRole: string,
  viewerUserId: string
): Promise<{ status: "NOT_FOUND" | "FORBIDDEN" | "OK"; data?: RoomIncident }> {
  const selectQuery =
    viewerRole === "CUSTOMER" ? CUSTOMER_INCIDENT_SELECT_QUERY : STAFF_INCIDENT_SELECT_QUERY;

  const { data, error } = await supabaseServer
    .from("room_incidents")
    .select(selectQuery)
    .eq("id", id)
    .single();

  if (error || !data) {
    return { status: "NOT_FOUND" };
  }

  if (viewerRole === "CUSTOMER" && (data as any).customer_id !== viewerUserId) {
    return { status: "FORBIDDEN" };
  }

  const [hydrated] = await hydrateIncidents([data], viewerRole);
  if (!hydrated) {
    return { status: "NOT_FOUND" };
  }

  return { status: "OK", data: hydrated };
}
