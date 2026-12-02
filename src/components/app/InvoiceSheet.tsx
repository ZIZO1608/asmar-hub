import { LOGO_SRC } from "@/components/app/Brand";
import { ORDER_STATUS } from "@/lib/data";
import { fmt } from "@/lib/finance";
import type { OrderRow, ShopInfo } from "@/lib/db-types";

type Item = { part_name: string; part_number: string | null; quantity: number; unit_price: number };

/** The printable invoice (used inside the app and on the customer's public link). */
export function InvoiceSheet({ order, items, shop }: { order: Omit<OrderRow, "share_key" | "created_by">; items: Item[]; shop: ShopInfo }) {
  const remaining = Number(order.total) - Number(order.paid_amount);
  const st = ORDER_STATUS[order.status];
  return (
    <article className="mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border-2 bg-white text-black shadow-elegant print:rounded-none print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-black p-6 text-white print:[print-color-adjust:exact] print:[-webkit-print-color-adjust:exact]">
        <img src={LOGO_SRC} alt="asmar" className="h-20 w-auto" />
        <div className="text-left">
          <p className="text-sm font-bold text-[#9fd08a]">فاتورة</p>
          <p className="num text-4xl">#{order.invoice_no}</p>
          <p className="font-bold opacity-80">{new Date(order.created_at).toLocaleDateString("en-GB")}</p>
        </div>
      </header>
      <div className="h-1.5 bg-gradient-to-l from-[#2F6B1F] via-[#4C9A2A] to-[#2F6B1F] print:[print-color-adjust:exact]" />
      <section className="grid gap-4 p-6 sm:grid-cols-2">
        <div>
          <p className="text-sm font-bold text-neutral-500">الزبون</p>
          <p className="text-2xl font-black">{order.customer_name}</p>
          {order.customer_phone && <p dir="ltr" className="text-right font-bold text-neutral-600">{order.customer_phone}</p>}
        </div>
        <div className="sm:text-left">
          <p className="text-sm font-bold text-neutral-500">{shop.name || "asmar Rover & Jaguar Parts"}</p>
          {shop.address && <p className="font-bold">{shop.address}</p>}
          {shop.phone && <p dir="ltr" className="font-bold sm:text-left">{shop.phone}</p>}
          <span className={`mt-2 inline-block rounded-full px-4 py-1 text-base font-black print:[print-color-adjust:exact] ${st.cls}`}>{st.label}</span>
        </div>
      </section>
      <table className="w-full text-right">
        <thead className="bg-neutral-100 print:[print-color-adjust:exact]">
          <tr><th className="p-3">القطعة</th><th className="p-3 text-center">الكمية</th><th className="p-3">السعر</th><th className="p-3">المجموع</th></tr>
        </thead>
        <tbody>
          {items.map((i, k) => (
            <tr key={k} className="border-t">
              <td className="p-3"><b className="text-lg">{i.part_name}</b>{i.part_number && <div dir="ltr" className="text-right text-sm text-neutral-500">{i.part_number}</div>}</td>
              <td className="num p-3 text-center text-xl">{i.quantity}</td>
              <td className="num p-3 text-lg">{fmt(Number(i.unit_price))}</td>
              <td className="num p-3 text-lg">{fmt(i.quantity * Number(i.unit_price))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="grid gap-2 border-t-2 p-6 text-lg">
        {Number(order.discount) > 0 && <Row label="المجموع قبل الخصم" value={fmt(Number(order.subtotal))} />}
        {Number(order.discount) > 0 && <Row label="الخصم" value={`- ${fmt(Number(order.discount))}`} />}
        <div className="flex items-center justify-between rounded-2xl bg-black px-4 py-3 text-white print:[print-color-adjust:exact]">
          <b className="text-xl">الإجمالي</b><b className="num text-4xl text-[#7ed957]">{fmt(Number(order.total))}</b>
        </div>
        <Row label="المدفوع" value={fmt(Number(order.paid_amount))} />
        {remaining > 0 && order.status !== "cancelled" && <Row label="الباقي" value={fmt(remaining)} strong />}
      </section>
      {(order.notes || shop.invoice_note) && (
        <footer className="border-t p-6 text-center font-bold text-neutral-600">
          {order.notes && <p className="mb-1">{order.notes}</p>}
          {shop.invoice_note && <p>{shop.invoice_note}</p>}
        </footer>
      )}
    </article>
  );
}

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex items-center justify-between px-1 ${strong ? "text-red-600" : ""}`}>
    <span className="font-bold">{label}</span><b className="num text-2xl">{value}</b>
  </div>
);
