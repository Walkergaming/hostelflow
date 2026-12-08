export function getCurrentMonthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}
