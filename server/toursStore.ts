import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  TOURS_DATA,
  type TourItem,
  type TourCategory,
  type TourItineraryItem,
  type TransferVehicleOption,
} from '../src/data/tours.ts';
import {
  getSupabaseAdminClient,
  getSupabaseConfigInfo,
  isSupabaseConfigured,
  type SupabaseKeyFormat,
} from './supabaseClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const LOCAL_STORE_PATH = path.resolve(DATA_DIR, 'tours-store.json');

if (!LOCAL_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid local tours store path configuration.');
}

interface SupabaseTourRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  sub_category: string | null;
  destination: string;
  duration: string;
  price: number | null;
  price_note: string;
  currency: string;
  price_unit: string | null;
  pricing_basis: string | null;
  price_source_url: string | null;
  price_verified_at: string | null;
  price_status: string | null;
  vehicle_options: TransferVehicleOption[] | null;
  featured: boolean;
  short_description: string;
  overview: string;
  highlights: string[];
  itinerary: TourItineraryItem[];
  inclusions: string[];
  exclusions: string[];
  optional_extras: string[] | null;
  related_slugs: string[];
  meeting_point: string;
  main_image: string;
  images: string[];
  source: { website: string; url?: string } | null;
  updated_at?: string;
}

function ensureDataDir(): void {
  const dir = path.dirname(LOCAL_STORE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readLocalTours(): TourItem[] {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as TourItem[];
      }
    }
  } catch (err) {
    console.warn('Could not read local tours store, falling back to default catalog:', err);
  }
  return structuredClone(TOURS_DATA);
}

function writeLocalTours(tours: TourItem[]): void {
  ensureDataDir();
  fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(tours, null, 2), 'utf8');
}

function toSupabaseRow(tour: TourItem): SupabaseTourRow {
  return {
    id: tour.id,
    slug: tour.slug,
    title: tour.title,
    category: tour.category,
    sub_category: tour.subCategory || null,
    destination: tour.destination,
    duration: tour.duration,
    price: tour.price ?? null,
    price_note: tour.priceNote || '',
    currency: tour.currency || 'USD',
    price_unit: tour.priceUnit || null,
    pricing_basis: tour.pricingBasis || null,
    price_source_url: tour.priceSourceUrl || null,
    price_verified_at: tour.priceVerifiedAt || null,
    price_status: tour.priceStatus || null,
    vehicle_options: tour.vehicleOptions ?? null,
    featured: Boolean(tour.featured),
    short_description: tour.shortDescription || '',
    overview: tour.overview || '',
    highlights: Array.isArray(tour.highlights) ? tour.highlights : [],
    itinerary: Array.isArray(tour.itinerary) ? tour.itinerary : [],
    inclusions: Array.isArray(tour.inclusions) ? tour.inclusions : [],
    exclusions: Array.isArray(tour.exclusions) ? tour.exclusions : [],
    optional_extras: Array.isArray(tour.optionalExtras) ? tour.optionalExtras : null,
    related_slugs: Array.isArray(tour.relatedSlugs) ? tour.relatedSlugs : [],
    meeting_point: tour.meetingPoint || '',
    main_image: tour.mainImage || '',
    images: Array.isArray(tour.images) ? tour.images : [],
    source: tour.source ?? null,
    updated_at: new Date().toISOString(),
  };
}

function fromSupabaseRow(row: SupabaseTourRow): TourItem {
  const item: TourItem = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category as TourCategory,
    destination: row.destination,
    duration: row.duration,
    price: row.price !== null && row.price !== undefined ? Number(row.price) : null,
    priceNote: row.price_note || '',
    currency: row.currency || 'USD',
    featured: Boolean(row.featured),
    shortDescription: row.short_description || '',
    overview: row.overview || '',
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    itinerary: Array.isArray(row.itinerary) ? row.itinerary : [],
    inclusions: Array.isArray(row.inclusions) ? row.inclusions : [],
    exclusions: Array.isArray(row.exclusions) ? row.exclusions : [],
    meetingPoint: row.meeting_point || '',
    mainImage: row.main_image || '',
    images: Array.isArray(row.images) ? row.images : [],
    relatedSlugs: Array.isArray(row.related_slugs) ? row.related_slugs : [],
  };

  if (row.sub_category) item.subCategory = row.sub_category;
  if (row.price_unit) item.priceUnit = row.price_unit;
  if (row.pricing_basis) item.pricingBasis = row.pricing_basis as TourItem['pricingBasis'];
  if (row.price_source_url) item.priceSourceUrl = row.price_source_url;
  if (row.price_verified_at) item.priceVerifiedAt = row.price_verified_at;
  if (row.price_status) item.priceStatus = row.price_status as TourItem['priceStatus'];
  if (Array.isArray(row.vehicle_options) && row.vehicle_options.length > 0) {
    item.vehicleOptions = row.vehicle_options;
  }
  if (Array.isArray(row.optional_extras) && row.optional_extras.length > 0) {
    item.optionalExtras = row.optional_extras;
  }
  if (row.source) item.source = row.source;

  return item;
}

export function sanitizeSafeUrl(value: unknown, allowRelative = true): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return '';
  }
  if (allowRelative && trimmed.startsWith('/')) {
    return trimmed;
  }
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }
  return allowRelative ? `/${trimmed.replace(/^\/+/, '')}` : '';
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function sanitizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function sanitizeItinerary(val: unknown): TourItineraryItem[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title.trim() : '',
      description: typeof item.description === 'string' ? item.description.trim() : '',
    }))
    .filter((item) => item.title || item.description);
}

function sanitizeVehicleOptions(val: unknown): TransferVehicleOption[] | undefined {
  if (!Array.isArray(val) || val.length === 0) return undefined;
  const cleaned = val
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      vehicleType: typeof item.vehicleType === 'string' ? item.vehicleType.trim() : 'Sedan',
      capacity: typeof item.capacity === 'string' ? item.capacity.trim() : '1–3 passengers',
      maxPassengers: Number.isFinite(Number(item.maxPassengers)) ? Math.max(1, Number(item.maxPassengers)) : 3,
      price: Number.isFinite(Number(item.price)) ? Math.max(0, Number(item.price)) : 0,
      currency: typeof item.currency === 'string' && item.currency.trim() ? item.currency.trim() : 'USD',
      isDefault: Boolean(item.isDefault),
    }))
    .filter((item) => item.vehicleType && item.price > 0);

  return cleaned.length > 0 ? cleaned : undefined;
}

export function validateAndBuildTourPayload(
  raw: Record<string, unknown>,
  existingTours: TourItem[],
  editingId?: string
): { ok: true; tour: TourItem } | { ok: false; error: string } {
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 220) : '';
  if (!title) {
    return { ok: false, error: 'Tour title is required.' };
  }

  const category = (typeof raw.category === 'string' ? raw.category.trim().slice(0, 80) : '') as TourCategory;
  if (!category) {
    return { ok: false, error: 'Category is required.' };
  }

  const destination = typeof raw.destination === 'string' ? raw.destination.trim() : '';
  if (!destination) {
    return { ok: false, error: 'Destination is required.' };
  }

  const duration = typeof raw.duration === 'string' ? raw.duration.trim() : '';
  if (!duration) {
    return { ok: false, error: 'Duration is required.' };
  }

  const requestedSlug = typeof raw.slug === 'string' && raw.slug.trim()
    ? slugify(raw.slug)
    : slugify(title);
  if (!requestedSlug) {
    return { ok: false, error: 'A valid URL slug is required.' };
  }

  const slugCollision = existingTours.find(
    (t) => t.slug.toLowerCase() === requestedSlug && t.id !== editingId
  );
  if (slugCollision) {
    return { ok: false, error: `Another tour ("${slugCollision.title}") already uses the slug "${requestedSlug}".` };
  }

  const id = editingId || (typeof raw.id === 'string' && raw.id.trim()
    ? raw.id.trim()
    : `tour-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);

  let price: number | null = null;
  if (raw.price !== null && raw.price !== undefined && raw.price !== '') {
    const parsedPrice = Number(raw.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return { ok: false, error: 'Price must be a positive number or left blank for Custom Quote.' };
    }
    price = Math.round(parsedPrice * 100) / 100;
  }

  const mainImage = sanitizeSafeUrl(raw.mainImage) || '/images/tours/Luxor-Private-Tour-4.webp';
  const rawImages = sanitizeStringArray(raw.images)
    .map((img) => sanitizeSafeUrl(img))
    .filter(Boolean);
  const images = rawImages.length > 0 ? Array.from(new Set([mainImage, ...rawImages])) : [mainImage];

  const pricingBasisRaw = typeof raw.pricingBasis === 'string' ? raw.pricingBasis : '';
  const pricingBasis: TourItem['pricingBasis'] =
    pricingBasisRaw === 'per-adult' || pricingBasisRaw === 'per-vehicle' || pricingBasisRaw === 'custom-quote'
      ? pricingBasisRaw
      : price !== null
        ? category === 'Private Transfers'
          ? 'per-vehicle'
          : 'per-adult'
        : 'custom-quote';

  const priceUnit =
    typeof raw.priceUnit === 'string' && raw.priceUnit.trim()
      ? raw.priceUnit.trim()
      : price !== null
        ? pricingBasis === 'per-vehicle'
          ? '/ vehicle'
          : '/ adult'
        : undefined;

  const shortDescription =
    typeof raw.shortDescription === 'string' && raw.shortDescription.trim()
      ? raw.shortDescription.trim()
      : `${title} in ${destination} (${duration}) — private guided experience by Genuine Egypte.`;

  const overview =
    typeof raw.overview === 'string' && raw.overview.trim()
      ? raw.overview.trim()
      : shortDescription;

  const highlights = sanitizeStringArray(raw.highlights);
  const itinerary = sanitizeItinerary(raw.itinerary);
  const inclusions = sanitizeStringArray(raw.inclusions);
  const exclusions = sanitizeStringArray(raw.exclusions);
  const optionalExtras = sanitizeStringArray(raw.optionalExtras);
  const relatedSlugs = sanitizeStringArray(raw.relatedSlugs).filter((s) => s !== requestedSlug);
  const vehicleOptions = sanitizeVehicleOptions(raw.vehicleOptions);

  const tour: TourItem = {
    id,
    slug: requestedSlug,
    title,
    category,
    destination,
    duration,
    price,
    priceNote:
      typeof raw.priceNote === 'string' && raw.priceNote.trim()
        ? raw.priceNote.trim()
        : price !== null
          ? pricingBasis === 'per-vehicle'
            ? `Private ${destination} transfer starting from $${price} USD per vehicle.`
            : `Starting from $${price} USD per adult · Private licensed Egyptologist & A/C transport.`
          : 'Custom private quote based on travel dates & party size · Zero online booking deductions',
    currency: typeof raw.currency === 'string' && raw.currency.trim() ? raw.currency.trim() : 'USD',
    pricingBasis,
    featured: Boolean(raw.featured),
    shortDescription,
    overview,
    highlights: highlights.length > 0 ? highlights : [`Private experience in ${destination}`],
    itinerary:
      itinerary.length > 0
        ? itinerary
        : [{ title: `Program: ${title}`, description: overview }],
    inclusions:
      inclusions.length > 0
        ? inclusions
        : ['Private air-conditioned vehicle', 'Hotel pickup and drop-off'],
    exclusions:
      exclusions.length > 0
        ? exclusions
        : ['Personal expenses', 'Gratuities (optional)'],
    meetingPoint:
      typeof raw.meetingPoint === 'string' && raw.meetingPoint.trim()
        ? raw.meetingPoint.trim()
        : `Hotel, airport, or cruise dock pickup in ${destination}.`,
    mainImage,
    images,
    relatedSlugs,
  };

  if (typeof raw.subCategory === 'string' && raw.subCategory.trim()) {
    tour.subCategory = raw.subCategory.trim();
  }
  if (priceUnit) tour.priceUnit = priceUnit;
  if (raw.priceStatus === 'confirmed' || raw.priceStatus === 'provisional-benchmark') {
    tour.priceStatus = raw.priceStatus;
  }
  const safePriceSourceUrl = sanitizeSafeUrl(raw.priceSourceUrl, false);
  if (safePriceSourceUrl) tour.priceSourceUrl = safePriceSourceUrl;
  if (typeof raw.priceVerifiedAt === 'string' && raw.priceVerifiedAt.trim()) {
    tour.priceVerifiedAt = raw.priceVerifiedAt.trim();
  }
  if (vehicleOptions) tour.vehicleOptions = vehicleOptions;
  if (optionalExtras.length > 0) tour.optionalExtras = optionalExtras;
  if (raw.source && typeof raw.source === 'object') {
    const src = raw.source as Record<string, unknown>;
    const website = typeof src.website === 'string' ? src.website.trim().slice(0, 120) : '';
    const url = sanitizeSafeUrl(src.url, false);
    if (website) {
      tour.source = url ? { website, url } : { website };
    }
  }

  return { ok: true, tour };
}

export interface SupabaseSyncStatus {
  configured: boolean;
  connected: boolean;
  storageMode: 'supabase' | 'local';
  keyFormat: SupabaseKeyFormat;
  invalidKeyReason?: string;
  supabaseCount: number | null;
  bookingsCount: number | null;
  siteSettingsSynced: boolean;
  localCount: number;
  errorMessage?: string;
}

export async function getSupabaseStatus(): Promise<SupabaseSyncStatus> {
  const localTours = readLocalTours();
  const configInfo = getSupabaseConfigInfo();

  if (!configInfo.configured) {
    return {
      configured: false,
      connected: false,
      storageMode: 'local',
      keyFormat: configInfo.keyFormat,
      invalidKeyReason: configInfo.invalidReason,
      supabaseCount: null,
      bookingsCount: null,
      siteSettingsSynced: false,
      localCount: localTours.length,
      errorMessage: configInfo.invalidReason,
    };
  }

  try {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return {
        configured: false,
        connected: false,
        storageMode: 'local',
        keyFormat: configInfo.keyFormat,
        invalidKeyReason: configInfo.invalidReason,
        supabaseCount: null,
        bookingsCount: null,
        siteSettingsSynced: false,
        localCount: localTours.length,
      };
    }

    const [toursRes, bookingsRes, settingsRes] = await Promise.all([
      supabase.from('tours').select('id', { count: 'exact', head: true }),
      supabase.from('bookings').select('id', { count: 'exact', head: true }),
      supabase.from('admin_config').select('key').eq('key', 'site_settings').maybeSingle(),
    ]);

    if (toursRes.error) {
      return {
        configured: true,
        connected: false,
        storageMode: 'local',
        keyFormat: configInfo.keyFormat,
        supabaseCount: null,
        bookingsCount: null,
        siteSettingsSynced: false,
        localCount: localTours.length,
        errorMessage: toursRes.error.message,
      };
    }

    return {
      configured: true,
      connected: true,
      storageMode: 'supabase',
      keyFormat: configInfo.keyFormat,
      supabaseCount: toursRes.count ?? 0,
      bookingsCount: bookingsRes.error ? null : bookingsRes.count ?? 0,
      siteSettingsSynced: Boolean(!settingsRes.error && settingsRes.data?.key),
      localCount: localTours.length,
    };
  } catch (err: any) {
    return {
      configured: true,
      connected: false,
      storageMode: 'local',
      keyFormat: configInfo.keyFormat,
      supabaseCount: null,
      bookingsCount: null,
      siteSettingsSynced: false,
      localCount: localTours.length,
      errorMessage: err?.message || 'Unable to query Supabase.',
    };
  }
}

export async function syncAllToursToSupabase(toursToSync?: TourItem[]): Promise<{
  ok: boolean;
  syncedCount: number;
  error?: string;
}> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      ok: false,
      syncedCount: 0,
      error: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.',
    };
  }

  const list = toursToSync || readLocalTours();
  const batchSize = 50;
  let syncedCount = 0;

  for (let i = 0; i < list.length; i += batchSize) {
    const chunk = list.slice(i, i + batchSize).map(toSupabaseRow);
    const { error } = await supabase
      .from('tours')
      .upsert(chunk, { onConflict: 'id' });

    if (error) {
      return {
        ok: false,
        syncedCount,
        error: error.message,
      };
    }
    syncedCount += chunk.length;
  }

  return { ok: true, syncedCount };
}

export async function getAllStoredTours(): Promise<{
  tours: TourItem[];
  storageMode: 'supabase' | 'local';
}> {
  const localTours = readLocalTours();

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        // Paginate in 1000-row slices to stay resilient against PostgREST max_rows defaults
        const pageSize = 1000;
        const allRows: SupabaseTourRow[] = [];
        let offset = 0;
        let queryError: unknown = null;

        while (true) {
          const { data, error } = await supabase
            .from('tours')
            .select('*')
            .order('id', { ascending: true })
            .range(offset, offset + pageSize - 1);

          if (error) {
            queryError = error;
            break;
          }
          if (!Array.isArray(data) || data.length === 0) {
            break;
          }
          allRows.push(...(data as SupabaseTourRow[]));
          if (data.length < pageSize) {
            break;
          }
          offset += pageSize;
        }

        if (!queryError) {
          // Auto-seed existing website catalog on first run when Supabase table is empty
          if (allRows.length === 0 && localTours.length > 0) {
            const syncRes = await syncAllToursToSupabase(localTours);
            if (syncRes.ok) {
              return { tours: localTours, storageMode: 'supabase' };
            }
          } else if (allRows.length > 0) {
            const mapped = allRows.map(fromSupabaseRow);
            writeLocalTours(mapped);
            return { tours: mapped, storageMode: 'supabase' };
          }
        }
      }
    } catch (err) {
      console.warn('Supabase read failed, serving local store:', err);
    }
  }

  return { tours: localTours, storageMode: 'local' };
}

export async function createStoredTour(
  rawPayload: Record<string, unknown>
): Promise<{ ok: true; tour: TourItem; storageMode: 'supabase' | 'local' } | { ok: false; status: number; error: string }> {
  const { tours } = await getAllStoredTours();
  const validated = validateAndBuildTourPayload(rawPayload, tours);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.error };
  }

  const newTour = validated.tour;
  let storageMode: 'supabase' | 'local' = 'local';

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { error } = await supabase
        .from('tours')
        .insert([toSupabaseRow(newTour)]);
      if (!error) {
        storageMode = 'supabase';
      } else {
        console.warn('Supabase insert error, falling back to local store:', error.message);
      }
    }
  }

  const updated = [newTour, ...tours];
  writeLocalTours(updated);
  return { ok: true, tour: newTour, storageMode };
}

export async function updateStoredTour(
  id: string,
  rawPayload: Record<string, unknown>
): Promise<{ ok: true; tour: TourItem; storageMode: 'supabase' | 'local' } | { ok: false; status: number; error: string }> {
  const { tours } = await getAllStoredTours();
  const idx = tours.findIndex((t) => t.id === id);
  if (idx === -1) {
    return { ok: false, status: 404, error: `Tour "${id}" not found.` };
  }

  const validated = validateAndBuildTourPayload({ ...tours[idx], ...rawPayload, id }, tours, id);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.error };
  }

  const updatedTour = validated.tour;
  let storageMode: 'supabase' | 'local' = 'local';

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { error } = await supabase
        .from('tours')
        .update(toSupabaseRow(updatedTour))
        .eq('id', id);
      if (!error) {
        storageMode = 'supabase';
      } else {
        console.warn('Supabase update error, falling back to local store:', error.message);
      }
    }
  }

  const nextTours = [...tours];
  nextTours[idx] = updatedTour;
  writeLocalTours(nextTours);
  return { ok: true, tour: updatedTour, storageMode };
}

export async function deleteStoredTour(
  id: string
): Promise<{ ok: true; deletedId: string; storageMode: 'supabase' | 'local' } | { ok: false; status: number; error: string }> {
  const { tours } = await getAllStoredTours();
  const exists = tours.some((t) => t.id === id);
  if (!exists) {
    return { ok: false, status: 404, error: `Tour "${id}" not found.` };
  }

  let storageMode: 'supabase' | 'local' = 'local';

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { error } = await supabase
        .from('tours')
        .delete()
        .eq('id', id);
      if (!error) {
        storageMode = 'supabase';
      } else {
        console.warn('Supabase delete error, falling back to local store:', error.message);
      }
    }
  }

  const filtered = tours.filter((t) => t.id !== id);
  writeLocalTours(filtered);
  return { ok: true, deletedId: id, storageMode };
}
