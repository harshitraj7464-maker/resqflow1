-- RESQFLOW database setup. Paste into Supabase -> SQL Editor -> Run.
-- Safe to run again at any time: it never deletes users, never edits an existing profile row
-- and never changes anyone's role. It only creates what is missing and replaces the policies/triggers below.

-- ---------- profiles (one row per account; holds the role) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);
-- If the table already existed with fewer columns, add the missing ones (existing data is untouched).
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and lower(btrim(role)) = 'admin');
$$;

-- Everyone can read their own profile; admins can read all. Nobody can edit roles from the app.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "admin reads profiles" on public.profiles;
create policy "admin reads profiles" on public.profiles for select to authenticated using (public.is_admin());

-- New sign-ups always become role 'user' (the role is never taken from the browser).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts created before this script ran (so the trigger never fired) get the missing profile row.
-- Existing rows are never modified; backfilled rows start as 'user'.
insert into public.profiles (id, email, name)
select u.id, coalesce(u.email, ''), coalesce(u.raw_user_meta_data ->> 'name', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- ---------- SOS requests ----------
create table if not exists public.sos_requests (
  id uuid primary key default gen_random_uuid(),
  ref text not null default upper(substr(md5(random()::text), 1, 6)),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_name text not null default '',
  user_email text not null default '',
  location_text text not null check (char_length(location_text) between 1 and 300),
  type text not null check (char_length(type) between 1 and 60),
  people int not null default 1 check (people between 1 and 100000),
  note text not null default '' check (char_length(note) <= 1000),
  priority text not null default 'MEDIUM' check (priority in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
  status text not null default 'Pending' check (status in ('Pending', 'Assigned', 'Resolved')),
  team text not null default '' check (char_length(team) <= 120),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sos_requests_created_idx on public.sos_requests (created_at desc);
create index if not exists sos_requests_user_idx on public.sos_requests (user_id);
alter table public.sos_requests enable row level security;

-- On insert the server decides who sent it, the priority and the starting status.
create or replace function public.sos_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  select name, email into new.user_name, new.user_email from public.profiles where id = auth.uid();
  new.status := 'Pending';
  new.team := '';
  new.priority := case
    when new.type = 'Medical emergency' or new.people >= 30 then 'CRITICAL'
    when new.people >= 10 then 'HIGH'
    else 'MEDIUM' end;
  return new;
end $$;
drop trigger if exists sos_before_insert on public.sos_requests;
create trigger sos_before_insert before insert on public.sos_requests
  for each row execute function public.sos_before_insert();

create or replace function public.sos_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists sos_touch on public.sos_requests;
create trigger sos_touch before update on public.sos_requests
  for each row execute function public.sos_touch();

-- Users see and create only their own requests; admins see and update all.
drop policy if exists "users create own" on public.sos_requests;
create policy "users create own" on public.sos_requests for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users read own" on public.sos_requests;
create policy "users read own" on public.sos_requests for select to authenticated using (user_id = auth.uid());
drop policy if exists "admin reads all" on public.sos_requests;
create policy "admin reads all" on public.sos_requests for select to authenticated using (public.is_admin());
drop policy if exists "admin updates" on public.sos_requests;
create policy "admin updates" on public.sos_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Live updates in the app (skipped if the table is already in the publication)
do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sos_requests') then
    alter publication supabase_realtime add table public.sos_requests;
  end if;
end $$;

-- ---------- make yourself admin (run AFTER you sign up once in the app) ----------
-- update public.profiles set role = 'admin' where email = 'you@example.com';
