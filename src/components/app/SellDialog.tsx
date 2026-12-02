import { useState } from "react";
import { toast } from "sonner";
import { Minus, Plus, ShoppingCart, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saleProfit, fmt } from "@/lib/finance";
import { cart } from "@/lib/cart";
import type { Part } from "@/lib/data";

/** Step 1 of a sale: how many and at what price. Then sell now or keep adding to the invoice. */
export function SellDialog({ part, carId, onClose }: { part: Part | null; carId: string | null; onClose: () => void }) {
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState("");
  if (!part) return null;
  const p = Number(price) || 0;
  const profit = saleProfit(p, part.wholesale_price, qty);
  const invalid = qty < 1 || qty > part.stock_quantity || p <= 0;

  const add = (openCheckout: boolean) => {
    cart.add({ part_id: part.id, car_id: carId, part_name: part.part_name, part_number: part.part_number, quantity: qty, unit_price: p, wholesale_price: part.wholesale_price, stock: part.stock_quantity });
    onClose();
    if (openCheckout) cart.setOpen(true);
    else toast.success(`أُضيفت ${part.part_name} للفاتورة`);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="sm:max-w-lg">
        <DialogHeader><DialogTitle className="text-2xl font-black">بيع: {part.part_name}</DialogTitle></DialogHeader>
        <div className="grid gap-5">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-muted p-3"><p className="font-bold text-muted-foreground">سعر الجملة</p><p className="num text-3xl">{fmt(part.wholesale_price)}</p></div>
            <div className="rounded-2xl bg-muted p-3"><p className="font-bold text-muted-foreground">المتوفر</p><p className={`num text-3xl ${part.stock_quantity <= part.min_stock_alert ? "text-destructive" : "text-primary"}`}>{part.stock_quantity}</p></div>
          </div>
          <div>
            <Label>الكمية</Label>
            <div className="flex items-center justify-center gap-4">
              <Button size="icon" variant="outline" className="h-16 w-16 rounded-2xl" onClick={() => setQty(Math.max(1, qty - 1))}><Minus className="!size-7" /></Button>
              <span className="num w-20 text-center text-6xl">{qty}</span>
              <Button size="icon" variant="outline" className="h-16 w-16 rounded-2xl" disabled={qty >= part.stock_quantity} onClick={() => setQty(qty + 1)}><Plus className="!size-7" /></Button>
            </div>
          </div>
          <div>
            <Label>سعر البيع للحبة ($)</Label>
            <Input type="number" inputMode="decimal" className="h-16 text-center text-3xl font-black" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus placeholder="0" />
          </div>
          <div className={`rounded-2xl border-2 border-dashed p-3 text-center ${profit >= 0 ? "border-success" : "border-destructive"}`}>
            <p className="font-bold text-muted-foreground">الربح</p>
            <p className={`num text-4xl ${profit >= 0 ? "text-success" : "text-destructive"}`}>{fmt(profit)}</p>
          </div>
          <div className="grid gap-2">
            <Button size="lg" className="h-16 text-xl" disabled={invalid} onClick={() => add(true)}><Zap />بيع الآن</Button>
            <Button size="lg" variant="outline" disabled={invalid} onClick={() => add(false)}><ShoppingCart />أضف للفاتورة وكمّل</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
