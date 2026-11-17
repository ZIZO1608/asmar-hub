import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Plus, Package, ImageUp } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HeroBanner } from "@/components/app/Brand";
import { CarDialog } from "@/components/app/CarDialog";
import { carsQuery, partsQuery, stockLevel, fileToDataUrl } from "@/lib/data";
import { fmt } from "@/lib/finance";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { brand?: "Land Rover" | "Jaguar" | undefined } => ({
    brand: s["brand"] === "Land Rover" || s["brand"] === "Jaguar" ? s["brand"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "كتالوج السيارات | Asmar Rover & Jaguar Parts" },
      { name: "description", content: "كتالوج قطع تبديل رانج روفر وجاغوار مع المخزون المشترك وتسجيل المبيعات." },
      { property: "og:title", content: "Asmar Rover & Jaguar Parts" },
      { property: "og:description", content: "كتالوج قطع تبديل رانج روفر وجاغوار." },
    ],
  }),
  component: Index,
});

function Index() {
  const { brand } = Route.useSearch();
  const { data: cars = [], isLoading } = useQuery(carsQuery);
  const { data: parts = [] } = useQuery(partsQuery);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const term = q.trim().toLowerCase();
  const qc = useQueryClient();
  const changeImage = async (carId: string, file?: File) => {
    if (!file) return;
    const { error } = await supabase.from("cars").update({ image_url: await fileToDataUrl(file) }).eq("id", carId);
    if (error) return void toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["cars"] });
    toast.success("تم تحديث الصورة");
  };

  const shownCars = cars.filter((c) => (!brand || c.brand === brand) && (!term || `${c.name} ${c.name_ar ?? ""}`.toLowerCase().includes(term)));
  const foundParts = term ? parts.filter((p) => p.part_name.toLowerCase().includes(term) || p.part_number.toLowerCase().includes(term)) : [];
  const carName = (id: string) => cars.find((c) => c.id === id)?.name ?? "";

  return (
    <div>
      <HeroBanner />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="h-10 pr-9" placeholder="ابحث عن سيارة أو اسم/رقم قطعة..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex gap-2">
            {(["الكل", "Land Rover", "Jaguar"] as const).map((b) => {
              const v = b === "الكل" ? undefined : b;
              return (
                <Link key={b} to="/" search={{ brand: v }}
                  className={`rounded-full border px-4 py-2 text-sm ${brand === v ? "bg-primary text-primary-foreground" : "bg-card"}`}>{b}</Link>
              );
            })}
            <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" />سيارة</Button>
          </div>
        </div>

        {foundParts.length > 0 && (
          <section className="mb-8 rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-bold">قطع مطابقة للبحث ({foundParts.length})</h2>
            <div className="divide-y">
              {foundParts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div><b>{p.part_name}</b> <span dir="ltr" className="text-muted-foreground">{p.part_number}</span></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={stockLevel(p) !== "ok" ? "font-bold text-destructive" : ""}>المتوفر: {p.stock_quantity}</span>
                    <span>{fmt(p.wholesale_price)}</span>
                    {p.carIds.map((id) => (
                      <Link key={id} to="/cars/$carId" params={{ carId: id }}><Badge variant="secondary">{carName(id)}</Badge></Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {isLoading ? <p className="text-center text-muted-foreground">جارِ التحميل...</p> : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shownCars.map((c) => {
              const cp = parts.filter((p) => p.carIds.includes(c.id));
              const units = cp.reduce((a, p) => a + p.stock_quantity, 0);
              return (
                <Link key={c.id} to="/cars/$carId" params={{ carId: c.id }}
                  className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-elegant">
                  <div className="relative aspect-[16/10] bg-muted">
                    <label onClick={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.querySelector("input")?.click(); }} className="absolute left-2 top-2 z-10 flex cursor-pointer items-center gap-1 rounded-full bg-card/90 px-3 py-1 text-xs font-medium shadow">
                      <ImageUp className="h-3.5 w-3.5" />تعديل الصورة
                      <input type="file" accept="image/*" className="hidden" onClick={(e) => e.stopPropagation()} onChange={(e) => { void changeImage(c.id, e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    {c.image && <img src={c.image} alt={c.name} loading="lazy" width={1024} height={640} className="h-full w-full object-contain transition group-hover:scale-105" />}
                  </div>
                  <div className="flex items-center justify-between p-4">
                    <div>
                      {c.name_ar && <h3 className="font-bold">{c.name_ar}</h3>}
                      <p dir="ltr" className={`text-right ${c.name_ar ? "text-sm text-muted-foreground" : "font-bold"}`}>{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.brand} · {c.model_years}</p>
                    </div>
                    <div className="text-left">
                      <div className="flex items-center gap-1 text-sm font-bold text-primary"><Package className="h-4 w-4" />{cp.length} قطعة</div>
                      <p className="text-xs text-muted-foreground">{units} حبة بالمخزون</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
      {adding && <CarDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
