import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Plus, Package, ImageUp } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CarDialog } from "@/components/app/CarDialog";
import { carsQuery, partsQuery, fileToDataUrl } from "@/lib/data";
import { loggedUpdate } from "@/lib/history";

export const Route = createFileRoute("/cars/")({
  head: () => ({
    meta: [
      { title: "السيارات | asmar Rover & Jaguar Parts" },
      { name: "description", content: "اختار السيارة لتشوف قطعها وتبيع." },
      { property: "og:title", content: "السيارات | asmar Parts" },
      { property: "og:description", content: "كتالوج سيارات لاند روفر." },
    ],
  }),
  component: CarsPage,
});

function CarsPage() {
  const { data: cars = [], isLoading } = useQuery(carsQuery);
  const { data: parts = [] } = useQuery(partsQuery);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const qc = useQueryClient();
  const term = q.trim().toLowerCase();

  const changeImage = async (carId: string, name: string, file?: File) => {
    if (!file) return;
    try {
      await loggedUpdate("cars", ["id"], { id: carId }, { image_url: await fileToDataUrl(file) }, { entity: "car", summary: `تغيير صورة ${name}` });
    } catch (e) { return void toast.error((e as Error).message); }
    await qc.invalidateQueries({ queryKey: ["cars"] });
    toast.success("تم تحديث الصورة");
  };

  const shown = cars.filter((c) => !term || `${c.name} ${c.name_ar ?? ""}`.toLowerCase().includes(term));

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black">اختار السيارة</h1>
        <div className="relative min-w-60 flex-1">
          <Search className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input className="pr-10" placeholder="ابحث عن سيارة..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button variant="outline" onClick={() => setAdding(true)}><Plus />سيارة جديدة</Button>
      </div>

      {isLoading ? <p className="py-12 text-center text-lg font-bold text-muted-foreground">جارِ التحميل...</p> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => {
            const cp = parts.filter((p) => p.carIds.includes(c.id));
            const units = cp.reduce((a, p) => a + p.stock_quantity, 0);
            return (
              <Link key={c.id} to="/cars/$carId" params={{ carId: c.id }}
                className="group overflow-hidden rounded-3xl border-2 bg-card shadow-sm transition hover:-translate-y-1 hover:border-brand-lime hover:shadow-elegant">
                <div className="relative aspect-[16/10] bg-gradient-to-b from-muted to-card">
                  <label onClick={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.querySelector("input")?.click(); }} className="absolute left-2 top-2 z-10 flex cursor-pointer items-center gap-1 rounded-full bg-card/90 px-3 py-1 text-xs font-bold shadow">
                    <ImageUp className="h-4 w-4" />الصورة
                    <input type="file" accept="image/*" className="hidden" onClick={(e) => e.stopPropagation()} onChange={(e) => { void changeImage(c.id, c.name, e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  {c.image && <img src={c.image} alt={c.name} loading="lazy" width={1024} height={640} className="h-full w-full object-contain transition group-hover:scale-105" />}
                </div>
                <div className="flex items-center justify-between gap-2 border-t-2 p-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-xl font-black">{c.name_ar ?? c.name}</h3>
                    <p dir="ltr" className="truncate text-right font-bold text-muted-foreground">{c.name}</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center gap-1 text-primary"><Package className="h-5 w-5" /><span className="num text-2xl">{cp.length}</span></div>
                    <p className="text-xs font-bold text-muted-foreground">{units} حبة</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      {adding && <CarDialog onClose={() => setAdding(false)} />}
    </main>
  );
}
