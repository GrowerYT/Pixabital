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

export function getSupabaseBrowserClient(): SupabaseClient | null {
  const cfg = readBrowserSupabaseConfig();
  if (!cfg) return null;
  if (!cachedBrowserClient) {
    cachedBrowserClient = createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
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
        'Supabase OAuth is not configured yet (set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY on the Official Server host).',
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
    const hasHashToken =
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('refresh_token=');

    if (hasOAuthCode) {
      const code = url.searchParams.get('code') ?? '';
      if (code) {
        await client.auth.exchangeCodeForSession(code).catch(() => null);
      }
      url.searchParams.delete('code');
      window.history.replaceState({}, document.title, url.toString());
    }

    if (hasHashToken) {
      await new Promise((r) => setTimeout(r, 60));
      window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
    }

    if (!hasOAuthCode && !hasHashToken) {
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
