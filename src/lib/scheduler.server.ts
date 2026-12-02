// Built-in scheduler for the Node server (Coolify). Every 5 minutes it checks the
// automation settings and sends the daily / weekly / monthly reports once each.
import { SHOP_TZ } from "./reportSummary";
import { automationDb, sendReport, lowStockAlert } from "./telegram.server";

type Automations = {
  weekly_enabled?: boolean; weekly_day?: number; weekly_hour?: number;
  daily_enabled?: boolean; daily_hour?: number; monthly_enabled?: boolean;
};
type Runs = { daily?: string; weekly?: string; monthly?: string; lowstock?: string };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shopClock(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: SHOP_TZ, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return {
    date: `${parts["year"]}-${parts["month"]}-${parts["day"]}`,
    month: `${parts["year"]}-${parts["month"]}`,
    day: Number(parts["day"]), hour: Number(parts["hour"]) % 24, weekday: WEEKDAYS.indexOf(parts["weekday"] ?? ""),
  };
}

export async function runDueJobs(now = new Date()) {
  const c = automationDb();
  const { data: rows, error } = await c.from("app_settings").select("key, value").in("key", ["automations", "automation_runs"]);
  if (error) throw new Error(error.message);
  const auto = (rows?.find((r) => r.key === "automations")?.value ?? {}) as Automations;
  const runs = { ...((rows?.find((r) => r.key === "automation_runs")?.value ?? {}) as Runs) };
  const t = shopClock(now);
  const due: ("daily" | "weekly" | "monthly" | "lowstock")[] = [];

  if (auto.daily_enabled !== false && t.hour >= (auto.daily_hour ?? 21) && runs.daily !== t.date) due.push("daily");
  if (auto.weekly_enabled !== false && t.weekday === (auto.weekly_day ?? 6) && t.hour >= (auto.weekly_hour ?? 21) && runs.weekly !== t.date) due.push("weekly");
  if (auto.monthly_enabled !== false && t.day === 1 && t.hour >= 9 && runs.monthly !== t.month) due.push("monthly");
  if (t.hour >= 10 && runs.lowstock !== t.date) due.push("lowstock");
  if (!due.length) return [];

  // Claim the runs first so two servers never send the same report twice.
  for (const j of due) runs[j] = j === "monthly" ? t.month : t.date;
  await c.from("app_settings").upsert({ key: "automation_runs", value: runs, updated_at: now.toISOString() });

  for (const j of due) {
    try {
      if (j === "lowstock") await lowStockAlert(c);
      else await sendReport(j, c);
      await c.from("activity_log").insert({ action: "automation", entity: "report", summary: `إرسال تلقائي: ${j}` });
    } catch (e) { console.error(`[scheduler] ${j} failed`, e); }
  }
  return due;
}

let started = false;
export function startScheduler() {
  if (started) return;
  started = true;
  if (!process.env["ASMAR_AUTOMATION_KEY"]) { console.warn("[scheduler] ASMAR_AUTOMATION_KEY not set — automatic reports are off"); return; }
  const tick = () => void runDueJobs().catch((e) => console.error("[scheduler]", e));
  setTimeout(tick, 30_000);
  setInterval(tick, 5 * 60_000);
  console.log("[scheduler] automatic reports on");
}
