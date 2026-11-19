import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Plus, Pencil, ShoppingCart, Link2, Trash2, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SellDialog } from "@/components/app/SellDialog";
import { PartDialog } from "@/components/app/PartDialog";
import { YearRangeDialog } from "@/components/app/YearRangeDialog";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { carsQuery, partsQuery, yearRangesQuery, rangeText, stockLevel, type Part, type YearRange } from "@/lib/data";
import { fmt } from "@/lib/finance";

export const Route = createFileRoute("/cars/$carId")({
  head: () => ({
    meta: [
      { title: "قطع السيارة | Asmar Rover & Jaguar Parts" },
      { name: "description", content: "القطع المتوافقة مع السيارة، المخزون المشترك، وتسجيل البيع السريع." },
      { property: "og:title", content: "قطع السيارة | Asmar Parts" },
      { property: "og:description", content: "القطع المتوافقة وتسجيل البيع السريع." },
    ],
  }),
  component: CarPage,
});

function CarPage() {
  const { carId } = Route.useParams();
  const { data: cars = [] } = useQuery(carsQuery);
  const { data: parts = [], isLoading } = useQuery(partsQuery);
  const [selling, setSelling] = useState<Part | null>(null);
  const [editing, setEditing] = useState<Part | "new" | null>(null);
  const car = cars.find((c) => c.id === carId);
  const { data: allRanges = [] } = useQuery(yearRangesQuery);
  const ranges = allRanges.filter((r) => r.car_id === carId);
  const rangeIdsHere = new Set(ranges.map((r) => r.id));
  const [sel, setSel] = useState<string>("all");
  const [rangeEdit, setRangeEdit] = useState<YearRange | "new" | null>(null);
  const qc = useQueryClient();
  const carParts = parts.filter((p) => p.carIds.includes(carId));
  const myRanges = (p: Part) => ranges.filter((r) => p.rangeIds.includes(r.id));
  const uncategorized = carParts.filter((p) => !p.rangeIds.some((id) => rangeIdsHere.has(id)));
  const list = sel === "all" ? carParts : sel === "none" ? uncategorized : carParts.filter((p) => p.rangeIds.includes(sel));
  const delRange = async (r: YearRange) => {
    const n = carParts.filter((p) => p.rangeIds.includes(r.id)).length;
    if (!confirm(n ? `فيه ${n} قطعة مربوطة بـ ${rangeText(r)}. القطع ما رح تنحذف بس رح ترجع "غير مصنف". متأكد؟` : `حذف ${rangeText(r)}؟`)) return;
    const { error } = await supabase.from("car_year_ranges").delete().eq("id", r.id);
    if (error) return void toast.error(error.message);
    if (sel === r.id) setSel("all");
    await qc.invalidateQueries();
    toast.success("تم الحذف");
  };
  const pill = (active: boolean) => `flex items-center gap-2 rounded-xl border px-4 py-2 text-sm transition ${active ? "border-primary bg-primary text-primary-foreground shadow-elegant" : "bg-card hover:border-primary"}`;
  const nameOf = (id: string) => cars.find((c) => c.id === id)?.name ?? "";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowRight className="h-4 w-4" />العودة للكتالوج
      </Link>
      <div className="mb-6 flex flex-col items-center gap-4 rounded-2xl bg-hero p-5 text-primary-foreground md:flex-row">
        {car?.image && <img src={car.image} alt={car.name} className="h-32 w-52 rounded-xl bg-card object-contain" />}
        <div className="flex-1 text-center md:text-right">
          <h1 dir="ltr" className="font-display text-2xl font-bold md:text-right">{car?.name ?? "..."}</h1>
          <p className="opacity-80">{car?.brand} · {car?.model_years} · {carParts.length} قطعة متوافقة</p>
        </div>
        <Button variant="secondary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" />إضافة قطعة</Button>
      </div>

      <section className="mb-6 rounded-2xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold"><CalendarRange className="h-5 w-5 text-primary" />مدى السنوات / الموديلات</h2>
          <Button size="sm" variant="outline" onClick={() => setRangeEdit("new")}><Plus className="h-4 w-4" />إضافة سنوات</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={pill(sel === "all")} onClick={() => setSel("all")}>الكل <span className="opacity-70">({carParts.length})</span></button>
          {ranges.map((r) => (
            <div key={r.id} className={pill(sel === r.id)}>
              <button onClick={() => setSel(r.id)} className="flex items-center gap-2">
                <b dir="ltr">{rangeText(r)}</b>{r.label && <span className="opacity-80">· {r.label}</span>}
                <span className="opacity-70">({carParts.filter((p) => p.rangeIds.includes(r.id)).length})</span>
              </button>
              <button aria-label="تعديل المدى" onClick={() => setRangeEdit(r)}><Pencil className="h-3.5 w-3.5" /></button>
              <button aria-label="حذف المدى" onClick={() => void delRange(r)}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
          <button className={pill(sel === "none")} onClick={() => setSel("none")}>غير مصنف / كل السنوات <span className="opacity-70">({uncategorized.length})</span></button>
        </div>
      </section>

      {isLoading ? <p className="text-center text-muted-foreground">جارِ التحميل...</p> : list.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">لا توجد قطع هنا بعد.</p>
      ) : (
        <div className="grid gap-3">
          {list.map((p) => {
            const lvl = stockLevel(p);
            const others = p.carIds.filter((id) => id !== carId);
            return (
              <div key={p.id} className={`flex flex-col gap-3 rounded-xl border bg-card p-4 md:flex-row md:items-center ${lvl !== "ok" ? "border-destructive/50 bg-destructive/5" : ""}`}>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{p.part_name}</h3>
                    <Badge variant="outline">{p.category}</Badge>
                    <span dir="ltr" className="text-xs text-muted-foreground">{p.part_number}</span>
                    {myRanges(p).map((r) => <Badge key={r.id} variant="secondary" dir="ltr">{rangeText(r)}</Badge>)}
                  </div>
                  {others.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                      <Badge className="bg-accent text-accent-foreground"><Link2 className="h-3 w-3" />قطعة مشتركة</Badge>
                      <span className="text-muted-foreground">مع:</span>
                      {others.map((id) => <Link key={id} to="/cars/$carId" params={{ carId: id }} className="underline-offset-2 hover:underline">{nameOf(id)}</Link>)}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-5 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">المتوفر</p>
                    <p className={`text-xl font-bold ${lvl === "ok" ? "text-primary" : "text-destructive"}`}>{p.stock_quantity}</p>
                    {lvl !== "ok" && <p className="text-[10px] font-bold text-destructive">{lvl === "out" ? "نفدت" : "أوشكت على النفاد"}</p>}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">سعر الجملة</p>
                    <p className="text-xl font-bold">{fmt(p.wholesale_price)}</p>
                  </div>
                  <Button disabled={p.stock_quantity <= 0} onClick={() => setSelling(p)}><ShoppingCart className="h-4 w-4" />تسجيل بيع</Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(p)} aria-label="تعديل"><Pencil className="h-4 w-4" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {selling && <SellDialog key={selling.id} part={selling} carId={carId} onClose={() => setSelling(null)} />}
      {editing && <PartDialog part={editing === "new" ? undefined : editing} defaultCarId={carId} defaultRangeId={sel !== "all" && sel !== "none" ? sel : undefined} onClose={() => setEditing(null)} />}
      {rangeEdit && <YearRangeDialog carId={carId} range={rangeEdit === "new" ? undefined : rangeEdit} onClose={() => setRangeEdit(null)} />}
    </main>
  );
}
