import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { fileToDataUrl } from "@/lib/data";

export function CarDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [brand, setBrand] = useState("Land Rover");
  const [years, setYears] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name) return void toast.error("أدخل اسم الموديل");
    setBusy(true);
    const { error } = await supabase.from("cars").insert({ name, name_ar: nameAr || null, brand, model_years: years || null, image_url: image });
    setBusy(false);
    if (error) return void toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["cars"] });
    toast.success("تمت إضافة السيارة");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>إضافة موديل سيارة</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>اسم الموديل</Label><Input dir="ltr" placeholder="Range Rover Velar" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label>الاسم بالعربي</Label><Input placeholder="رانج روفر فيلار" value={nameAr} onChange={(e) => setNameAr(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>الماركة</Label>
              <select className="h-9 w-full rounded-md border bg-background px-2" value={brand} onChange={(e) => setBrand(e.target.value)}>
                <option>Land Rover</option><option>Jaguar</option>
              </select>
            </div>
            <div><Label>سنوات الموديل</Label><Input dir="ltr" placeholder="2018-2024" value={years} onChange={(e) => setYears(e.target.value)} /></div>
          </div>
          <div><Label>صورة السيارة</Label>
            <Input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await fileToDataUrl(f)); }} />
            {image && <img src={image} alt="" className="mt-2 h-32 w-full rounded-lg object-contain bg-muted" />}
          </div>
        </div>
        <DialogFooter><Button disabled={busy} onClick={save} className="w-full">حفظ</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
