// Applies PaisaPath's icon, splash and version number to the Android project Capacitor creates.
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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

const gradle = "android/app/build.gradle";
const code = Number(process.env.GITHUB_RUN_NUMBER || 1);
writeFileSync(gradle, readFileSync(gradle, "utf8").replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "1.0.${code}"`));
console.log(`PaisaPath icon, splash and version ${code} applied.`);
