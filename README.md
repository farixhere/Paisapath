# PaisaPath

Your money, on the right path. A personal finance and trip expense app. Works offline; data stays on the device.

## Run on your PC
    npm install
    npm run dev        # http://localhost:3000
    npm test

## Get the app
On your phone, open **https://github.com/farixhere/Paisapath/releases/latest**, download `PaisaPath.apk`,
open it and allow "install unknown apps". Every push to `app-android` publishes a new version there.

Until signing is set up, the download is a debug build. Each build is signed with a new key, so updating it means
uninstalling first, **which erases its data**. Set up signing before keeping real records.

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

## Accounts and cloud backup
Sign-in is optional and uses the Supabase project `PaisaPath`. Each account can read and write only its
own row in `public.backups` (row level security).

**Email sign-up** works out of the box only for your Supabase team's email address. For everyone else,
turn on Google (below) or add an SMTP sender in Supabase under Authentication → Emails.

**Google sign-in** (once, free). The button appears in the app by itself, no rebuild needed.
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → **Web application**.
   Authorised redirect URI: `https://oatniftdutgydpnowpig.supabase.co/auth/v1/callback`
2. Supabase → Authentication → Sign In / Providers → Google: paste the client ID and secret, enable.
3. Supabase → Authentication → URL Configuration → Redirect URLs: add `com.farixhere.paisapath://login` (also needed for "Forgot password")
4. On the Google consent screen, publish the app (or add your testers).

## Layout
- `lib/data.ts` storage, validation, calculations, CSV
- `lib/cloud.ts` accounts and backup, `lib/sync.ts` rules that protect against overwrites
- `components/` screens; `app/globals.css` design system
- `.github/workflows/android.yml` APK build
