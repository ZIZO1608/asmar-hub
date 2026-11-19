import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendReport } from "./telegram.server";

const schema = z.object({
  report_type: z.enum(["daily", "monthly", "test"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const sendTelegramReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    try { await sendReport(data.report_type, data.date, data.month); return { ok: true as const }; }
    catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "خطأ غير معروف" }; }
  });
