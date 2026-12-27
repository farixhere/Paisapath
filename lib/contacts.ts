import { Capacitor, registerPlugin } from "@capacitor/core";

type Contact = { name?: string; phone?: string };
type WebContacts = { select: (fields: string[]) => Promise<{ name?: string[]; tel?: string[] }[]> };
const Picker = registerPlugin<{ pick: () => Promise<Contact> }>("ContactPicker");
const web = () => (typeof navigator !== "undefined" ? (navigator as unknown as { contacts?: WebContacts }).contacts : undefined);

export const canPickContact = () => Capacitor.isNativePlatform() || !!web();
// Opens the phone's own contact list and returns only the one the person taps.
export async function pickContact(): Promise<Contact> {
  if (Capacitor.isNativePlatform()) return Picker.pick();
  const [c] = (await web()?.select(["name", "tel"])) ?? [];
  return { name: c?.name?.[0], phone: c?.tel?.[0] };
}
