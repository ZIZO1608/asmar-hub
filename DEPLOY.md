# Deploying asmar hub (Coolify + asmar.ahmad-zaven.io)

## 1. Database — run once
Open the Supabase **SQL editor** for the project the app uses and run, in order:

1. `database/asmar-hub-setup.sql` — logins, orders/invoices, activity log, notifications, fuel type, and locks every table behind login.
2. `database/create-owners.local.sql` — the owner accounts `jack` and `gabi` (this file is private, not in git; the passwords are inside it).
   Skip it to create the first owner from the app's first-run screen instead.

After step 1 the old Lovable version of the app stops being able to read the data (that is the point: nobody without a login can).

## 2. Coolify
- New resource → **Public/Private Git repo** → `ZIZO1608/asmar-hub`, branch `main`, build pack **Dockerfile**.
- Port **3000**. Domain: `https://asmar.ahmad-zaven.io`.
- Environment variables: everything in `.env.example`. Tick **Build Variable** on the three `VITE_*` ones.
- Generate the push keys on any computer: `bunx web-push generate-vapid-keys` → `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`.
- Deploy. Then log in → **Settings → التقارير التلقائية → إنشاء مفتاح**, copy it into `ASMAR_AUTOMATION_KEY`, and redeploy. From then on the server sends the daily / weekly / monthly reports and low-stock alerts by itself (times are set in Settings, Damascus time).

## 3. DNS
At your DNS provider for `ahmad-zaven.io` add an **A record**: `asmar` → your Coolify server's IP (or a CNAME to the server's hostname). Coolify issues the HTTPS certificate automatically once the record resolves.

## 4. Phones
Open `https://asmar.ahmad-zaven.io` → install it (Android: "Install app"; iPhone: Share → "Add to Home Screen") → open it from the home screen → Settings → **تفعيل الإشعارات**.
