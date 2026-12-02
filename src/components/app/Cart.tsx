import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShoppingCart, Trash2, Minus, Plus, CheckCircle2, MessageCircle, Printer, FileText, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cart, useCart, cartTotal, checkout } from "@/lib/cart";
import { settingsQuery } from "@/lib/data";
import { whatsappLink } from "@/lib/invoice";
import { fmt } from "@/lib/finance";
import type { OrderRow } from "@/lib/db-types";

/** Floating "current invoice" button, visible whenever something is in the cart. */
export function CartBar() {
  const { items, open } = useCart();
  const count = items.reduce((a, x) => a + x.quantity, 0);
  return (
    <>
      {items.length > 0 && !open && (
        <button onClick={() => cart.setOpen(true)}
          className="no-print fixed bottom-24 left-4 z-40 flex items-center gap-3 rounded-2xl border-2 border-brand-lime bg-header px-5 py-4 text-white shadow-[0_16px_40px_-10px_rgba(76,154,42,.8)] md:bottom-6">
          <span className="relative"><ShoppingCart className="h-7 w-7" /><span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-brand-lime text-sm font-black">{count}</span></span>
          <span className="text-right leading-tight"><span className="block text-xs text-header-muted">الفاتورة الحالية</span><b className="num text-xl">{fmt(cartTotal(items))}</b></span>
        </button>
      )}
      {open && <CheckoutDialog onClose={() => cart.setOpen(false)} />}
    </>
  );
}

type PayMode = "paid" | "unpaid" | "partial";

export function CheckoutDialog({ onClose }: { onClose: () => void }) {
  const { items } = useCart();
  const { data: settings } = useQuery(settingsQuery);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [discount, setDiscount] = useState(0);
  const [mode, setMode] = useState<PayMode>("paid");
  const [paid, setPaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ order: OrderRow; items: typeof items } | null>(null);

  const sub = cartTotal(items);
  const total = Math.max(sub - (discount || 0), 0);
  const paidAmount = mode === "paid" ? total : mode === "unpaid" ? 0 : Math.min(paid || 0, total);
  const invalid = !name.trim() || items.length === 0 || items.some((i) => i.quantity < 1 || i.quantity > i.stock || i.unit_price <= 0);

  const submit = async () => {
    setBusy(true);
    try {
      const order = await checkout({ customer_name: name, customer_phone: phone, paid_amount: paidAmount, discount: discount || 0, notes, items });
      setDone({ order, items });
      cart.clear();
      toast.success(`تم حفظ الفاتورة #${order.invoice_no}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "فشل الحفظ");
    } finally { setBusy(false); }
  };

  const modeBtn = (m: PayMode, label: string, cls: string) => (
    <button type="button" onClick={() => setMode(m)}
      className={`h-14 rounded-xl border-2 text-lg font-black transition ${mode === m ? `${cls} border-transparent text-white shadow-lg` : "bg-card hover:border-brand-lime"}`}>{label}</button>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        {done ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-20 w-20 text-success" />
            <h2 className="text-2xl font-black">تم حفظ الفاتورة #{done.order.invoice_no}</h2>
            <p className="num text-5xl text-primary">{fmt(Number(done.order.total))}</p>
            <p className="text-lg font-bold">{done.order.customer_name}</p>
            <div className="grid gap-3">
              <Button size="lg" className="bg-[#25D366] text-white hover:bg-[#1ebe5b]" asChild>
                <a href={whatsappLink(done.order, done.items, settings?.shop ?? {})} target="_blank" rel="noreferrer"><MessageCircle />إرسال الفاتورة على واتساب</a>
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button size="lg" variant="outline" asChild><Link to="/orders/$orderId" params={{ orderId: done.order.id }} search={{ print: true }} onClick={onClose}><Printer />طباعة</Link></Button>
                <Button size="lg" variant="outline" asChild><Link to="/orders/$orderId" params={{ orderId: done.order.id }} onClick={onClose}><FileText />فتح الفاتورة</Link></Button>
              </div>
              <Button size="lg" variant="ghost" onClick={onClose}>تم</Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader><DialogTitle className="text-2xl font-black">الفاتورة — {items.length} قطعة</DialogTitle></DialogHeader>
            <div className="grid gap-2">
              {items.map((i) => (
                <div key={i.part_id} className="rounded-xl border-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div><b className="text-lg">{i.part_name}</b> <span dir="ltr" className="text-sm text-muted-foreground">{i.part_number}</span></div>
                    <button aria-label="حذف" onClick={() => cart.remove(i.part_id)} className="text-destructive"><Trash2 /></button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="outline" onClick={() => cart.update(i.part_id, { quantity: Math.max(1, i.quantity - 1) })}><Minus /></Button>
                      <span className="num w-10 text-center text-2xl">{i.quantity}</span>
                      <Button size="icon" variant="outline" disabled={i.quantity >= i.stock} onClick={() => cart.update(i.part_id, { quantity: i.quantity + 1 })}><Plus /></Button>
                    </div>
                    <div className="flex items-center gap-1"><span className="font-bold">السعر $</span>
                      <Input type="number" inputMode="decimal" className="w-28" value={i.unit_price || ""} onChange={(e) => cart.update(i.part_id, { unit_price: Number(e.target.value) })} />
                    </div>
                    <b className="num mr-auto text-xl">{fmt(i.quantity * i.unit_price)}</b>
                  </div>
                  {i.quantity > i.stock && <p className="mt-1 font-bold text-destructive">المتوفر فقط {i.stock}</p>}
                </div>
              ))}
              {items.length === 0 && <p className="py-6 text-center text-muted-foreground">الفاتورة فارغة</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>اسم الزبون *</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="أبو محمد" autoFocus /></div>
              <div><Label>رقم الواتساب</Label><Input dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" /></div>
            </div>
            <div>
              <Label>الدفع</Label>
              <div className="grid grid-cols-3 gap-2">
                {modeBtn("paid", "مدفوع ✓", "bg-success")}
                {modeBtn("unpaid", "دين", "bg-destructive")}
                {modeBtn("partial", "جزئي", "bg-warning")}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {mode === "partial" && <div><Label>المبلغ المدفوع $</Label><Input type="number" inputMode="decimal" value={paid || ""} onChange={(e) => setPaid(Number(e.target.value))} /></div>}
              <div><Label>خصم $</Label><Input type="number" inputMode="decimal" value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} /></div>
              <div className={mode === "partial" ? "col-span-2" : ""}><Label>ملاحظة</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            </div>
            <div className="rounded-2xl bg-header p-4 text-white">
              <div className="flex items-center justify-between"><span className="text-lg font-bold">الإجمالي</span><b className="num text-4xl text-brand-lime">{fmt(total)}</b></div>
              {mode !== "paid" && <div className="mt-1 flex items-center justify-between text-header-muted"><span className="font-bold">الباقي على الزبون</span><b className="num text-2xl text-red-400">{fmt(total - paidAmount)}</b></div>}
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button size="lg" className="h-16 text-xl" disabled={invalid || busy} onClick={submit}><CheckCircle2 />{busy ? "لحظة..." : "تأكيد البيع وحفظ الفاتورة"}</Button>
              <Button size="lg" variant="outline" className="h-16" onClick={onClose} aria-label="إغلاق"><X /></Button>
            </div>
            {!name.trim() && items.length > 0 && <p className="text-center font-bold text-muted-foreground">اكتب اسم الزبون للمتابعة</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
