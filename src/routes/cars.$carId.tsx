import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Plus, Pencil, ShoppingCart, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SellDialog } from "@/components/app/SellDialog";
import { PartDialog } from "@/components/app/PartDialog";
import { carsQuery, partsQuery, stockLevel, type Part } from "@/lib/data";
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
  const list = parts.filter((p) => p.carIds.includes(carId));
  const nameOf = (id: string) => cars.find((c) => c.id === id)?.name ?? "";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/" search={{ brand: undefined }} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowRight className="h-4 w-4" />العودة للكتالوج
      </Link>
      <div className="mb-6 flex flex-col items-center gap-4 rounded-2xl bg-hero p-5 text-primary-foreground md:flex-row">
        {car?.image && <img src={car.image} alt={car.name} className="h-32 w-52 rounded-xl bg-card object-contain" />}
        <div className="flex-1 text-center md:text-right">
          <h1 dir="ltr" className="font-display text-2xl font-bold md:text-right">{car?.name ?? "..."}</h1>
          <p className="opacity-80">{car?.brand} · {car?.model_years} · {list.length} قطعة متوافقة</p>
        </div>
        <Button variant="secondary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" />إضافة قطعة</Button>
      </div>

      {isLoading ? <p className="text-center text-muted-foreground">جارِ التحميل...</p> : list.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">لا توجد قطع لهذه السيارة بعد.</p>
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
      {editing && <PartDialog part={editing === "new" ? undefined : editing} defaultCarId={carId} onClose={() => setEditing(null)} />}
    </main>
  );
}
