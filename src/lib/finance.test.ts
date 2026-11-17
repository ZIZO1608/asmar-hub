import { describe, it, expect } from "vitest";
import { saleProfit, monthlyReport } from "./finance";

describe("finance", () => {
  it("profit = (selling - wholesale) × qty", () => {
    expect(saleProfit(150, 95, 2)).toBe(110);
  });
  it("monthly net = gross profit - expenses", () => {
    const r = monthlyReport(
      [
        { part_id: "a", car_id: "c", quantity_sold: 2, wholesale_price_at_sale: 95, selling_price: 150, total_profit: 110, sale_date: "2026-11-05T10:00:00Z" },
        { part_id: "a", car_id: "c", quantity_sold: 1, wholesale_price_at_sale: 10, selling_price: 20, total_profit: 10, sale_date: "2026-10-05T10:00:00Z" },
      ],
      [
        { expense_type: "shop_rent", amount: 800, expense_date: "2026-11-01" },
        { expense_type: "tax", amount: 50, expense_date: "2026-10-01" },
      ],
      2026, 11,
    );
    expect(r.revenue).toBe(300);
    expect(r.cost).toBe(190);
    expect(r.gross).toBe(110);
    expect(r.totalExpenses).toBe(800);
    expect(r.net).toBe(-690);
  });
});
