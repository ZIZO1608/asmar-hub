// Browser database client. Every request carries the signed-in user's session
// token in `x-app-token`; the database's row-level security checks it.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./db-types";

const TOKEN_KEY = "asmar.session";

export function getToken(): string | null {
  try { return typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token: string | null) {
  try { if (token) window.localStorage.setItem(TOKEN_KEY, token); else window.localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
}

const isOpaqueKey = (k: string) => k.startsWith("sb_publishable_") || k.startsWith("sb_secret_");

export function makeClient(url: string, key: string, auth: () => Record<string, string>): SupabaseClient<Database> {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
        if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        if (isOpaqueKey(key) && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        for (const [k, v] of Object.entries(auth())) headers.set(k, v);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

let client: SupabaseClient<Database> | undefined;

function browserClient() {
  const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
  if (!url || !key) throw new Error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY");
  return makeClient(url, key, () => {
    const t = getToken();
    return t ? { "x-app-token": t } : {};
  });
}

export const db = new Proxy({} as SupabaseClient<Database>, {
  get(_, prop, receiver) {
    client ??= browserClient();
    return Reflect.get(client, prop, receiver);
  },
});

export function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
