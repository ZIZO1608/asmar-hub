import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  token: z.string().min(10),
  report_type: z.enum(["daily", "weekly", "monthly", "test"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const sendTelegramReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    try {
      const { sendReport } = await import("./telegram.server");
      const { serverDb } = await import("./server-db.server");
      const r = await sendReport(data.report_type, serverDb({ token: data.token }), data.date, data.month);
      return { ok: true as const, ...r };
    } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "خطأ غير معروف" }; }
  });
