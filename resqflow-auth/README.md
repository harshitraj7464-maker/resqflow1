# RESQFLOW (SW-01): Disaster Relief SOS Platform

React + TypeScript + Tailwind + Vite, with a Supabase backend (database, login, live updates) and a real OpenStreetMap map.

- **Users** sign up, drop a pin or use GPS, and send SOS requests. They see the status of their requests live.
- **Admins** see every request on a map and in a prioritised list, assign a responder, and mark requests resolved. Users see the change immediately.
- No demo data. The dashboard shows only real requests. No email verification.

## 1. Set up Supabase (about 5 minutes)
1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and click **Run**.
3. Open **Authentication > Sign In / Providers > Email** and turn **OFF** "Confirm email".
4. Open **Project Settings > API** and copy the **Project URL** and the **anon public** key.

## 2. Run on your computer
```
copy .env.example .env      (Windows)   or   cp .env.example .env
```
Put the two values into `.env`, then:
```
npm install
npm run dev
```
Open http://localhost:5173

## 3. Create your admin account
1. In the app, **Sign up** with your email (this creates a normal user).
2. In Supabase **SQL Editor** run (use your email):
   ```
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Log out, then log in on the **Admin** tab.

Do this for each teammate who needs admin access. Admin rights can only be granted this way, never from the website.

## Troubleshooting login
- Login errors now show the real reason (missing table, row-level security, wrong key, network, missing profile row) together with the Supabase project the app is connected to. The browser console has the raw error.
- `supabase/schema.sql` is safe to run again; it never changes existing users or roles. It also adds any missing profile row for accounts created before the script ran.
- The SQL Editor bypasses row-level security, so finding your row there does not prove the app can read it. Run `supabase/diagnose-profile.sql` (edit the email first) to see what the app sees.
- Make sure the project in `.env` (or the Vercel/Netlify variables) is the same project where you ran `schema.sql` and set your role. Restart `npm run dev` after editing `.env`.

## 4. Put it online (works on any phone)
Vercel (free):
1. Push this folder to a GitHub repository (`.env` is ignored by git, so your keys are not uploaded).
2. On https://vercel.com click **Add New > Project** and import the repository. Vite is detected automatically.
3. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as `.env`).
4. Click **Deploy**. You get an `https://your-app.vercel.app` link that anyone can open.
5. In Supabase, open **Authentication > URL Configuration** and set **Site URL** to that link.

Netlify works the same way (`netlify.toml` is included). If you change environment variables later, redeploy.

## Notes
- The anon key is meant to be public. Row Level Security in `schema.sql` is what protects the data: users see only their own requests, admins see all. Never put the `service_role` key in this project.
- Phones only allow GPS on HTTPS pages, which Vercel and Netlify provide. The map pin works everywhere.
- Free Supabase projects pause after a week of no use. Open the Supabase dashboard and click Restore before a demo if that happens.
- RESQFLOW does not contact emergency services. In an emergency call 112.
