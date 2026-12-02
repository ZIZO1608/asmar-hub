import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Undo2, Redo2, LogIn, ShoppingCart, Pencil, Plus, Trash2, Layers, Bot, HandCoins, Ban, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { activityQuery } from "@/lib/data";
import { toggleLogEntry } from "@/lib/history";
import type { ActivityRow } from "@/lib/db-types";

export const Route = createFileRoute("/activity")({
  head: () => ({
    meta: [
      { title: "سجل النشاط | asmar Rover & Jaguar Parts" },
      { name: "description", content: "مين عمل شو وإيمتى، مع التراجع عن أي عملية." },
      { property: "og:title", content: "سجل النشاط | asmar Parts" },
      { property: "og:description", content: "سجل النشاط." },
    ],
  }),
  component: ActivityPage,
});

const ICONS: Record<string, typeof Plus> = {
  login: LogIn, sell: ShoppingCart, update: Pencil, create: Plus, delete: Trash2, bulk: Layers,
  automation: Bot, payment: HandCoins, cancel: Ban, reactivate: Redo2, undo: Undo2, redo: Redo2,
};

function ActivityPage() {
  const { data: rows = [], isLoading } = useQuery(activityQuery);
  const [who, setWho] = useState("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const users = [...new Set(rows.map((r) => r.username ?? "—"))];
  const list = rows.filter((r) => who === "all" || (r.username ?? "—") === who);

  const toggle = async (r: ActivityRow) => {
    if (!confirm(r.undone ? `إعادة: ${r.summary}؟` : `تراجع عن: ${r.summary}؟`)) return;
    setBusyId(r.id);
    try { await toggleLogEntry(r); toast.success(r.undone ? "تمت الإعادة" : "تم التراجع"); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusyId(null); }
  };

  let lastDay = "";
  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-3xl font-black"><History className="h-8 w-8 text-brand-lime" />سجل النشاط</h1>
        <select className="mr-auto h-11 rounded-xl border-2 bg-card px-3" value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="all">كل المستخدمين</option>{users.map((u) => <option key={u}>{u}</option>)}
        </select>
      </div>
      <p className="mb-4 font-bold text-muted-foreground">اختصار: Ctrl+Z للتراجع و Ctrl+Y للإعادة، أو زر التراجع فوق.</p>
      {isLoading && <p className="py-12 text-center text-lg font-bold text-muted-foreground">جارِ التحميل...</p>}
      <div className="grid gap-2">
        {list.map((r) => {
          const d = new Date(r.created_at);
          const day = d.toLocaleDateString("en-GB");
          const header = day !== lastDay ? (lastDay = day) : null;
          const Icon = ICONS[r.action] ?? Pencil;
          const canToggle = Array.isArray(r.changes) && r.changes.length > 0;
          return (
            <div key={r.id}>
              {header && <h2 className="mb-2 mt-4 text-lg font-black text-muted-foreground">{header}</h2>}
              <div className={`flex items-center gap-3 rounded-2xl border-2 bg-card p-3 ${r.undone ? "opacity-60" : ""}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-header text-brand-lime"><Icon className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <p className={`text-lg font-black ${r.undone ? "line-through" : ""}`}>{r.summary}</p>
                  <p className="font-bold text-muted-foreground"><span className="text-primary">{r.username ?? "—"}</span> · {d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}{r.undone && " · تم التراجع عنها"}</p>
                </div>
                {canToggle && (
                  <Button size="sm" variant="outline" disabled={busyId !== null} onClick={() => void toggle(r)}>
                    {r.undone ? <><Redo2 />إعادة</> : <><Undo2 />تراجع</>}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
