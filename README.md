# PaisaPath

Your money, on the right path. A personal finance and trip expense app. Works offline; data stays on the device.

## Run on your PC
    npm install
    npm run dev        # http://localhost:3000
    npm test

## Get the APK (no Android Studio needed)
1. Push to `app-android` or `main`.
2. On GitHub: **Actions → Android APK → latest run → Artifacts → PaisaPath-APK**.
3. Unzip, copy the APK to your phone, open it and allow "install unknown apps".

`PaisaPath-debug.apk` is for testing only. Each build signs it with a new key, so updating it means
uninstalling first, **which erases its data**. Use the release APK for real records.

## Signing the release APK (once)
In PowerShell (`keytool` comes with any JDK, for example Temurin 21):

    keytool -genkeypair -v -keystore $HOME\paisapath.jks -alias paisapath -keyalg RSA -keysize 2048 -validity 10000
    [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\paisapath.jks")) | Set-Clipboard

On GitHub: **Settings → Secrets and variables → Actions**, add `KEYSTORE_BASE64` (paste) and
`KEYSTORE_PASSWORD`. Then run the workflow again. Keep the `.jks` file and password safe and out of Git.
If you lose them, you cannot update the installed app.

## Build locally instead (needs Android Studio and JDK 21)
    npm run build
    npx cap add android      # first time only
    npm run android:sync
    cd android; .\gradlew assembleDebug
The APK appears in `android\app\build\outputs\apk\debug\`.

## Move your old browser data into the app
Run `copy(JSON.stringify(localStorage))` in the browser console, save it as a `.txt` file, send it to
your phone, then use **Settings → Restore from file**.

## Layout
- `lib/data.ts` storage, validation, calculations, CSV (tested in `lib/data.test.ts`)
- `components/` screens; `app/globals.css` design system
- `.github/workflows/android.yml` APK build
