/**
 * Parse TRUE/YES/1 (and booleans) from Google Sheets checkbox or text cells.
 */
export function parseSheetBool(val: unknown): boolean {
  if (val === true) return true;
  if (val === false) return false;
  if (val == null || val === "") return false;
  const s = String(val).toUpperCase().trim();
  return s === "TRUE" || s === "YES" || s === "1";
}

export function sheetBoolString(val: unknown): "TRUE" | "FALSE" {
  return parseSheetBool(val) ? "TRUE" : "FALSE";
}
