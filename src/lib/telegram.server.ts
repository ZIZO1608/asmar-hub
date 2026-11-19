import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { periodSummary, buildTelegramText, shopDate, type Period } from "./reportSummary";
import type { SaleRow } from "./finance";

export type ReportType = "daily" | "monthly" | "test";

function db() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: { fetch: (input, init) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key);
      return fetch(input, { ...init, headers: h });
    } },
  });
}

/** Default period: today (daily) or previous month (monthly), in shop time. */
export function resolvePeriod(type: "daily" | "monthly", date?: string, month?: string): Period {
  if (type === "daily") return { kind: "daily", date: date ?? shopDate(new Date()) };
  if (month) { const [y, m] = month.split("-").map(Number); return { kind: "monthly", year: y!, month: m! }; }
  const [y, m] = shopDate(new Date()).split("-").map(Number);
  return m === 1 ? { kind: "monthly", year: y! - 1, month: 12 } : { kind: "monthly", year: y!, month: m! - 1 };
}

async function sendMessage(text: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const chat = process.env["TELEGRAM_CHAT_ID"];
  if (!token || !chat) throw new Error("لم يتم إعداد توكن البوت أو رقم المحادثة بعد");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML" }),
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!res.ok || !body.ok) throw new Error(`تيليجرام رفض الرسالة: ${body.description ?? res.status}`);
}

export async function sendReport(type: ReportType, date?: string, month?: string) {
  if (type === "test") { await sendMessage("✅ تم ربط تقارير asmar Rover & Jaguar Parts بتيليجرام بنجاح"); return; }
  const c = db();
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
  const period = resolvePeriod(type, date, month);
  await sendMessage(buildTelegramText(periodSummary(sales, e.data!, parts, period), period));
}
