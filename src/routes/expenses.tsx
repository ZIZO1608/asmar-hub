import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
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

  const del = async (id: string) => {
    if (!confirm("حذف هذا المصروف؟")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["expenses"] });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-primary">المصاريف والفواتير والإيجارات</h1>
        <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />مصروف جديد</Button>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(EXPENSE_TYPES).map(([k, v]) => (
          <button key={k} onClick={() => setType(type === k ? "all" : k)}
            className={`rounded-xl border p-3 text-right transition ${type === k ? "border-primary bg-secondary" : "bg-card"}`}>
            <p className="text-xs text-muted-foreground">{v}</p>
            <p className="text-lg font-bold">{fmt(monthRows.filter((e) => e.expense_type === k).reduce((a, e) => a + Number(e.amount), 0))}</p>
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div><Label>الشهر</Label><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
        <div><Label>النوع</Label>
          <select className="h-9 rounded-md border bg-background px-2" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">الكل</option>
            {Object.entries(EXPENSE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="mr-auto rounded-lg bg-primary px-4 py-2 text-primary-foreground">المجموع: <b>{fmt(total)}</b></div>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-right"><tr>
            <th className="p-3">التاريخ</th><th className="p-3">النوع</th><th className="p-3">البيان</th><th className="p-3">المبلغ</th><th className="p-3">ملاحظات</th><th></th>
          </tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="border-t">
                <td className="p-3">{e.expense_date}</td>
                <td className="p-3">{EXPENSE_TYPES[e.expense_type]}</td>
                <td className="p-3 font-medium">{e.title}</td>
                <td className="p-3 font-bold">{fmt(e.amount)}</td>
                <td className="p-3 text-muted-foreground">{e.notes}</td>
                <td className="p-3 whitespace-nowrap">
                  <Button size="icon" variant="ghost" onClick={() => setEditing(e)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => del(e.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">لا توجد مصاريف</td></tr>}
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
    const { error } = exp ? await supabase.from("expenses").update(f).eq("id", exp.id) : await supabase.from("expenses").insert(f);
    if (error) return void toast.error(error.message);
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
            <select className="h-9 w-full rounded-md border bg-background px-2" value={f.expense_type} onChange={(e) => setF({ ...f, expense_type: e.target.value })}>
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
        <DialogFooter><Button onClick={save} className="w-full">حفظ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
