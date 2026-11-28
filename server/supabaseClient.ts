import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigDigest = '';

function isValidSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return false;
  if (!isValidSupabaseUrl(url)) return false;
  // Guard against accidentally configuring a public/anon publishable key as the server admin key
  if (key.startsWith('sb_publishable_')) return false;
  return true;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!isSupabaseConfigured()) {
    return null;
  }

  // Hash full credentials so key rotation always invalidates the cached client
  const configDigest = crypto
    .createHash('sha256')
    .update(`${url}\0${serviceRoleKey}`)
    .digest('hex');

  if (cachedClient && cachedConfigDigest === configDigest) {
    return cachedClient;
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: {
        'X-Client-Info': 'genuine-egypte-admin-server',
      },
    },
  });
  cachedConfigDigest = configDigest;
  return cachedClient;
}
