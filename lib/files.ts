import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

// Android's WebView ignores <a download>, so the app uses the system share sheet instead.
export async function saveFile(name: string, content: string, type: string) {
  if (Capacitor.isNativePlatform()) {
    const file = await Filesystem.writeFile({ path: name, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try { await Share.share({ title: name, files: [file.uri] }); }
    catch (e) { if (!/cancel/i.test(String(e))) throw e; }
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareText(text: string): Promise<"shared" | "copied"> {
  try {
    if (Capacitor.isNativePlatform()) { await Share.share({ text }); return "shared"; }
    if (navigator.share) { await navigator.share({ text }); return "shared"; }
  } catch (e) { if (/cancel|abort/i.test(String(e))) return "shared"; throw e; }
  await navigator.clipboard.writeText(text);
  return "copied";
}
