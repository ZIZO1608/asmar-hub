import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Car, FileText, Boxes, Receipt, BarChart3, History, AlertTriangle, ShoppingCart, Wallet, TrendingUp, HandCoins } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { HeroBanner } from "@/components/app/Brand";
import { SellDialog } from "@/components/app/SellDialog";
import { carsQuery, partsQuery, salesQuery, ordersQuery, stockLevel, ORDER_STATUS, FUEL_LABEL, type Part } from "@/lib/data";
import { shopDate } from "@/lib/reportSummary";
import { useAuth } from "@/lib/auth";
import { fmt } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "الرئيسية | asmar Rover & Jaguar Parts" },
      { name: "description", content: "لوحة المحل: مبيعات اليوم، الفواتير، المخزون والبيع السريع." },
      { property: "og:title", content: "asmar Rover & Jaguar Parts" },
      { property: "og:description", content: "إدارة محل قطع لاند روفر وجاغوار." },
    ],
  }),
  component: Home,
});

const TILES = [
  { to: "/cars", label: "بيع قطعة", sub: "اختار السيارة", icon: ShoppingCart, cls: "bg-brand-lime text-white" },
  { to: "/orders", label: "الفواتير", sub: "مدفوع / دين", icon: FileText, cls: "bg-header text-white" },
  { to: "/stock", label: "المخزون", sub: "كل القطع", icon: Boxes, cls: "bg-header text-white" },
  { to: "/expenses", label: "المصاريف", sub: "فواتير وإيجارات", icon: Receipt, cls: "bg-card" },
  { to: "/reports", label: "التقارير", sub: "الربح والخسارة", icon: BarChart3, cls: "bg-card" },
  { to: "/activity", label: "سجل النشاط", sub: "مين عمل شو", icon: History, cls: "bg-card" },
] as const;

function Home() {
  const { user } = useAuth();
  const { data: cars = [] } = useQuery(carsQuery);
  const { data: parts = [] } = useQuery(partsQuery);
  const { data: sales = [] } = useQuery(salesQuery);
  const { data: orders = [] } = useQuery(ordersQuery);
  const [q, setQ] = useState("");
  const [selling, setSelling] = useState<Part | null>(null);

  const today = shopDate(new Date());
  const todaySales = sales.filter((s) => shopDate(s.sale_date) === today);
  const revenue = todaySales.reduce((a, s) => a + Number(s.selling_price) * s.quantity_sold, 0);
  const profit = todaySales.reduce((a, s) => a + Number(s.total_profit), 0);
  const debt = orders.filter((o) => o.status === "unpaid" || o.status === "partial").reduce((a, o) => a + o.total - o.paid_amount, 0);
  const low = parts.filter((p) => stockLevel(p) !== "ok");

  const term = q.trim().toLowerCase();
  const found = term ? parts.filter((p) => p.part_name.toLowerCase().includes(term) || p.part_number.toLowerCase().includes(term)).slice(0, 12) : [];
  const foundCars = term ? cars.filter((c) => `${c.name} ${c.name_ar ?? ""}`.toLowerCase().includes(term)) : [];
  const carName = (id: string) => { const c = cars.find((x) => x.id === id); return c?.name_ar ?? c?.name ?? ""; };

  const hour = new Date().getHours();
  return (
    <div>
      <HeroBanner>
        <p className="mt-3 text-center text-xl font-black text-white">{hour < 12 ? "صباح الخير" : "مساء الخير"} {user?.display_name} 👋</p>
      </HeroBanner>
      <main className="mx-auto max-w-6xl px-4 pb-8">
        <div className="relative z-10 -mt-9 mb-6 rounded-3xl border-2 border-brand-lime bg-card p-3 shadow-elegant">
          <div className="relative">
            <Search className="absolute right-4 top-1/2 h-7 w-7 -translate-y-1/2 text-brand-lime" />
            <Input className="h-16 rounded-2xl border-0 pr-14 text-xl shadow-none focus-visible:ring-0" placeholder="ابحث: اسم قطعة، رقم قطعة أو سيارة..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {term && (
          <section className="mb-8 grid gap-2">
            {foundCars.map((c) => (
              <Link key={c.id} to="/cars/$carId" params={{ carId: c.id }} className="flex items-center gap-3 rounded-2xl border-2 bg-card p-3 hover:border-brand-lime">
                <Car className="h-7 w-7 text-brand-lime" /><b className="text-lg">{c.name_ar ?? c.name}</b><span dir="ltr" className="text-muted-foreground">{c.name}</span>
              </Link>
            ))}
            {found.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 bg-card p-3">
                <div className="min-w-0 flex-1">
                  <b className="text-lg">{p.part_name}</b> <span dir="ltr" className="text-muted-foreground">{p.part_number}</span>
                  <p className="truncate text-sm font-bold text-muted-foreground">{p.carIds.map(carName).join(" · ")} · {FUEL_LABEL[p.fuel_type]}</p>
                </div>
                <div className="text-center"><p className="text-xs font-bold text-muted-foreground">المتوفر</p><p className={`num text-3xl ${stockLevel(p) === "ok" ? "text-primary" : "text-destructive"}`}>{p.stock_quantity}</p></div>
                <Button size="lg" disabled={p.stock_quantity <= 0} onClick={() => setSelling(p)}><ShoppingCart />بيع</Button>
              </div>
            ))}
            {!found.length && !foundCars.length && <p className="py-6 text-center text-lg font-bold text-muted-foreground">ما في نتائج لـ "{q}"</p>}
          </section>
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Wallet} label="مبيعات اليوم" value={fmt(revenue)} tone="text-primary" />
          <Stat icon={TrendingUp} label="ربح اليوم" value={fmt(profit)} tone={profit >= 0 ? "text-success" : "text-destructive"} />
          <Stat icon={HandCoins} label="ديون على الزبائن" value={fmt(debt)} tone={debt > 0 ? "text-destructive" : "text-muted-foreground"} to="/orders" />
          <Stat icon={AlertTriangle} label="قطع قرب النفاد" value={String(low.length)} tone={low.length ? "text-destructive" : "text-success"} to="/stock" />
        </section>

        <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3">
          {TILES.map((t) => (
            <Link key={t.to} to={t.to} className={`group flex min-h-32 flex-col justify-between rounded-3xl border-2 p-5 shadow-sm transition hover:-translate-y-1 hover:border-brand-lime hover:shadow-elegant ${t.cls}`}>
              <t.icon className="h-10 w-10" />
              <div><p className="text-2xl font-black">{t.label}</p><p className="font-bold opacity-70">{t.sub}</p></div>
            </Link>
          ))}
        </section>

        {orders.length > 0 && (
          <section className="rounded-3xl border-2 bg-card p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-black">آخر الفواتير</h2><Link to="/orders" className="font-bold text-primary">الكل ←</Link></div>
            <div className="divide-y">
              {orders.slice(0, 5).map((o) => (
                <Link key={o.id} to="/orders/$orderId" params={{ orderId: o.id }} className="flex items-center gap-3 py-3 hover:bg-muted/50">
                  <span className="num text-muted-foreground">#{o.invoice_no}</span>
                  <b className="flex-1 text-lg">{o.customer_name}</b>
                  <span className={`rounded-full px-3 py-1 text-sm font-black ${ORDER_STATUS[o.status].cls}`}>{ORDER_STATUS[o.status].label}</span>
                  <b className="num text-xl">{fmt(o.total)}</b>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      {selling && <SellDialog part={selling} carId={selling.carIds[0] ?? null} onClose={() => setSelling(null)} />}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone, to }: { icon: typeof Wallet; label: string; value: string; tone: string; to?: "/orders" | "/stock" }) {
  const body = (
    <>
      <div className="flex items-center gap-2 font-extrabold text-muted-foreground"><Icon className="h-5 w-5" />{label}</div>
      <p className={`num mt-1 text-3xl md:text-4xl ${tone}`}>{value}</p>
    </>
  );
  return to
    ? <Link to={to} className="rounded-3xl border-2 bg-card p-4 transition hover:border-brand-lime">{body}</Link>
    : <div className="rounded-3xl border-2 bg-card p-4">{body}</div>;
}
