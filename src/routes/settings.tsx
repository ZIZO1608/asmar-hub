import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Users, KeyRound, Bell, Store, Bot, Plus, Pencil, Trash2, Wand2, Copy, Send, BellOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { db, getToken } from "@/lib/db";
import { settingsQuery, type Automations } from "@/lib/data";
import { loggedUpdate, logActivity } from "@/lib/history";
import { enablePush, disablePush, currentSubscription, pushSupported } from "@/lib/pwa";
import { sendTestPush } from "@/lib/notify.functions";
import { sendTelegramReport } from "@/lib/telegram.functions";
import type { AppUser, ShopInfo } from "@/lib/db-types";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "الإعدادات | asmar Rover & Jaguar Parts" },
      { name: "description", content: "المستخدمين وكلمات المرور والإشعارات والتقارير التلقائية." },
      { property: "og:title", content: "الإعدادات | asmar Parts" },
      { property: "og:description", content: "الإعدادات." },
    ],
  }),
  component: SettingsPage,
});

const Card = ({ icon: Icon, title, children }: { icon: typeof Users; title: string; children: React.ReactNode }) => (
  <section className="rounded-3xl border-2 bg-card p-5">
    <h2 className="mb-4 flex items-center gap-2 text-2xl font-black"><Icon className="h-7 w-7 text-brand-lime" />{title}</h2>
    {children}
  </section>
);

function SettingsPage() {
  const { isOwner } = useAuth();
  return (
    <main className="mx-auto grid max-w-4xl gap-5 px-4 py-6">
      <h1 className="text-3xl font-black">الإعدادات</h1>
      <NotificationsCard />
      <PasswordCard />
      {isOwner && <UsersCard />}
      {isOwner && <AutomationsCard />}
      {isOwner && <ShopCard />}
      {!isOwner && <p className="text-center font-bold text-muted-foreground">باقي الإعدادات للمالكين فقط.</p>}
    </main>
  );
}

// ---------- Notifications ----------
function NotificationsCard() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const test = useServerFn(sendTestPush);
  useEffect(() => { void currentSubscription().then((s) => setOn(!!s)); }, []);

  const toggle = async () => {
    setBusy(true);
    try {
      if (on) { await disablePush(); setOn(false); toast.success("تم إيقاف الإشعارات على هالجهاز"); }
      else { await enablePush(); setOn(true); toast.success("تم تفعيل الإشعارات 🎉"); }
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Card icon={Bell} title="الإشعارات على هالجهاز">
      <p className="mb-4 font-bold text-muted-foreground">بيوصلك إشعار عند كل بيعة، لما قطعة تقرب تخلص، وتقرير يومي وأسبوعي وشهري.</p>
      {!pushSupported() && <p className="mb-3 rounded-xl bg-warning/20 p-3 font-bold">على الآيفون: افتح الموقع بسفاري ← زر المشاركة ← "إضافة إلى الشاشة الرئيسية"، وبعدين افتح التطبيق من الشاشة وفعّل الإشعارات.</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" disabled={busy || on === null || !pushSupported()} onClick={toggle} variant={on ? "outline" : "default"}>{on ? <><BellOff />إيقاف</> : <><Bell />تفعيل الإشعارات</>}</Button>
        {on && <Button size="lg" variant="outline" onClick={() => { const t = getToken(); if (t) void test({ data: { token: t } }).then((r) => r.ok ? toast.success("تم الإرسال") : toast.error(r.error)); }}><Send />إشعار تجريبي</Button>}
      </div>
    </Card>
  );
}

// ---------- Own password ----------
function PasswordCard() {
  const [oldP, setOld] = useState(""); const [newP, setNew] = useState("");
  const save = async () => {
    const { error } = await db.rpc("app_change_password", { p_old: oldP, p_new: newP });
    if (error) return void toast.error(error.message);
    setOld(""); setNew(""); toast.success("تم تغيير كلمة المرور");
  };
  return (
    <Card icon={KeyRound} title="كلمة المرور تبعي">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div><Label>الحالية</Label><Input type="password" dir="ltr" autoComplete="current-password" value={oldP} onChange={(e) => setOld(e.target.value)} /></div>
        <div><Label>الجديدة</Label><Input type="password" dir="ltr" autoComplete="new-password" value={newP} onChange={(e) => setNew(e.target.value)} /></div>
        <Button disabled={!oldP || newP.length < 6} onClick={save}>تغيير</Button>
      </div>
    </Card>
  );
}

// ---------- Users ----------
export function generatePassword() {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(12));
  const s = [...r].map((n) => a[n % a.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

function UsersCard() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => { const { data, error } = await db.rpc("app_list_users"); if (error) throw new Error(error.message); return data ?? []; },
  });
  const [editing, setEditing] = useState<AppUser | "new" | null>(null);

  const del = async (u: AppUser) => {
    if (!confirm(`حذف المستخدم ${u.display_name}؟`)) return;
    const { error } = await db.rpc("app_delete_user", { p_id: u.id });
    if (error) return void toast.error(error.message);
    await logActivity({ action: "delete", entity: "user", entityId: u.id, summary: `حذف مستخدم: ${u.username}`, steps: [] }, false);
    await qc.invalidateQueries({ queryKey: ["users"] });
  };

  return (
    <Card icon={Users} title="المستخدمين">
      <div className="mb-3 grid gap-2">
        {users.map((u) => (
          <div key={u.id} className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${u.active ? "" : "opacity-50"}`}>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-lime text-lg font-black text-white">{u.display_name.slice(0, 1).toUpperCase()}</span>
            <div className="flex-1"><b className="text-lg">{u.display_name}</b> <span dir="ltr" className="font-bold text-muted-foreground">@{u.username}</span>
              <p className="text-sm font-bold text-muted-foreground">{u.role === "owner" ? "👑 مالك" : "موظف"}{!u.active && " · موقوف"}</p></div>
            <Button size="icon" variant="ghost" aria-label="تعديل" onClick={() => setEditing(u)}><Pencil /></Button>
            {u.id !== me?.id && <Button size="icon" variant="ghost" aria-label="حذف" onClick={() => void del(u)}><Trash2 className="text-destructive" /></Button>}
          </div>
        ))}
      </div>
      <Button onClick={() => setEditing("new")}><Plus />مستخدم جديد</Button>
      {editing && <UserDialog user={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function UserDialog({ user, onClose }: { user?: AppUser | undefined; onClose: () => void }) {
  const qc = useQueryClient();
  const [username, setUsername] = useState(user?.username ?? "");
  const [name, setName] = useState(user?.display_name ?? "");
  const [role, setRole] = useState<AppUser["role"]>(user?.role ?? "staff");
  const [active, setActive] = useState(user?.active ?? true);
  const [password, setPassword] = useState(user ? "" : generatePassword());
  const [saved, setSaved] = useState<string | null>(null);

  const save = async () => {
    const { error } = await db.rpc("app_save_user", { p_id: user?.id ?? null, p_username: username, p_display_name: name || username, p_role: role, p_active: active, p_password: password || null });
    if (error) return void toast.error(error.message);
    await logActivity({ action: user ? "update" : "create", entity: "user", summary: `${user ? "تعديل" : "إضافة"} مستخدم: ${username}${password ? " (كلمة مرور جديدة)" : ""}`, steps: [] }, false);
    await qc.invalidateQueries({ queryKey: ["users"] });
    if (password) setSaved(password); else onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle className="text-2xl font-black">{user ? "تعديل مستخدم" : "مستخدم جديد"}</DialogTitle></DialogHeader>
        {saved ? (
          <div className="grid gap-3 text-center">
            <ShieldCheck className="mx-auto h-14 w-14 text-success" />
            <p className="font-bold">انسخ هالمعلومات وابعتها للمستخدم — ما رح تنعرض مرة تانية:</p>
            <div dir="ltr" className="rounded-2xl bg-header p-4 text-xl font-black text-white">{username} / <span className="text-brand-lime">{saved}</span></div>
            <Button onClick={() => { void navigator.clipboard.writeText(`${username} / ${saved}`); toast.success("تم النسخ"); }}><Copy />نسخ</Button>
            <Button variant="ghost" onClick={onClose}>تم</Button>
          </div>
        ) : (
          <>
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>اسم المستخدم</Label><Input dir="ltr" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ""))} /></div>
                <div><Label>الاسم الظاهر</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
              </div>
              <div>
                <Label>{user ? "كلمة مرور جديدة (اتركها فاضية لتبقى نفسها)" : "كلمة المرور"}</Label>
                <div className="flex gap-2">
                  <Input dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <Button type="button" variant="outline" onClick={() => setPassword(generatePassword())}><Wand2 />توليد</Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["staff", "owner"] as const).map((r) => (
                  <button key={r} type="button" onClick={() => setRole(r)} className={`h-12 rounded-xl border-2 font-black ${role === r ? "border-transparent bg-brand-lime text-white" : "bg-card"}`}>{r === "owner" ? "👑 مالك" : "موظف"}</button>
                ))}
              </div>
              <label className="flex items-center gap-3 font-bold"><Switch checked={active} onCheckedChange={setActive} />الحساب شغال</label>
            </div>
            <DialogFooter><Button size="lg" className="w-full" disabled={!username || (!user && password.length < 6)} onClick={save}>حفظ</Button></DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- Automations ----------
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function AutomationsCard() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery);
  const [a, setA] = useState<Automations | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const send = useServerFn(sendTelegramReport);
  useEffect(() => { if (data && !a) setA(data.automations); }, [data, a]);
  const { data: keys = [], refetch } = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => { const { data, error } = await db.rpc("app_list_api_keys"); if (error) throw new Error(error.message); return data ?? []; },
  });
  if (!a) return null;

  const save = async () => {
    try {
      await loggedUpdate("app_settings", ["key"], { key: "automations" }, { value: a, updated_at: new Date().toISOString() }, { entity: "settings", summary: "تعديل التقارير التلقائية" });
      await qc.invalidateQueries({ queryKey: ["settings"] });
      toast.success("تم الحفظ");
    } catch (e) { toast.error((e as Error).message); }
  };
  const makeKey = async () => {
    const { data: k, error } = await db.rpc("app_create_api_key", { p_name: `server ${new Date().toLocaleDateString("en-GB")}` });
    if (error) return void toast.error(error.message);
    setNewKey(k); void refetch();
  };
  const sendNow = async (t: "daily" | "weekly" | "monthly" | "test") => {
    const token = getToken(); if (!token) return;
    const r = await send({ data: { token, report_type: t } });
    if (r.ok) toast.success("تم الإرسال"); else toast.error(r.error);
  };
  const sw = (k: keyof Automations, label: string) => (
    <label className="flex items-center gap-3 text-lg font-bold"><Switch checked={!!a[k]} onCheckedChange={(v) => setA({ ...a, [k]: v })} />{label}</label>
  );
  const hour = (k: "daily_hour" | "weekly_hour") => (
    <select className="h-11 rounded-xl border-2 bg-card px-3" value={a[k]} onChange={(e) => setA({ ...a, [k]: Number(e.target.value) })}>
      {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
    </select>
  );

  return (
    <Card icon={Bot} title="التقارير والإشعارات التلقائية">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">{sw("daily_enabled", "تقرير يومي الساعة")}{hour("daily_hour")}</div>
        <div className="flex flex-wrap items-center gap-3">{sw("weekly_enabled", "تقرير أسبوعي كل")}
          <select className="h-11 rounded-xl border-2 bg-card px-3" value={a.weekly_day} onChange={(e) => setA({ ...a, weekly_day: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}</select>
          {hour("weekly_hour")}</div>
        {sw("monthly_enabled", "تقرير شهري (أول كل شهر)")}
        {sw("sale_push", "إشعار عند كل بيعة")}
        {sw("low_stock_push", "إشعار لما قطعة تقرب تخلص")}
        <Button className="w-fit" onClick={save}>حفظ</Button>
        <div className="flex flex-wrap gap-2 border-t-2 pt-4">
          <span className="w-full font-bold text-muted-foreground">إرسال الآن (تيليجرام + إشعار):</span>
          <Button size="sm" variant="outline" onClick={() => void sendNow("daily")}>اليوم</Button>
          <Button size="sm" variant="outline" onClick={() => void sendNow("weekly")}>الأسبوع</Button>
          <Button size="sm" variant="outline" onClick={() => void sendNow("monthly")}>الشهر الماضي</Button>
          <Button size="sm" variant="ghost" onClick={() => void sendNow("test")}>اختبار تيليجرام</Button>
        </div>
        <div className="border-t-2 pt-4">
          <p className="mb-2 font-bold">مفتاح السيرفر (للإرسال التلقائي). حطّه بالسيرفر باسم <code dir="ltr">ASMAR_AUTOMATION_KEY</code>.</p>
          <p className="mb-2 text-sm font-bold text-muted-foreground">المفاتيح الموجودة: {keys.length ? keys.map((k) => k.name).join("، ") : "ولا واحد"}</p>
          {newKey ? (
            <div className="grid gap-2">
              <code dir="ltr" className="break-all rounded-xl bg-header p-3 font-bold text-brand-lime">{newKey}</code>
              <Button size="sm" className="w-fit" onClick={() => { void navigator.clipboard.writeText(newKey); toast.success("تم النسخ"); }}><Copy />نسخ (ما رح ينعرض مرة تانية)</Button>
            </div>
          ) : <Button size="sm" variant="outline" onClick={() => void makeKey()}><KeyRound />إنشاء مفتاح جديد</Button>}
          {keys.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{keys.map((k) => (
            <Button key={k.id} size="sm" variant="ghost" className="text-destructive" onClick={async () => { if (!confirm(`حذف ${k.name}؟`)) return; await db.rpc("app_delete_api_key", { p_id: k.id }); void refetch(); }}><Trash2 />{k.name}</Button>
          ))}</div>}
        </div>
      </div>
    </Card>
  );
}

// ---------- Shop info (on invoices) ----------
function ShopCard() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery);
  const [s, setS] = useState<ShopInfo | null>(null);
  useEffect(() => { if (data && !s) setS(data.shop); }, [data, s]);
  if (!s) return null;
  const save = async () => {
    try {
      await loggedUpdate("app_settings", ["key"], { key: "shop" }, { value: s, updated_at: new Date().toISOString() }, { entity: "settings", summary: "تعديل معلومات المحل" });
      await qc.invalidateQueries({ queryKey: ["settings"] });
      toast.success("تم الحفظ");
    } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <Card icon={Store} title="معلومات المحل (على الفاتورة)">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>اسم المحل</Label><Input value={s.name ?? ""} onChange={(e) => setS({ ...s, name: e.target.value })} /></div>
        <div><Label>رقم الهاتف</Label><Input dir="ltr" value={s.phone ?? ""} onChange={(e) => setS({ ...s, phone: e.target.value })} /></div>
        <div><Label>العنوان</Label><Input value={s.address ?? ""} onChange={(e) => setS({ ...s, address: e.target.value })} /></div>
        <div><Label>ملاحظة أسفل الفاتورة</Label><Input value={s.invoice_note ?? ""} onChange={(e) => setS({ ...s, invoice_note: e.target.value })} /></div>
      </div>
      <Button className="mt-3" onClick={save}>حفظ</Button>
    </Card>
  );
}
