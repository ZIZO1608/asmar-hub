import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Pencil, ShoppingCart, CheckSquare, Square, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SellDialog } from "@/components/app/SellDialog";
import { PartDialog } from "@/components/app/PartDialog";
import { BulkBar } from "@/components/app/BulkBar";
import { carsQuery, partsQuery, stockLevel, CATEGORIES, FUEL_LABEL, type Part, type FuelType } from "@/lib/data";
import { fmt } from "@/lib/finance";

export const Route = createFileRoute("/stock")({
  head: () => ({
    meta: [
      { title: "المخزون | asmar Rover & Jaguar Parts" },
      { name: "description", content: "كل القطع بالمخزون مع الفلترة والتعديل الجماعي." },
      { property: "og:title", content: "المخزون | asmar Parts" },
      { property: "og:description", content: "إدارة المخزون." },
    ],
  }),
  component: StockPage,
});

type Filter = "all" | "low" | "out";

function StockPage() {
  const { data: parts = [], isLoading } = useQuery(partsQuery);
  const { data: cars = [] } = useQuery(carsQuery);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [cat, setCat] = useState("all");
  const [fuel, setFuel] = useState<FuelType | "all">("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [selling, setSelling] = useState<Part | null>(null);
  const [editing, setEditing] = useState<Part | "new" | null>(null);

  const term = q.trim().toLowerCase();
  const list = parts.filter((p) =>
    (!term || p.part_name.toLowerCase().includes(term) || p.part_number.toLowerCase().includes(term)) &&
    (filter === "all" || (filter === "out" ? p.stock_quantity <= 0 : stockLevel(p) !== "ok")) &&
    (cat === "all" || p.category === cat) && (fuel === "all" || p.fuel_type === fuel));
  const value = list.reduce((a, p) => a + p.stock_quantity * p.wholesale_price, 0);
  const carName = (id: string) => { const c = cars.find((x) => x.id === id); return c?.name_ar ?? c?.name ?? ""; };
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allSel = list.length > 0 && list.every((p) => selected.includes(p.id));
  const pill = (on: boolean) => `h-11 rounded-xl border-2 px-4 font-black transition ${on ? "border-transparent bg-brand-lime text-white" : "bg-card hover:border-brand-lime"}`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black">المخزون</h1>
        <span className="rounded-xl bg-header px-4 py-2 font-black text-white">قيمة البضاعة: <span className="num text-brand-lime">{fmt(value)}</span></span>
        <Button className="mr-auto" onClick={() => setEditing("new")}><Plus />قطعة جديدة</Button>
      </div>
      <div className="mb-3 relative">
        <Search className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input className="pr-10" placeholder="ابحث باسم أو رقم القطعة..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={pill(filter === "all")} onClick={() => setFilter("all")}>الكل ({parts.length})</button>
        <button className={pill(filter === "low")} onClick={() => setFilter("low")}>⚠️ قرب النفاد ({parts.filter((p) => stockLevel(p) !== "ok").length})</button>
        <button className={pill(filter === "out")} onClick={() => setFilter("out")}>🚨 نفدت ({parts.filter((p) => p.stock_quantity <= 0).length})</button>
        <select className="h-11 rounded-xl border-2 bg-card px-3" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">كل التصنيفات</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="h-11 rounded-xl border-2 bg-card px-3" value={fuel} onChange={(e) => setFuel(e.target.value as FuelType | "all")}>
          <option value="all">كل المحركات</option>{(Object.keys(FUEL_LABEL) as FuelType[]).map((k) => <option key={k} value={k}>{FUEL_LABEL[k]}</option>)}
        </select>
      </div>

      <BulkBar ids={selected} onClear={() => setSelected([])} />

      <div className="overflow-x-auto rounded-2xl border-2 bg-card">
        <table className="w-full text-right">
          <thead className="bg-header text-white">
            <tr>
              <th className="p-3"><button aria-label="تحديد الكل" onClick={() => setSelected(allSel ? [] : list.map((p) => p.id))}>{allSel ? <CheckSquare className="text-brand-lime" /> : <Square />}</button></th>
              <th className="p-3">القطعة</th><th className="p-3">السيارات</th><th className="p-3">المحرك</th>
              <th className="p-3 text-center">المتوفر</th><th className="p-3">الجملة</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const lvl = stockLevel(p); const sel = selected.includes(p.id);
              return (
                <tr key={p.id} className={`border-t-2 ${sel ? "bg-brand-lime/10" : lvl !== "ok" ? "bg-destructive/5" : ""}`}>
                  <td className="p-3"><button aria-label="تحديد" onClick={() => toggle(p.id)}>{sel ? <CheckSquare className="text-brand-lime" /> : <Square className="text-muted-foreground" />}</button></td>
                  <td className="p-3"><b className="text-lg">{p.part_name}</b><div dir="ltr" className="text-right text-sm font-bold text-muted-foreground">{p.part_number} · {p.category}</div></td>
                  <td className="max-w-56 p-3 text-sm font-bold text-muted-foreground">{p.carIds.map(carName).join("، ")}</td>
                  <td className="p-3 font-bold">{FUEL_LABEL[p.fuel_type]}</td>
                  <td className={`num p-3 text-center text-3xl ${lvl === "ok" ? "text-primary" : "text-destructive"}`}>{p.stock_quantity}</td>
                  <td className="num p-3 text-lg">{fmt(p.wholesale_price)}</td>
                  <td className="whitespace-nowrap p-3">
                    <Button size="sm" disabled={p.stock_quantity <= 0} onClick={() => setSelling(p)}><ShoppingCart />بيع</Button>
                    <Button size="icon" variant="ghost" onClick={() => setEditing(p)} aria-label="تعديل"><Pencil /></Button>
                  </td>
                </tr>
              );
            })}
            {!isLoading && list.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-lg font-bold text-muted-foreground">ما في قطع</td></tr>}
          </tbody>
        </table>
      </div>
      {selling && <SellDialog part={selling} carId={selling.carIds[0] ?? null} onClose={() => setSelling(null)} />}
      {editing && <PartDialog part={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </main>
  );
}
