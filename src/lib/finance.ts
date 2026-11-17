export type SaleRow = {
  part_id: string | null;
  car_id: string | null;
  quantity_sold: number;
  wholesale_price_at_sale: number;
  selling_price: number;
  total_profit: number;
  sale_date: string;
};
export type ExpenseRow = { expense_type: string; amount: number; expense_date: string };

export function saleProfit(sellingPrice: number, wholesale: number, qty: number) {
  return (sellingPrice - wholesale) * qty;
}

export function inMonth(date: string, year: number, month: number) {
  const d = new Date(date);
  return d.getFullYear() === year && d.getMonth() + 1 === month;
}

export function monthlyReport(sales: SaleRow[], expenses: ExpenseRow[], year: number, month: number) {
  const s = sales.filter((x) => inMonth(x.sale_date, year, month));
  const e = expenses.filter((x) => inMonth(x.expense_date + (x.expense_date.length === 10 ? "T12:00:00" : ""), year, month));
  const revenue = s.reduce((a, x) => a + Number(x.selling_price) * x.quantity_sold, 0);
  const cost = s.reduce((a, x) => a + Number(x.wholesale_price_at_sale) * x.quantity_sold, 0);
  const gross = revenue - cost;
  const byType: Record<string, number> = { invoice: 0, tax: 0, shop_rent: 0, warehouse_rent: 0, other: 0 };
  for (const x of e) byType[x.expense_type] = (byType[x.expense_type] ?? 0) + Number(x.amount);
  const totalExpenses = Object.values(byType).reduce((a, b) => a + b, 0);
  return { sales: s, expenses: e, revenue, cost, gross, byType, totalExpenses, net: gross - totalExpenses };
}

export const EXPENSE_TYPES: Record<string, string> = {
  invoice: "الفواتير",
  tax: "الضرائب",
  shop_rent: "إيجار المحل",
  warehouse_rent: "إيجار المستودعات",
  other: "مصاريف أخرى",
};

export const fmt = (n: number) =>
  (n < 0 ? "-$" : "$") + Math.abs(Number(n)).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
