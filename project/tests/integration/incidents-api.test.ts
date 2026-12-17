import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as listIncidents, POST as createIncident } from "@/app/api/incidents/route";
import { GET as getIncidentById, PATCH as updateIncidentById } from "@/app/api/incidents/[id]/route";
import { middleware } from "@/middleware";
import { getCurrentUser } from "@/lib/auth-server";
import { signToken } from "@/lib/auth";
import { NextRequest } from "next/server";

const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_BOOKING_ID = "22222222-2222-4222-8222-222222222222";
const ROOM_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_ROOM_ID = "44444444-4444-4444-8444-444444444444";
const CUSTOMER_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_CUSTOMER_ID = "66666666-6666-4666-8666-666666666666";
const RECEPTIONIST_ID = "77777777-7777-4777-8777-777777777777";
const INCIDENT_ID = "88888888-8888-4888-8888-888888888888";

const mockState = {
  bookings: new Map<string, any>(),
  incidents: new Map<string, any>(),
  history: [] as any[],
  users: new Map<string, any>(),
  rooms: new Map<string, any>(),
  lastInsertPayload: null as any,
  failHistoryInsert: false,
};

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/supabase", () => {
  const createBuilder = (table: string) => {
    const filters: Array<{ type: string; col: string; val: any }> = [];
    let pendingInsert: any = null;
    let pendingUpdate: any = null;
    let pendingDelete = false;

    const executeQuery = () => {
      if (table === "bookings") {
        let rows = Array.from(mockState.bookings.values());
        for (const f of filters) {
          if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
        }
        return { rows, error: null };
      }

      if (table === "room_incidents") {
        if (pendingInsert) {
          const inserted = {
            id: INCIDENT_ID,
            created_at: "2026-12-16T05:00:00.000Z",
            updated_at: "2026-12-16T05:00:00.000Z",
            resolved_at: null,
            approved_charge: 0,
            actual_charge: 0,
            ...pendingInsert,
          };
          mockState.lastInsertPayload = inserted;
          mockState.incidents.set(inserted.id, inserted);
          return { rows: [inserted], error: null };
        }

        if (pendingDelete) {
          let rows = Array.from(mockState.incidents.values());
          for (const f of filters) {
            if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
          }
          for (const r of rows) {
            mockState.incidents.delete(r.id);
          }
          return { rows, error: null };
        }

        if (pendingUpdate) {
          let rows = Array.from(mockState.incidents.values());
          for (const f of filters) {
            if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
          }
          const updatedRows = rows.map((r) => {
            const next = { ...r, ...pendingUpdate };
            mockState.incidents.set(r.id, next);
            return next;
          });
          return { rows: updatedRows, error: null };
        }

        let rows = Array.from(mockState.incidents.values());
        for (const f of filters) {
          if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
        }
        return {
          rows: rows.map((inc) => ({
            ...inc,
            room: mockState.rooms.get(inc.room_id) || null,
            booking: inc.booking_id ? mockState.bookings.get(inc.booking_id) || null : null,
          })),
          error: null,
        };
      }

      if (table === "incident_history") {
        if (pendingInsert) {
          if (mockState.failHistoryInsert) {
            return { rows: [], error: { message: "Simulated history insert failure" } };
          }
          const rec = {
            id: `hist-${mockState.history.length + 1}`,
            created_at: "2026-12-16T05:01:00.000Z",
            ...pendingInsert,
          };
          mockState.history.push(rec);
          return { rows: [rec], error: null };
        }

        let rows = [...mockState.history];
        for (const f of filters) {
          if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
          if (f.type === "in") rows = rows.filter((r) => f.val.includes(r[f.col]));
        }
        return { rows, error: null };
      }

      if (table === "users") {
        let rows = Array.from(mockState.users.values());
        for (const f of filters) {
          if (f.type === "eq") rows = rows.filter((r) => r[f.col] === f.val);
          if (f.type === "in") rows = rows.filter((r) => f.val.includes(r[f.col]));
        }
        return { rows, error: null };
      }

      return { rows: [], error: null };
    };

    const builder: any = {
      select: vi.fn().mockImplementation(() => builder),
      insert: vi.fn().mockImplementation((payload: any) => {
        pendingInsert = payload;
        return builder;
      }),
      update: vi.fn().mockImplementation((payload: any) => {
        pendingUpdate = payload;
        return builder;
      }),
      delete: vi.fn().mockImplementation(() => {
        pendingDelete = true;
        return builder;
      }),
      eq: vi.fn().mockImplementation((col: string, val: any) => {
        filters.push({ type: "eq", col, val });
        return builder;
      }),
      in: vi.fn().mockImplementation((col: string, val: any[]) => {
        filters.push({ type: "in", col, val });
        return builder;
      }),
      order: vi.fn().mockImplementation(() => builder),
      single: vi.fn().mockImplementation(async () => {
        const { rows, error } = executeQuery();
        if (error) {
          return { data: null, error };
        }
        if (rows.length === 0) {
          return { data: null, error: { message: "Not found" } };
        }
        return { data: rows[0], error: null };
      }),
      then: (resolve: any, reject: any) => {
        try {
          const { rows, error } = executeQuery();
          return Promise.resolve({ data: rows, error }).then(resolve, reject);
        } catch (err) {
          return Promise.reject(err).then(resolve, reject);
        }
      },
    };

    return builder;
  };

  return {
    supabaseServer: {
      from: vi.fn((table: string) => createBuilder(table)),
    },
  };
});

describe("Room Incidents API & Authorization Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.bookings.clear();
    mockState.incidents.clear();
    mockState.history = [];
    mockState.users.clear();
    mockState.rooms.clear();
    mockState.lastInsertPayload = null;
    mockState.failHistoryInsert = false;

    mockState.users.set(CUSTOMER_ID, {
      id: CUSTOMER_ID,
      full_name: "Nguyen Van A",
      email: "customera@example.com",
      phone: "0901234567",
      role: "CUSTOMER",
    });
    mockState.users.set(OTHER_CUSTOMER_ID, {
      id: OTHER_CUSTOMER_ID,
      full_name: "Tran Thi B",
      email: "customerb@example.com",
      phone: "0907654321",
      role: "CUSTOMER",
    });
    mockState.users.set(RECEPTIONIST_ID, {
      id: RECEPTIONIST_ID,
      full_name: "Le Tan 1",
      email: "reception@example.com",
      phone: "0909999999",
      role: "RECEPTIONIST",
    });

    mockState.rooms.set(ROOM_ID, {
      id: ROOM_ID,
      room_number: "101",
      floor: 1,
      status: "IN_USE",
      room_type: { id: "rt-1", name: "Deluxe" },
    });

    mockState.bookings.set(BOOKING_ID, {
      id: BOOKING_ID,
      user_id: CUSTOMER_ID,
      room_id: ROOM_ID,
      check_in_date: "2026-12-16",
      check_out_date: "2026-12-18",
      status: "CHECKED_IN",
      special_requests: null,
    });

    mockState.bookings.set(OTHER_BOOKING_ID, {
      id: OTHER_BOOKING_ID,
      user_id: OTHER_CUSTOMER_ID,
      room_id: OTHER_ROOM_ID,
      check_in_date: "2026-12-16",
      check_out_date: "2026-12-18",
      status: "CONFIRMED",
      special_requests: null,
    });
  });

  it("TC1: Customer with valid booking can submit room incident and history is recorded", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const req = new Request("http://localhost/api/incidents", {
      method: "POST",
      body: JSON.stringify({
        booking_id: BOOKING_ID,
        incident_type: "MAINTENANCE",
        severity: "HIGH",
        description: "Điều hòa trong phòng không làm lạnh và có tiếng kêu to.",
      }),
    });

    const res = await createIncident(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.data.incident_code).toMatch(/^INC-\d{8}-[A-Z0-9]{4}$/);
    expect(json.data.status).toBe("REPORTED");
    expect(mockState.lastInsertPayload.room_id).toBe(ROOM_ID);
    expect(mockState.lastInsertPayload.customer_id).toBe(CUSTOMER_ID);
    expect(mockState.lastInsertPayload.reported_by_user_id).toBe(CUSTOMER_ID);
    expect(mockState.lastInsertPayload.is_chargeable).toBe(false);
    expect(mockState.lastInsertPayload.estimated_charge).toBe(0);
    expect(mockState.history).toHaveLength(1);
    expect(mockState.history[0].action).toBe("CREATED");
    expect(mockState.history[0].new_status).toBe("REPORTED");
  });

  it("TC2: Unauthenticated user cannot submit or view incidents", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const postRes = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: BOOKING_ID,
          incident_type: "MAINTENANCE",
          severity: "LOW",
          description: "Đèn phòng tắm bị nhấp nháy liên tục.",
        }),
      })
    );
    expect(postRes.status).toBe(401);

    const getRes = await listIncidents(new Request("http://localhost/api/incidents"));
    expect(getRes.status).toBe(401);
  });

  it("TC3: Customer without valid booking (missing/non-existent/cancelled) cannot submit incident", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    // Missing booking_id
    const resMissing = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          room_id: ROOM_ID,
          incident_type: "MAINTENANCE",
          severity: "LOW",
          description: "Không có booking nhưng cố gửi báo cáo sự cố.",
        }),
      })
    );
    expect(resMissing.status).toBe(400);

    // Cancelled booking
    const cancelledId = "99999999-9999-4999-8999-999999999999";
    mockState.bookings.set(cancelledId, {
      id: cancelledId,
      user_id: CUSTOMER_ID,
      room_id: ROOM_ID,
      status: "CANCELLED",
      special_requests: null,
    });

    const resCancelled = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: cancelledId,
          incident_type: "MAINTENANCE",
          severity: "LOW",
          description: "Cố tình báo cáo bằng booking đã bị hủy.",
        }),
      })
    );
    expect(resCancelled.status).toBe(400);
  });

  it("TC4: Customer using another customer's booking must be rejected with 403", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const res = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: OTHER_BOOKING_ID,
          incident_type: "DAMAGE",
          severity: "MEDIUM",
          description: "Cố tình dùng mã booking của người khác để báo cáo.",
        }),
      })
    );
    expect(res.status).toBe(403);
  });

  it("TC5: Customer tampering with room_id not belonging to booking must be rejected with 400", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const res = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: BOOKING_ID,
          room_id: OTHER_ROOM_ID,
          incident_type: "MAINTENANCE",
          severity: "HIGH",
          description: "Thử thay đổi room_id sang phòng khác không thuộc booking.",
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("TC6: Customer cannot view another customer's incidents (list or detail)", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-ABCD",
      booking_id: OTHER_BOOKING_ID,
      room_id: OTHER_ROOM_ID,
      customer_id: OTHER_CUSTOMER_ID,
      reported_by_user_id: OTHER_CUSTOMER_ID,
      assigned_to_user_id: null,
      incident_type: "COMPLAINT",
      severity: "MEDIUM",
      description: "Sự cố của khách B",
      status: "REPORTED",
      created_at: "2026-12-16T05:00:00.000Z",
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const listRes = await listIncidents(new Request("http://localhost/api/incidents"));
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data).toHaveLength(0);

    const detailRes = await getIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`),
      { params: { id: INCIDENT_ID } }
    );
    expect(detailRes.status).toBe(403);
  });

  it("TC7, TC8, TC9: Receptionist can list, filter, update status with valid workflow and record history", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-WXYZ",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: null,
      incident_type: "MAINTENANCE",
      severity: "HIGH",
      description: "Vòi sen phòng tắm bị rò rỉ nước.",
      detailed_note: null,
      status: "REPORTED",
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
      resolved_at: null,
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    // TC7: List and filter
    const listRes = await listIncidents(
      new Request("http://localhost/api/incidents?status=REPORTED&severity=HIGH")
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data).toHaveLength(1);
    expect(listJson.data[0].incident_code).toBe("INC-20261216-WXYZ");
    expect(listJson.data[0].room.room_number).toBe("101");

    // Reject invalid direct jump REPORTED -> RESOLVED
    const invalidRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "RESOLVED",
          note: "Nhảy cóc trạng thái không hợp lệ",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(invalidRes.status).toBe(400);

    // TC8 & TC9: Valid transition REPORTED -> UNDER_REVIEW with note
    const reviewRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "UNDER_REVIEW",
          note: "Lễ tân đã tiếp nhận và cử kỹ thuật lên kiểm tra.",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(reviewRes.status).toBe(200);
    const reviewJson = await reviewRes.json();
    expect(reviewJson.data.status).toBe("UNDER_REVIEW");
    expect(reviewJson.data.assigned_to_user_id).toBe(RECEPTIONIST_ID);
    expect(mockState.history).toHaveLength(1);
    expect(mockState.history[0]).toMatchObject({
      incident_id: INCIDENT_ID,
      action: "STATUS_CHANGE",
      old_status: "REPORTED",
      new_status: "UNDER_REVIEW",
      note: "Lễ tân đã tiếp nhận và cử kỹ thuật lên kiểm tra.",
      changed_by_user_id: RECEPTIONIST_ID,
    });

    // Transition UNDER_REVIEW -> RESOLVED -> CLOSED
    const resolvedRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "RESOLVED",
          note: "Đã thay gioăng cao su vòi sen, hết rò rỉ.",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(resolvedRes.status).toBe(200);
    expect((await resolvedRes.json()).data.status).toBe("RESOLVED");

    const closedRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "CLOSED",
          note: "Khách đã xác nhận hài lòng, đóng sự cố.",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(closedRes.status).toBe(200);
    expect((await closedRes.json()).data.status).toBe("CLOSED");
    expect(mockState.history).toHaveLength(3);
  });

  it("TC10: Customer cannot update incident status", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-CUST",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      incident_type: "MAINTENANCE",
      severity: "LOW",
      description: "Bóng đèn bàn bị cháy.",
      status: "REPORTED",
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const res = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "UNDER_REVIEW",
          note: "Customer cố tình tự đổi trạng thái",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(res.status).toBe(403);
  });

  it("TC11: Unauthorized roles cannot access /dashboard/receptionist/incidents via middleware", async () => {
    const customerToken = await signToken({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const customerReq = new NextRequest("http://localhost/dashboard/receptionist/incidents", {
      headers: {
        cookie: `auth_token=${customerToken}`,
      },
    });
    const customerRes = await middleware(customerReq);
    expect(customerRes.status).toBe(307);
    expect(customerRes.headers.get("location")).toContain("/dashboard");

    const receptionistToken = await signToken({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });
    const receptionistReq = new NextRequest("http://localhost/dashboard/receptionist/incidents", {
      headers: {
        cookie: `auth_token=${receptionistToken}`,
      },
    });
    const receptionistRes = await middleware(receptionistReq);
    expect(receptionistRes.status).toBe(200);
  });

  it("TC12: Customer response hides internal notes, legacy NOTE_ADDED, detailed_note, and staff PII while keeping public replies", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-PRIV",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: RECEPTIONIST_ID,
      incident_type: "MAINTENANCE",
      severity: "MEDIUM",
      description: "Ổ cắm điện gần bàn làm việc bị lỏng.",
      detailed_note: "Ghi chú nội bộ ban đầu không được lộ cho khách",
      status: "REPORTED",
      incident_time: "2026-12-16T05:00:00.000Z",
      expected_completion_at: null,
      resolved_at: null,
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
    });

    mockState.history.push(
      {
        id: "hist-created",
        incident_id: INCIDENT_ID,
        action: "CREATED",
        old_status: null,
        new_status: "REPORTED",
        note: "Khách hàng gửi báo cáo sự cố phòng",
        changed_by_user_id: CUSTOMER_ID,
        created_at: "2026-12-16T05:00:00.000Z",
      },
      {
        id: "hist-legacy-internal",
        incident_id: INCIDENT_ID,
        action: "NOTE_ADDED",
        old_status: "REPORTED",
        new_status: "REPORTED",
        note: "Ghi chú nội bộ cũ: khách hay phàn nàn",
        changed_by_user_id: RECEPTIONIST_ID,
        created_at: "2026-12-16T05:02:00.000Z",
      }
    );

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    // Receptionist adds internal note (default) + public status change
    const internalNoteRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "ADD_NOTE",
          note: "Nội bộ: kỹ thuật viên đang bận ở tầng 5.",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(internalNoteRes.status).toBe(200);

    const publicStatusRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "UNDER_REVIEW",
          note: "Lễ tân đã tiếp nhận và kỹ thuật viên sẽ lên hỗ trợ trong 15 phút.",
          is_internal: false,
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(publicStatusRes.status).toBe(200);

    // Receptionist still sees full history & customer contact
    const staffDetailRes = await getIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`),
      { params: { id: INCIDENT_ID } }
    );
    expect(staffDetailRes.status).toBe(200);
    const staffData = (await staffDetailRes.json()).data;
    expect(staffData.history).toHaveLength(4);
    expect(staffData.customer.email).toBe("customera@example.com");
    expect(staffData.assigned_to.full_name).toBe("Le Tan 1");
    expect(staffData.assigned_to.email).toBeUndefined();

    // Customer views detail & list: internal notes and staff PII must NOT leak
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const custDetailRes = await getIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`),
      { params: { id: INCIDENT_ID } }
    );
    expect(custDetailRes.status).toBe(200);
    const custData = (await custDetailRes.json()).data;

    expect(custData.detailed_note).toBeUndefined();
    expect(custData.assigned_to).toBeUndefined();
    expect(custData.reported_by).toBeUndefined();
    expect(custData.customer).toBeUndefined();
    expect(custData.customer_id).toBeUndefined();
    expect(custData.history).toHaveLength(2); // CREATED + STATUS_CHANGE_PUBLIC only
    expect(custData.history.some((h: any) => String(h.note || "").includes("Nội bộ"))).toBe(false);
    expect(custData.history.some((h: any) => String(h.note || "").includes("nội bộ cũ"))).toBe(false);
    expect(custData.history[1].note).toBe(
      "Lễ tân đã tiếp nhận và kỹ thuật viên sẽ lên hỗ trợ trong 15 phút."
    );
    expect(custData.history[1].changed_by).toBeUndefined();
    expect(custData.history[1].changed_by_user_id).toBeUndefined();
  });

  it("TC13: ADD_NOTE and STATUS_CHANGE preserve initial detailed_note and append separate history records", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-NOTE",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: null,
      incident_type: "DAMAGE",
      severity: "MEDIUM",
      description: "Chân bàn gỗ bị lung lay.",
      detailed_note: "Ghi chú kiểm tra phòng ban đầu",
      status: "REPORTED",
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
      resolved_at: null,
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "ADD_NOTE", note: "Ghi chú xử lý bước 1" }),
      }),
      { params: { id: INCIDENT_ID } }
    );

    await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ new_status: "UNDER_REVIEW", note: "Ghi chú chuyển trạng thái" }),
      }),
      { params: { id: INCIDENT_ID } }
    );

    const stored = mockState.incidents.get(INCIDENT_ID);
    expect(stored.detailed_note).toBe("Ghi chú kiểm tra phòng ban đầu");
    expect(mockState.history).toHaveLength(2);
    expect(mockState.history[0].note).toBe("Ghi chú xử lý bước 1");
    expect(mockState.history[1].note).toBe("Ghi chú chuyển trạng thái");
  });

  it("TC14: History insert failure rolls back room_incidents change and returns 500", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-ROLL",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: null,
      incident_type: "MAINTENANCE",
      severity: "HIGH",
      description: "Quạt thông gió phòng tắm không chạy.",
      status: "REPORTED",
      resolved_at: null,
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    mockState.failHistoryInsert = true;

    const patchRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "UNDER_REVIEW",
          note: "Thử chuyển trạng thái khi ghi lịch sử lỗi",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(patchRes.status).toBe(500);
    expect(mockState.incidents.get(INCIDENT_ID).status).toBe("REPORTED");

    // Also test POST rollback on history insert failure
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });
    mockState.incidents.clear();

    const postRes = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: BOOKING_ID,
          incident_type: "MAINTENANCE",
          severity: "LOW",
          description: "Thử tạo sự cố khi ghi lịch sử bị lỗi.",
        }),
      })
    );
    expect(postRes.status).toBe(500);
    expect(mockState.incidents.size).toBe(0);
  });

  it("TC15: Stale expected_status returns 409 Conflict to prevent concurrent overwrite", async () => {
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-CONC",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: RECEPTIONIST_ID,
      incident_type: "MAINTENANCE",
      severity: "MEDIUM",
      description: "TV không lên hình.",
      status: "UNDER_REVIEW",
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    const staleRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "CANCELLED",
          expected_status: "REPORTED",
          note: "Nhân viên khác vừa chuyển sang UNDER_REVIEW trước đó",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(staleRes.status).toBe(409);
    expect(mockState.incidents.get(INCIDENT_ID).status).toBe("UNDER_REVIEW");
    expect(mockState.history).toHaveLength(0);
  });

  it("TC16: Rejects Experience bookings, keeps resolved_at null on CANCELLED, and blocks ADD_NOTE on closed/cancelled incidents", async () => {
    const expBookingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    mockState.bookings.set(expBookingId, {
      id: expBookingId,
      user_id: CUSTOMER_ID,
      room_id: ROOM_ID,
      status: "CONFIRMED",
      special_requests: JSON.stringify({ isExperience: true, title: "Sapa Trek" }),
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: CUSTOMER_ID,
      email: "customera@example.com",
      role: "CUSTOMER",
      name: "Nguyen Van A",
    });

    const expRes = await createIncident(
      new Request("http://localhost/api/incidents", {
        method: "POST",
        body: JSON.stringify({
          booking_id: expBookingId,
          incident_type: "MAINTENANCE",
          severity: "LOW",
          description: "Cố gắng báo cáo sự cố phòng trên booking trải nghiệm.",
        }),
      })
    );
    expect(expRes.status).toBe(400);

    // Receptionist cancels incident -> resolved_at must remain null & subsequent ADD_NOTE blocked
    mockState.incidents.set(INCIDENT_ID, {
      id: INCIDENT_ID,
      incident_code: "INC-20261216-CANC",
      booking_id: BOOKING_ID,
      room_id: ROOM_ID,
      customer_id: CUSTOMER_ID,
      reported_by_user_id: CUSTOMER_ID,
      assigned_to_user_id: null,
      incident_type: "OTHER",
      severity: "LOW",
      description: "Khách báo nhầm phòng.",
      status: "REPORTED",
      resolved_at: null,
      created_at: "2026-12-16T05:00:00.000Z",
      updated_at: "2026-12-16T05:00:00.000Z",
    });

    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: RECEPTIONIST_ID,
      email: "reception@example.com",
      role: "RECEPTIONIST",
      name: "Le Tan 1",
    });

    const cancelRes = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          new_status: "CANCELLED",
          note: "Hủy đơn theo yêu cầu xác nhận của khách.",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(cancelRes.status).toBe(200);
    const cancelledData = (await cancelRes.json()).data;
    expect(cancelledData.status).toBe("CANCELLED");
    expect(cancelledData.resolved_at).toBeNull();

    const addNoteAfterCancel = await updateIncidentById(
      new Request(`http://localhost/api/incidents/${INCIDENT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "ADD_NOTE",
          note: "Cố tình thêm ghi chú sau khi đã hủy",
        }),
      }),
      { params: { id: INCIDENT_ID } }
    );
    expect(addNoteAfterCancel.status).toBe(400);
  });
});
