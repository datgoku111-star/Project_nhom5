import { NextResponse } from "next/server";
import { supabaseServer as supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import { INCIDENT_HISTORY_ACTIONS, INCIDENT_STATUS } from "@/contains/incident";
import { AddIncidentNoteSchema, UpdateIncidentStatusSchema } from "@/types/incident";
import { isValidStatusTransition } from "@/utils/incident-helper";
import { getIncidentDetailById, getIncidentDetailForUser } from "@/lib/db/incidents";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    if (!["CUSTOMER", "RECEPTIONIST", "ADMIN"].includes(user.role)) {
      return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
    }

    const result = await getIncidentDetailForUser(params.id, user.role, user.sub);
    if (result.status === "NOT_FOUND") {
      return NextResponse.json({ error: "Không tìm thấy sự cố" }, { status: 404 });
    }
    if (result.status === "FORBIDDEN") {
      return NextResponse.json({ error: "Không có quyền xem sự cố của người khác" }, { status: 403 });
    }

    return NextResponse.json({ data: result.data });
  } catch (error) {
    console.error("GET incident by ID error:", error);
    return NextResponse.json({ error: "Lỗi máy chủ khi tải chi tiết sự cố" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    if (!["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json(
        { error: "Chỉ lễ tân hoặc quản trị viên mới có quyền cập nhật sự cố" },
        { status: 403 }
      );
    }

    const id = params.id;
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Payload JSON không hợp lệ" }, { status: 400 });
    }

    // Lấy thông tin sự cố hiện tại
    const { data: currentIncident, error: fetchError } = await supabase
      .from("room_incidents")
      .select("id, status, incident_type, assigned_to_user_id, resolved_at, updated_at")
      .eq("id", id)
      .single();

    if (fetchError || !currentIncident) {
      return NextResponse.json({ error: "Không tìm thấy sự cố" }, { status: 404 });
    }

    const nowIso = new Date().toISOString();

    // Trường hợp chỉ thêm ghi chú xử lý (không đổi trạng thái, không ghi đè detailed_note)
    if (body?.action === "ADD_NOTE" && !body?.new_status && !body?.status) {
      const noteValidation = AddIncidentNoteSchema.safeParse(body);
      if (!noteValidation.success) {
        return NextResponse.json(
          { error: noteValidation.error.issues[0]?.message || "Ghi chú không hợp lệ" },
          { status: 400 }
        );
      }

      const { note, is_internal, expected_status } = noteValidation.data;

      if (expected_status && expected_status !== currentIncident.status) {
        return NextResponse.json(
          {
            error:
              "Trạng thái sự cố đã được nhân viên khác cập nhật trước đó. Vui lòng tải lại dữ liệu mới nhất.",
          },
          { status: 409 }
        );
      }

      if ([INCIDENT_STATUS.CLOSED, INCIDENT_STATUS.CANCELLED].includes(currentIncident.status as any)) {
        return NextResponse.json(
          { error: "Sự cố đã kết thúc, không thể thêm ghi chú xử lý" },
          { status: 400 }
        );
      }

      // Cập nhật có điều kiện theo status hiện tại để tránh race condition khi đóng đơn đồng thời
      const { data: lockedRows, error: lockError } = await supabase
        .from("room_incidents")
        .update({
          assigned_to_user_id: currentIncident.assigned_to_user_id || user.sub,
          updated_at: nowIso,
        })
        .eq("id", id)
        .eq("status", currentIncident.status)
        .select("id");

      if (lockError) {
        return NextResponse.json({ error: lockError.message }, { status: 500 });
      }

      if (!lockedRows || lockedRows.length === 0) {
        return NextResponse.json(
          {
            error:
              "Trạng thái sự cố vừa bị thay đổi bởi thao tác khác. Vui lòng tải lại trước khi thêm ghi chú.",
          },
          { status: 409 }
        );
      }

      const historyAction = is_internal
        ? INCIDENT_HISTORY_ACTIONS.INTERNAL_NOTE
        : INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE;

      const { error: historyError } = await supabase.from("incident_history").insert({
        incident_id: id,
        action: historyAction,
        old_status: currentIncident.status,
        new_status: currentIncident.status,
        note,
        changed_by_user_id: user.sub,
      });

      if (historyError) {
        console.error("Lỗi ghi lịch sử ADD_NOTE:", historyError);
        // Rollback metadata trên room_incidents nếu ghi lịch sử thất bại
        await supabase
          .from("room_incidents")
          .update({
            assigned_to_user_id: currentIncident.assigned_to_user_id,
            updated_at: currentIncident.updated_at,
          })
          .eq("id", id)
          .eq("status", currentIncident.status);

        return NextResponse.json(
          { error: "Không thể lưu ghi chú vào lịch sử xử lý, vui lòng thử lại" },
          { status: 500 }
        );
      }

      const updatedDetail = await getIncidentDetailById(id, user.role);
      return NextResponse.json({ success: true, data: updatedDetail });
    }

    // Trường hợp chuyển trạng thái xử lý
    const statusValidation = UpdateIncidentStatusSchema.safeParse({
      new_status: body?.new_status ?? body?.status,
      note: body?.note,
      is_internal: body?.is_internal,
      expected_status: body?.expected_status,
    });

    if (!statusValidation.success) {
      return NextResponse.json(
        {
          error: statusValidation.error.issues[0]?.message || "Dữ liệu cập nhật trạng thái không hợp lệ",
          details: statusValidation.error.format(),
        },
        { status: 400 }
      );
    }

    const { new_status, note, is_internal, expected_status } = statusValidation.data;
    const oldStatus = currentIncident.status;

    if (expected_status && expected_status !== oldStatus) {
      return NextResponse.json(
        {
          error:
            "Trạng thái sự cố đã được nhân viên khác cập nhật trước đó. Vui lòng tải lại dữ liệu mới nhất.",
        },
        { status: 409 }
      );
    }

    // Kiểm tra workflow chuyển trạng thái hợp lệ
    if (!isValidStatusTransition(currentIncident.incident_type, oldStatus, new_status)) {
      return NextResponse.json(
        { error: `Không thể chuyển trạng thái từ ${oldStatus} sang ${new_status}` },
        { status: 400 }
      );
    }

    const shouldSetResolvedAt =
      new_status === INCIDENT_STATUS.RESOLVED || new_status === INCIDENT_STATUS.CLOSED;
    const nextResolvedAt = shouldSetResolvedAt
      ? currentIncident.resolved_at || nowIso
      : currentIncident.resolved_at;

    // Cập nhật có điều kiện theo trạng thái cũ (optimistic concurrency lock) và không ghi đè detailed_note
    const { data: updatedRows, error: updateError } = await supabase
      .from("room_incidents")
      .update({
        status: new_status,
        assigned_to_user_id: currentIncident.assigned_to_user_id || user.sub,
        resolved_at: nextResolvedAt,
        updated_at: nowIso,
      })
      .eq("id", id)
      .eq("status", oldStatus)
      .select();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!updatedRows || updatedRows.length === 0) {
      return NextResponse.json(
        {
          error:
            "Trạng thái sự cố đã bị thay đổi đồng thời bởi nhân viên khác. Vui lòng tải lại trang.",
        },
        { status: 409 }
      );
    }

    const historyAction = is_internal
      ? INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE
      : INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC;

    const { error: historyError } = await supabase.from("incident_history").insert({
      incident_id: id,
      action: historyAction,
      old_status: oldStatus,
      new_status,
      note,
      changed_by_user_id: user.sub,
    });

    if (historyError) {
      console.error("Lỗi ghi lịch sử STATUS_CHANGE:", historyError);
      // Rollback trạng thái cũ nếu ghi lịch sử thất bại để tránh dữ liệu không nhất quán
      await supabase
        .from("room_incidents")
        .update({
          status: oldStatus,
          assigned_to_user_id: currentIncident.assigned_to_user_id,
          resolved_at: currentIncident.resolved_at,
          updated_at: currentIncident.updated_at,
        })
        .eq("id", id)
        .eq("status", new_status);

      return NextResponse.json(
        { error: "Không thể ghi lịch sử thay đổi trạng thái, đã hoàn tác cập nhật để đảm bảo đồng bộ" },
        { status: 500 }
      );
    }

    const updatedDetail = await getIncidentDetailById(id, user.role);
    return NextResponse.json({ success: true, data: updatedDetail || updatedRows[0] });
  } catch (error: any) {
    console.error("PATCH incident by ID error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
