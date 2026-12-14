// Quote a CSV cell and neutralize leading spreadsheet formula characters.
export function csvCell(value: unknown): string {
  const text = String(value ?? "").replace(/^[\s]*[=+\-@\t\r]/, (m) => `'${m}`);
  return `"${text.replace(/"/g, '""')}"`;
}
