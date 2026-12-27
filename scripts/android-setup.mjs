// Applies PaisaPath's icon, splash and version number to the Android project Capacitor creates.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const res = "android/app/src/main/res", art = "assets/android";
if (!existsSync(res)) throw new Error("Run `npx cap add android` first.");

for (const d of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  for (const name of ["ic_launcher", "ic_launcher_round", "ic_launcher_foreground"]) {
    copyFileSync(join(art, `${name}-${d}.png`), join(res, `mipmap-${d}`, `${name}.png`));
  }
}
for (const dir of readdirSync(res)) {
  if (dir.startsWith("drawable") && existsSync(join(res, dir, "splash.png"))) copyFileSync(join(art, "splash.png"), join(res, dir, "splash.png"));
}
writeFileSync(join(res, "values/ic_launcher_background.xml"),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A5C40</color>\n</resources>\n');

// Lets Google sign-in come back from the browser into the app.
const manifest = "android/app/src/main/AndroidManifest.xml";
const xml = readFileSync(manifest, "utf8");
if (!xml.includes('android:scheme="com.farixhere.paisapath"')) {
  const filter = '<intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="com.farixhere.paisapath" />\n            </intent-filter>\n        </activity>';
  if (!xml.includes("</activity>")) throw new Error("MainActivity not found in the manifest.");
  writeFileSync(manifest, xml.replace("</activity>", filter));
}

// Contact picker: the system contact list hands back only the chosen person, so no permission is needed.
const java = "android/app/src/main/java/com/farixhere/paisapath";
if (!existsSync(join(java, "MainActivity.java"))) throw new Error("MainActivity.java not found.");
copyFileSync("assets/android/ContactPickerPlugin.java", join(java, "ContactPickerPlugin.java"));
copyFileSync("assets/android/MainActivity.java", join(java, "MainActivity.java"));
// Small white icon for budget notifications.
mkdirSync(join(res, "drawable"), { recursive: true });
copyFileSync("assets/android/ic_stat_paisa.xml", join(res, "drawable/ic_stat_paisa.xml"));

const gradle = "android/app/build.gradle";
const code = Number(process.env.GITHUB_RUN_NUMBER || 1);
writeFileSync(gradle, readFileSync(gradle, "utf8").replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "1.0.${code}"`));
console.log(`PaisaPath icon, splash and version ${code} applied.`);
