# Deploy asmar hub on Coolify (database + app)

Two things run on Coolify:

| What | Coolify resource | Domain |
|---|---|---|
| Database (Supabase) | Service → **Supabase** | `api.asmar.ahmad-zaven.io` (API) and `studio.asmar.ahmad-zaven.io` (dashboard) |
| The app | Application → this GitHub repo (Dockerfile) | `asmar.ahmad-zaven.io` |

## 1. DNS (do this first)
At the DNS provider for `ahmad-zaven.io`, add three **A records** pointing to your Coolify server's IP:

| Name | Type | Value |
|---|---|---|
| `asmar` | A | server IP |
| `api.asmar` | A | server IP |
| `studio.asmar` | A | server IP |

If you use Cloudflare, set them to **DNS only** (grey cloud) until Coolify has issued the certificates.

## 2. Database: Supabase service
1. Coolify → your project → **+ New** → **Service** → search **Supabase** → add it.
2. Open the service. Set the domains:
   - **Supabase Kong** → `https://api.asmar.ahmad-zaven.io`
   - **Supabase Studio** → `https://studio.asmar.ahmad-zaven.io`
3. **Deploy**, then wait until all its containers show healthy (a few minutes).
4. In the service's **Environment Variables** tab, find and copy:
   - `SERVICE_SUPABASEANON_KEY` → this is the app's key (safe for the browser).
   - `SERVICE_USER_ADMIN` / `SERVICE_PASSWORD_ADMIN` → the login for Studio.
   - Never put `SERVICE_SUPABASESERVICE_KEY` (service role) into the app.
5. Open `https://studio.asmar.ahmad-zaven.io`, log in, go to **SQL Editor**, and run these files one by one (paste the content → **Run**):
   1. `database/00-base-schema.sql`: tables and the 10 car models
   2. `database/01-asmar-hub-setup.sql`: logins, invoices, activity log, notifications, security
   3. `database/02-create-owners.local.sql`: Jack and Gabi (private file on your computer, not on GitHub; passwords are inside)

## 3. The app
1. Coolify → **+ New** → **Application** → GitHub → `ZIZO1608/asmar-hub`, branch `main`.
2. Build pack: **Dockerfile**. Port: **3000**. Domain: `https://asmar.ahmad-zaven.io`.
3. **Environment Variables**: paste everything from `coolify-env.local.txt` (private file next to this one; it already contains generated push keys).
   - Replace `PASTE_SERVICE_SUPABASEANON_KEY` (twice) with the anon key from step 2.4.
   - Tick **Build Variable** on `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. **Deploy**.
5. Open `https://asmar.ahmad-zaven.io` and log in as `jack`. Then go to **Settings → التقارير التلقائية → إنشاء مفتاح**, copy the key into `ASMAR_AUTOMATION_KEY`, and **Redeploy**. Automatic daily, weekly and monthly reports and low-stock alerts then run by themselves (times in Settings, Damascus time).

## 4. Phones
Open `https://asmar.ahmad-zaven.io`, then install it:
- **Android (Chrome):** menu → "Install app"
- **iPhone (Safari):** Share → "Add to Home Screen"

Open it from the home screen → **Settings → تفعيل الإشعارات** → **إشعار تجريبي** to test.

## Bringing over the old data from Lovable (optional)
In Lovable → Cloud → Database, export each table as CSV. Then in Studio → Table Editor → table → **Import data from CSV**, in this order: `parts`, `car_parts_compatibility`, `car_year_ranges`, `part_year_ranges`, `sales`, `expenses`.
Cars are already created by `00-base-schema.sql`. Only import `cars` if you added your own models.

## If something goes wrong
- **Login page says wrong password for everyone:** the SQL in step 2.5 didn't run fully. Run it again (it is safe to re-run).
- **App loads but shows no data / errors:** check that `VITE_*` were ticked as Build Variables, then redeploy.
- **"الإشعارات غير مفعلة على السيرفر":** the `VAPID_*` variables are missing.
