-- Deal Draft — Supabase schema
-- Run this in your Supabase project's SQL editor.

create extension if not exists pgcrypto;

-- ============== profiles ==============
create table if not exists public.profiles (
  id                     uuid primary key references auth.users(id) on delete cascade,
  email                  text not null,
  full_name              text,
  plan                   text not null default 'free',
  stripe_customer_id     text,
  stripe_subscription_id text,
  docs_used_this_month   integer not null default 0,
  usage_reset_date       timestamptz not null default (now() + interval '30 days'),
  created_at             timestamptz not null default now()
);

grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ============== documents ==============
create table if not exists public.documents (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  project_type      text not null,
  project_title     text not null,
  client_name       text not null,
  client_email      text,
  freelancer_name   text not null,
  scope             text not null,
  deliverables      text not null,
  start_date        date,
  end_date          date,
  total_price       numeric(10,2) not null,
  payment_terms     text not null,
  proposal_content  text,
  contract_content  text,
  status            text not null default 'draft',
  share_token       text unique,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

grant select, insert, update, delete on public.documents to authenticated;
grant all on public.documents to service_role;

alter table public.documents enable row level security;

drop policy if exists "Users can view own documents" on public.documents;
create policy "Users can view own documents" on public.documents
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users can insert own documents" on public.documents;
create policy "Users can insert own documents" on public.documents
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Users can update own documents" on public.documents;
create policy "Users can update own documents" on public.documents
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Users can delete own documents" on public.documents;
create policy "Users can delete own documents" on public.documents
  for delete to authenticated using (user_id = auth.uid());

create index if not exists documents_user_created_idx
  on public.documents (user_id, created_at desc);

create index if not exists documents_share_token_idx
  on public.documents (share_token)
  where share_token is not null;

-- ============== email_queue (drip sequence; provider wired later) ==============
create table if not exists public.email_queue (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete cascade,
  email          text not null,
  sequence_step  integer not null default 1,
  send_at        timestamptz not null,
  sent           boolean not null default false,
  created_at     timestamptz not null default now()
);

grant select on public.email_queue to authenticated;
grant all on public.email_queue to service_role;

alter table public.email_queue enable row level security;

drop policy if exists "Users can view own email queue" on public.email_queue;
create policy "Users can view own email queue" on public.email_queue
  for select to authenticated using (user_id = auth.uid());

-- ============== trigger: auto-create profile + email drip queue ==============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, usage_reset_date)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    now() + interval '30 days'
  )
  on conflict (id) do nothing;

  insert into public.email_queue (user_id, email, sequence_step, send_at) values
    (new.id, new.email, 1, now()),
    (new.id, new.email, 2, now() + interval '2 days'),
    (new.id, new.email, 3, now() + interval '4 days'),
    (new.id, new.email, 4, now() + interval '7 days');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============== updated_at trigger ==============
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists documents_set_updated_at on public.documents;
create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- ============== migration for existing databases ==============
-- Run these if upgrading from an older schema:
--
-- alter table public.profiles
--   alter column usage_reset_date type timestamptz
--   using (usage_reset_date::timestamptz + interval '30 days');
--
-- update public.profiles
-- set usage_reset_date = created_at + interval '30 days'
-- where usage_reset_date is null or usage_reset_date < now();
--
-- alter table public.documents add column if not exists share_token text unique;
-- create index if not exists documents_share_token_idx on public.documents (share_token) where share_token is not null; 