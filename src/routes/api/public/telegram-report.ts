import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { sendReport } from "@/lib/telegram.server";

const schema = z.object({ report_type: z.enum(["daily", "monthly"]) });

export const Route = createFileRoute("/api/public/telegram-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
        try { await sendReport(parsed.data.report_type); return Response.json({ ok: true }); }
        catch (e) { console.error(e); return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 }); }
      },
    },
  },
});
