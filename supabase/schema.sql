-- Genuine Egypte Tours & Admin Catalog Schema for Supabase (PostgreSQL)
-- Run this SQL in your Supabase Project -> SQL Editor
-- Follows latest Supabase Security Advisor & RLS best practices.

create table if not exists public.tours (
  id text primary key,
  slug text not null unique,
  title text not null,
  category text not null,
  sub_category text,
  destination text not null,
  duration text not null,
  price numeric,
  price_note text not null default '',
  currency text not null default 'USD',
  price_unit text,
  pricing_basis text,
  price_source_url text,
  price_verified_at text,
  price_status text,
  vehicle_options jsonb,
  featured boolean not null default false,
  short_description text not null default '',
  overview text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  itinerary jsonb not null default '[]'::jsonb,
  inclusions jsonb not null default '[]'::jsonb,
  exclusions jsonb not null default '[]'::jsonb,
  optional_extras jsonb,
  related_slugs jsonb not null default '[]'::jsonb,
  meeting_point text not null default '',
  main_image text not null default '',
  images jsonb not null default '[]'::jsonb,
  source jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tours_slug on public.tours (slug);
create index if not exists idx_tours_category on public.tours (category);
create index if not exists idx_tours_featured on public.tours (featured);

create table if not exists public.admin_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Automatic updated_at trigger with locked search_path per Supabase Security Advisor
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_tours_updated_at on public.tours;
create trigger trg_tours_updated_at
  before update on public.tours
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_admin_config_updated_at on public.admin_config;
create trigger trg_admin_config_updated_at
  before update on public.admin_config
  for each row
  execute function public.set_updated_at();

-- Enable Row Level Security (RLS) on every exposed table
alter table public.tours enable row level security;
alter table public.admin_config enable row level security;

-- Defense-in-depth privilege hardening:
-- 1) Lock down admin_config completely from anon & authenticated client roles
revoke all on table public.admin_config from anon, authenticated;

-- 2) Allow read-only SELECT on tours for anon/authenticated; block direct client writes
revoke insert, update, delete, truncate on table public.tours from anon, authenticated;
grant select on table public.tours to anon, authenticated;

drop policy if exists "Allow public read access to tours" on public.tours;
create policy "Allow public read access to tours"
  on public.tours
  for select
  to anon, authenticated
  using (true);

-- Note: All admin mutations (INSERT/UPDATE/DELETE) and admin_config reads/writes
-- execute strictly on the Express backend using SUPABASE_SERVICE_ROLE_KEY
-- after verifying the admin Bearer session token. Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
