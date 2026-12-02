import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InvoiceSheet } from "@/components/app/InvoiceSheet";
import { db } from "@/lib/db";

// Public invoice page sent to customers. Needs the secret key in the link; no login.
export const Route = createFileRoute("/i/$orderId")({
  validateSearch: (s: Record<string, unknown>): { k: string } => ({ k: typeof s["k"] === "string" ? s["k"] : "" }),
  head: () => ({
    meta: [
      { title: "فاتورة | asmar Rover & Jaguar Parts" },
      { name: "description", content: "فاتورتك من asmar Rover & Jaguar Parts." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "فاتورة asmar" },
      { property: "og:description", content: "فاتورتك من asmar Rover & Jaguar Parts." },
    ],
  }),
  component: PublicInvoice,
});

function PublicInvoice() {
  const { orderId } = Route.useParams();
  const { k } = Route.useSearch();
  const { data, isLoading } = useQuery({
    queryKey: ["public-invoice", orderId, k],
    queryFn: async () => {
      const { data, error } = await db.rpc("get_public_invoice", { p_id: orderId, p_key: k });
      if (error) throw new Error(error.message);
      return data;
    },
  });
  return (
    <main className="min-h-dvh bg-neutral-100 px-3 py-6">
      {isLoading ? <p className="py-20 text-center text-lg font-bold">جارِ التحميل...</p>
        : !data ? <p className="py-20 text-center text-lg font-bold">الرابط غير صالح</p>
        : (
          <>
            <InvoiceSheet order={data.order} items={data.items} shop={data.shop} />
            <div className="no-print mt-4 flex justify-center"><Button size="lg" onClick={() => window.print()}><Printer />حفظ PDF / طباعة</Button></div>
          </>
        )}
    </main>
  );
}
