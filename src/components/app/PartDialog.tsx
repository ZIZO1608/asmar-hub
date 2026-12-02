import { useState } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2 } from "lucide-react";
import { db as supabase } from "@/lib/db";
import { carsQuery, yearRangesQuery, rangeText, CATEGORIES, FUEL_LABEL, type FuelType, type Part } from "@/lib/data";
import { partSnapshot, partSteps, deletedSnapshot, logActivity } from "@/lib/history";

export function PartDialog({ part, defaultCarId, defaultRangeId, defaultFuel, onClose }: { part?: Part | undefined; defaultCarId?: string; defaultRangeId?: string | undefined; defaultFuel?: FuelType | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: cars = [] } = useQuery(carsQuery);
  const [f, setF] = useState({
    part_name: part?.part_name ?? "", part_number: part?.part_number ?? "", category: part?.category ?? "محرك",
    stock_quantity: part?.stock_quantity ?? 1, wholesale_price: part?.wholesale_price ?? 0, min_stock_alert: part?.min_stock_alert ?? 2,
    fuel_type: (part?.fuel_type ?? defaultFuel ?? "both") as FuelType,
  });
  const [carIds, setCarIds] = useState<string[]>(part?.carIds ?? (defaultCarId ? [defaultCarId] : []));
  const { data: ranges = [] } = useQuery(yearRangesQuery);
  const [rangeIds, setRangeIds] = useState<string[]>(part?.rangeIds ?? (defaultRangeId ? [defaultRangeId] : []));
  const toggleRange = (id: string, on: boolean) => setRangeIds(on ? [...rangeIds, id] : rangeIds.filter((x) => x !== id));
  const [busy, setBusy] = useState(false);
  const [cq, setCq] = useState("");
  const addBrand = (b: string) => setCarIds([...new Set([...carIds, ...cars.filter((c) => c.brand === b).map((c) => c.id)])]);
  const shown = cars.filter((c) => !cq || `${c.name} ${c.name_ar ?? ""}`.toLowerCase().includes(cq.toLowerCase()));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });

  const save = async () => {
    if (!f.part_name || !f.part_number || carIds.length === 0) return void toast.error("أكمل الاسم والرقم واختر سيارة واحدة على الأقل");
    setBusy(true);
    const before = part ? await partSnapshot([part.id]) : null;
    let id = part?.id;
    if (id) {
      const { error } = await supabase.from("parts").update(f).eq("id", id);
      if (error) { setBusy(false); return void toast.error(error.message); }
      await supabase.from("car_parts_compatibility").delete().eq("part_id", id);
      await supabase.from("part_year_ranges").delete().eq("part_id", id);
    } else {
      const { data, error } = await supabase.from("parts").insert(f).select("id").single();
      if (error) { setBusy(false); return void toast.error(error.message); }
      id = data.id;
    }
    const { error } = await supabase.from("car_parts_compatibility").insert(carIds.map((car_id) => ({ car_id, part_id: id! })));
    const keep = rangeIds.filter((r) => carIds.includes(ranges.find((x) => x.id === r)?.car_id ?? ""));
    const r2 = keep.length ? await supabase.from("part_year_ranges").insert(keep.map((year_range_id) => ({ year_range_id, part_id: id! }))) : { error: null };
    setBusy(false);
    if (error || r2.error) return void toast.error((error ?? r2.error)!.message);
    const after = await partSnapshot([id!]);
    const empty = { parts: [], compat: [], ranges: [], sales: [], items: [] };
    await logActivity({ action: part ? "update" : "create", entity: "part", entityId: id!, summary: `${part ? "تعديل" : "إضافة"} قطعة: ${f.part_name} (الكمية ${f.stock_quantity})`, steps: partSteps(before ?? empty, after) });
    await qc.invalidateQueries();
    toast.success("تم الحفظ");
    onClose();
  };

  const remove = async () => {
    if (!part || !confirm(`حذف القطعة "${part.part_name}" نهائياً من كل السيارات؟ (فيك تتراجع بعدين)`)) return;
    setBusy(true);
    const before = await partSnapshot([part.id]);
    const { error } = await supabase.from("parts").delete().eq("id", part.id);
    setBusy(false);
    if (error) return void toast.error(error.message);
    await logActivity({ action: "delete", entity: "part", entityId: part.id, summary: `حذف قطعة: ${part.part_name}`, steps: partSteps(before, deletedSnapshot(before)) });
    await qc.invalidateQueries();
    toast.success("تم الحذف — اضغط تراجع إذا بدك ترجعها");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{part ? "تعديل قطعة" : "إضافة قطعة جديدة"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>اسم القطعة</Label><Input value={f.part_name} onChange={(e) => set("part_name", e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>رقم القطعة</Label><Input dir="ltr" value={f.part_number} onChange={(e) => set("part_number", e.target.value)} /></div>
            <div><Label>التصنيف</Label>
              <select className="h-12 w-full rounded-xl border-2 bg-card px-3 text-lg" value={f.category} onChange={(e) => set("category", e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>الكمية</Label><Input type="number" value={f.stock_quantity} onChange={(e) => set("stock_quantity", Number(e.target.value))} /></div>
            <div><Label>سعر الجملة</Label><Input type="number" value={f.wholesale_price} onChange={(e) => set("wholesale_price", Number(e.target.value))} /></div>
            <div><Label>حد التنبيه</Label><Input type="number" value={f.min_stock_alert} onChange={(e) => set("min_stock_alert", Number(e.target.value))} /></div>
          </div>
          <div>
            <Label>نوع المحرك</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["diesel", "petrol", "both"] as const).map((k) => (
                <button key={k} type="button" onClick={() => set("fuel_type", k)}
                  className={`h-12 rounded-xl border-2 font-black transition ${f.fuel_type === k ? "border-transparent bg-brand-lime text-white" : "bg-card hover:border-brand-lime"}`}>{k === "diesel" ? "⛽ " : k === "petrol" ? "🔥 " : ""}{FUEL_LABEL[k]}</button>
              ))}
            </div>
          </div>
          <div>
            <Label>السيارات المتوافقة (يمكن اختيار أكثر من سيارة)</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input className="h-8 flex-1" placeholder="بحث عن سيارة..." value={cq} onChange={(e) => setCq(e.target.value)} />
              <Button type="button" size="sm" variant="outline" onClick={() => addBrand("Land Rover")}>كل السيارات</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCarIds([])}>مسح</Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">تم اختيار {carIds.length} سيارة — المخزون واحد مشترك بينها</p>
            <div className="mt-2 grid max-h-56 grid-cols-1 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
              {shown.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={carIds.includes(c.id)} onCheckedChange={(v) => setCarIds(v ? [...carIds, c.id] : carIds.filter((x) => x !== c.id))} />
                  <span>{c.name_ar ?? c.name} <span dir="ltr" className="text-xs text-muted-foreground">{c.name_ar ? c.name : ""}</span></span>
                </label>
              ))}
            </div>
          </div>
          {carIds.some((cid) => ranges.some((r) => r.car_id === cid)) && (
            <div>
              <Label>مدى السنوات (اختياري — بدون اختيار = كل السنوات)</Label>
              <div className="mt-2 grid gap-2 rounded-lg border p-3">
                {cars.filter((c) => carIds.includes(c.id) && ranges.some((r) => r.car_id === c.id)).map((c) => (
                  <div key={c.id} className="text-sm">
                    <p className="mb-1 font-medium">{c.name_ar ?? c.name}</p>
                    <div className="flex flex-wrap gap-3">
                      {ranges.filter((r) => r.car_id === c.id).map((r) => (
                        <label key={r.id} className="flex items-center gap-1.5">
                          <Checkbox checked={rangeIds.includes(r.id)} onCheckedChange={(v) => toggleRange(r.id, !!v)} />
                          <span dir="ltr">{rangeText(r)}</span>{r.label && <span className="text-xs text-muted-foreground">({r.label})</span>}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          {part && <Button variant="outline" disabled={busy} onClick={remove} className="text-destructive"><Trash2 />حذف</Button>}
          <Button size="lg" disabled={busy} onClick={save} className="flex-1">حفظ</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
