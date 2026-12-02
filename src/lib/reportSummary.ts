import { fmt, type SaleRow } from "./finance";

export const SHOP_TZ = "Asia/Damascus";
/** YYYY-MM-DD of a timestamp in the shop's timezone. */
export const shopDate = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ }).format(new Date(d));

export type ExpenseLite = { amount: number | string; expense_date: string };
export type PartLite = { id: string; part_name: string; stock_quantity: number; min_stock_alert: number };
export type Period = { kind: "daily"; date: string } | { kind: "monthly"; year: number; month: number } | { kind: "range"; from: string; to: string };

const inPeriod = (day: string, p: Period) =>
  p.kind === "daily" ? day === p.date
  : p.kind === "range" ? day >= p.from && day <= p.to
  : day.slice(0, 7) === `${p.year}-${String(p.month).padStart(2, "0")}`;

/** The 7 shop-days ending today. */
export function lastWeek(now = new Date()): Period {
  const to = shopDate(now);
  const from = shopDate(new Date(now.getTime() - 6 * 86400000));
  return { kind: "range", from, to };
}

export function periodSummary(sales: SaleRow[], expenses: ExpenseLite[], parts: PartLite[], p: Period) {
  const s = sales.filter((x) => inPeriod(shopDate(x.sale_date), p));
  const e = expenses.filter((x) => inPeriod(x.expense_date.slice(0, 10), p));
  const revenue = s.reduce((a, x) => a + Number(x.selling_price) * x.quantity_sold, 0);
  const cost = s.reduce((a, x) => a + Number(x.wholesale_price_at_sale) * x.quantity_sold, 0);
  const totalExpenses = e.reduce((a, x) => a + Number(x.amount), 0);
  const unitsSold = s.reduce((a, x) => a + x.quantity_sold, 0);
  const moves = new Map<string, { name: string; qty: number }>();
  for (const x of s) {
    const id = x.part_id ?? "—";
    const cur = moves.get(id) ?? { name: parts.find((q) => q.id === id)?.part_name ?? "قطعة محذوفة", qty: 0 };
    cur.qty += x.quantity_sold; moves.set(id, cur);
  }
  const top = [...moves.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  const lowStock = parts.filter((q) => q.stock_quantity <= q.min_stock_alert).sort((a, b) => a.stock_quantity - b.stock_quantity);
  return { sales: s, revenue, cost, gross: revenue - cost, totalExpenses, net: revenue - cost - totalExpenses, unitsSold, top, lowStock };
}

export type Summary = ReturnType<typeof periodSummary>;

const MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
export const periodTitle = (p: Period) => (p.kind === "daily" ? p.date : p.kind === "range" ? `${p.from} ← ${p.to}` : `${MONTHS[p.month - 1]} ${p.year}`);

export function buildTelegramText(r: Summary, p: Period) {
  const head = p.kind === "daily" ? "📊 التقرير اليومي - asmar Rover & Jaguar Parts" : p.kind === "range" ? "🗓 التقرير الأسبوعي - asmar Rover & Jaguar Parts" : "📅 التقرير الشهري - asmar Rover & Jaguar Parts";
  const lines = [
    `<b>${head}</b>`, `🗓 ${periodTitle(p)}`, "",
    `💰 إجمالي المبيعات: <b>${fmt(r.revenue)}</b>`,
    `📦 تكلفة البضاعة: ${fmt(r.cost)}`,
    `🧾 إجمالي المصاريف: <b>${fmt(r.totalExpenses)}</b>`,
    `${r.net >= 0 ? "✅ صافي الربح" : "🔻 صافي الخسارة"}: <b>${fmt(r.net)}</b>`, "",
    `🔧 عدد القطع المباعة: <b>${r.unitsSold}</b>`,
    ...r.top.map((t) => `  • ${esc(t.name)} × ${t.qty}`), "",
    `⚠️ قطع قريبة من النفاد (${r.lowStock.length}):`,
    ...(r.lowStock.length ? r.lowStock.slice(0, 15).map((q) => `  • ${esc(q.part_name)} — المتوفر ${q.stock_quantity}`) : ["  لا يوجد ✅"]),
  ];
  return lines.join("\n");
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
