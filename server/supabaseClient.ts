import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigDigest = '';

export type SupabaseKeyFormat = 'sb_secret' | 'service_role_jwt' | 'legacy_secret' | 'none';

export interface SupabaseConfigInfo {
  configured: boolean;
  keyFormat: SupabaseKeyFormat;
  invalidReason?: string;
}

function isValidSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function decodeJwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

function getRawSupabaseKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
}

export function getSupabaseConfigInfo(): SupabaseConfigInfo {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = getRawSupabaseKey();

  if (!url && !key) {
    return { configured: false, keyFormat: 'none' };
  }
  if (!url) {
    return {
      configured: false,
      keyFormat: 'none',
      invalidReason: 'SUPABASE_URL is missing.',
    };
  }
  if (!isValidSupabaseUrl(url)) {
    return {
      configured: false,
      keyFormat: 'none',
      invalidReason: 'SUPABASE_URL must be a valid https:// URL.',
    };
  }
  if (!key) {
    return {
      configured: false,
      keyFormat: 'none',
      invalidReason: 'Set SUPABASE_SECRET_KEY (sb_secret_...) or SUPABASE_SERVICE_ROLE_KEY.',
    };
  }

  // Reject client-side publishable / anon keys per Supabase Secret Key security rules
  if (key.startsWith('sb_publishable_')) {
    return {
      configured: false,
      keyFormat: 'none',
      invalidReason: 'Publishable key (sb_publishable_...) detected. Use SUPABASE_SECRET_KEY (sb_secret_...) instead.',
    };
  }

  if (key.startsWith('sb_secret_')) {
    return { configured: true, keyFormat: 'sb_secret' };
  }

  const jwtRole = decodeJwtRole(key);
  if (jwtRole === 'anon') {
    return {
      configured: false,
      keyFormat: 'none',
      invalidReason: 'Anon JWT key detected. Use SUPABASE_SECRET_KEY (sb_secret_...) or legacy service_role JWT.',
    };
  }
  if (jwtRole === 'service_role') {
    return { configured: true, keyFormat: 'service_role_jwt' };
  }

  return { configured: true, keyFormat: 'legacy_secret' };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigInfo().configured;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || '').trim();
  const secretKey = getRawSupabaseKey();
  const info = getSupabaseConfigInfo();

  if (!info.configured) {
    return null;
  }

  // Hash full credentials so key rotation always invalidates the cached client
  const configDigest = crypto
    .createHash('sha256')
    .update(`${url}\0${secretKey}`)
    .digest('hex');

  if (cachedClient && cachedConfigDigest === configDigest) {
    return cachedClient;
  }

  cachedClient = createClient(url, secretKey, {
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
        'X-Client-Info': 'genuine-egypte-admin-server/2.0',
      },
    },
  });
  cachedConfigDigest = configDigest;
  return cachedClient;
}
