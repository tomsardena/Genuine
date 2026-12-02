-- Genuine Egypte — Production PostgreSQL Schema for Supabase
-- Run this SQL in Supabase Dashboard -> SQL Editor (before supabase/seed.sql),
-- or place in supabase/migrations/ when using the Supabase CLI.
-- Follows latest Supabase Security Advisor & RLS performance best practices.

-- 1. Tours & Excursions Catalog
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
create index if not exists idx_tours_destination on public.tours (destination);
create index if not exists idx_tours_featured on public.tours (featured);

-- 2. Customer Booking & Custom Itinerary Inquiries
create table if not exists public.bookings (
  id text primary key,
  booking_id text not null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  tour_title text not null default '',
  tour_slug text not null default '',
  preferred_date text not null default 'Flexible',
  travelers text not null default '2',
  notes text not null default '',
  source text not null default 'Website',
  status text not null default 'new' check (status in ('new', 'contacted', 'confirmed', 'archived')),
  email_sent boolean not null default false,
  email_recipient text not null default '',
  email_details text not null default '',
  telegram_sent boolean not null default false,
  telegram_details text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bookings_status on public.bookings (status);
create index if not exists idx_bookings_created_at on public.bookings (created_at desc);

-- 3. Server-Only Admin & Site Configuration (credentials, contact details, non-secret alerts)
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

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_admin_config_updated_at on public.admin_config;
create trigger trg_admin_config_updated_at
  before update on public.admin_config
  for each row
  execute function public.set_updated_at();

-- Enable Row Level Security (RLS) on every exposed table
alter table public.tours enable row level security;
alter table public.bookings enable row level security;
alter table public.admin_config enable row level security;

-- Defense-in-depth privilege hardening:
-- 1) Lock down admin_config and bookings completely from public, anon, and authenticated roles
revoke all on table public.admin_config from public, anon, authenticated;
revoke all on table public.bookings from public, anon, authenticated;

-- 2) Allow read-only SELECT on tours for anon/authenticated; block direct client writes
revoke insert, update, delete, truncate on table public.tours from public, anon, authenticated;
grant select on table public.tours to anon, authenticated;

drop policy if exists "Allow public read access to tours" on public.tours;
create policy "Allow public read access to tours"
  on public.tours
  for select
  to anon, authenticated
  using (true);

-- Note: All admin mutations, customer booking inquiries, and admin_config reads/writes
-- execute strictly on the Express backend using SUPABASE_SECRET_KEY (sb_secret_...)
-- or SUPABASE_SERVICE_ROLE_KEY. Never expose secret keys to the browser.
