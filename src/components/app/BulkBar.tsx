import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X, Trash2, PackagePlus, Fuel, Tags, Unlink, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { db } from "@/lib/db";
import { CATEGORIES, FUEL_LABEL, type FuelType } from "@/lib/data";
import { fetchRows, logActivity, loggedDelete, loggedUpdate, partSnapshot, partSteps, deletedSnapshot } from "@/lib/history";

async function bulkStock(ids: string[], mode: "add" | "set", n: number) {
  const before = await fetchRows("parts", { id: ids });
  const after = before.map((r) => ({ ...r, stock_quantity: Math.max(0, mode === "add" ? Number(r["stock_quantity"]) + n : n) }));
  const { error } = await db.from("parts").upsert(after as never, { onConflict: "id" });
  if (error) throw new Error(error.message);
  await logActivity({
    action: "bulk", entity: "part", summary: `${mode === "add" ? (n >= 0 ? `زيادة ${n}` : `إنقاص ${-n}`) : `تحديد الكمية ${n}`} لـ ${ids.length} قطعة`,
    steps: [{ kind: "rows", table: "parts", pk: ["id"], before, after }],
  });
}

export function BulkBar({ ids, carId, onClear }: { ids: string[]; carId?: string; onClear: () => void }) {
  const qc = useQueryClient();
  const [stockOpen, setStockOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries(); toast.success(ok); onClear(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const setField = (patch: Record<string, unknown>, label: string) =>
    run(() => loggedUpdate("parts", ["id"], { id: ids }, patch, { action: "bulk", entity: "part", summary: `${label} لـ ${ids.length} قطعة` }), "تم التعديل");

  const remove = () => {
    if (!confirm(`حذف ${ids.length} قطعة نهائياً؟ (فيك تتراجع بعدين)`)) return;
    void run(async () => {
      const before = await partSnapshot(ids);
      const { error } = await db.from("parts").delete().in("id", ids);
      if (error) throw new Error(error.message);
      await logActivity({ action: "bulk", entity: "part", summary: `حذف ${ids.length} قطعة`, steps: partSteps(before, deletedSnapshot(before)) });
    }, "تم الحذف — فيك تتراجع");
  };

  const unlink = () => {
    if (!carId || !confirm(`فك ربط ${ids.length} قطعة عن هالسيارة؟`)) return;
    void run(() => loggedDelete("car_parts_compatibility", ["car_id", "part_id"], { car_id: carId, part_id: ids }, { action: "bulk", entity: "part", summary: `فك ربط ${ids.length} قطعة عن سيارة` }), "تم");
  };

  return (
    <>
      <div className="no-print sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-brand-lime bg-header p-2 text-white shadow-elegant">
        <button onClick={onClear} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-header-hover" aria-label="إلغاء التحديد"><X /></button>
        <b className="num ml-2 text-xl">{ids.length} محدد</b>
        <Button size="sm" disabled={busy} onClick={() => setStockOpen(true)}><PackagePlus />الكمية</Button>
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger asChild><Button size="sm" variant="secondary" disabled={busy}><Fuel />المحرك<ChevronDown /></Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>نوع المحرك</DropdownMenuLabel><DropdownMenuSeparator />
            {(Object.keys(FUEL_LABEL) as FuelType[]).map((k) => <DropdownMenuItem key={k} className="text-base" onSelect={() => void setField({ fuel_type: k }, `محرك: ${FUEL_LABEL[k]}`)}>{FUEL_LABEL[k]}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger asChild><Button size="sm" variant="secondary" disabled={busy}><Tags />التصنيف<ChevronDown /></Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>التصنيف</DropdownMenuLabel><DropdownMenuSeparator />
            {CATEGORIES.map((c) => <DropdownMenuItem key={c} className="text-base" onSelect={() => void setField({ category: c }, `تصنيف: ${c}`)}>{c}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        {carId && <Button size="sm" variant="secondary" disabled={busy} onClick={unlink}><Unlink />فك الربط</Button>}
        <Button size="sm" variant="destructive" disabled={busy} onClick={remove} className="mr-auto"><Trash2 />حذف</Button>
      </div>
      {stockOpen && <StockDialog count={ids.length} onClose={() => setStockOpen(false)} onApply={(mode, n) => { setStockOpen(false); void run(() => bulkStock(ids, mode, n), "تم تحديث الكميات"); }} />}
    </>
  );
}

function StockDialog({ count, onClose, onApply }: { count: number; onClose: () => void; onApply: (mode: "add" | "set", n: number) => void }) {
  const [n, setN] = useState(1);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle className="text-2xl font-black">تعديل كمية {count} قطعة</DialogTitle></DialogHeader>
        <Input type="number" inputMode="numeric" className="h-16 text-center text-4xl font-black" value={n} onChange={(e) => setN(Number(e.target.value))} />
        <div className="grid grid-cols-3 gap-2">
          <Button size="lg" onClick={() => onApply("add", Math.abs(n))}>+ زيادة</Button>
          <Button size="lg" variant="outline" onClick={() => onApply("add", -Math.abs(n))}>− إنقاص</Button>
          <Button size="lg" variant="secondary" onClick={() => onApply("set", Math.max(0, n))}>= تحديد</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
