import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Printer, Mail, MessageCircle, Send, AlertTriangle, PlugZap, CalendarClock } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { sendTelegramReport } from "@/lib/telegram.functions";
import { getToken } from "@/lib/db";
import { periodSummary, shopDate, type Period } from "@/lib/reportSummary";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShopLogo } from "@/components/app/Brand";
import { carsQuery, partsQuery, salesQuery, expensesQuery } from "@/lib/data";
import { monthlyReport, EXPENSE_TYPES, fmt, type SaleRow } from "@/lib/finance";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "التقرير الشهري للأرباح والخسائر | Asmar Parts" },
      { name: "description", content: "ملخص المبيعات والمصاريف وصافي الربح الشهري مع التصدير والإرسال." },
      { property: "og:title", content: "التقرير الشهري | Asmar Parts" },
      { property: "og:description", content: "الأرباح والخسائر الشهرية." },
    ],
  }),
  component: ReportsPage,
});

const MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];

function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [day, setDay] = useState(() => shopDate(new Date()));
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const { data: sales = [] } = useQuery(salesQuery);
  const { data: expenses = [] } = useQuery(expensesQuery);
  const { data: cars = [] } = useQuery(carsQuery);
  const { data: parts = [] } = useQuery(partsQuery);

  const shopCarIds = useMemo(() => new Set(cars.map((c) => c.id)), [cars]);
  const shopSales = useMemo(() => sales.filter((s) => !s.car_id || shopCarIds.has(s.car_id)), [sales, shopCarIds]);

  const r = useMemo(() => monthlyReport(shopSales as SaleRow[], expenses.map((e) => ({ ...e, amount: Number(e.amount) })), year, month), [shopSales, expenses, year, month]);

  const group = (key: "part_id" | "car_id", label: (id: string) => string) => {
    const m = new Map<string, { name: string; qty: number; profit: number }>();
    for (const s of r.sales) {
      const id = s[key] ?? "—";
      const cur = m.get(id) ?? { name: label(id), qty: 0, profit: 0 };
      cur.qty += s.quantity_sold; cur.profit += Number(s.total_profit);
      m.set(id, cur);
    }
    return [...m.values()].sort((a, b) => b.profit - a.profit).slice(0, 8);
  };
  const byPart = group("part_id", (id) => parts.find((p) => p.id === id)?.part_name ?? "قطعة محذوفة");
  const byCar = group("car_id", (id) => cars.find((c) => c.id === id)?.name ?? "—");

  const title = `${MONTHS[month - 1]} ${year}`;
  const summary = [
    `📊 تقرير Asmar Rover & Jaguar Parts — ${title}`,
    `إجمالي المبيعات: ${fmt(r.revenue)}`,
    `تكلفة البضاعة: ${fmt(r.cost)}`,
    `ربح بيع القطع: ${fmt(r.gross)}`,
    `إجمالي المصاريف: ${fmt(r.totalExpenses)}`,
    ...Object.entries(EXPENSE_TYPES).map(([k, v]) => `  • ${v}: ${fmt(r.byType[k] ?? 0)}`),
    `${r.net >= 0 ? "✅ صافي الربح" : "🔻 صافي الخسارة"}: ${fmt(Math.abs(r.net))}`,
  ].join("\n");
  const enc = encodeURIComponent(summary);

  const cards = [
    { l: "إجمالي المبيعات", v: r.revenue },
    { l: "تكلفة البضاعة المباعة", v: r.cost },
    { l: "ربح بيع القطع", v: r.gross },
    { l: "إجمالي المصاريف", v: r.totalExpenses },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="no-print mb-4 flex flex-col items-center rounded-xl bg-hero p-5 text-center">
        <p className="font-display text-lg font-bold tracking-[0.3em] text-primary-foreground">ASMAR</p>
        <p className="mt-0.5 text-[10px] tracking-[0.2em] text-gold">ROVER & JAGUAR PARTS</p>
        <p className="mt-1.5 text-sm text-primary-foreground/80">التقرير المالي الشهري — {title}</p>
      </div>

      <div className="no-print mb-6 flex gap-2 rounded-xl border bg-card p-1">
        {(["daily", "monthly"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-lg py-2 font-bold transition ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}>
            {t === "daily" ? "التقرير اليومي" : "التقرير الشهري"}
          </button>
        ))}
      </div>

      {tab === "daily" ? <DailyView day={day} setDay={setDay} sales={shopSales as SaleRow[]} expenses={expenses} parts={parts} /> : <>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">التقرير الشهري للأرباح والخسائر</h1>
        <div className="flex gap-2">
          <select className="h-9 rounded-md border bg-card px-2" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select className="h-9 rounded-md border bg-card px-2" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[0, 1, 2, 3].map((d) => <option key={d}>{now.getFullYear() - d}</option>)}
          </select>
          <SendButton payload={{ report_type: "monthly", month: `${year}-${String(month).padStart(2, "0")}` }} />
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" />PDF / طباعة</Button>
        </div>
      </div>

      <div className="mb-6 hidden rounded-xl bg-header p-4 print:block"><ShopLogo size="sm" /><p className="text-center text-header-fg">التقرير المالي — {title}</p></div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <div key={c.l} className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{c.l}</p>
            <p className="text-2xl font-bold">{fmt(c.v)}</p>
          </div>
        ))}
      </div>
      <div className={`mb-6 rounded-2xl p-6 text-center ${r.net >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
        <p className="font-medium">{r.net >= 0 ? "صافي الربح" : "صافي الخسارة"} — {title}</p>
        <p className="text-5xl font-extrabold">{fmt(r.net)}</p>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-bold">تفصيل المصاريف</h2>
          {Object.entries(EXPENSE_TYPES).map(([k, v]) => (
            <div key={k} className="flex justify-between border-b py-2 text-sm last:border-0"><span>{v}</span><b>{fmt(r.byType[k] ?? 0)}</b></div>
          ))}
        </div>
        <div className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-bold">مبيعات الشهر ({r.sales.length} عملية)</h2>
          <div className="max-h-56 overflow-y-auto text-sm">
            {r.sales.map((s, i) => (
              <div key={i} className="flex justify-between border-b py-1.5 last:border-0">
                <span>{parts.find((p) => p.id === s.part_id)?.part_name ?? "—"} × {s.quantity_sold}</span>
                <span className="text-success">+{fmt(s.total_profit)}</span>
              </div>
            ))}
            {r.sales.length === 0 && <p className="text-muted-foreground">لا مبيعات</p>}
          </div>
        </div>
      </div>

      <LowStockCard parts={parts} />

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <ChartCard title="أكثر القطع ربحية" data={byPart} />
        <ChartCard title="أكثر السيارات مبيعاً وربحية" data={byCar} />
      </div>

      <section className="no-print rounded-xl border bg-card p-5">
        <h2 className="mb-1 font-bold">إرسال ملخص التقرير</h2>
        <p className="mb-4 text-sm text-muted-foreground">رسالة جاهزة بملخص الأرباح والمصاريف وصافي الربح.</p>
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <div><Label>رقم واتساب (مع رمز الدولة)</Label><Input dir="ltr" placeholder="9639xxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div><Label>البريد الإلكتروني</Label><Input dir="ltr" placeholder="owner@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        </div>
        <pre className="mb-4 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{summary}</pre>
        <div className="flex flex-wrap gap-2">
          <Button asChild><a target="_blank" rel="noreferrer" href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${enc}`}><MessageCircle className="h-4 w-4" />واتساب</a></Button>
          <Button asChild variant="secondary"><a target="_blank" rel="noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(" ")}&text=${enc}`}><Send className="h-4 w-4" />تيليغرام</a></Button>
          <Button asChild variant="outline"><a href={`mailto:${email}?subject=${encodeURIComponent("التقرير الشهري - " + title)}&body=${enc}`}><Mail className="h-4 w-4" />البريد الإلكتروني</a></Button>
        </div>
      </section>
      </>}

      <TelegramCard />
    </main>
  );
}

function ChartCard({ title, data }: { title: string; data: { name: string; qty: number; profit: number }[] }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-bold">{title}</h2>
      {data.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">لا بيانات</p> : (
        <div className="h-72" dir="ltr">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10 }}
                interval={0}
                angle={-30}
                textAnchor="end"
                height={70}
                tickMargin={8}
                tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + "…" : v)}
              />
              <YAxis tick={{ fontSize: 11 }} width={48} />
              <Tooltip formatter={(v: number, n) => (n === "profit" ? [fmt(v), "الربح"] : [v, "الكمية"])} />
              <Bar dataKey="profit" fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="qty" fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

type SendPayload = { report_type: "daily" | "weekly" | "monthly" | "test"; date?: string; month?: string };

function SendButton({ payload, label = "إرسال إلى تيليجرام", variant = "secondary" }: { payload: SendPayload; label?: string; variant?: "secondary" | "outline" }) {
  const send = useServerFn(sendTelegramReport);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const token = getToken();
      if (!token) throw new Error("سجّل دخول أولاً");
      const r = await send({ data: { ...payload, token } });
      if (r.ok) toast.success("تم الإرسال"); else toast.error(r.error);
    } catch (e) { toast.error(e instanceof Error ? e.message : "تعذّر الإرسال"); }
    setBusy(false);
  };
  return <Button variant={variant} disabled={busy} onClick={run}><Send className="h-4 w-4" />{busy ? "جارِ الإرسال..." : label}</Button>;
}

function LowStockCard({ parts }: { parts: { id: string; part_name: string; stock_quantity: number; min_stock_alert: number }[] }) {
  const low = parts.filter((p) => p.stock_quantity <= p.min_stock_alert).sort((a, b) => a.stock_quantity - b.stock_quantity);
  return (
    <div className="mb-6 rounded-xl border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4 text-destructive" />تنبيهات القطع القريبة من النفاد ({low.length})</h2>
      {low.length === 0 ? <p className="text-sm text-muted-foreground">كل القطع متوفرة بكمية كافية.</p> : (
        <div className="grid gap-1 text-sm sm:grid-cols-2">
          {low.map((p) => <div key={p.id} className="flex justify-between rounded-md bg-destructive/5 px-3 py-1.5"><span>{p.part_name}</span><b className="text-destructive">{p.stock_quantity === 0 ? "نفدت" : `${p.stock_quantity} متبقي`}</b></div>)}
        </div>
      )}
    </div>
  );
}

function DailyView({ day, setDay, sales, expenses, parts }: { day: string; setDay: (d: string) => void; sales: SaleRow[]; expenses: { amount: number | string; expense_date: string }[]; parts: { id: string; part_name: string; stock_quantity: number; min_stock_alert: number }[] }) {
  const period: Period = { kind: "daily", date: day };
  const r = useMemo(() => periodSummary(sales, expenses, parts, period), [sales, expenses, parts, day]);
  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">التقرير اليومي</h1>
        <div className="flex gap-2">
          <Input type="date" dir="ltr" className="h-9 w-44" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          <SendButton payload={{ report_type: "daily", date: day }} />
          <SendButton payload={{ report_type: "weekly" }} label="إرسال الأسبوعي" variant="outline" />
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" />طباعة</Button>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[{ l: "إجمالي المبيعات", v: fmt(r.revenue) }, { l: "إجمالي المصاريف", v: fmt(r.totalExpenses) }, { l: "تكلفة البضاعة", v: fmt(r.cost) }, { l: "عدد القطع المباعة", v: String(r.unitsSold) }].map((c) => (
          <div key={c.l} className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{c.l}</p><p className="text-2xl font-bold">{c.v}</p></div>
        ))}
      </div>
      <div className={`mb-6 rounded-2xl p-6 text-center ${r.net >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
        <p className="font-medium">{r.net >= 0 ? "صافي الربح" : "صافي الخسارة"} — {day}</p>
        <p className="text-5xl font-extrabold">{fmt(r.net)}</p>
      </div>
      <div className="mb-6 rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-bold">أكثر القطع حركة اليوم</h2>
        {r.top.length === 0 ? <p className="text-sm text-muted-foreground">لا مبيعات بهذا اليوم</p> : r.top.map((t) => (
          <div key={t.name} className="flex justify-between border-b py-1.5 text-sm last:border-0"><span>{t.name}</span><b>× {t.qty}</b></div>
        ))}
      </div>
      <LowStockCard parts={parts} />
    </>
  );
}

function TelegramCard() {
  return (
    <section className="no-print mt-6 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold"><CalendarClock className="h-5 w-5 text-primary" />إعدادات إرسال تيليجرام</h2>
          <div className="mt-2 grid gap-1 text-sm">
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-success" />التقرير اليومي والأسبوعي والشهري: يتم إرسالها تلقائياً حسب الإعدادات (الإعدادات ← التقارير التلقائية)</p>
            
          </div>
        </div>
        <SendButton payload={{ report_type: "test" }} label="تجربة الاتصال" variant="outline" />
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><PlugZap className="h-3 w-3" />بتوقيت دمشق</p>
    </section>
  );
}
