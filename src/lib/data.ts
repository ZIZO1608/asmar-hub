import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
  stock_quantity: number; wholesale_price: number; min_stock_alert: number; carIds: string[]; rangeIds: string[];
};

export const CATEGORIES = ["محرك", "دوزان", "كهرباء", "فلاتر", "فرامل", "بودي", "تكييف", "أخرى"];

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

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
      stock_quantity: p.stock_quantity, wholesale_price: Number(p.wholesale_price), min_stock_alert: p.min_stock_alert,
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
