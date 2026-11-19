import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { isValidYearRange, type YearRange } from "@/lib/data";

export function YearRangeDialog({ carId, range, onClose }: { carId: string; range?: YearRange | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const [start, setStart] = useState(range?.start_year ?? new Date().getFullYear() - 4);
  const [end, setEnd] = useState(range?.end_year ?? new Date().getFullYear());
  const [label, setLabel] = useState(range?.label ?? "");
  const [busy, setBusy] = useState(false);
  const ok = isValidYearRange(start, end);

  const save = async () => {
    if (!ok) return void toast.error("إلى سنة لازم تكون أكبر أو مساوية لـ من سنة");
    setBusy(true);
    const row = { car_id: carId, start_year: start, end_year: end, label: label.trim() || null };
    const { error } = range
      ? await supabase.from("car_year_ranges").update(row).eq("id", range.id)
      : await supabase.from("car_year_ranges").insert(row);
    setBusy(false);
    if (error) return void toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["year_ranges"] });
    toast.success("تم الحفظ");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>{range ? "تعديل مدى السنوات" : "إضافة سنوات"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>من سنة</Label><Input type="number" dir="ltr" value={start} onChange={(e) => setStart(Number(e.target.value))} /></div>
            <div><Label>إلى سنة</Label><Input type="number" dir="ltr" value={end} onChange={(e) => setEnd(Number(e.target.value))} /></div>
          </div>
          {!ok && <p className="text-sm text-destructive">إلى سنة لازم تكون أكبر أو مساوية لـ من سنة</p>}
          <div><Label>ملاحظة / كود الجيل (اختياري)</Label><Input value={label} placeholder="مثلاً L405 أو فيس ليفت" onChange={(e) => setLabel(e.target.value)} /></div>
        </div>
        <DialogFooter><Button disabled={busy || !ok} onClick={save} className="w-full">حفظ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
