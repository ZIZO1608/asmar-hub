import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { loggedDelete, loggedInsert, loggedUpdate } from "@/lib/history";
import { expensesQuery } from "@/lib/data";
import { EXPENSE_TYPES, fmt } from "@/lib/finance";

export const Route = createFileRoute("/expenses")({
  head: () => ({
    meta: [
      { title: "المصاريف والإيجارات | Asmar Parts" },
      { name: "description", content: "تسجيل الفواتير والضرائب وإيجار المحل والمستودعات." },
      { property: "og:title", content: "المصاريف والإيجارات | Asmar Parts" },
      { property: "og:description", content: "إدارة المصاريف التشغيلية." },
    ],
  }),
  component: ExpensesPage,
});

type Exp = { id: string; expense_type: string; title: string; amount: number; expense_date: string; notes: string | null };
const thisMonth = () => new Date().toISOString().slice(0, 7);

function ExpensesPage() {
  const { data = [] } = useQuery(expensesQuery);
  const [month, setMonth] = useState(thisMonth());
  const [type, setType] = useState("all");
  const [editing, setEditing] = useState<Exp | "new" | null>(null);
  const qc = useQueryClient();
  const rows = (data as Exp[]).filter((e) => (!month || e.expense_date.startsWith(month)) && (type === "all" || e.expense_type === type));
  const total = rows.reduce((a, e) => a + Number(e.amount), 0);
  const monthRows = (data as Exp[]).filter((e) => !month || e.expense_date.startsWith(month));

  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const del = async (ids: string[]) => {
    if (!ids.length || !confirm(ids.length > 1 ? `حذف ${ids.length} مصروف؟` : "حذف هذا المصروف؟")) return;
    try {
      await loggedDelete("expenses", ["id"], { id: ids }, { action: ids.length > 1 ? "bulk" : "delete", entity: "expense", summary: ids.length > 1 ? `حذف ${ids.length} مصروف` : `حذف مصروف: ${rows.find((r) => r.id === ids[0])?.title ?? ""}` });
    } catch (e) { return void toast.error((e as Error).message); }
    setSelected([]);
    qc.invalidateQueries({ queryKey: ["expenses"] });
    toast.success("تم الحذف — فيك تتراجع");
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">المصاريف والإيجارات</h1>
        <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />مصروف جديد</Button>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(EXPENSE_TYPES).map(([k, v]) => (
          <button key={k} onClick={() => setType(type === k ? "all" : k)}
            className={`rounded-2xl border-2 p-3 text-right transition ${type === k ? "border-brand-lime bg-secondary" : "bg-card hover:border-brand-lime"}`}>
            <p className="text-sm font-extrabold text-muted-foreground">{v}</p>
            <p className="num text-2xl">{fmt(monthRows.filter((e) => e.expense_type === k).reduce((a, e) => a + Number(e.amount), 0))}</p>
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div><Label>الشهر</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
        <div><Label>النوع</Label>
          <select className="h-12 rounded-xl border-2 bg-card px-3" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">الكل</option>
            {Object.entries(EXPENSE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {selected.length > 0 && <Button variant="destructive" onClick={() => void del(selected)}><Trash2 />حذف {selected.length} محدد</Button>}
        <div className="mr-auto rounded-2xl bg-header px-5 py-3 text-white">المجموع: <b className="num text-2xl text-brand-lime">{fmt(total)}</b></div>
      </div>
      <div className="overflow-x-auto rounded-2xl border-2 bg-card">
        <table className="w-full">
          <thead className="bg-header text-right text-white"><tr>
            <th className="p-3"><button aria-label="تحديد الكل" onClick={() => setSelected(selected.length === rows.length ? [] : rows.map((r) => r.id))}>{rows.length > 0 && selected.length === rows.length ? <CheckSquare className="text-brand-lime" /> : <Square />}</button></th>
            <th className="p-3">التاريخ</th><th className="p-3">النوع</th><th className="p-3">البيان</th><th className="p-3">المبلغ</th><th className="p-3">ملاحظات</th><th></th>
          </tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className={`border-t-2 ${selected.includes(e.id) ? "bg-brand-lime/10" : ""}`}>
                <td className="p-3"><button aria-label="تحديد" onClick={() => toggle(e.id)}>{selected.includes(e.id) ? <CheckSquare className="text-brand-lime" /> : <Square className="text-muted-foreground" />}</button></td>
                <td className="p-3 font-bold">{e.expense_date}</td>
                <td className="p-3">{EXPENSE_TYPES[e.expense_type]}</td>
                <td className="p-3 font-medium">{e.title}</td>
                <td className="num p-3 text-xl">{fmt(e.amount)}</td>
                <td className="p-3 text-muted-foreground">{e.notes}</td>
                <td className="p-3 whitespace-nowrap">
                  <Button size="icon" variant="ghost" onClick={() => setEditing(e)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => void del([e.id])}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">لا توجد مصاريف</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && <ExpenseDialog exp={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </main>
  );
}

function ExpenseDialog({ exp, onClose }: { exp?: Exp | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    expense_type: exp?.expense_type ?? "invoice", title: exp?.title ?? "", amount: exp?.amount ?? 0,
    expense_date: exp?.expense_date ?? new Date().toISOString().slice(0, 10), notes: exp?.notes ?? "",
  });
  const save = async () => {
    if (!f.title || !f.amount) return void toast.error("أدخل البيان والمبلغ");
    try {
      const meta = { entity: "expense", summary: `${exp ? "تعديل" : "إضافة"} مصروف: ${f.title} (${f.amount}$)` };
      if (exp) await loggedUpdate("expenses", ["id"], { id: exp.id }, f, meta);
      else await loggedInsert("expenses", ["id"], [f], meta);
    } catch (e) { return void toast.error((e as Error).message); }
    await qc.invalidateQueries({ queryKey: ["expenses"] });
    toast.success("تم الحفظ");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>{exp ? "تعديل مصروف" : "مصروف جديد"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>النوع</Label>
            <select className="h-12 w-full rounded-xl border-2 bg-card px-3 text-lg" value={f.expense_type} onChange={(e) => setF({ ...f, expense_type: e.target.value })}>
              {Object.entries(EXPENSE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div><Label>البيان</Label><Input placeholder="فاتورة كهرباء / شراء بضاعة..." value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>المبلغ ($)</Label><Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></div>
            <div><Label>التاريخ</Label><Input type="date" value={f.expense_date} onChange={(e) => setF({ ...f, expense_date: e.target.value })} /></div>
          </div>
          <div><Label>ملاحظات</Label><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
        </div>
        <DialogFooter><Button size="lg" onClick={save} className="w-full">حفظ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
