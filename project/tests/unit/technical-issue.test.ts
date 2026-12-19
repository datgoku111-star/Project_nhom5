import { describe, expect, it } from "vitest";
import {
  getShortBookingRef,
  getTechnicalIssueSummary,
  parseTechnicalIssue,
  stripEmptyParentheses,
} from "@/lib/technical-issue";

describe("technical-issue parser", () => {
  it("parses composite SINGLE | DAMAGE JSON and strips trailing empty parentheses", () => {
    const raw =
      'SINGLE | DAMAGE: {"description":"Mất/Hỏng khăn tắm ()","detailed_note":"Báo cáo từ nhân viên buồng phòng","image":null,"estimated_charge":352800,"approved_charge":352800,"is_chargeable":true,"booking_id":"c3287a2a-8caf-4719-b667-478369559a05","status":"APPROVED"}';

    const parsed = parseTechnicalIssue(raw);
    expect(parsed.kind).toBe("structured");
    expect(parsed.scope).toBe("SINGLE");
    expect(parsed.issueType).toBe("DAMAGE");
    expect(parsed.description).toBe("Mất/Hỏng khăn tắm");
    expect(parsed.detailedNote).toBe("Báo cáo từ nhân viên buồng phòng");
    expect(parsed.image).toBeNull();
    expect(parsed.estimatedCharge).toBe(352800);
    expect(parsed.approvedCharge).toBe(352800);
    expect(parsed.isChargeable).toBe(true);
    expect(parsed.bookingId).toBe("c3287a2a-8caf-4719-b667-478369559a05");
    expect(parsed.status).toBe("APPROVED");
    expect(getShortBookingRef(parsed.bookingId)).toBe("c3287a2a");
  });

  it("classifies pure bed-type notes as bed_type instead of warnings", () => {
    expect(parseTechnicalIssue("SINGLE").kind).toBe("bed_type");
    expect(parseTechnicalIssue("DOUBLE").kind).toBe("bed_type");
    expect(parseTechnicalIssue(" single ").scope).toBe("SINGLE");
  });

  it("falls back safely on malformed JSON and plain legacy notes", () => {
    const malformed = parseTechnicalIssue('SINGLE | DAMAGE: {"description": broken');
    expect(malformed.kind).toBe("plain_text");
    expect(malformed.scope).toBe("SINGLE");
    expect(malformed.issueType).toBe("DAMAGE");

    const plain = parseTechnicalIssue("Hỏng khóa cửa ()");
    expect(plain.kind).toBe("plain_text");
    expect(plain.description).toBe("Hỏng khóa cửa");
    expect(getTechnicalIssueSummary("Hỏng khóa cửa ()")).toBe("Hỏng khóa cửa");
  });

  it("preserves non-empty parenthesized details while stripping empty ()", () => {
    expect(stripEmptyParentheses("Blanket (50,000 VND)")).toBe("Blanket (50,000 VND)");
    expect(stripEmptyParentheses("Mất/Hỏng khăn tắm ()")).toBe("Mất/Hỏng khăn tắm");
  });

  it("rejects unsafe image URLs and allows valid https/relative URLs", () => {
    const unsafe = parseTechnicalIssue(
      'DAMAGE: {"description":"Test","image":"javascript:alert(1)"}'
    );
    expect(unsafe.image).toBeNull();

    const safe = parseTechnicalIssue(
      'DAMAGE: {"description":"Test","image":"https://example.com/photo.jpg"}'
    );
    expect(safe.image).toBe("https://example.com/photo.jpg");
  });
});
