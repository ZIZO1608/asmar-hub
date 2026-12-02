import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Plus, Pencil, ShoppingCart, Link2, Trash2, CalendarRange, CheckSquare, Square, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SellDialog } from "@/components/app/SellDialog";
import { PartDialog } from "@/components/app/PartDialog";
import { YearRangeDialog } from "@/components/app/YearRangeDialog";
import { BulkBar } from "@/components/app/BulkBar";
import {
  carsQuery, partsQuery, yearRangesQuery, rangeText, stockLevel, carYears, fitsYear, fitsFuel, FUEL_LABEL,
  type Part, type YearRange, type FuelType,
} from "@/lib/data";
import { loggedDelete } from "@/lib/history";
import { fmt } from "@/lib/finance";

type Search = { year?: number | undefined; fuel?: FuelType | undefined };

export const Route = createFileRoute("/cars/$carId")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    year: Number.isInteger(Number(s["year"])) && Number(s["year"]) > 1900 ? Number(s["year"]) : undefined,
    fuel: s["fuel"] === "diesel" || s["fuel"] === "petrol" || s["fuel"] === "both" ? (s["fuel"] as FuelType) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "قطع السيارة | asmar Rover & Jaguar Parts" },
      { name: "description", content: "اختار السنة ونوع المحرك وشوف القطع المتوافقة وبيع بسرعة." },
      { property: "og:title", content: "قطع السيارة | asmar Parts" },
      { property: "og:description", content: "القطع المتوافقة وتسجيل البيع السريع." },
    ],
  }),
  component: CarPage,
});

function CarPage() {
  const { carId } = Route.useParams();
  const { year, fuel } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: cars = [] } = useQuery(carsQuery);
  const { data: parts = [], isLoading } = useQuery(partsQuery);
  const { data: allRanges = [] } = useQuery(yearRangesQuery);
  const [selling, setSelling] = useState<Part | null>(null);
  const [editing, setEditing] = useState<Part | "new" | null>(null);
  const [rangeEdit, setRangeEdit] = useState<YearRange | "new" | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [manageYears, setManageYears] = useState(false);
  const qc = useQueryClient();

  const car = cars.find((c) => c.id === carId);
  const ranges = allRanges.filter((r) => r.car_id === carId);
  const years = carYears(car, ranges);
  const carParts = parts.filter((p) => p.carIds.includes(carId));
  // year === 0 means "all years"
  const pickedYear = year === undefined ? undefined : year;
  const list = carParts.filter((p) => fitsYear(p, ranges, pickedYear && pickedYear > 0 ? pickedYear : null) && fitsFuel(p, fuel ?? null));
  const nameOf = (id: string) => { const c = cars.find((x) => x.id === id); return c?.name_ar ?? c?.name ?? ""; };
  const setSearch = (s: Search) => void navigate({ search: s, replace: true });

  const step = years.length && pickedYear === undefined ? "year" : fuel === undefined ? "fuel" : "parts";
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const delRange = async (r: YearRange) => {
    const n = carParts.filter((p) => p.rangeIds.includes(r.id)).length;
    if (!confirm(n ? `فيه ${n} قطعة مربوطة بـ ${rangeText(r)}. القطع ما رح تنحذف بس رح ترجع لكل السنوات. متأكد؟` : `حذف ${rangeText(r)}؟`)) return;
    try {
      await loggedDelete("car_year_ranges", ["id"], { id: r.id }, { entity: "year_range", summary: `حذف سنوات ${rangeText(r)} من ${car?.name ?? ""}` });
    } catch (e) { return void toast.error((e as Error).message); }
    await qc.invalidateQueries();
    toast.success("تم الحذف");
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-5">
      <Link to="/cars" className="mb-3 inline-flex items-center gap-1 text-lg font-extrabold text-muted-foreground hover:text-primary">
        <ArrowRight className="h-5 w-5" />كل السيارات
      </Link>

      <div className="mb-5 flex flex-col items-center gap-4 rounded-3xl bg-hero p-5 text-white md:flex-row">
        {car?.image && <img src={car.image} alt={car.name} className="h-28 w-48 rounded-2xl bg-white object-contain" />}
        <div className="flex-1 text-center md:text-right">
          <h1 className="text-3xl font-black">{car?.name_ar ?? car?.name ?? "..."}</h1>
          <p dir="ltr" className="font-bold opacity-80 md:text-right">{car?.name}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 md:justify-start">
            {pickedYear !== undefined && <Chip onClick={() => setSearch({})}>{pickedYear > 0 ? `سنة ${pickedYear}` : "كل السنوات"} ✕</Chip>}
            {fuel && <Chip onClick={() => setSearch({ year: pickedYear })}>{FUEL_LABEL[fuel]} ✕</Chip>}
          </div>
        </div>
        <Button size="lg" variant="secondary" onClick={() => setEditing("new")}><Plus />إضافة قطعة</Button>
      </div>

      {/* Step 1 — year */}
      {step === "year" && (
        <section className="rounded-3xl border-2 bg-card p-5">
          <StepTitle n={1} title="شو سنة السيارة؟" />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {years.map((y) => (
              <button key={y} onClick={() => setSearch({ year: y })} className="num h-20 rounded-2xl border-2 bg-background text-3xl transition hover:border-brand-lime hover:bg-brand-lime hover:text-white">{y}</button>
            ))}
            <button onClick={() => setSearch({ year: 0 })} className="col-span-3 h-16 rounded-2xl border-2 border-dashed text-xl font-black hover:border-brand-lime sm:col-span-2">كل السنوات</button>
          </div>
          <YearManager open={manageYears} onToggle={() => setManageYears(!manageYears)} ranges={ranges} carParts={carParts} onEdit={setRangeEdit} onDelete={delRange} />
        </section>
      )}

      {/* Step 2 — fuel */}
      {step === "fuel" && (
        <section className="rounded-3xl border-2 bg-card p-5">
          <StepTitle n={years.length ? 2 : 1} title="ديزل ولا بنزين؟" />
          <div className="grid gap-3 sm:grid-cols-3">
            <FuelBtn emoji="⛽" label="ديزل" cls="hover:bg-[#1f2937]" onClick={() => setSearch({ year: pickedYear, fuel: "diesel" })} />
            <FuelBtn emoji="🔥" label="بنزين" cls="hover:bg-[#b45309]" onClick={() => setSearch({ year: pickedYear, fuel: "petrol" })} />
            <FuelBtn emoji="🔧" label="الكل" cls="hover:bg-brand-lime" onClick={() => setSearch({ year: pickedYear, fuel: "both" })} />
          </div>
          {years.length > 0 && <Button variant="ghost" className="mt-4" onClick={() => setSearch({})}><RotateCcw />رجوع لاختيار السنة</Button>}
        </section>
      )}

      {/* Step 3 — parts */}
      {step === "parts" && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-black">القطع <span className="num text-primary">({list.length})</span></h2>
            <div className="mr-auto flex gap-2">
              <Button variant="outline" onClick={() => setManageYears(!manageYears)}><CalendarRange />السنوات</Button>
              <Button variant={selectMode ? "default" : "outline"} onClick={() => { setSelectMode(!selectMode); setSelected([]); }}><CheckSquare />تحديد</Button>
            </div>
          </div>
          {manageYears && <div className="mb-4 rounded-3xl border-2 bg-card p-4"><YearManager open onToggle={() => setManageYears(false)} ranges={ranges} carParts={carParts} onEdit={setRangeEdit} onDelete={delRange} /></div>}
          {selectMode && (
            <div className="mb-3 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelected(list.map((p) => p.id))}>تحديد الكل ({list.length})</Button>
            </div>
          )}
          <BulkBar ids={selected} carId={carId} onClear={() => { setSelected([]); }} />

          {isLoading ? <p className="py-12 text-center text-lg font-bold text-muted-foreground">جارِ التحميل...</p> : list.length === 0 ? (
            <div className="py-12 text-center">
              <p className="mb-4 text-xl font-bold text-muted-foreground">ما في قطع لهالاختيار.</p>
              <Button size="lg" onClick={() => setEditing("new")}><Plus />أضف أول قطعة</Button>
            </div>
          ) : (
            <div className="grid gap-3">
              {list.map((p) => {
                const lvl = stockLevel(p);
                const others = p.carIds.filter((id) => id !== carId);
                const isSel = selected.includes(p.id);
                return (
                  <div key={p.id} onClick={selectMode ? () => toggle(p.id) : undefined}
                    className={`flex flex-col gap-3 rounded-2xl border-2 bg-card p-4 md:flex-row md:items-center ${lvl !== "ok" ? "border-destructive/60 bg-destructive/5" : ""} ${isSel ? "!border-brand-lime ring-2 ring-brand-lime/40" : ""} ${selectMode ? "cursor-pointer" : ""}`}>
                    {selectMode && (isSel ? <CheckSquare className="h-7 w-7 shrink-0 text-brand-lime" /> : <Square className="h-7 w-7 shrink-0 text-muted-foreground" />)}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl font-black">{p.part_name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="font-bold text-muted-foreground">{p.part_number}</span>
                        <Badge variant="outline" className="text-sm">{p.category}</Badge>
                        <Badge variant="secondary" className="text-sm">{FUEL_LABEL[p.fuel_type]}</Badge>
                        {ranges.filter((r) => p.rangeIds.includes(r.id)).map((r) => <Badge key={r.id} variant="secondary" dir="ltr" className="text-sm">{rangeText(r)}</Badge>)}
                      </div>
                      {others.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1 text-sm font-bold">
                          <Badge className="bg-accent text-accent-foreground"><Link2 className="h-3 w-3" />مشتركة</Badge>
                          {others.map((id) => <span key={id} className="text-muted-foreground">{nameOf(id)}</span>)}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-center">
                      <div>
                        <p className="text-sm font-bold text-muted-foreground">المتوفر</p>
                        <p className={`num text-4xl ${lvl === "ok" ? "text-primary" : "text-destructive"}`}>{p.stock_quantity}</p>
                        {lvl !== "ok" && <p className="text-xs font-black text-destructive">{lvl === "out" ? "نفدت!" : "قرب يخلص"}</p>}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-muted-foreground">الجملة</p>
                        <p className="num text-2xl">{fmt(p.wholesale_price)}</p>
                      </div>
                      {!selectMode && (
                        <>
                          <Button size="lg" disabled={p.stock_quantity <= 0} onClick={() => setSelling(p)}><ShoppingCart />بيع</Button>
                          <Button size="icon" variant="ghost" onClick={() => setEditing(p)} aria-label="تعديل"><Pencil /></Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {selling && <SellDialog key={selling.id} part={selling} carId={carId} onClose={() => setSelling(null)} />}
      {editing && <PartDialog part={editing === "new" ? undefined : editing} defaultCarId={carId}
        defaultRangeId={pickedYear ? ranges.find((r) => pickedYear >= r.start_year && pickedYear <= r.end_year)?.id : undefined}
        defaultFuel={fuel && fuel !== "both" ? fuel : undefined} onClose={() => setEditing(null)} />}
      {rangeEdit && <YearRangeDialog carId={carId} range={rangeEdit === "new" ? undefined : rangeEdit} onClose={() => setRangeEdit(null)} />}
    </main>
  );
}

const StepTitle = ({ n, title }: { n: number; title: string }) => (
  <h2 className="mb-4 flex items-center gap-3 text-2xl font-black">
    <span className="num grid h-10 w-10 place-items-center rounded-full bg-brand-lime text-xl text-white">{n}</span>{title}
  </h2>
);

const Chip = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="rounded-full bg-white/15 px-4 py-1.5 font-black hover:bg-white/25">{children}</button>
);

const FuelBtn = ({ emoji, label, cls, onClick }: { emoji: string; label: string; cls: string; onClick: () => void }) => (
  <button onClick={onClick} className={`flex h-28 items-center justify-center gap-3 rounded-3xl border-2 bg-background text-3xl font-black transition hover:border-transparent hover:text-white ${cls}`}>
    <span className="text-4xl">{emoji}</span>{label}
  </button>
);

function YearManager({ open, onToggle, ranges, carParts, onEdit, onDelete }: {
  open: boolean; onToggle: () => void; ranges: YearRange[]; carParts: Part[];
  onEdit: (r: YearRange | "new") => void; onDelete: (r: YearRange) => void;
}) {
  if (!open) return <Button variant="ghost" className="mt-4" onClick={onToggle}><CalendarRange />تعديل مدى السنوات</Button>;
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <b className="text-lg">مدى السنوات (الأجيال)</b>
        <Button size="sm" variant="outline" onClick={() => onEdit("new")}><Plus />إضافة</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {ranges.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-xl border-2 px-3 py-2">
            <b dir="ltr">{rangeText(r)}</b>{r.label && <span className="text-muted-foreground">· {r.label}</span>}
            <span className="text-muted-foreground">({carParts.filter((p) => p.rangeIds.includes(r.id)).length})</span>
            <button aria-label="تعديل" onClick={() => onEdit(r)}><Pencil className="h-4 w-4" /></button>
            <button aria-label="حذف" onClick={() => onDelete(r)}><Trash2 className="h-4 w-4 text-destructive" /></button>
          </div>
        ))}
        {!ranges.length && <p className="text-muted-foreground">ما في مدى سنوات — السنوات مأخوذة من سنوات الموديل.</p>}
      </div>
    </div>
  );
}
