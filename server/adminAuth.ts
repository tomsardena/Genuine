import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Request, Response, NextFunction } from 'express';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabaseClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const AUTH_STORE_PATH = path.resolve(DATA_DIR, 'admin-auth.json');

if (!AUTH_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid auth store path configuration.');
}

// Session signing key: read from env or generate ephemeral in-memory 32-byte key
const SESSION_SECRET =
  (process.env.ADMIN_SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };

// Sliding-window brute-force protection for auth endpoints
const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const AUTH_MAX_ATTEMPTS = 8;
const authAttemptTracker = new Map<string, { count: number; resetAt: number }>();

// Mutex to serialize first-run claim operations and prevent concurrent race conditions
let claimMutex: Promise<void> = Promise.resolve();

interface StoredAdminCredential {
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

export interface AdminRequest extends Request {
  adminUser?: {
    role: 'admin';
    iat: number;
    exp: number;
  };
}

function getEnvAdminPassword(): string {
  const raw = (process.env.ADMIN_PASSWORD || '').trim();
  if (
    !raw ||
    raw === '""' ||
    raw === "''" ||
    raw === 'undefined' ||
    raw === 'null' ||
    /^MY_ADMIN_PASSWORD$/i.test(raw) ||
    /^YOUR_ADMIN_PASSWORD$/i.test(raw)
  ) {
    return '';
  }
  return raw;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function checkAuthRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = authAttemptTracker.get(ip);
  if (!entry || now >= entry.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const entry = authAttemptTracker.get(ip);
  if (!entry || now >= entry.resetAt) {
    authAttemptTracker.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  // Prune stale entries if map grows large
  if (authAttemptTracker.size > 1000) {
    for (const [key, val] of authAttemptTracker.entries()) {
      if (now >= val.resetAt) authAttemptTracker.delete(key);
    }
  }
}

export function clearAuthFailures(ip: string): void {
  authAttemptTracker.delete(ip);
}

async function readClaimedCredential(): Promise<StoredAdminCredential | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('admin_config')
          .select('value')
          .eq('key', 'admin_credential')
          .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
          const val = data.value as Partial<StoredAdminCredential>;
          if (typeof val.salt === 'string' && typeof val.passwordHash === 'string' && val.salt && val.passwordHash) {
            return {
              salt: val.salt,
              passwordHash: val.passwordHash,
              claimedAt: val.claimedAt || new Date().toISOString(),
            };
          }
        }
      }
    } catch {
      // Fallback to local store
    }
  }

  try {
    if (fs.existsSync(AUTH_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_STORE_PATH, 'utf8'));
      if (parsed && typeof parsed.salt === 'string' && typeof parsed.passwordHash === 'string') {
        return parsed as StoredAdminCredential;
      }
    }
  } catch {
    return null;
  }

  return null;
}

async function writeClaimedCredential(cred: StoredAdminCredential): Promise<void> {
  ensureDataDir();
  fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(cred, null, 2), { encoding: 'utf8', mode: 0o600 });

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      if (supabase) {
        await supabase.from('admin_config').upsert(
          {
            key: 'admin_credential',
            value: cred,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );
      }
    } catch {
      // Non-fatal if Supabase table isn't initialized yet; local scrypt hash is saved
    }
  }
}

function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; passwordHash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, SCRYPT_OPTIONS).toString('hex');
  return { salt, passwordHash: derived };
}

function safeCompareDigest(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function createSessionToken(): { token: string; expiresAt: number } {
  const iat = Date.now();
  const exp = iat + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', iat, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt: exp };
}

export function verifySessionToken(token: string): { role: 'admin'; iat: number; exp: number } | null {
  if (!token || typeof token !== 'string' || token.length > 1024) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (decoded?.role !== 'admin' || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function getAdminAuthStatus(authHeader?: string): Promise<{
  mode: 'env' | 'claimed' | 'unclaimed';
  authenticated: boolean;
}> {
  const envPass = getEnvAdminPassword();
  const claimed = envPass ? null : await readClaimedCredential();
  const mode: 'env' | 'claimed' | 'unclaimed' = envPass
    ? 'env'
    : claimed
      ? 'claimed'
      : 'unclaimed';

  let authenticated = false;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    authenticated = verifySessionToken(token) !== null;
  }

  return { mode, authenticated };
}

export async function claimFirstRunAdminPassword(password: string): Promise<
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; status: number; error: string }
> {
  // Serialize concurrent claim calls to eliminate TOCTOU race conditions
  const runClaim = async (): Promise<
    | { ok: true; token: string; expiresAt: number }
    | { ok: false; status: number; error: string }
  > => {
    if (getEnvAdminPassword()) {
      return {
        ok: false,
        status: 409,
        error: 'Admin password is already configured via environment secrets.',
      };
    }

    const existing = await readClaimedCredential();
    if (existing) {
      return {
        ok: false,
        status: 409,
        error: 'Admin password has already been claimed. Please sign in.',
      };
    }

    if (typeof password !== 'string') {
      return { ok: false, status: 400, error: 'Password is required.' };
    }
    const trimmed = password.trim();
    if (trimmed.length < 8 || trimmed.length > 256) {
      return {
        ok: false,
        status: 400,
        error: 'Password must be between 8 and 256 characters long.',
      };
    }

    const { salt, passwordHash } = hashPasswordScrypt(trimmed);
    await writeClaimedCredential({
      salt,
      passwordHash,
      claimedAt: new Date().toISOString(),
    });

    const session = createSessionToken();
    return { ok: true, ...session };
  };

  const resultPromise = claimMutex.then(runClaim, runClaim);
  claimMutex = resultPromise.then(() => undefined, () => undefined);
  return resultPromise;
}

export async function verifyAdminLogin(password: string): Promise<
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; status: number; error: string }
> {
  if (typeof password !== 'string' || !password.trim() || password.length > 256) {
    return { ok: false, status: 400, error: 'Valid password is required.' };
  }

  const candidatePass = password.trim();
  const envPass = getEnvAdminPassword();
  if (envPass) {
    if (safeCompareDigest(candidatePass, envPass)) {
      return { ok: true, ...createSessionToken() };
    }
    return { ok: false, status: 401, error: 'Invalid admin password.' };
  }

  const claimed = await readClaimedCredential();
  if (!claimed) {
    return {
      ok: false,
      status: 409,
      error: 'No admin password has been set yet. Complete first-run setup first.',
    };
  }

  const candidate = hashPasswordScrypt(candidatePass, claimed.salt);
  const bufA = Buffer.from(candidate.passwordHash, 'hex');
  const bufB = Buffer.from(claimed.passwordHash, 'hex');
  if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
    return { ok: true, ...createSessionToken() };
  }

  return { ok: false, status: 401, error: 'Invalid admin password.' };
}

export async function changeClaimedAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (getEnvAdminPassword()) {
    return {
      ok: false,
      status: 409,
      error: 'Admin password is controlled by ADMIN_PASSWORD in Settings -> Secrets.',
    };
  }

  if (typeof currentPassword !== 'string' || !currentPassword.trim()) {
    return { ok: false, status: 400, error: 'Current password is required.' };
  }
  if (typeof newPassword !== 'string') {
    return { ok: false, status: 400, error: 'New password is required.' };
  }
  const trimmedNew = newPassword.trim();
  if (trimmedNew.length < 8 || trimmedNew.length > 256) {
    return {
      ok: false,
      status: 400,
      error: 'New password must be between 8 and 256 characters long.',
    };
  }

  const claimed = await readClaimedCredential();
  if (!claimed) {
    return { ok: false, status: 409, error: 'No local admin credential exists yet.' };
  }

  const candidate = hashPasswordScrypt(currentPassword.trim(), claimed.salt);
  const bufA = Buffer.from(candidate.passwordHash, 'hex');
  const bufB = Buffer.from(claimed.passwordHash, 'hex');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { ok: false, status: 401, error: 'Current password is incorrect.' };
  }

  const { salt, passwordHash } = hashPasswordScrypt(trimmedNew);
  await writeClaimedCredential({
    salt,
    passwordHash,
    claimedAt: new Date().toISOString(),
  });
  return { ok: true };
}

export function requireAdminAuth(req: AdminRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Unauthorized: Missing admin token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired session.' });
    return;
  }

  req.adminUser = verified;
  next();
}
