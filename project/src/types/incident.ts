// src/types/incident.ts

import { z } from 'zod';
import { INCIDENT_TYPES, INCIDENT_SEVERITY, INCIDENT_STATUS } from '@/contains/incident';

const IncidentTypeEnum = z.nativeEnum(INCIDENT_TYPES);
const IncidentSeverityEnum = z.nativeEnum(INCIDENT_SEVERITY);
const IncidentStatusEnum = z.nativeEnum(INCIDENT_STATUS);

// Schema validate khi tạo Incident mới (dùng chung cho Staff và Customer)
export const CreateIncidentSchema = z
  .object({
    booking_id: z.string().uuid('Mã booking không hợp lệ').optional().nullable(),
    room_id: z.string().uuid('Mã phòng không hợp lệ').optional().nullable(),
    customer_id: z.string().uuid().optional().nullable(),
    assigned_to_user_id: z.string().uuid().optional().nullable(),
    incident_type: IncidentTypeEnum,
    severity: IncidentSeverityEnum,
    description: z.string().trim().min(10, 'Mô tả phải có ít nhất 10 ký tự'),
    detailed_note: z.string().trim().optional(),
    estimated_charge: z.number().min(0).default(0),
    is_chargeable: z.boolean().default(false),
    expected_completion_at: z.string().datetime().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.booking_id && !data.room_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['room_id'],
        message: 'Cần cung cấp booking_id hoặc room_id',
      });
    }
  });

// Schema validate khi Customer báo cáo sự cố từ booking
export const CustomerCreateIncidentSchema = z.object({
  booking_id: z.string().uuid('Mã đặt phòng không hợp lệ'),
  room_id: z.string().uuid('Mã phòng không hợp lệ').optional().nullable(),
  incident_type: IncidentTypeEnum,
  severity: IncidentSeverityEnum,
  description: z.string().trim().min(10, 'Mô tả phải có ít nhất 10 ký tự'),
});

// Schema validate khi update Status
export const UpdateIncidentStatusSchema = z.object({
  new_status: IncidentStatusEnum,
  note: z.string().trim().min(5, 'Vui lòng nhập ghi chú xử lý (tối thiểu 5 ký tự)'),
  is_internal: z.boolean().optional().default(true),
  expected_status: IncidentStatusEnum.optional(),
});

// Schema validate khi thêm ghi chú xử lý không đổi trạng thái
export const AddIncidentNoteSchema = z.object({
  action: z.literal('ADD_NOTE'),
  note: z.string().trim().min(5, 'Vui lòng nhập ghi chú xử lý (tối thiểu 5 ký tự)'),
  is_internal: z.boolean().optional().default(true),
  expected_status: IncidentStatusEnum.optional(),
});

// Xuất type để dùng cho Frontend & Backend
export type CreateIncidentInput = z.infer<typeof CreateIncidentSchema>;
export type CustomerCreateIncidentInput = z.infer<typeof CustomerCreateIncidentSchema>;
export type UpdateIncidentStatusInput = z.infer<typeof UpdateIncidentStatusSchema>;
export type IncidentType = keyof typeof INCIDENT_TYPES;
export type IncidentSeverity = keyof typeof INCIDENT_SEVERITY;

export interface IncidentUserSummary {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  role?: string;
}

export interface IncidentHistoryRecord {
  id: string;
  incident_id: string;
  action: string;
  old_status: string | null;
  new_status: string | null;
  note: string | null;
  changed_by_user_id?: string | null;
  created_at: string;
  changed_by?: IncidentUserSummary | null;
  is_internal?: boolean;
}

// Interface mô phỏng cấu trúc trả về từ Database (Supabase)
export interface RoomIncident {
  id: string;
  incident_code: string;
  booking_id: string | null;
  room_id: string;
  customer_id?: string | null;
  reported_by_user_id?: string;
  assigned_to_user_id?: string | null;
  incident_type: IncidentType;
  severity: IncidentSeverity;
  description: string;
  detailed_note?: string | null;
  estimated_charge?: number;
  approved_charge?: number;
  actual_charge?: number;
  is_chargeable?: boolean;
  status: string;
  incident_time: string;
  expected_completion_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  room?: {
    id: string;
    room_number: string;
    floor?: number;
    status?: string;
    room_type?: {
      id?: string;
      name: string;
    } | null;
  } | null;
  booking?: {
    id: string;
    user_id: string;
    room_id: string;
    check_in_date: string;
    check_out_date: string;
    status: string;
    user?: IncidentUserSummary | null;
    guest?: {
      id: string;
      full_name: string;
      email?: string;
      phone?: string;
    } | null;
  } | null;
  customer?: IncidentUserSummary | null;
  reported_by?: IncidentUserSummary | null;
  assigned_to?: IncidentUserSummary | null;
  history?: IncidentHistoryRecord[];
}