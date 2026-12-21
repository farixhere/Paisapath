# PaisaPath handoff prompt (paste all of this into the next AI)

You are continuing PaisaPath, a mobile-first personal finance app for India.
Repo: https://github.com/farixhere/Paisapath
Motto: "Know where your money goes. Know what belongs to you."
Users: students, individuals, families, friends, lenders/borrowers, trip groups. Use simple words, no finance jargon.
Look at the screenshots in docs/design/ (ask the owner to attach them if you can't open them).

## Teamwork
Other people and AIs also work here. Pull first, read the existing code, and ask the owner which section is yours.
Use one branch per section. Do not rewrite others' files. Announce changes to lib/money.ts, package.json or shared UI.
Before each stage, explain architecture and files. After it, report what is done, files changed, how to run, what remains.

## Current state
Stack: Next.js App Router, React, TypeScript, Tailwind 4, Supabase, lucide-react.
Built: welcome with sign up, log in and password reset; Home; Transactions with CSV export; Add/Edit; Borrow and lend;
Groups; category report. With no env keys, data stays in localStorage. With keys, each list is one JSON row per user
in `records` (supabase/schema.sql, Row Level Security). Login and database are NOT yet tested on a real project.
Setup: run schema.sql, copy .env.example to .env.local and fill it, add the site URL and /welcome?reset=1 to Supabase Auth URLs.

## Rules
- Money is integer paise (Postgres bigint). Never floating-point sums.
- Loans and repayments change cash balance but are never income or spending.
- Show cash balance separately from money owed to the user and money the user owes.
- Every split must add up exactly to the expense.
- All numbers come from real records. No sample figures shown as real, no unsupported predictions.
- Never present unfinished features as working.
- Secrets in env variables; never put the Supabase service-role key in client code.

## Design
Forest #1a3a2b, cream #f3f3ea, mint #dcede1, soft orange #fff3e8, muted text #646b62.
Fonts: Manrope headings, Inter text, JetBrains Mono amounts. Rounded cards, subtle shadows, generous space, large amounts.
Avoid heavy gradients, clutter and needless animation. Lucide icons.
Logo: public/logo.svg (copy in app/icon.svg) is an original mark made for this project.
Do not use or trace the logomakerr preview or watermark-removed copies of it.

## Remaining work
Test login, sync and user isolation on a real project; profile setup screen; currency choice; daily/weekly charts (Recharts);
editing loans and groups; separate normalized tables; import of earlier browser data; accessibility and deployment.
