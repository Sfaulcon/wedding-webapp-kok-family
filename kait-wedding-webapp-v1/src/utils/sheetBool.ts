/** Parse TRUE/YES/1 (and booleans) from API or sheet values. */
export function parseSheetBool(val: unknown): boolean {
  if (val === true) return true;
  if (val === false) return false;
  if (val == null || val === "") return false;
  const s = String(val).toUpperCase().trim();
  return s === "TRUE" || s === "YES" || s === "1";
}
