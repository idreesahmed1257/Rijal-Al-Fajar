export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
