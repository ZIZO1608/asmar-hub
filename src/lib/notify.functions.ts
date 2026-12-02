import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getVapidKey = createServerFn({ method: "GET" }).handler(async () => {
  const { vapidPublicKey } = await import("./push.server");
  return { key: vapidPublicKey() };
});

const tokenOnly = z.object({ token: z.string().min(10) });

export const sendTestPush = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => tokenOnly.parse(d))
  .handler(async ({ data }) => {
    const { serverDb } = await import("./server-db.server");
    const { pushAll } = await import("./push.server");
    const c = serverDb({ token: data.token });
    const { data: me } = await c.rpc("app_me");
    if (!me) return { ok: false as const, error: "سجّل دخول أولاً" };
    const r = await pushAll(c, { title: "✅ الإشعارات شغالة", body: `مرحباً ${me.display_name}، رح توصلك تنبيهات المحل هون.`, url: "/" }, [me.id]);
    return { ok: true as const, ...r };
  });

/** After a sale: tell everyone about it, and warn when stock runs low. */
export const notifyAfterSale = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(10), orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { serverDb } = await import("./server-db.server");
      const { pushAll } = await import("./push.server");
      const { fmt } = await import("./finance");
      const c = serverDb({ token: data.token });
      const [{ data: order }, { data: settings }] = await Promise.all([
        c.from("orders").select("*, order_items(part_id, part_name, quantity)").eq("id", data.orderId).single(),
        c.from("app_settings").select("value").eq("key", "automations").maybeSingle(),
      ]);
      if (!order) return { ok: false as const };
      const auto = (settings?.value ?? {}) as { sale_push?: boolean; low_stock_push?: boolean };
      const items = (order as unknown as { order_items: { part_id: string | null; part_name: string; quantity: number }[] }).order_items;
      if (auto.sale_push !== false) {
        await pushAll(c, {
          title: `🛒 بيعة جديدة — ${fmt(Number(order.total))}`,
          body: `${order.created_by_name ?? ""} باع لـ ${order.customer_name}: ${items.map((i) => `${i.part_name} ×${i.quantity}`).join("، ")}`,
          url: `/orders/${order.id}`, tag: `order-${order.id}`,
        });
      }
      if (auto.low_stock_push !== false) {
        const ids = items.map((i) => i.part_id).filter((x): x is string => !!x);
        const { data: parts } = ids.length ? await c.from("parts").select("part_name, stock_quantity, min_stock_alert").in("id", ids) : { data: [] };
        const low = (parts ?? []).filter((p) => p.stock_quantity <= p.min_stock_alert);
        if (low.length) {
          await pushAll(c, {
            title: low.some((p) => p.stock_quantity <= 0) ? "🚨 قطعة نفدت من المخزون" : "⚠️ قطعة قرب النفاد",
            body: low.map((p) => `${p.part_name}: باقي ${p.stock_quantity}`).join(" · "),
            url: "/stock", tag: "low-stock",
          });
        }
      }
      return { ok: true as const };
    } catch (e) {
      console.error("notifyAfterSale", e);
      return { ok: false as const };
    }
  });
