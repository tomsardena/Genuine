import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabaseClient.ts';
import { sanitizeSafeUrl } from './toursStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const SITE_SETTINGS_PATH = path.resolve(DATA_DIR, 'site-settings.json');

if (!SITE_SETTINGS_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid site settings path configuration.');
}

export interface SiteSettingsRecord {
  companyName: string;
  tagline: string;
  philosophy: string;
  address: string;
  city: string;
  country: string;
  primaryPhone: string;
  secondaryPhone: string;
  whatsappNumber: string;
  primaryEmail: string;
  salesEmail: string;
  workingHours: string;
  facebookUrl: string;
  tripAdvisorUrl: string;
  googleReviewsUrl: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsRecord = {
  companyName: 'Genuine Egypte',
  tagline: 'Best Travel Agency in Egypt – Excursions, Nile Cruises & Private Tours',
  philosophy:
    'We know the difference between a tourist and a traveler. We reject rushed, mass-tour itineraries to show you the real Egypt, our living culture, and timeless monuments with licensed Egyptologists.',
  address: '44 Khaled Ibn Al Waleed Street',
  city: 'Luxor',
  country: 'Egypt',
  primaryPhone: '+20 1070335551',
  secondaryPhone: '+20 1022721263',
  whatsappNumber: '+201070335551',
  primaryEmail: 'info@genuineegypte.com',
  salesEmail: 'sales@genuineegypte.com',
  workingHours: '24/7 Traveler Assistance & Concierge Service',
  facebookUrl: 'https://www.facebook.com/genuineegypttours',
  tripAdvisorUrl:
    'https://www.tripadvisor.com.eg/Attraction_Review-g294205-d28646854-Reviews-Genuine_egypt-Luxor_Nile_River_Valley.html',
  googleReviewsUrl: 'https://share.google/xkZwhyQ5WPcXLcwLi',
};

function cleanStr(val: unknown, fallback: string, maxLen = 300): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function cleanExternalUrl(val: unknown, fallback: string): string {
  const safe = sanitizeSafeUrl(val, false);
  return safe && safe.startsWith('https://') ? safe : fallback;
}

function sanitizeSiteSettings(raw: Partial<SiteSettingsRecord>): SiteSettingsRecord {
  return {
    companyName: cleanStr(raw.companyName, DEFAULT_SITE_SETTINGS.companyName, 120),
    tagline: cleanStr(raw.tagline, DEFAULT_SITE_SETTINGS.tagline, 200),
    philosophy: cleanStr(raw.philosophy, DEFAULT_SITE_SETTINGS.philosophy, 600),
    address: cleanStr(raw.address, DEFAULT_SITE_SETTINGS.address, 200),
    city: cleanStr(raw.city, DEFAULT_SITE_SETTINGS.city, 80),
    country: cleanStr(raw.country, DEFAULT_SITE_SETTINGS.country, 80),
    primaryPhone: cleanStr(raw.primaryPhone, DEFAULT_SITE_SETTINGS.primaryPhone, 40),
    secondaryPhone: cleanStr(raw.secondaryPhone, DEFAULT_SITE_SETTINGS.secondaryPhone, 40),
    whatsappNumber: cleanStr(raw.whatsappNumber, DEFAULT_SITE_SETTINGS.whatsappNumber, 40),
    primaryEmail: cleanStr(raw.primaryEmail, DEFAULT_SITE_SETTINGS.primaryEmail, 160),
    salesEmail: cleanStr(raw.salesEmail, DEFAULT_SITE_SETTINGS.salesEmail, 160),
    workingHours: cleanStr(raw.workingHours, DEFAULT_SITE_SETTINGS.workingHours, 160),
    facebookUrl: cleanExternalUrl(raw.facebookUrl, DEFAULT_SITE_SETTINGS.facebookUrl),
    tripAdvisorUrl: cleanExternalUrl(raw.tripAdvisorUrl, DEFAULT_SITE_SETTINGS.tripAdvisorUrl),
    googleReviewsUrl: cleanExternalUrl(raw.googleReviewsUrl, DEFAULT_SITE_SETTINGS.googleReviewsUrl),
  };
}

export async function getStoredSiteSettings(): Promise<SiteSettingsRecord> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('admin_config')
          .select('value')
          .eq('key', 'site_settings')
          .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
          return sanitizeSiteSettings(data.value as Partial<SiteSettingsRecord>);
        }
      }
    } catch {
      // Fallback to local JSON
    }
  }

  try {
    if (fs.existsSync(SITE_SETTINGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SITE_SETTINGS_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        return sanitizeSiteSettings(parsed as Partial<SiteSettingsRecord>);
      }
    }
  } catch {
    // Fallback to defaults
  }

  return { ...DEFAULT_SITE_SETTINGS };
}

export async function saveStoredSiteSettings(
  raw: Record<string, unknown>
): Promise<SiteSettingsRecord> {
  const current = await getStoredSiteSettings();
  const merged = sanitizeSiteSettings({ ...current, ...(raw as Partial<SiteSettingsRecord>) });

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  fs.writeFileSync(SITE_SETTINGS_PATH, JSON.stringify(merged, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        await supabase.from('admin_config').upsert(
          {
            key: 'site_settings',
            value: merged,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );
      }
    } catch {
      // Non-fatal if Supabase table isn't ready yet
    }
  }

  return merged;
}
