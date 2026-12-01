-- GrandTodoApp: one row per user holding their categories, lists and items.
-- Run this in the Supabase SQL editor (or `supabase db push`).

create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- Each user can only see and change their own row.
create policy "read own data" on public.user_data
  for select using ((select auth.uid()) = user_id);
create policy "insert own data" on public.user_data
  for insert with check ((select auth.uid()) = user_id);
create policy "update own data" on public.user_data
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own data" on public.user_data
  for delete using ((select auth.uid()) = user_id);
