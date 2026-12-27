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
Add two repository secrets under **Settings → Secrets and variables → Actions**: `KEYSTORE_BASE64` (the
keystore, base64 encoded) and `KEYSTORE_PASSWORD`. The key alias is `paisapath`. Then open the newest run under
**Actions** and choose **Re-run all jobs**. The signed APK replaces that release, and the signed Google Play
bundle appears as the `PaisaPath-Play-bundle` artifact. Keep the keystore and password backed up and out of Git.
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
turn on Google (below) or add your own sender. A free option is Gmail:
1. Turn on 2-Step Verification, then create an app password at https://myaccount.google.com/apppasswords
2. Supabase → Authentication → Emails → SMTP Settings → enable custom SMTP: host `smtp.gmail.com`, port `465`,
   username and sender address = your Gmail, password = the app password, sender name `PaisaPath`.

**Google sign-in** (once, free). The button appears in the app by itself, no rebuild needed.
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → **Web application**.
   Authorised redirect URI: `https://oatniftdutgydpnowpig.supabase.co/auth/v1/callback`
2. Supabase → Authentication → Sign In / Providers → Google: paste the client ID and secret, enable.
3. Supabase → Authentication → URL Configuration → Redirect URLs: add `com.farixhere.paisapath://login` (also needed for "Forgot password")
4. On the Google consent screen, publish the app (or add your testers).

## Reminders, contacts and budget alerts
- Pick a contact (or type a number) on a lending entry or trip contributor, then **nudge** them by WhatsApp or SMS.
  Change the usual wording in Settings; `{name}`, `{amount}`, `{date}` and `{me}` are filled in.
- Set a monthly limit to get a notification at 80% and when you go over. The header turns amber, then red.
- Logos and libraries are credited in [CREDITS.md](CREDITS.md).

## Privacy and store release
[Privacy policy](PRIVACY.md) · [Google Play checklist](store/PLAY.md)

## Layout
- `lib/data.ts` storage, validation, calculations, CSV
- `lib/cloud.ts` accounts and backup, `lib/sync.ts` rules that protect against overwrites
- `components/` screens; `app/globals.css` design system
- `.github/workflows/android.yml` APK build
