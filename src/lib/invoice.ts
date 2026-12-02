import { fmt } from "./finance";
import { invoiceUrl, waPhone, ORDER_STATUS } from "./data";
import type { OrderRow, ShopInfo } from "./db-types";

type Item = { part_name: string; quantity: number; unit_price: number };

export function invoiceText(o: OrderRow, items: Item[], shop: ShopInfo) {
  const remaining = Number(o.total) - Number(o.paid_amount);
  const lines = [
    `*${shop.name || "asmar Rover & Jaguar Parts"}*`,
    `فاتورة رقم #${o.invoice_no}`,
    `الزبون: ${o.customer_name}`,
    `التاريخ: ${new Date(o.created_at).toLocaleDateString("en-GB")}`,
    "",
    ...items.map((i) => `• ${i.part_name} × ${i.quantity} = ${fmt(i.quantity * Number(i.unit_price))}`),
    "",
    ...(Number(o.discount) > 0 ? [`الخصم: ${fmt(Number(o.discount))}`] : []),
    `*الإجمالي: ${fmt(Number(o.total))}*`,
    `المدفوع: ${fmt(Number(o.paid_amount))}`,
    ...(remaining > 0 && o.status !== "cancelled" ? [`*الباقي: ${fmt(remaining)}*`] : []),
    `الحالة: ${ORDER_STATUS[o.status].label}`,
    "",
    `رابط الفاتورة: ${invoiceUrl(o)}`,
    ...(shop.invoice_note ? ["", shop.invoice_note] : []),
    ...(shop.phone ? [`📞 ${shop.phone}`] : []),
  ];
  return lines.join("\n");
}

export function whatsappLink(o: OrderRow, items: Item[], shop: ShopInfo) {
  const phone = waPhone(o.customer_phone);
  const text = encodeURIComponent(invoiceText(o, items, shop));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
