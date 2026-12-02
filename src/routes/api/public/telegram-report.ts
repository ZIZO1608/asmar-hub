import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// External trigger for reports (e.g. a Coolify scheduled task):
//   POST /api/public/telegram-report  Authorization: Bearer $ASMAR_CRON_SECRET
//   body: {"report_type":"daily"|"weekly"|"monthly"|"low-stock"|"auto"}
const schema = z.object({ report_type: z.enum(["daily", "weekly", "monthly", "low-stock", "auto"]) });

async function authorized(request: Request) {
  const secrets = [process.env["ASMAR_CRON_SECRET"], process.env["LOVABLE_CRON_SECRET"]].filter((s): s is string => !!s);
  const token = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!secrets.length || !token) return false;
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const h = (v: string) => createHash("sha256").update(v, "utf8").digest();
  return secrets.some((s) => timingSafeEqual(h(token), h(s)));
}

export const Route = createFileRoute("/api/public/telegram-report")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await authorized(request))) return new Response("Unauthorized", { status: 401 });
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
        try {
          const t = await import("@/lib/telegram.server");
          const job = parsed.data.report_type;
          if (job === "auto") { const { runDueJobs } = await import("@/lib/scheduler.server"); return Response.json({ ok: true, ran: await runDueJobs() }); }
          const c = t.automationDb();
          const r = job === "low-stock" ? await t.lowStockAlert(c) : await t.sendReport(job, c);
          return Response.json({ ok: true, ...r });
        } catch (e) { console.error(e); return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 }); }
      },
    },
  },
});
