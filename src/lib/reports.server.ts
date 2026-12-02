import { periodSummary, shopDate, lastWeek, type Period } from "./reportSummary";
import type { SaleRow } from "./finance";
import { fmt } from "./finance";
import { serverDb, type ServerDb } from "./server-db.server";
import { pushAll } from "./push.server";

export type ReportType = "daily" | "weekly" | "monthly";

/** Default period: today (daily), last 7 days (weekly) or previous month (monthly), in shop time. */
export function resolvePeriod(type: ReportType, date?: string, month?: string): Period {
  if (type === "daily") return { kind: "daily", date: date ?? shopDate(new Date()) };
  if (type === "weekly") return lastWeek();
  if (month) { const [y, m] = month.split("-").map(Number); return { kind: "monthly", year: y!, month: m! }; }
  const [y, m] = shopDate(new Date()).split("-").map(Number);
  return m === 1 ? { kind: "monthly", year: y! - 1, month: 12 } : { kind: "monthly", year: y!, month: m! - 1 };
}

export async function buildSummary(c: ServerDb, period: Period) {
  const [s, e, p, cars] = await Promise.all([
    c.from("sales").select("*"), c.from("expenses").select("amount, expense_date"),
    c.from("parts").select("id, part_name, stock_quantity, min_stock_alert, car_parts_compatibility(car_id)"),
    c.from("cars").select("id").eq("brand", "Land Rover"),
  ]);
  const err = s.error ?? e.error ?? p.error ?? cars.error;
  if (err) throw new Error(err.message);
  const shop = new Set(cars.data!.map((x) => x.id));
  const sales = (s.data as SaleRow[]).filter((x) => !x.car_id || shop.has(x.car_id));
  const parts = p.data!.filter((x) => (x.car_parts_compatibility ?? []).some((cc: { car_id: string }) => shop.has(cc.car_id)));
  return periodSummary(sales, e.data!, parts, period);
}

const TITLES = { daily: "التقرير اليومي", weekly: "التقرير الأسبوعي", monthly: "التقرير الشهري" } as const;

/** Send a report as a push notification to every device that turned notifications on. */
export async function sendReport(type: ReportType, c: ServerDb, date?: string, month?: string) {
  const r = await buildSummary(c, resolvePeriod(type, date, month));
  return pushAll(c, {
    title: `📊 ${TITLES[type]}`,
    body: `المبيعات ${fmt(r.revenue)} · المصاريف ${fmt(r.totalExpenses)} · صافي ${fmt(r.net)} · ${r.unitsSold} قطعة${r.lowStock.length ? ` · ⚠️ ${r.lowStock.length} قرب النفاد` : ""}`,
    url: "/reports", tag: `report-${type}`,
  });
}

export async function lowStockAlert(c: ServerDb) {
  const { data, error } = await c.from("parts").select("part_name, stock_quantity, min_stock_alert");
  if (error) throw new Error(error.message);
  const low = (data ?? []).filter((p) => p.stock_quantity <= p.min_stock_alert).sort((a, b) => a.stock_quantity - b.stock_quantity);
  if (!low.length) return { low: 0 };
  await pushAll(c, { title: `⚠️ ${low.length} قطعة قرب النفاد`, body: low.slice(0, 6).map((p) => `${p.part_name} (${p.stock_quantity})`).join(" · "), url: "/stock", tag: "low-stock" });
  return { low: low.length };
}

export const automationDb = () => serverDb({ automation: true });
