// src/utils/incident-helper.ts

import {
  INCIDENT_WORKFLOW,
  FOUND_ITEM_WORKFLOW,
  GUEST_LOST_ITEM_WORKFLOW,
  INCIDENT_TYPES,
  INCIDENT_TYPE_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
} from '@/contains/incident';

/**
 * Tạo mã sự cố tự động (VD: INC-20231201-1A2B)
 */
export function generateIncidentCode(): string {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
  
  return `INC-${yyyy}${mm}${dd}-${randomStr}`;
}

/**
 * Lấy danh sách trạng thái tiếp theo hợp lệ theo workflow
 */
export function getAllowedNextStatuses(
  incidentType: string,
  currentStatus: string
): string[] {
  if (incidentType === INCIDENT_TYPES.FOUND_ITEM) {
    return FOUND_ITEM_WORKFLOW[currentStatus] || [];
  }
  if (incidentType === INCIDENT_TYPES.GUEST_LOST_ITEM) {
    return GUEST_LOST_ITEM_WORKFLOW[currentStatus] || [];
  }
  return INCIDENT_WORKFLOW[currentStatus] || [];
}

/**
 * Kiểm tra xem việc chuyển trạng thái có hợp lệ theo workflow không
 */
export function isValidStatusTransition(
  incidentType: string,
  currentStatus: string,
  newStatus: string
): boolean {
  const allowedNextStatuses = getAllowedNextStatuses(incidentType, currentStatus);
  return allowedNextStatuses.includes(newStatus);
}

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

export function getIncidentTypeLabel(type: string, t?: TranslateFn): string {
  if (t) {
    const key = `adminIncidentType${type}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
  }
  return INCIDENT_TYPE_LABELS[type] || type;
}

export function getIncidentSeverityLabel(severity: string, t?: TranslateFn): string {
  if (t) {
    const key = `adminIncidentSeverity${severity}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
  }
  return INCIDENT_SEVERITY_LABELS[severity] || severity;
}

export function getIncidentStatusLabel(status: string, t?: TranslateFn): string {
  if (t) {
    const key = `adminIncidentStatus${status}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
  }
  return INCIDENT_STATUS_LABELS[status] || status;
}

export function getIncidentSeverityBadgeClass(severity: string): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800';
    case 'HIGH':
      return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800';
    case 'MEDIUM':
      return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700';
  }
}

export function getIncidentStatusBadgeClass(status: string): string {
  switch (status) {
    case 'REPORTED':
      return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800';
    case 'UNDER_REVIEW':
      return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    case 'CUSTOMER_NOTIFIED':
      return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800';
    case 'APPROVED_CHARGE':
    case 'ADDED_TO_INVOICE':
      return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800';
    case 'RESOLVED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'CLOSED':
      return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800';
    case 'CANCELLED':
      return 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700';
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300';
  }
}