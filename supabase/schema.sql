-- DayBento Cloud Sync Schema (Supabase Free Tier)
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.user_bento_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  last_device_id text
);

-- Enable Row-Level Security (users can only read/write their own row)
alter table public.user_bento_state enable row level security;

-- Grant table permissions to authenticated users (RLS still enforces auth.uid() = user_id)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.user_bento_state to authenticated;

create policy "Users can view their own bento state"
  on public.user_bento_state
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own bento state"
  on public.user_bento_state
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own bento state"
  on public.user_bento_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own bento state"
  on public.user_bento_state
  for delete
  using (auth.uid() = user_id);

-- Automatically keep updated_at fresh on every upsert/update
create or replace function public.touch_user_bento_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_bento_updated_at on public.user_bento_state;
create trigger trg_user_bento_updated_at
  before update on public.user_bento_state
  for each row
  execute function public.touch_user_bento_updated_at();

-- Enable Realtime so open devices sync changes automatically
alter publication supabase_realtime add table public.user_bento_state;
