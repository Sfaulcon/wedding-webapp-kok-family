/** Format ISO dates for display; pass through other strings as-is. */
export function formatDisplayDate(value: string): string {
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime()) && value.includes("-")) {
    return parsed.toLocaleDateString("en-ZA", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  return value;
}
