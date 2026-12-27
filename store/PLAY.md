# Google Play release checklist

## Before you start
- Cost: US$25, once. The account holder must be an adult who passes Google's identity check.
- A new personal account needs a closed test with 12 testers opted in for 14 days in a row before it can go public
  ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)).

## Steps
1. Add the signing secrets (see the main README) and re-run the newest build.
2. Download the `PaisaPath-Play-bundle` artifact from that run. It holds the signed `.aab`.
3. Create the app in Play Console: name PaisaPath, App, Free.
4. **Play App Signing:** choose to use your own key and upload this same keystore, so the Play version and the
   GitHub version keep one signature. If you let Google create the key, people must uninstall the GitHub APK
   before installing from Play.
5. Fill in the store listing from below, upload the images in this folder.
6. Complete App content (answers below), then create a closed test, upload the `.aab` and invite testers.
7. After 14 days, choose "Apply for production".

## Store listing
**Short description** (80 characters max)
> Track spending, trip collections and who owes you. Works offline.

**Full description**
> PaisaPath keeps your money on the right path.
>
> • Log income and expenses in a few taps
> • Set monthly and category budgets
> • Run trip collections: who paid, who still owes, what was spent
> • Note money you lent or borrowed, including part repayments
> • Works offline. Sign in only if you want a cloud backup
> • Export to CSV and back up your data any time
>
> PaisaPath is a record-keeping tool. It does not lend money, hold money or make payments.

**Category:** Finance. **Contact email:** farisdomain@gmail.com
**Privacy policy:** https://github.com/farixhere/Paisapath/blob/app-android/PRIVACY.md
**Account deletion link:** the same address (section "Deleting your data")

## App content answers (check them yourself before submitting)
| Question | Answer |
|---|---|
| Ads | No |
| App access | All features work without sign-in |
| Financial features | It gives no loans and moves no money. Choose the budgeting / personal finance option if offered |
| Target age | 18 and over is the simplest; lower ages bring extra Families rules |
| Data collected (only with sign-in) | Email address, name, user IDs, financial info (the records), and names and phone numbers of people added to trips and lending (typed or picked from contacts) |
| Purpose | App functionality and account management |
| Shared with third parties | No (Supabase stores it on the app's behalf) |
| Encrypted in transit | Yes |
| Users can ask for deletion | Yes |

## Images in this folder
- `icon-512.png` app icon
- `feature-graphic.png` 1024 × 500
- `screen-1.png` to `screen-4.png` phone screenshots, 1080 × 1920 (sample data)
