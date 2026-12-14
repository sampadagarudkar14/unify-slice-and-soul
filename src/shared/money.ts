// Display formatting only. The server (place_order) is the only place prices are computed.
const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export function formatCents(cents: number): string {
  return fmt.format(cents / 100);
}
export function cartSubtotal(lines: { priceCents: number; qty: number }[]): number {
  return lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
}
