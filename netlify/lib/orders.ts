// Order input validation (Theo). The database re-validates everything (place_order).
import { HttpError } from './http';

export interface OrderBody { lines?: unknown; idempotencyKey?: unknown; redeem?: unknown; notes?: unknown }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateOrderBody(body: OrderBody): { lines: { id: string; qty: number }[]; key: string; redeem: boolean; notes: string | null } {
  if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 20) throw new HttpError(400, 'invalid_lines');
  const lines = body.lines.map((l) => {
    const id = (l as { id?: unknown })?.id;
    const qty = (l as { qty?: unknown })?.qty;
    if (typeof id !== 'string' || !/^[a-z0-9-]{2,64}$/.test(id)) throw new HttpError(400, 'invalid_item');
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 20) throw new HttpError(400, 'invalid_quantity');
    return { id, qty }; // any client price field is dropped here and ignored by the database
  });
  if (typeof body.idempotencyKey !== 'string' || !UUID.test(body.idempotencyKey)) throw new HttpError(400, 'invalid_idempotency_key');
  if (body.notes !== undefined && body.notes !== null && (typeof body.notes !== 'string' || body.notes.length > 200)) {
    throw new HttpError(400, 'invalid_notes');
  }
  return { lines, key: body.idempotencyKey, redeem: body.redeem === true, notes: (body.notes as string | null | undefined) ?? null };
}

