import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

// Asks Android for permission the first time. Returns false if notifications can't be shown.
export async function allowAlerts() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    let { display } = await LocalNotifications.checkPermissions();
    if (display === "prompt" || display === "prompt-with-rationale") ({ display } = await LocalNotifications.requestPermissions());
    return display === "granted";
  } catch { return false; }
}
export async function notify(title: string, body: string) {
  if (!(await allowAlerts())) return;
  await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Date.now() / 1000) % 2000000000, title, body }] }).catch(() => {});
}
