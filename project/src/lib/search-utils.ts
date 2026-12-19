/**
 * Normalize text for case-insensitive and Vietnamese accent-insensitive search.
 */
export function normalizeSearchText(value?: string | null): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

/**
 * Returns true if the query is empty or every token in the query matches at least one field.
 */
export function matchesSearchQuery(
  query: string,
  fields: Array<string | null | undefined>
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  const haystack = fields.map((f) => normalizeSearchText(f)).join(" ");
  if (!haystack) return false;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}
