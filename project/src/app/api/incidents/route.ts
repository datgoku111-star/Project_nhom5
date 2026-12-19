import { NextResponse } from 'next/server';
import { CreateIncidentSchema, CustomerCreateIncidentSchema } from '@/types/incident';
import { generateIncidentCode } from '@/utils/incident-helper';
import {
  CUSTOMER_REPORTABLE_INCIDENT_TYPES,
  INCIDENT_HISTORY_ACTIONS,
  INCIDENT_STATUS,
} from '@/contains/incident';
import { supabaseServer as supabase } from '@/lib/supabase';
import { getCurrentUser } from '@/lib/auth-server';
import { stripEmptyParentheses } from '@/lib/technical-issue';
import {
  CUSTOMER_INCIDENT_SELECT_QUERY,
  hydrateIncidents,
  STAFF_INCIDENT_SELECT_QUERY,
} from '@/lib/db/incidents';

const VALID_CUSTOMER_BOOKING_STATUSES = ['CONFIRMED', 'CHECKED_IN'];

function isExperienceOrCarBooking(specialRequests?: string | null): boolean {
  if (!specialRequests) return false;
  try {
    const parsed = JSON.parse(specialRequests);
    return Boolean(parsed?.isExperience || parsed?.isCar);
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

    if (!['CUSTOMER', 'RECEPTIONIST', 'ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim();
    const severity = searchParams.get('severity')?.trim();
    const incidentType = searchParams.get('incident_type')?.trim();
    const bookingId = searchParams.get('booking_id')?.trim();
    const search = searchParams.get('search')?.trim().toLowerCase();

    const selectQuery =
      user.role === 'CUSTOMER' ? CUSTOMER_INCIDENT_SELECT_QUERY : STAFF_INCIDENT_SELECT_QUERY;

    let query = supabase
      .from('room_incidents')
      .select(selectQuery)
      .order('created_at', { ascending: false });

    // Customer chỉ được xem các incident của chính mình
    if (user.role === 'CUSTOMER') {
      query = query.eq('customer_id', user.sub);
    }

    if (status && status !== 'ALL') {
      query = query.eq('status', status);
    }
    if (severity && severity !== 'ALL') {
      query = query.eq('severity', severity);
    }
    if (incidentType && incidentType !== 'ALL') {
      query = query.eq('incident_type', incidentType);
    }
    if (bookingId) {
      query = query.eq('booking_id', bookingId);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Lỗi API GET /api/incidents:', error);
      return NextResponse.json({ error: 'Không thể tải danh sách sự cố' }, { status: 500 });
    }

    let incidents = await hydrateIncidents(data || [], user.role);

    if (search) {
      incidents = incidents.filter((inc) => {
        const codeMatch = inc.incident_code?.toLowerCase().includes(search);
        const descMatch = inc.description?.toLowerCase().includes(search);
        const roomMatch = inc.room?.room_number?.toLowerCase().includes(search);
        const bookingMatch = inc.booking_id?.toLowerCase().includes(search);
        const customerName =
          user.role === 'CUSTOMER'
            ? ''
            : inc.customer?.full_name ||
              inc.booking?.guest?.full_name ||
              inc.booking?.user?.full_name ||
              '';
        const customerMatch = customerName.toLowerCase().includes(search);
        return codeMatch || descMatch || roomMatch || bookingMatch || customerMatch;
      });
    }

    return NextResponse.json({ data: incidents });
  } catch (error) {
    console.error('Lỗi API GET /api/incidents:', error);
    return NextResponse.json({ error: 'Đã có lỗi bất ngờ xảy ra' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

    if (!['CUSTOMER', 'RECEPTIONIST', 'ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Không có quyền tạo báo cáo sự cố' }, { status: 403 });
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Payload JSON không hợp lệ' }, { status: 400 });
    }

    const currentUserId = user.sub;
    const incidentCode = generateIncidentCode();

    if (user.role === 'CUSTOMER') {
      // Ngăn giả mạo customer_id hoặc reported_by_user_id từ frontend
      if (body?.customer_id && body.customer_id !== currentUserId) {
        return NextResponse.json({ error: 'Không được phép báo cáo thay tài khoản khác' }, { status: 403 });
      }
      if (body?.reported_by_user_id && body.reported_by_user_id !== currentUserId) {
        return NextResponse.json({ error: 'Thông tin người báo cáo không hợp lệ' }, { status: 403 });
      }

      const validatedCustomer = CustomerCreateIncidentSchema.safeParse(body);
      if (!validatedCustomer.success) {
        return NextResponse.json(
          { error: 'Dữ liệu không hợp lệ', details: validatedCustomer.error.format() },
          { status: 400 }
        );
      }

      const data = validatedCustomer.data;

      if (!(CUSTOMER_REPORTABLE_INCIDENT_TYPES as readonly string[]).includes(data.incident_type)) {
        return NextResponse.json(
          { error: 'Loại sự cố này không thuộc quy trình báo cáo sự cố phòng' },
          { status: 400 }
        );
      }

      // Kiểm tra booking hợp lệ và thuộc về customer đang đăng nhập
      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .select('id, user_id, room_id, status, special_requests')
        .eq('id', data.booking_id)
        .single();

      if (bookingError || !booking) {
        return NextResponse.json({ error: 'Không tìm thấy đơn đặt phòng' }, { status: 404 });
      }

      if (booking.user_id !== currentUserId) {
        return NextResponse.json(
          { error: 'Bạn không có quyền báo cáo sự cố cho đơn đặt phòng của người khác' },
          { status: 403 }
        );
      }

      if (isExperienceOrCarBooking(booking.special_requests) || !booking.room_id) {
        return NextResponse.json(
          { error: 'Đơn đặt này không phải là đặt phòng lưu trú hợp lệ để báo cáo sự cố phòng' },
          { status: 400 }
        );
      }

      if (!VALID_CUSTOMER_BOOKING_STATUSES.includes(booking.status)) {
        return NextResponse.json(
          {
            error: `Không thể báo cáo sự cố cho đơn đặt phòng ở trạng thái ${booking.status}. Chỉ hỗ trợ đơn đã xác nhận hoặc đang lưu trú.`,
          },
          { status: 400 }
        );
      }

      if (data.room_id && data.room_id !== booking.room_id) {
        return NextResponse.json(
          { error: 'Phòng được chọn không khớp với phòng của đơn đặt phòng này' },
          { status: 400 }
        );
      }

      const { data: newIncident, error: incidentError } = await supabase
        .from('room_incidents')
        .insert({
          incident_code: incidentCode,
          booking_id: booking.id,
          room_id: booking.room_id,
          customer_id: currentUserId,
          reported_by_user_id: currentUserId,
          assigned_to_user_id: null,
          incident_type: data.incident_type,
          severity: data.severity,
          description: stripEmptyParentheses(data.description),
          detailed_note: null,
          estimated_charge: 0,
          approved_charge: 0,
          actual_charge: 0,
          is_chargeable: false,
          status: INCIDENT_STATUS.REPORTED,
        })
        .select('id, incident_code, status, booking_id, room_id, created_at')
        .single();

      if (incidentError || !newIncident) {
        console.error('Lỗi tạo sự cố:', incidentError);
        return NextResponse.json({ error: 'Lỗi server khi tạo sự cố' }, { status: 500 });
      }

      const { error: historyError } = await supabase.from('incident_history').insert({
        incident_id: newIncident.id,
        action: INCIDENT_HISTORY_ACTIONS.CREATED,
        old_status: null,
        new_status: INCIDENT_STATUS.REPORTED,
        note: 'Khách hàng gửi báo cáo sự cố phòng',
        changed_by_user_id: currentUserId,
      });

      if (historyError) {
        console.error('Lỗi ghi lịch sử tạo sự cố:', historyError);
        await supabase.from('room_incidents').delete().eq('id', newIncident.id);
        return NextResponse.json(
          { error: 'Không thể ghi lịch sử khởi tạo sự cố, vui lòng thử lại' },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          message: 'Gửi báo cáo sự cố phòng thành công',
          data: newIncident,
        },
        { status: 201 }
      );
    }

    // ADMIN / RECEPTIONIST tạo sự cố thủ công
    const validatedStaff = CreateIncidentSchema.safeParse(body);
    if (!validatedStaff.success) {
      return NextResponse.json(
        { error: 'Dữ liệu không hợp lệ', details: validatedStaff.error.format() },
        { status: 400 }
      );
    }

    const data = validatedStaff.data;
    let resolvedRoomId = data.room_id || null;
    let resolvedCustomerId = data.customer_id || null;

    if (data.booking_id) {
      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .select('id, user_id, room_id, special_requests')
        .eq('id', data.booking_id)
        .single();

      if (bookingError || !booking) {
        return NextResponse.json({ error: 'Không tìm thấy đơn đặt phòng' }, { status: 404 });
      }

      if (isExperienceOrCarBooking(booking.special_requests) || !booking.room_id) {
        return NextResponse.json(
          { error: 'Đơn đặt này không phải là đặt phòng lưu trú hợp lệ' },
          { status: 400 }
        );
      }

      if (resolvedRoomId && resolvedRoomId !== booking.room_id) {
        return NextResponse.json(
          { error: 'Phòng được chọn không thuộc đơn đặt phòng này' },
          { status: 400 }
        );
      }

      resolvedRoomId = resolvedRoomId || booking.room_id;
      resolvedCustomerId = resolvedCustomerId || booking.user_id;
    }

    if (!resolvedRoomId) {
      return NextResponse.json({ error: 'Thiếu thông tin phòng (room_id)' }, { status: 400 });
    }

    const { data: newIncident, error: incidentError } = await supabase
      .from('room_incidents')
      .insert({
        incident_code: incidentCode,
        booking_id: data.booking_id || null,
        room_id: resolvedRoomId,
        customer_id: resolvedCustomerId,
        reported_by_user_id: currentUserId,
        assigned_to_user_id: data.assigned_to_user_id || null,
        incident_type: data.incident_type,
        severity: data.severity,
        description: stripEmptyParentheses(data.description),
        detailed_note: data.detailed_note ? stripEmptyParentheses(data.detailed_note) : null,
        estimated_charge: data.estimated_charge,
        is_chargeable: data.is_chargeable,
        expected_completion_at: data.expected_completion_at,
        status: INCIDENT_STATUS.REPORTED,
      })
      .select('id, incident_code, status, booking_id, room_id, created_at')
      .single();

    if (incidentError || !newIncident) {
      console.error('Lỗi tạo sự cố:', incidentError);
      return NextResponse.json({ error: 'Lỗi server khi tạo sự cố' }, { status: 500 });
    }

    const { error: historyError } = await supabase.from('incident_history').insert({
      incident_id: newIncident.id,
      action: INCIDENT_HISTORY_ACTIONS.CREATED,
      old_status: null,
      new_status: INCIDENT_STATUS.REPORTED,
      note: data.detailed_note || 'Nhân viên khởi tạo báo cáo sự cố',
      changed_by_user_id: currentUserId,
    });

    if (historyError) {
      console.error('Lỗi ghi lịch sử tạo sự cố (staff):', historyError);
      await supabase.from('room_incidents').delete().eq('id', newIncident.id);
      return NextResponse.json(
        { error: 'Không thể ghi lịch sử khởi tạo sự cố, vui lòng thử lại' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: 'Tạo sự cố thành công', data: newIncident },
      { status: 201 }
    );
  } catch (error) {
    console.error('Lỗi API POST /api/incidents:', error);
    return NextResponse.json({ error: 'Đã có lỗi bất ngờ xảy ra' }, { status: 500 });
  }
}
