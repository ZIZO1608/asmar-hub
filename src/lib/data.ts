import { queryOptions } from "@tanstack/react-query";
import { db as supabase, check } from "@/lib/db";
import type { OrderRow, OrderItemRow, ShopInfo } from "@/lib/db-types";
import vogue from "@/assets/cars/vogue.jpg";
import sport from "@/assets/cars/sport.jpg";
import defender from "@/assets/cars/defender.jpg";
import evoque from "@/assets/cars/evoque.jpg";
import velar from "@/assets/cars/velar.jpg";
import freelander2 from "@/assets/cars/freelander2.jpg";
import discovery3 from "@/assets/cars/discovery3.jpg";
import discovery4 from "@/assets/cars/discovery4.jpg";
import discovery5 from "@/assets/cars/discovery5.jpg";
import discoverysport from "@/assets/cars/discoverysport.jpg";

const SEED_IMAGES: Record<string, string> = {
  "00000000-0000-0000-0000-000000000001": vogue,
  "00000000-0000-0000-0000-000000000002": sport,
  "00000000-0000-0000-0000-000000000003": defender,
  "00000000-0000-0000-0000-000000000004": evoque,
  "00000000-0000-0000-0000-000000000011": velar,
  "00000000-0000-0000-0000-000000000012": freelander2,
  "00000000-0000-0000-0000-000000000013": discovery3,
  "00000000-0000-0000-0000-000000000014": discovery4,
  "00000000-0000-0000-0000-000000000015": discovery5,
  "00000000-0000-0000-0000-000000000016": discoverysport,
};

/** Only this marque is shown in the shop. */
export const SHOP_BRAND = "Land Rover";

export type Car = { id: string; name: string; name_ar: string | null; brand: string; model_years: string | null; image: string | null };
export type Part = {
  id: string; part_name: string; part_number: string; category: string;
  stock_quantity: number; wholesale_price: number; min_stock_alert: number; fuel_type: FuelType; carIds: string[]; rangeIds: string[];
};

export type FuelType = "diesel" | "petrol" | "both";
export const FUEL_LABEL: Record<FuelType, string> = { diesel: "ديزل", petrol: "بنزين", both: "ديزل + بنزين" };

export const CATEGORIES = ["محرك", "دوزان", "كهرباء", "فلاتر", "فرامل", "بودي", "تكييف", "أخرى"];


export const carsQuery = queryOptions({
  queryKey: ["cars"],
  queryFn: async (): Promise<Car[]> => {
    const rows = check(await supabase.from("cars").select("*").eq("brand", SHOP_BRAND).order("created_at"));
    return rows.map((c) => ({ id: c.id, name: c.name, name_ar: c.name_ar, brand: c.brand, model_years: c.model_years, image: c.image_url || SEED_IMAGES[c.id] || null }));
  },
});

export const partsQuery = queryOptions({
  queryKey: ["parts"],
  queryFn: async (): Promise<Part[]> => {
    const [rows, visible] = await Promise.all([
      supabase.from("parts").select("*, car_parts_compatibility(car_id), part_year_ranges(year_range_id)").order("part_name"),
      supabase.from("cars").select("id").eq("brand", SHOP_BRAND),
    ]);
    const allowed = new Set(check(visible).map((c) => c.id));
    return check(rows).map((p) => ({
      id: p.id, part_name: p.part_name, part_number: p.part_number, category: p.category,
      stock_quantity: p.stock_quantity, wholesale_price: Number(p.wholesale_price), min_stock_alert: p.min_stock_alert, fuel_type: (p.fuel_type ?? "both") as FuelType,
      carIds: (p.car_parts_compatibility ?? []).map((x: { car_id: string }) => x.car_id).filter((id: string) => allowed.has(id)),
      rangeIds: (p.part_year_ranges ?? []).map((x: { year_range_id: string }) => x.year_range_id),
    }));
  },
});

export type YearRange = { id: string; car_id: string; start_year: number; end_year: number; label: string | null };

export const yearRangesQuery = queryOptions({
  queryKey: ["year_ranges"],
  queryFn: async (): Promise<YearRange[]> => check(await supabase.from("car_year_ranges").select("id, car_id, start_year, end_year, label").order("start_year")),
});

export const rangeText = (r: Pick<YearRange, "start_year" | "end_year">) => `${r.start_year} - ${r.end_year}`;
export const isValidYearRange = (start: number, end: number) => Number.isInteger(start) && Number.isInteger(end) && start > 1900 && end >= start;

export const salesQuery = queryOptions({
  queryKey: ["sales"],
  queryFn: async () => check(await supabase.from("sales").select("*").order("sale_date", { ascending: false })),
});

export const expensesQuery = queryOptions({
  queryKey: ["expenses"],
  queryFn: async () => check(await supabase.from("expenses").select("*").order("expense_date", { ascending: false })),
});

export function stockLevel(p: Pick<Part, "stock_quantity" | "min_stock_alert">) {
  if (p.stock_quantity <= 0) return "out" as const;
  if (p.stock_quantity <= p.min_stock_alert) return "low" as const;
  return "ok" as const;
}

export async function fileToDataUrl(file: File, max = 900): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, max / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = img.width * scale; canvas.height = img.height * scale;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

/** All model years a car covers: from its year ranges, else from "2013-2024" in model_years. */
export function carYears(car: Pick<Car, "model_years"> | undefined, ranges: YearRange[]): number[] {
  const ys = new Set<number>();
  for (const r of ranges) for (let y = r.start_year; y <= r.end_year && y - r.start_year < 60; y++) ys.add(y);
  if (!ys.size && car?.model_years) {
    const m = car.model_years.match(/(\d{4})\D+(\d{4})/);
    if (m) for (let y = Number(m[1]); y <= Number(m[2]) && y - Number(m[1]) < 60; y++) ys.add(y);
  }
  return [...ys].sort((a, b) => b - a);
}

/** Does a part fit this car in this year (parts with no year range fit every year)? */
export function fitsYear(p: Part, carRanges: YearRange[], year: number | null) {
  if (year == null) return true;
  const mine = carRanges.filter((r) => p.rangeIds.includes(r.id));
  return mine.length === 0 || mine.some((r) => year >= r.start_year && year <= r.end_year);
}
export const fitsFuel = (p: Part, fuel: FuelType | null) => !fuel || fuel === "both" || p.fuel_type === "both" || p.fuel_type === fuel;

export type Order = OrderRow & { items: OrderItemRow[] };
export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: async (): Promise<Order[]> => {
    const rows = check(await supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(1000));
    return (rows as unknown as (OrderRow & { order_items: OrderItemRow[] })[]).map(({ order_items, ...o }) => ({
      ...o, subtotal: Number(o.subtotal), discount: Number(o.discount), total: Number(o.total), paid_amount: Number(o.paid_amount),
      items: order_items.map((i) => ({ ...i, unit_price: Number(i.unit_price), wholesale_price: Number(i.wholesale_price) })),
    }));
  },
});

export const ORDER_STATUS: Record<OrderRow["status"], { label: string; cls: string }> = {
  paid: { label: "مدفوع", cls: "bg-success text-white" },
  unpaid: { label: "غير مدفوع", cls: "bg-destructive text-white" },
  partial: { label: "مدفوع جزئياً", cls: "bg-warning text-black" },
  cancelled: { label: "ملغى", cls: "bg-muted text-muted-foreground line-through" },
};
export const statusFor = (total: number, paid: number): OrderRow["status"] => (paid >= total ? "paid" : paid <= 0 ? "unpaid" : "partial");

export type Automations = {
  weekly_enabled: boolean; weekly_day: number; weekly_hour: number;
  daily_enabled: boolean; daily_hour: number; monthly_enabled: boolean;
  low_stock_push: boolean; sale_push: boolean;
};
export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    const rows = check(await supabase.from("app_settings").select("*"));
    const get = <T,>(k: string, d: T) => ({ ...d, ...((rows.find((r) => r.key === k)?.value as T | undefined) ?? {}) });
    return {
      shop: get<ShopInfo>("shop", { name: "asmar Rover & Jaguar Parts", phone: "", address: "", invoice_note: "" }),
      automations: get<Automations>("automations", { weekly_enabled: true, weekly_day: 6, weekly_hour: 21, daily_enabled: true, daily_hour: 21, monthly_enabled: true, low_stock_push: true, sale_push: true }),
    };
  },
});

export const activityQuery = queryOptions({
  queryKey: ["activity"],
  queryFn: async () => check(await supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(500)),
});

export const invoiceUrl = (o: Pick<OrderRow, "id" | "share_key">) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}/i/${o.id}?k=${o.share_key}`;

/** Turn a local phone number into the international form wa.me needs. */
export function waPhone(phone: string | null | undefined, defaultCountry = "963") {
  let d = (phone ?? "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = defaultCountry + d.slice(1);
  return d;
}
