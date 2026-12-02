import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  token: z.string().min(10),
  report_type: z.enum(["daily", "weekly", "monthly"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

/** "Send now" button: pushes the report to every device with notifications on. */
export const sendReportNow = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    try {
      const { sendReport } = await import("./reports.server");
      const { serverDb } = await import("./server-db.server");
      const r = await sendReport(data.report_type, serverDb({ token: data.token }), data.date, data.month);
      if ("skipped" in r) return { ok: false as const, error: "الإشعارات غير مفعلة على السيرفر بعد (VAPID keys)" };
      return { ok: true as const, sent: r.sent };
    } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "خطأ غير معروف" }; }
  });
