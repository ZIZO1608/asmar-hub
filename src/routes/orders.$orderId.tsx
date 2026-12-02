import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, MessageCircle, Printer, CheckCircle2, Ban, RotateCcw, Copy, HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InvoiceSheet } from "@/components/app/InvoiceSheet";
import { ordersQuery, settingsQuery, invoiceUrl } from "@/lib/data";
import { whatsappLink } from "@/lib/invoice";
import { setPayment, cancelOrder, reactivateOrder } from "@/lib/orders";
import { fmt } from "@/lib/finance";

export const Route = createFileRoute("/orders/$orderId")({
  validateSearch: (s: Record<string, unknown>): { print?: boolean } => (s["print"] === true || s["print"] === "true" ? { print: true } : {}),
  head: () => ({
    meta: [
      { title: "فاتورة | asmar Rover & Jaguar Parts" },
      { name: "description", content: "تفاصيل الفاتورة والدفع والإرسال على واتساب." },
      { property: "og:title", content: "فاتورة | asmar Parts" },
      { property: "og:description", content: "فاتورة." },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { orderId } = Route.useParams();
  const { print } = Route.useSearch();
  const { data: orders = [], isLoading } = useQuery(ordersQuery);
  const { data: settings } = useQuery(settingsQuery);
  const qc = useQueryClient();
  const [pay, setPay] = useState("");
  const [busy, setBusy] = useState(false);
  const o = orders.find((x) => x.id === orderId);

  useEffect(() => { if (print && o) setTimeout(() => window.print(), 400); }, [print, o]);

  if (isLoading) return <p className="py-12 text-center text-lg font-bold text-muted-foreground">جارِ التحميل...</p>;
  if (!o) return <p className="py-12 text-center text-lg font-bold">الفاتورة غير موجودة</p>;
  const remaining = o.total - o.paid_amount;

  const act = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries(); toast.success(ok); setPay(""); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-5">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link to="/orders" className="inline-flex items-center gap-1 text-lg font-extrabold text-muted-foreground hover:text-primary"><ArrowRight className="h-5 w-5" />الفواتير</Link>
        <div className="mr-auto flex flex-wrap gap-2">
          <Button className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" asChild>
            <a href={whatsappLink(o, o.items, settings?.shop ?? {})} target="_blank" rel="noreferrer"><MessageCircle />واتساب</a>
          </Button>
          <Button variant="outline" onClick={() => window.print()}><Printer />طباعة / PDF</Button>
          <Button variant="outline" onClick={() => { void navigator.clipboard.writeText(invoiceUrl(o)); toast.success("تم نسخ رابط الفاتورة"); }}><Copy />نسخ الرابط</Button>
        </div>
      </div>

      {o.status !== "cancelled" && remaining > 0 && (
        <div className="no-print mb-4 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-destructive/50 bg-destructive/5 p-3">
          <HandCoins className="h-7 w-7 text-destructive" />
          <b className="text-lg">باقي على الزبون <span className="num text-2xl text-destructive">{fmt(remaining)}</span></b>
          <div className="mr-auto flex flex-wrap gap-2">
            <Input type="number" inputMode="decimal" className="w-32" placeholder="دفعة $" value={pay} onChange={(e) => setPay(e.target.value)} />
            <Button disabled={busy || !(Number(pay) > 0)} onClick={() => void act(() => setPayment(o, o.paid_amount + Number(pay)), "تم تسجيل الدفعة")}>تسجيل دفعة</Button>
            <Button disabled={busy} className="bg-success" onClick={() => void act(() => setPayment(o, o.total), "صارت مدفوعة بالكامل")}><CheckCircle2 />دفع كامل</Button>
          </div>
        </div>
      )}

      <InvoiceSheet order={o} items={o.items} shop={settings?.shop ?? {}} />

      <div className="no-print mt-4 flex justify-center">
        {o.status === "cancelled"
          ? <Button variant="outline" disabled={busy} onClick={() => void act(() => reactivateOrder(o), "رجعت الفاتورة")}><RotateCcw />إرجاع الفاتورة</Button>
          : <Button variant="ghost" className="text-destructive" disabled={busy} onClick={() => { if (confirm("إلغاء الفاتورة وإرجاع القطع للمخزون؟")) void act(() => cancelOrder(o), "تم الإلغاء"); }}><Ban />إلغاء الفاتورة</Button>}
      </div>
    </main>
  );
}
