// Installable web app + push notifications (browser side).
import { db } from "./db";
import { getVapidKey } from "./notify.functions";

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (import.meta.env.DEV) return;
  window.addEventListener("load", () => { void navigator.serviceWorker.register("/sw.js").catch(() => undefined); }, { once: true });
  if (document.readyState === "complete") void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function urlBase64ToUint8Array(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Ask permission and save this device so it receives the shop notifications. */
export async function enablePush(): Promise<void> {
  if (!pushSupported()) throw new Error("هذا المتصفح لا يدعم الإشعارات. على الآيفون: أضف الموقع للشاشة الرئيسية أولاً ثم افتحه من هناك.");
  const { key } = await getVapidKey();
  if (!key) throw new Error("الإشعارات غير مفعلة على السيرفر بعد (VAPID keys)");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("لم يتم السماح بالإشعارات");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await db.from("push_subscriptions").delete().eq("endpoint", j.endpoint);
  const { error } = await db.from("push_subscriptions").insert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  if (error) throw new Error(error.message);
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}
