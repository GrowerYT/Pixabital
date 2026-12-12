import { createClient, type Provider, type SupabaseClient } from '@supabase/supabase-js';

let cachedBrowserClient: SupabaseClient | null = null;

function readBrowserSupabaseConfig(): { url: string; publishableKey: string } | null {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const url = String(env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const publishableKey = String(
    env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
  ).trim();

  if (!url || !publishableKey) return null;
  if (!/^https?:\/\/.+/i.test(url)) return null;
  return { url, publishableKey };
}

export function isSupabaseBrowserAuthConfigured(): boolean {
  return readBrowserSupabaseConfig() !== null;
}

const PENDING_OAUTH_ATTEMPT_KEY = 'pxr_pending_supabase_oauth_attempt';

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function savePendingSupabaseOAuthAttempt(attemptId: string, pollSecret: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(
      PENDING_OAUTH_ATTEMPT_KEY,
      JSON.stringify({ attemptId, pollSecret, savedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function consumePendingSupabaseOAuthAttempt(
  expectedAttemptId?: string
): { attemptId: string; pollSecret: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_OAUTH_ATTEMPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { attemptId?: string; pollSecret?: string; savedAt?: number };
    if (!parsed.attemptId || !parsed.pollSecret) {
      sessionStorage.removeItem(PENDING_OAUTH_ATTEMPT_KEY);
      return null;
    }
    if (expectedAttemptId && parsed.attemptId !== expectedAttemptId) {
      return null;
    }
    sessionStorage.removeItem(PENDING_OAUTH_ATTEMPT_KEY);
    if (parsed.savedAt && Date.now() - parsed.savedAt > 12 * 60 * 1000) {
      return null;
    }
    return { attemptId: parsed.attemptId, pollSecret: parsed.pollSecret };
  } catch {
    return null;
  }
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  const cfg = readBrowserSupabaseConfig();
  if (!cfg) return null;
  if (!cachedBrowserClient) {
    cachedBrowserClient = createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Disable automatic URL detection so explicit consumeOfficialSupabaseOAuthToken
        // never races with createClient() over the single-use PKCE code_verifier.
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    });
  }
  return cachedBrowserClient;
}

export async function startOfficialSupabaseOAuth(
  provider: Provider = 'google'
): Promise<{ ok: true } | { ok: false; message: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      ok: false,
      message:
        'Supabase OAuth is not configured yet on this Official Server host.',
    };
  }
  if (typeof window === 'undefined') {
    return { ok: false, message: 'OAuth sign-in is only available in the browser.' };
  }

  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data?.url) {
    return {
      ok: false,
      message: error?.message || 'Unable to start Supabase OAuth flow.',
    };
  }

  window.location.assign(data.url);
  return { ok: true };
}

export async function consumeOfficialSupabaseOAuthToken(): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client || typeof window === 'undefined') return null;

  try {
    const url = new URL(window.location.href);
    const hasOAuthCode = url.searchParams.has('code');
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const hashAccessToken = hashParams.get('access_token');

    if (hasOAuthCode) {
      const code = url.searchParams.get('code') ?? '';
      url.searchParams.delete('code');
      window.history.replaceState({}, document.title, url.toString());
      if (code) {
        const { data } = await client.auth.exchangeCodeForSession(code);
        if (data.session?.access_token) {
          return data.session.access_token;
        }
      }
    }

    if (hashAccessToken) {
      window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
      return hashAccessToken;
    }

    if (!hasOAuthCode) {
      return null;
    }

    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function clearSupabaseBrowserSession(): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) return;
  try {
    await client.auth.signOut({ scope: 'local' });
  } catch {
    // ignore signout error
  }
}
