/** Fills {name} placeholders: fill('Page {page} of {total}', { page: 3, total: 604 }). */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}
