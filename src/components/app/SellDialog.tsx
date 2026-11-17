import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { saleProfit, fmt } from "@/lib/finance";
import type { Part } from "@/lib/data";

export function SellDialog({ part, carId, onClose }: { part: Part | null; carId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ profit: number; left: number } | null>(null);
  if (!part) return null;
  const p = Number(price) || 0;
  const profit = saleProfit(p, part.wholesale_price, qty);
  const invalid = qty < 1 || qty > part.stock_quantity || p <= 0;

  const submit = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("record_sale", { p_part_id: part.id, p_car_id: carId, p_qty: qty, p_price: p, ...(notes ? { p_notes: notes } : {}) });
    setBusy(false);
    if (error) return void toast.error(error.message);
    await qc.invalidateQueries();
    const left = part.stock_quantity - qty;
    setDone({ profit: Number(data?.total_profit ?? profit), left });
    toast.success("تم تسجيل البيع");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>تسجيل بيع: {part.part_name}</DialogTitle></DialogHeader>
        {done ? (
          <div className="space-y-3 text-center">
            <p className="text-muted-foreground">ربح هذه البيعة</p>
            <p className={`text-4xl font-bold ${done.profit >= 0 ? "text-success" : "text-destructive"}`}>{fmt(done.profit)}</p>
            <p className={done.left <= part.min_stock_alert ? "font-bold text-destructive" : "text-muted-foreground"}>
              الكمية المتبقية في المستودع: {done.left} {done.left === 0 ? "— نفدت القطعة!" : done.left <= part.min_stock_alert ? "— أوشكت على النفاد" : ""}
            </p>
            <Button className="w-full" onClick={onClose}>تم</Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4">
              <div className="flex justify-between rounded-lg bg-muted p-3 text-sm">
                <span>سعر الجملة: <b>{fmt(part.wholesale_price)}</b></span>
                <span>المتوفر: <b>{part.stock_quantity}</b></span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>الكمية</Label><Input type="number" min={1} max={part.stock_quantity} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
                <div><Label>سعر المبيع للحبة ($)</Label><Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} autoFocus /></div>
              </div>
              <div><Label>ملاحظات</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
              <div className="rounded-lg border-2 border-dashed p-4 text-center">
                <p className="text-sm text-muted-foreground">الربح المتوقع = ({fmt(p)} − {fmt(part.wholesale_price)}) × {qty}</p>
                <p className={`text-3xl font-bold ${profit >= 0 ? "text-success" : "text-destructive"}`}>{fmt(profit)}</p>
              </div>
              {qty > part.stock_quantity && <p className="text-sm text-destructive">الكمية أكبر من المتوفر</p>}
            </div>
            <DialogFooter><Button disabled={invalid || busy} onClick={submit} className="w-full">تأكيد البيع</Button></DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
