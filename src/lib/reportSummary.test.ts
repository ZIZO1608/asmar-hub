import { describe, it, expect } from "vitest";
import { periodSummary } from "./reportSummary";
const sale = (d: string, qty: number) => ({ part_id: "p1", car_id: null, quantity_sold: qty, wholesale_price_at_sale: 10, selling_price: 25, total_profit: 15 * qty, sale_date: d });
const parts = [{ id: "p1", part_name: "فلتر", stock_quantity: 1, min_stock_alert: 2 }, { id: "p2", part_name: "x", stock_quantity: 9, min_stock_alert: 2 }];
describe("daily report", () => {
  const r = periodSummary([sale("2026-11-19T10:00:00Z", 2), sale("2026-11-18T10:00:00Z", 5)], [{ amount: 8, expense_date: "2026-11-19" }], parts, { kind: "daily", date: "2026-11-19" });
  it("counts only that day's sales", () => { expect(r.revenue).toBe(50); expect(r.unitsSold).toBe(2); });
  it("net = revenue - cost - expenses", () => expect(r.net).toBe(50 - 20 - 8));
  it("flags parts at or below alert level", () => expect(r.lowStock.map((p) => p.id)).toEqual(["p1"]));
  it("uses Damascus day (22:30 UTC counts as next day)", () => {
    const n = periodSummary([sale("2026-11-18T22:30:00Z", 1)], [], parts, { kind: "daily", date: "2026-11-19" });
    expect(n.unitsSold).toBe(1);
  });
});
