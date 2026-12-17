import { describe, it, expect } from "vitest";
import {
  generateIncidentCode,
  isValidStatusTransition,
  getAllowedNextStatuses,
  getIncidentStatusLabel,
  getIncidentSeverityLabel,
  getIncidentTypeLabel,
} from "@/utils/incident-helper";
import { isHistoryEntryInternal } from "@/lib/db/incidents";
import {
  INCIDENT_HISTORY_ACTIONS,
  INCIDENT_STATUS,
  INCIDENT_TYPES,
  LOST_FOUND_STATUS,
} from "@/contains/incident";

describe("Incident Helpers Unit Tests", () => {
  it("should generate incident code matching INC-YYYYMMDD-XXXX format", () => {
    const code = generateIncidentCode();
    expect(code).toMatch(/^INC-\d{8}-[A-Z0-9]{4}$/);
  });

  it("should allow valid forward transitions for room incidents", () => {
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.REPORTED,
        INCIDENT_STATUS.UNDER_REVIEW
      )
    ).toBe(true);

    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.UNDER_REVIEW,
        INCIDENT_STATUS.CUSTOMER_NOTIFIED
      )
    ).toBe(true);

    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.UNDER_REVIEW,
        INCIDENT_STATUS.RESOLVED
      )
    ).toBe(true);

    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.DAMAGE,
        INCIDENT_STATUS.RESOLVED,
        INCIDENT_STATUS.CLOSED
      )
    ).toBe(true);
  });

  it("should reject backward or arbitrary transitions for room incidents", () => {
    // Skip UNDER_REVIEW directly to RESOLVED
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.REPORTED,
        INCIDENT_STATUS.RESOLVED
      )
    ).toBe(false);

    // Backward transition
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.RESOLVED,
        INCIDENT_STATUS.UNDER_REVIEW
      )
    ).toBe(false);

    // Transition from terminal CLOSED
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.CLOSED,
        INCIDENT_STATUS.RESOLVED
      )
    ).toBe(false);

    // Same status transition
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.MAINTENANCE,
        INCIDENT_STATUS.UNDER_REVIEW,
        INCIDENT_STATUS.UNDER_REVIEW
      )
    ).toBe(false);
  });

  it("should keep Lost & Found workflows separated and working", () => {
    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.FOUND_ITEM,
        LOST_FOUND_STATUS.FOUND,
        LOST_FOUND_STATUS.STORED
      )
    ).toBe(true);

    expect(
      isValidStatusTransition(
        INCIDENT_TYPES.GUEST_LOST_ITEM,
        LOST_FOUND_STATUS.REPORTED,
        LOST_FOUND_STATUS.INVESTIGATING
      )
    ).toBe(true);
  });

  it("should return allowed next statuses and Vietnamese labels", () => {
    const next = getAllowedNextStatuses(INCIDENT_TYPES.COMPLAINT, INCIDENT_STATUS.REPORTED);
    expect(next).toEqual([INCIDENT_STATUS.UNDER_REVIEW, INCIDENT_STATUS.CANCELLED]);
    expect(getIncidentStatusLabel(INCIDENT_STATUS.REPORTED)).toBe("Mới báo cáo");
    expect(getIncidentSeverityLabel("HIGH")).toBe("Cao");
    expect(getIncidentTypeLabel(INCIDENT_TYPES.MAINTENANCE)).toBe("Bảo trì / Sửa chữa thiết bị");
  });

  it("should classify internal vs public incident history actions", () => {
    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.NOTE_ADDED)).toBe(true);
    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.INTERNAL_NOTE)).toBe(true);
    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE)).toBe(true);

    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE)).toBe(false);
    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC)).toBe(false);
    expect(isHistoryEntryInternal(INCIDENT_HISTORY_ACTIONS.CREATED)).toBe(false);
  });
});
