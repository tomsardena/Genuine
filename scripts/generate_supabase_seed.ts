import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOURS_DATA, type TourItem } from '../src/data/tours.ts';
import { DEFAULT_SITE_SETTINGS } from '../server/siteSettingsStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SEED_PATH = path.resolve(ROOT_DIR, 'supabase', 'seed.sql');

function sqlString(value: string | null | undefined): string {
  if (value === null || value === undefined) return 'null';
  const normalized = String(value).replace(/\0/g, '');
  return `'${normalized.replace(/'/g, "''")}'`;
}

function sqlNullableString(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'null';
  return sqlString(value);
}

function sqlNumeric(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'null';
  return String(value);
}

function sqlBoolean(value: boolean): string {
  return value ? 'true' : 'false';
}

function sqlJsonb(value: unknown): string {
  const json = JSON.stringify(value ?? null).replace(/\0/g, '');
  return `'${json.replace(/'/g, "''")}'::jsonb`;
}

function buildTourUpsertSql(tour: TourItem): string {
  const cols = [
    'id',
    'slug',
    'title',
    'category',
    'sub_category',
    'destination',
    'duration',
    'price',
    'price_note',
    'currency',
    'price_unit',
    'pricing_basis',
    'price_source_url',
    'price_verified_at',
    'price_status',
    'vehicle_options',
    'featured',
    'short_description',
    'overview',
    'highlights',
    'itinerary',
    'inclusions',
    'exclusions',
    'optional_extras',
    'related_slugs',
    'meeting_point',
    'main_image',
    'images',
    'source',
  ];

  const vals = [
    sqlString(tour.id),
    sqlString(tour.slug),
    sqlString(tour.title),
    sqlString(tour.category),
    sqlNullableString(tour.subCategory),
    sqlString(tour.destination),
    sqlString(tour.duration),
    sqlNumeric(tour.price),
    sqlString(tour.priceNote || ''),
    sqlString(tour.currency || 'USD'),
    sqlNullableString(tour.priceUnit),
    sqlNullableString(tour.pricingBasis),
    sqlNullableString(tour.priceSourceUrl),
    sqlNullableString(tour.priceVerifiedAt),
    sqlNullableString(tour.priceStatus),
    tour.vehicleOptions ? sqlJsonb(tour.vehicleOptions) : 'null',
    sqlBoolean(Boolean(tour.featured)),
    sqlString(tour.shortDescription || ''),
    sqlString(tour.overview || ''),
    sqlJsonb(Array.isArray(tour.highlights) ? tour.highlights : []),
    sqlJsonb(Array.isArray(tour.itinerary) ? tour.itinerary : []),
    sqlJsonb(Array.isArray(tour.inclusions) ? tour.inclusions : []),
    sqlJsonb(Array.isArray(tour.exclusions) ? tour.exclusions : []),
    Array.isArray(tour.optionalExtras) ? sqlJsonb(tour.optionalExtras) : 'null',
    sqlJsonb(Array.isArray(tour.relatedSlugs) ? tour.relatedSlugs : []),
    sqlString(tour.meetingPoint || ''),
    sqlString(tour.mainImage || ''),
    sqlJsonb(Array.isArray(tour.images) ? tour.images : []),
    tour.source ? sqlJsonb(tour.source) : 'null',
  ];

  return `insert into public.tours (${cols.join(', ')})
values (${vals.join(', ')})
on conflict (id) do update set
  slug = excluded.slug,
  title = excluded.title,
  category = excluded.category,
  sub_category = excluded.sub_category,
  destination = excluded.destination,
  duration = excluded.duration,
  price = excluded.price,
  price_note = excluded.price_note,
  currency = excluded.currency,
  price_unit = excluded.price_unit,
  pricing_basis = excluded.pricing_basis,
  price_source_url = excluded.price_source_url,
  price_verified_at = excluded.price_verified_at,
  price_status = excluded.price_status,
  vehicle_options = excluded.vehicle_options,
  featured = excluded.featured,
  short_description = excluded.short_description,
  overview = excluded.overview,
  highlights = excluded.highlights,
  itinerary = excluded.itinerary,
  inclusions = excluded.inclusions,
  exclusions = excluded.exclusions,
  optional_extras = excluded.optional_extras,
  related_slugs = excluded.related_slugs,
  meeting_point = excluded.meeting_point,
  main_image = excluded.main_image,
  images = excluded.images,
  source = excluded.source;`;
}

function generateSeedSql(): void {
  const lines: string[] = [
    '-- ============================================================================',
    '-- Genuine Egypte — Complete Idempotent Seed Script for Supabase (PostgreSQL)',
    `-- Generated: ${new Date().toISOString()}`,
    `-- Total Tours & Excursions Included: ${TOURS_DATA.length}`,
    '--',
    '-- Usage:',
    '--   1. Run supabase/schema.sql first (creates tables, indexes, triggers, RLS).',
    '--   2. Run this supabase/seed.sql in Supabase Dashboard -> SQL Editor',
    '--      OR via Supabase CLI: supabase db reset',
    '--',
    '-- Idempotency:',
    '--   - Tours upsert cleanly via ON CONFLICT (id) DO UPDATE',
    '--   - Default site settings insert via ON CONFLICT (key) DO NOTHING',
    '--     so live customizations made in /admin are preserved.',
    '-- ============================================================================',
    '',
    'begin;',
    '',
    '-- 1. Default Agency Contact & Branding Configuration',
    `insert into public.admin_config (key, value)`,
    `values ('site_settings', ${sqlJsonb(DEFAULT_SITE_SETTINGS)})`,
    `on conflict (key) do nothing;`,
    '',
    '-- 2. Default Non-Secret Notification Configuration',
    `insert into public.admin_config (key, value)`,
    `values ('notification_settings', ${sqlJsonb({
      telegramChatId: '',
      notificationEmail: 'info@genuineegypte.com, kemethurghada.ag@gmail.com',
      smtpHost: '',
      smtpPort: 587,
      smtpUser: '',
      smtpSecure: false,
    })})`,
    `on conflict (key) do nothing;`,
    '',
    `-- 3. Complete Website Catalog (${TOURS_DATA.length} Tours, Cruises, Excursions & Transfers)`,
    '',
  ];

  for (const tour of TOURS_DATA) {
    lines.push(buildTourUpsertSql(tour));
    lines.push('');
  }

  lines.push('commit;');
  lines.push('');

  const output = lines.join('\n');
  fs.mkdirSync(path.dirname(SEED_PATH), { recursive: true });
  fs.writeFileSync(SEED_PATH, output, 'utf8');
  console.log(
    `Generated ${SEED_PATH} with ${TOURS_DATA.length} tours (${(
      Buffer.byteLength(output, 'utf8') /
      1024 /
      1024
    ).toFixed(2)} MB).`
  );
}

generateSeedSql();
