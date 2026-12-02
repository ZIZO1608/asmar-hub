// Server-side database access. Uses either the caller's session token or the
// automation key (ASMAR_AUTOMATION_KEY) for scheduled jobs.
import { makeClient } from "./db";

const env = (k: string) => process.env[k] || process.env[`VITE_${k}`] || "";

export function serverDb(auth: { token?: string | null; automation?: boolean }) {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) throw new Error("Missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY on the server");
  const headers: Record<string, string> = {};
  if (auth.token) headers["x-app-token"] = auth.token;
  if (auth.automation) {
    const k = process.env["ASMAR_AUTOMATION_KEY"];
    if (!k) throw new Error("ASMAR_AUTOMATION_KEY is not set (create one in Settings → Automations)");
    headers["x-app-key"] = k;
  }
  return makeClient(url, key, () => headers);
}
export type ServerDb = ReturnType<typeof serverDb>;
