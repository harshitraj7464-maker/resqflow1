-- RESQFLOW: why can't my account's profile be read? (read-only; changes nothing)
-- Supabase's SQL Editor runs as an admin role that BYPASSES row-level security, so seeing your row here
-- does not prove the app can read it. Edit the email below, then run each block.

-- 1) Is there exactly one profile row whose id equals the auth user's id? (ids must match)
select u.id as auth_user_id, u.email as auth_email,
       p.id as profile_id, p.email as profile_email, p.role,
       (p.id = u.id) as ids_match
from auth.users u
left join public.profiles p on p.id = u.id
where u.email = 'you@example.com';
-- profile_id empty  -> no profile row for this auth id (re-run schema.sql to backfill it, then set the role).
-- Also compare with rows that have the right email but a different id:
select id, email, role from public.profiles where email = 'you@example.com';

-- 2) Are RLS and the policies in place?
select relrowsecurity as rls_enabled from pg_class where oid = 'public.profiles'::regclass;
select policyname, cmd, roles, qual from pg_policies where schemaname = 'public' and tablename = 'profiles';
-- Expect "read own profile" (SELECT, authenticated, id = auth.uid()) and "admin reads profiles".

-- 3) What does the app actually see? Acts as this user, then rolls back.
begin;
select set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true)
from auth.users u where u.email = 'you@example.com';
set local role authenticated;
select id, email, role from public.profiles where id = auth.uid();
-- 1 row  -> RLS is fine; the problem is elsewhere (wrong project in .env, etc.).
-- 0 rows -> RLS or an id mismatch is hiding the row. Re-run supabase/schema.sql.
rollback;
