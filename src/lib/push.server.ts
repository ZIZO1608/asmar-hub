import webpush from "web-push";
import type { ServerDb } from "./server-db.server";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env["VAPID_PUBLIC_KEY"];
  const priv = process.env["VAPID_PRIVATE_KEY"];
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env["VAPID_SUBJECT"] || "mailto:admin@example.com", pub, priv);
  configured = true;
  return true;
}

export const vapidPublicKey = () => process.env["VAPID_PUBLIC_KEY"] ?? "";

/** Send a notification to every subscribed phone/computer. Dead subscriptions are removed. */
export async function pushAll(c: ServerDb, payload: PushPayload, onlyUserIds?: string[]) {
  if (!configure()) return { sent: 0, skipped: "VAPID keys not set" };
  let q = c.from("push_subscriptions").select("*");
  if (onlyUserIds?.length) q = q.in("user_id", onlyUserIds);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  let sent = 0;
  await Promise.all((data ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await c.from("push_subscriptions").delete().eq("id", s.id);
    }
  }));
  return { sent };
}
