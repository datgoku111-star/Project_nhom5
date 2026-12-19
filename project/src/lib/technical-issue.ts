export type TechnicalIssueKind = "empty" | "bed_type" | "structured" | "plain_text";

export interface RawTechnicalIssuePayload {
  description?: unknown;
  detailed_note?: unknown;
  image?: unknown;
  estimated_charge?: unknown;
  approved_charge?: unknown;
  actual_charge?: unknown;
  is_chargeable?: unknown;
  booking_id?: unknown;
  status?: unknown;
  severity?: unknown;
  incident_code?: unknown;
}

export interface ParsedTechnicalIssue {
  kind: TechnicalIssueKind;
  scope: string | null;
  issueType: string | null;
  description: string;
  detailedNote: string | null;
  image: string | null;
  estimatedCharge: number | null;
  approvedCharge: number | null;
  isChargeable: boolean;
  bookingId: string | null;
  status: string | null;
  severity: string | null;
  incidentCode: string | null;
  raw: string;
}

const KNOWN_BED_SCOPES = new Set(["SINGLE", "DOUBLE", "TWIN", "KING", "QUEEN"]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isUuidString(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function stripEmptyParentheses(value: string): string {
  return value
    .replace(/\s*\(\s*\)\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function sanitizeEvidenceImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function toCleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = stripEmptyParentheses(value);
  return cleaned || null;
}

function parseLeadingPrefix(prefixText: string): {
  scope: string | null;
  issueType: string | null;
} {
  const cleaned = prefixText.trim().replace(/:\s*$/, "").trim();
  if (!cleaned) return { scope: null, issueType: null };

  const segments = cleaned
    .split("|")
    .map((segment) => segment.trim())
    .filter(Boolean);

  let scope: string | null = null;
  let issueType: string | null = null;

  for (const segment of segments) {
    const normalized = segment.toUpperCase();
    if (!scope && KNOWN_BED_SCOPES.has(normalized)) {
      scope = normalized;
    } else if (!issueType) {
      issueType = normalized.replace(/\s+/g, "_");
    }
  }

  return { scope, issueType };
}

function createEmptyParsed(raw = ""): ParsedTechnicalIssue {
  return {
    kind: "empty",
    scope: null,
    issueType: null,
    description: "",
    detailedNote: null,
    image: null,
    estimatedCharge: null,
    approvedCharge: null,
    isChargeable: false,
    bookingId: null,
    status: null,
    severity: null,
    incidentCode: null,
    raw,
  };
}

export function getShortBookingRef(bookingId: string | null | undefined): string {
  if (!bookingId) return "";
  const cleaned = bookingId.trim();
  if (!cleaned) return "";
  const firstSegment = cleaned.split("-")[0];
  return firstSegment.slice(0, 8);
}

/**
 * Safely parses composite room notes / technical issue strings such as:
 *   SINGLE | DAMAGE: {"description":"Mất/Hỏng khăn tắm ()",...}
 * Also identifies bed-type-only notes ("SINGLE" / "DOUBLE") so the UI never
 * displays them as warning alerts, and falls back to plain text safely.
 */
export function parseTechnicalIssue(
  raw: string | null | undefined
): ParsedTechnicalIssue {
  if (typeof raw !== "string") return createEmptyParsed("");
  const trimmed = raw.trim();
  if (!trimmed) return createEmptyParsed("");

  // Pure bed-type / room-scope token stored in rooms.notes (e.g. seeded "SINGLE" / "DOUBLE")
  const upper = trimmed.toUpperCase();
  if (KNOWN_BED_SCOPES.has(upper)) {
    return {
      ...createEmptyParsed(raw),
      kind: "bed_type",
      scope: upper,
      description: upper,
    };
  }

  // Try to locate a trailing JSON object payload
  const jsonStartIndex = trimmed.indexOf("{");
  const jsonEndIndex = trimmed.lastIndexOf("}");

  if (jsonStartIndex !== -1 && jsonEndIndex > jsonStartIndex) {
    const prefixPart = trimmed.slice(0, jsonStartIndex).trim();
    const jsonCandidate = trimmed.slice(jsonStartIndex, jsonEndIndex + 1);
    const trailingPart = trimmed.slice(jsonEndIndex + 1).trim();

    if (!trailingPart) {
      try {
        const parsed = JSON.parse(jsonCandidate) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const obj = parsed as RawTechnicalIssuePayload;
          const hasKnownIssueField =
            "description" in obj ||
            "detailed_note" in obj ||
            "estimated_charge" in obj ||
            "approved_charge" in obj ||
            "is_chargeable" in obj ||
            "booking_id" in obj ||
            "status" in obj ||
            "image" in obj;

          if (hasKnownIssueField) {
            const { scope, issueType } = parseLeadingPrefix(prefixPart);
            const description = toCleanString(obj.description) || "";
            const detailedNote = toCleanString(obj.detailed_note);
            const estimatedCharge = toFiniteNumber(obj.estimated_charge);
            const approvedCharge = toFiniteNumber(
              obj.approved_charge ?? obj.actual_charge
            );
            const status =
              typeof obj.status === "string" && obj.status.trim()
                ? obj.status.trim().toUpperCase()
                : null;
            const severity =
              typeof obj.severity === "string" && obj.severity.trim()
                ? obj.severity.trim().toUpperCase()
                : null;
            const bookingId =
              typeof obj.booking_id === "string" && obj.booking_id.trim()
                ? obj.booking_id.trim()
                : null;
            const incidentCode =
              typeof obj.incident_code === "string" && obj.incident_code.trim()
                ? obj.incident_code.trim()
                : null;

            return {
              kind: "structured",
              scope,
              issueType: issueType || "DAMAGE",
              description,
              detailedNote,
              image: sanitizeEvidenceImageUrl(obj.image),
              estimatedCharge,
              approvedCharge,
              isChargeable: Boolean(obj.is_chargeable),
              bookingId,
              status,
              severity,
              incidentCode,
              raw,
            };
          }
        }
      } catch {
        // Malformed JSON: fall through to plain-text fallback
      }
    }
  }

  // Plain text / legacy note fallback (strip trailing empty "()" and optional prefix)
  const pipeMatch = trimmed.match(/^(SINGLE|DOUBLE|TWIN|KING|QUEEN)\s*\|\s*(.+)$/i);
  if (pipeMatch) {
    const scope = pipeMatch[1].toUpperCase();
    const rest = pipeMatch[2].trim();
    const typeMatch = rest.match(/^([A-Z_ ]{2,24}):\s*(.+)$/i);
    const issueType = typeMatch
      ? typeMatch[1].trim().toUpperCase().replace(/\s+/g, "_")
      : null;
    const cleanedBody = stripEmptyParentheses(typeMatch ? typeMatch[2] : rest);

    return {
      ...createEmptyParsed(raw),
      kind: "plain_text",
      scope,
      issueType,
      description: cleanedBody,
    };
  }

  return {
    ...createEmptyParsed(raw),
    kind: "plain_text",
    description: stripEmptyParentheses(trimmed),
  };
}

/**
 * Formats a concise human-readable single-line summary suitable for table
 * cells, modal subtitles, and narrow labels. Never exposes raw JSON.
 */
export function getTechnicalIssueSummary(
  raw: string | null | undefined,
  fallback = ""
): string {
  const parsed = parseTechnicalIssue(raw);
  if (parsed.kind === "empty") return "";
  if (parsed.kind === "bed_type") return parsed.scope || "";
  if (parsed.description) return parsed.description;
  if (parsed.detailedNote) return parsed.detailedNote;
  return fallback;
}
