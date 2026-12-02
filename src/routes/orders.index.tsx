import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Search, CheckSquare, Square, X, CheckCircle2, Ban, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ordersQuery, settingsQuery, ORDER_STATUS, type Order } from "@/lib/data";
import { whatsappLink } from "@/lib/invoice";
import { setPayment, cancelOrder } from "@/lib/orders";
import { fmt } from "@/lib/finance";
import type { OrderStatus } from "@/lib/db-types";

export const Route = createFileRoute("/orders/")({
  head: () => ({
    meta: [
      { title: "الفواتير | asmar Rover & Jaguar Parts" },
      { name: "description", content: "كل الطلبات والفواتير: مدفوع، دين، جزئي." },
      { property: "og:title", content: "الفواتير | asmar Parts" },
      { property: "og:description", content: "الفواتير والطلبات." },
    ],
  }),
  component: OrdersPage,
});

type F = "all" | OrderStatus | "debt";

function OrdersPage() {
  const { data: orders = [], isLoading } = useQuery(ordersQuery);
  const { data: settings } = useQuery(settingsQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [f, setF] = useState<F>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const term = q.trim().toLowerCase();
  const list = orders.filter((o) =>
    (!term || o.customer_name.toLowerCase().includes(term) || (o.customer_phone ?? "").includes(term) || String(o.invoice_no) === term.replace("#", "")) &&
    (f === "all" || (f === "debt" ? o.status === "unpaid" || o.status === "partial" : o.status === f)));
  const debt = orders.filter((o) => o.status === "unpaid" || o.status === "partial").reduce((a, o) => a + o.total - o.paid_amount, 0);
  const sel = list.filter((o) => selected.includes(o.id));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const count = (s: F) => orders.filter((o) => (s === "debt" ? o.status === "unpaid" || o.status === "partial" : o.status === s)).length;
  const pill = (on: boolean) => `h-11 rounded-xl border-2 px-4 font-black transition ${on ? "border-transparent bg-brand-lime text-white" : "bg-card hover:border-brand-lime"}`;

  const bulk = async (fn: (o: Order) => Promise<void>, ok: string) => {
    setBusy(true);
    let done = 0;
    for (const o of sel) { try { await fn(o); done++; } catch (e) { toast.error(`#${o.invoice_no}: ${(e as Error).message}`); } }
    setBusy(false); setSelected([]);
    await qc.invalidateQueries();
    if (done) toast.success(`${ok} (${done})`);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black">الفواتير</h1>
        <span className="rounded-xl bg-header px-4 py-2 font-black text-white">ديون الزبائن: <span className="num text-red-400">{fmt(debt)}</span></span>
        <Button className="mr-auto" asChild><Link to="/cars">+ بيع جديد</Link></Button>
      </div>
      <div className="relative mb-3">
        <Search className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input className="pr-10" placeholder="ابحث باسم الزبون أو الرقم أو رقم الفاتورة..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={pill(f === "all")} onClick={() => setF("all")}>الكل ({orders.length})</button>
        <button className={pill(f === "debt")} onClick={() => setF("debt")}>💸 عليه دين ({count("debt")})</button>
        <button className={pill(f === "paid")} onClick={() => setF("paid")}>✓ مدفوع ({count("paid")})</button>
        <button className={pill(f === "cancelled")} onClick={() => setF("cancelled")}>ملغى ({count("cancelled")})</button>
      </div>

      {sel.length > 0 && (
        <div className="sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-brand-lime bg-header p-2 text-white">
          <button onClick={() => setSelected([])} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-header-hover" aria-label="إلغاء"><X /></button>
          <b className="num text-xl">{sel.length} محدد</b>
          <Button size="sm" disabled={busy} className="bg-success" onClick={() => void bulk((o) => setPayment(o, o.total), "تم تسجيلها مدفوعة")}><CheckCircle2 />تحديد كمدفوع</Button>
          <Button size="sm" variant="destructive" disabled={busy} className="mr-auto" onClick={() => { if (confirm(`إلغاء ${sel.length} فاتورة وإرجاع القطع للمخزون؟`)) void bulk(cancelOrder, "تم الإلغاء"); }}><Ban />إلغاء</Button>
        </div>
      )}

      <div className="grid gap-2">
        {list.map((o) => {
          const st = ORDER_STATUS[o.status]; const on = selected.includes(o.id);
          return (
            <div key={o.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 bg-card p-3 ${on ? "border-brand-lime bg-brand-lime/5" : ""}`}>
              <button aria-label="تحديد" onClick={() => toggle(o.id)}>{on ? <CheckSquare className="h-7 w-7 text-brand-lime" /> : <Square className="h-7 w-7 text-muted-foreground" />}</button>
              <Link to="/orders/$orderId" params={{ orderId: o.id }} className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <span className="num text-lg text-muted-foreground">#{o.invoice_no}</span>
                <div className="min-w-0 flex-1">
                  <b className="text-xl">{o.customer_name}</b>
                  <p className="truncate text-sm font-bold text-muted-foreground">{new Date(o.created_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })} · {o.created_by_name} · {o.items.map((i) => i.part_name).join("، ")}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm font-black ${st.cls}`}>{st.label}</span>
                <div className="text-left">
                  <b className="num block text-2xl">{fmt(o.total)}</b>
                  {(o.status === "partial" || o.status === "unpaid") && <span className="num text-sm text-destructive">باقي {fmt(o.total - o.paid_amount)}</span>}
                </div>
              </Link>
              <Button size="icon" variant="ghost" asChild aria-label="واتساب">
                <a href={whatsappLink(o, o.items, settings?.shop ?? {})} target="_blank" rel="noreferrer"><MessageCircle className="text-[#25D366]" /></a>
              </Button>
            </div>
          );
        })}
        {!isLoading && list.length === 0 && <p className="py-12 text-center text-lg font-bold text-muted-foreground">ما في فواتير</p>}
      </div>
    </main>
  );
}
