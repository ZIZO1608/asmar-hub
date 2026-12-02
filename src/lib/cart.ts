// The invoice being built right now (items waiting to be sold together).
import { useSyncExternalStore } from "react";
import { db } from "./db";
import { logActivity } from "./history";
import { notifyAfterSale } from "./notify.functions";
import { getToken } from "./db";
import type { OrderRow } from "./db-types";

export type CartItem = {
  part_id: string; car_id: string | null; part_name: string; part_number: string;
  quantity: number; unit_price: number; wholesale_price: number; stock: number;
};

const KEY = "asmar.cart";
let items: CartItem[] = load();
const listeners = new Set<() => void>();
let open = false;

function load(): CartItem[] {
  try { return typeof window === "undefined" ? [] : (JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as CartItem[]); } catch { return []; }
}
function save() {
  try { window.localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* ignore */ }
  snap = { items, open };
  listeners.forEach((l) => l());
}
let snap = { items, open };

export function useCart() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => snap, () => EMPTY);
}
const EMPTY = { items: [] as CartItem[], open: false };

export const cart = {
  add(item: CartItem) {
    const i = items.findIndex((x) => x.part_id === item.part_id);
    if (i >= 0) items = items.map((x, j) => (j === i ? { ...x, quantity: Math.min(x.quantity + item.quantity, x.stock), unit_price: item.unit_price || x.unit_price } : x));
    else items = [...items, item];
    save();
  },
  update(part_id: string, patch: Partial<CartItem>) { items = items.map((x) => (x.part_id === part_id ? { ...x, ...patch } : x)); save(); },
  remove(part_id: string) { items = items.filter((x) => x.part_id !== part_id); save(); },
  clear() { items = []; save(); },
  setOpen(v: boolean) { open = v; save(); },
};

export const cartTotal = (list: CartItem[]) => list.reduce((a, x) => a + x.quantity * x.unit_price, 0);

export async function checkout(input: { customer_name: string; customer_phone: string; paid_amount: number; discount: number; notes: string; items: CartItem[] }): Promise<OrderRow> {
  const { data, error } = await db.rpc("create_order", {
    p_customer_name: input.customer_name, p_customer_phone: input.customer_phone || null,
    p_items: input.items.map((i) => ({ part_id: i.part_id, car_id: i.car_id, quantity: i.quantity, unit_price: i.unit_price })),
    p_paid_amount: input.paid_amount, p_discount: input.discount, p_notes: input.notes || null,
  });
  if (error) throw new Error(error.message);
  const order = data;
  await logActivity({
    action: "sell", entity: "order", entityId: order.id,
    summary: `فاتورة #${order.invoice_no} للزبون ${order.customer_name} — ${input.items.length} قطعة — $${Number(order.total)}`,
    steps: [{ kind: "order", orderId: order.id, op: "create" }],
  });
  const token = getToken();
  if (token) void notifyAfterSale({ data: { token, orderId: order.id } }).catch(() => undefined);
  return order;
}
