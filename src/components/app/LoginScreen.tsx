import { useState } from "react";
import { toast } from "sonner";
import { LogIn, UserPlus, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShopLogo } from "@/components/app/Brand";
import { useAuth } from "@/lib/auth";

export function LoginScreen({ needsSetup }: { needsSetup: boolean }) {
  const { login, setupFirstOwner } = useAuth();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (needsSetup) await setupFirstOwner(username, displayName || username, password);
      else await login(username, password);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "فشل تسجيل الدخول");
    } finally { setBusy(false); }
  };

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-header bg-speed-lines px-4">
      <div className="pointer-events-none absolute inset-0 bg-header-glow" />
      <form onSubmit={submit} className="relative w-full max-w-md rounded-3xl border-2 border-brand-green bg-[#0b0f0a]/90 p-6 text-header-fg shadow-[0_30px_80px_-20px_rgba(76,154,42,.55)] backdrop-blur md:p-8">
        <div className="mb-6 flex justify-center"><ShopLogo size="lg" shine /></div>
        <h1 className="mb-1 text-center text-2xl font-black">{needsSetup ? "إنشاء أول حساب مالك" : "تسجيل الدخول"}</h1>
        <p className="mb-6 text-center text-header-muted">{needsSetup ? "هذا الحساب رح يقدر يضيف باقي المستخدمين" : "أهلاً فيك 👋"}</p>
        <div className="grid gap-4">
          <div>
            <Label htmlFor="u">اسم المستخدم</Label>
            <Input id="u" dir="ltr" autoComplete="username" autoCapitalize="none" className="h-14 bg-black/40 text-xl text-white" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} required autoFocus />
          </div>
          {needsSetup && (
            <div><Label htmlFor="n">الاسم الظاهر</Label><Input id="n" className="h-14 bg-black/40 text-xl text-white" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Jack" /></div>
          )}
          <div>
            <Label htmlFor="p">كلمة المرور</Label>
            <div className="relative">
              <Input id="p" dir="ltr" type={show ? "text" : "password"} autoComplete={needsSetup ? "new-password" : "current-password"} className="h-14 bg-black/40 pl-12 text-xl text-white" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" aria-label={show ? "إخفاء" : "إظهار"} onClick={() => setShow(!show)} className="absolute left-3 top-1/2 -translate-y-1/2 text-header-muted">{show ? <EyeOff /> : <Eye />}</button>
            </div>
          </div>
          <Button size="lg" disabled={busy} className="mt-2 h-16 text-xl">
            {needsSetup ? <UserPlus /> : <LogIn />}{busy ? "لحظة..." : needsSetup ? "إنشاء والدخول" : "دخول"}
          </Button>
        </div>
      </form>
    </div>
  );
}
