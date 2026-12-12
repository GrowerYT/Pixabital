import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

if (typeof window !== 'undefined') {
  throw new Error('supabaseAdmin must never be imported in browser code.');
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export interface SupabaseAdminConfig {
  url: string;
  secretKey: string;
}

export function getSupabaseAdminConfig(): SupabaseAdminConfig | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const secretKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();

  if (!url || !secretKey) return null;
  if (!/^https?:\/\/.+/i.test(url)) return null;
  return { url, secretKey };
}

export function isSupabaseAdminConfigured(): boolean {
  return getSupabaseAdminConfig() !== null;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return null;
  const configKey = `${cfg.url}::${cfg.secretKey.length}`;
  if (!cachedAdminClient || cachedConfigKey !== configKey) {
    cachedAdminClient = createClient(cfg.url, cfg.secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = configKey;
  }
  return cachedAdminClient;
}

export interface VerifiedSupabaseIdentity {
  uid: string;
  email: string;
  displayName?: string;
  emailVerified: boolean;
  provider?: string;
}

export async function verifySupabaseAccessToken(
  accessToken: string
): Promise<VerifiedSupabaseIdentity | null> {
  const cleanToken = String(accessToken ?? '').trim();
  if (!cleanToken) return null;
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  try {
    const { data, error } = await admin.auth.getUser(cleanToken);
    if (error || !data?.user) return null;
    const user: User = data.user;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
    const rawName =
      typeof meta.full_name === 'string'
        ? meta.full_name
        : typeof meta.name === 'string'
          ? meta.name
          : typeof meta.preferred_username === 'string'
            ? meta.preferred_username
            : undefined;
    const emailVerified = Boolean(
      user.email_confirmed_at || user.confirmed_at || meta.email_verified === true
    );
    return {
      uid: user.id,
      email: (user.email ?? '').trim().toLowerCase(),
      displayName: rawName?.trim() || undefined,
      emailVerified,
      provider: typeof appMeta.provider === 'string' ? appMeta.provider : undefined,
    };
  } catch {
    return null;
  }
}
