Copy everything below the line into Claude in Chrome.

---

You are helping me deploy my shop web app "asmar hub" on my Coolify server. I'm logged in to Coolify, GitHub and my DNS provider in this browser. Work step by step and tell me after each step what you did.

**Pause and ask me** whenever a step needs a password, an API key or a secret. I'll paste those myself. Never type keys or passwords yourself. Also ask me before you delete anything, and before you change DNS.

## Facts
- App repo (public): https://github.com/ZIZO1608/asmar-hub (branch `main`). It has a `Dockerfile`, and the app listens on port **3000**.
- App domain: `https://asmar.ahmad-zaven.io`
- Database: I already created a **Supabase** service in Coolify.
  - API (Kong) domain: `https://api.asmar.ahmad-zaven.io`
  - Studio domain: `https://studio.asmar.ahmad-zaven.io`
- SQL files to run, in this order (open the raw links and copy their full text):
  1. https://raw.githubusercontent.com/ZIZO1608/asmar-hub/main/database/00-base-schema.sql
  2. https://raw.githubusercontent.com/ZIZO1608/asmar-hub/main/database/01-asmar-hub-setup.sql

## Step 1: check the Supabase service in Coolify
1. Open my Coolify dashboard and find the Supabase service.
2. Check the domains: **Supabase Kong** = `https://api.asmar.ahmad-zaven.io`, **Supabase Studio** = `https://studio.asmar.ahmad-zaven.io`. If they are different, tell me and ask before changing them.
3. Make sure it is deployed and all its containers are running or healthy. If not, press Deploy and wait.
4. Open its **Environment Variables** tab. Tell me the *names* of these variables so I can copy their values myself: `SERVICE_SUPABASEANON_KEY`, `SERVICE_USER_ADMIN`, `SERVICE_PASSWORD_ADMIN`. Don't read the values out to me.
5. Find my server's public IP (Coolify → Servers) and tell me.

## Step 2: DNS
At my DNS provider for `ahmad-zaven.io`, check that these three **A records** exist and point to the server IP from step 1.5:
`asmar`, `api.asmar`, `studio.asmar`.
If any are missing, show me what you'll add and wait for my OK. If it's Cloudflare, use **DNS only** (grey cloud).

## Step 3: create the database tables
1. Open `https://studio.asmar.ahmad-zaven.io`. If it asks for a login, stop and let me log in (username = `SERVICE_USER_ADMIN`, password = `SERVICE_PASSWORD_ADMIN`).
2. Go to **SQL Editor** → new query.
3. Paste the **entire** text of file 1 (`00-base-schema.sql`) → **Run**. It must say success. If there is an error, show me the exact error and stop.
4. New query → paste the **entire** text of file 2 (`01-asmar-hub-setup.sql`) → **Run**. It must say success.
5. Check: in **Table Editor** you should see tables including `cars` (10 rows), `parts`, `orders`, `order_items`, `activity_log`, `app_users`, `push_subscriptions`, `app_settings`.

## Step 4: create the app in Coolify
1. In the same Coolify project: **+ New** → **Public Repository** → `https://github.com/ZIZO1608/asmar-hub`, branch `main`.
2. Build pack: **Dockerfile**. Ports exposed: **3000**.
3. Domain: `https://asmar.ahmad-zaven.io`.
4. **Environment Variables**: add these. For each one marked [BUILD], tick **"Build Variable"** (also called "Available at build time").

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` [BUILD] | `https://api.asmar.ahmad-zaven.io` |
   | `SUPABASE_URL` | `https://api.asmar.ahmad-zaven.io` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` [BUILD] | **ask me to paste**: the anon key (`SERVICE_SUPABASEANON_KEY`) |
   | `SUPABASE_PUBLISHABLE_KEY` | **ask me to paste**: the same anon key |
   | `VAPID_PUBLIC_KEY` | **ask me to paste**: from my file `coolify-env.local.txt` |
   | `VAPID_PRIVATE_KEY` | **ask me to paste**: from my file `coolify-env.local.txt` |
   | `VAPID_SUBJECT` | `mailto:admin@ahmad-zaven.io` |
   | `ASMAR_SCHEDULER` | `on` |

   Create each variable with its name, leave the value empty where I paste it, and tell me when the fields are ready for me.
5. After I've pasted the values, press **Deploy**. Watch the build log until it finishes. If it fails, copy the last 30 lines of the log and show me.

## Step 5: first login
1. Open `https://asmar.ahmad-zaven.io`. You should see a black login screen with the asmar logo, saying "إنشاء أول حساب مالك" (create first owner).
2. Stop here and tell me. I'll create the first owner account (`jack`) myself.

## Step 6: automatic reports (after I'm logged in)
1. In the app: menu (my name, top left) → **الإعدادات** (Settings) → card **التقارير والإشعارات التلقائية** → button **إنشاء مفتاح جديد**.
2. Tell me when the key is showing. I'll copy it myself.
3. Back in Coolify → the app → Environment Variables → add `ASMAR_AUTOMATION_KEY` with an empty value and ask me to paste the key → **Redeploy**.
4. Open the app's logs in Coolify. After it starts you should see the line `[scheduler] automatic reports on`. Tell me if you see it.

## Done
At the end, give me a short checklist of what's finished, and anything that failed with the exact error text.
