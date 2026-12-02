import { db } from "./db";
import { logActivity } from "./history";
import type { OrderRow } from "./db-types";

export async function setPayment(o: Pick<OrderRow, "id" | "invoice_no" | "customer_name" | "paid_amount">, paid: number) {
  const { error } = await db.rpc("set_order_payment", { p_id: o.id, p_paid: paid });
  if (error) throw new Error(error.message);
  await logActivity({
    action: "payment", entity: "order", entityId: o.id,
    summary: `دفعة فاتورة #${o.invoice_no} (${o.customer_name}): ${Number(o.paid_amount)}$ ← ${paid}$`,
    steps: [{ kind: "payment", orderId: o.id, before: Number(o.paid_amount), after: paid }],
  });
}

export async function cancelOrder(o: Pick<OrderRow, "id" | "invoice_no" | "customer_name">) {
  const { error } = await db.rpc("cancel_order", { p_id: o.id });
  if (error) throw new Error(error.message);
  await logActivity({
    action: "cancel", entity: "order", entityId: o.id,
    summary: `إلغاء فاتورة #${o.invoice_no} (${o.customer_name}) ورجعت القطع للمخزون`,
    steps: [{ kind: "order", orderId: o.id, op: "cancel" }],
  });
}

export async function reactivateOrder(o: Pick<OrderRow, "id" | "invoice_no" | "customer_name">) {
  const { error } = await db.rpc("reactivate_order", { p_id: o.id });
  if (error) throw new Error(error.message);
  await logActivity({
    action: "reactivate", entity: "order", entityId: o.id,
    summary: `إرجاع فاتورة #${o.invoice_no} (${o.customer_name})`,
    steps: [{ kind: "order", orderId: o.id, op: "reactivate" }],
  });
}
