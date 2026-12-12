/**
 * Unified Connection Mode & Multi-Server Endpoint Manager.
 *
 * Lets players choose between:
 *  - 'official': Live Official PixaByte Realms cluster (same-origin or custom URL)
 *  - 'private':  Player-hosted isolated server running inside this or a remote host
 *  - 'offline_local': On-device In-WebView Local Virtual Server backed by IndexedDB
 */

import type { HostedAccessMode } from '../game/version.ts';

export type ConnectionMode = 'official' | 'private' | 'offline_local';

export interface ActivePrivateServerTarget {
  serverId: string;
  serverName: string;
  ownerName?: string;
  accessMode?: HostedAccessMode;
  inviteCode?: string;
  onlineCount?: number;
  maxPlayers?: number;
  motd?: string;
  lastConnectedAt?: number;
}

const MODE_STORAGE_KEY = 'alteria_connection_mode';
const CUSTOM_URL_STORAGE_KEY = 'alteria_custom_server_url';
const ACTIVE_PRIVATE_SERVER_KEY = 'pixabyte_active_private_server';
const RECENT_PRIVATE_SERVERS_KEY = 'pixabyte_recent_private_servers';

const ONLINE_TOKEN_KEY = 'alteria_auth_token';
const LEGACY_ONLINE_TOKEN_KEY = 'blockgrove_auth_token';
const OFFLINE_TOKEN_KEY = 'alteria_offline_auth_token';
const PRIVATE_TOKEN_PREFIX = 'pixabyte_srv_token_';

const HOST_ROOT_ENDPOINTS = new Set([
  '/api/health',
  '/api/servers/public',
  '/api/servers/resolve',
  '/api/servers/create',
]);

type LocalApiHandler = (path: string, init?: RequestInit) => Promise<Response>;

let localApiHandler: LocalApiHandler | null = null;
const modeListeners = new Set<(mode: ConnectionMode) => void>();

export function registerLocalApiHandler(handler: LocalApiHandler): void {
  localApiHandler = handler;
}

export function isWebViewFileOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  return proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:' || proto === 'app:';
}

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `http://${candidate}`;
  }
  return candidate.replace(/\/+$/, '');
}

export function getConnectionMode(): ConnectionMode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === 'offline_local' || saved === 'private' || saved === 'official') {
        return saved;
      }
      if (saved === 'online') {
        return 'official';
      }
    }
  } catch {
    // ignore
  }
  if (isWebViewFileOrigin()) {
    return 'offline_local';
  }
  return 'official';
}

export function setConnectionMode(mode: ConnectionMode): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore
  }
  for (const cb of modeListeners) {
    try {
      cb(mode);
    } catch {
      // ignore
    }
  }
}

export function isOfflineLocalMode(): boolean {
  return getConnectionMode() === 'offline_local';
}

export function isPrivateServerMode(): boolean {
  return getConnectionMode() === 'private';
}

export function isOfficialCloudMode(): boolean {
  return getConnectionMode() === 'official';
}

export function subscribeConnectionMode(cb: (mode: ConnectionMode) => void): () => void {
  modeListeners.add(cb);
  return () => modeListeners.delete(cb);
}

export function getCustomServerUrl(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      return normalizeServerUrl(localStorage.getItem(CUSTOM_URL_STORAGE_KEY) || '');
    }
  } catch {
    // ignore
  }
  return '';
}

export function setCustomServerUrl(raw: string): string {
  const clean = normalizeServerUrl(raw);
  try {
    if (typeof localStorage !== 'undefined') {
      if (clean) {
        localStorage.setItem(CUSTOM_URL_STORAGE_KEY, clean);
      } else {
        localStorage.removeItem(CUSTOM_URL_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
  return clean;
}

export function getActivePrivateServer(): ActivePrivateServerTarget | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACTIVE_PRIVATE_SERVER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActivePrivateServerTarget> | null;
    if (!parsed || typeof parsed.serverId !== 'string' || !parsed.serverId.trim()) {
      return null;
    }
    return {
      serverId: parsed.serverId.trim(),
      serverName: String(parsed.serverName ?? 'Private Server').trim() || 'Private Server',
      ...(parsed.ownerName ? { ownerName: String(parsed.ownerName) } : {}),
      ...(parsed.accessMode ? { accessMode: parsed.accessMode } : {}),
      ...(parsed.inviteCode ? { inviteCode: String(parsed.inviteCode) } : {}),
      ...(typeof parsed.onlineCount === 'number' ? { onlineCount: parsed.onlineCount } : {}),
      ...(typeof parsed.maxPlayers === 'number' ? { maxPlayers: parsed.maxPlayers } : {}),
      ...(typeof parsed.motd === 'string' ? { motd: parsed.motd } : {}),
      ...(typeof parsed.lastConnectedAt === 'number' ? { lastConnectedAt: parsed.lastConnectedAt } : {}),
    };
  } catch {
    return null;
  }
}

export function setActivePrivateServer(target: ActivePrivateServerTarget | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!target || !target.serverId.trim()) {
      localStorage.removeItem(ACTIVE_PRIVATE_SERVER_KEY);
      return;
    }
    const clean: ActivePrivateServerTarget = {
      serverId: target.serverId.trim(),
      serverName: target.serverName.trim() || 'Private Server',
      ...(target.ownerName ? { ownerName: target.ownerName } : {}),
      ...(target.accessMode ? { accessMode: target.accessMode } : {}),
      ...(target.inviteCode ? { inviteCode: target.inviteCode } : {}),
      ...(typeof target.onlineCount === 'number' ? { onlineCount: target.onlineCount } : {}),
      ...(typeof target.maxPlayers === 'number' ? { maxPlayers: target.maxPlayers } : {}),
      ...(typeof target.motd === 'string' ? { motd: target.motd } : {}),
      lastConnectedAt: target.lastConnectedAt ?? Date.now(),
    };
    localStorage.setItem(ACTIVE_PRIVATE_SERVER_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export function getSavedPrivateServers(): ActivePrivateServerTarget[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_PRIVATE_SERVERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ActivePrivateServerTarget[] = [];
    for (const item of parsed) {
      if (item && typeof item.serverId === 'string' && item.serverId.trim()) {
        out.push({
          serverId: item.serverId.trim(),
          serverName: String(item.serverName ?? 'Private Server').trim() || 'Private Server',
          ...(item.ownerName ? { ownerName: String(item.ownerName) } : {}),
          ...(item.accessMode ? { accessMode: item.accessMode } : {}),
          ...(item.inviteCode ? { inviteCode: String(item.inviteCode) } : {}),
          ...(typeof item.onlineCount === 'number' ? { onlineCount: item.onlineCount } : {}),
          ...(typeof item.maxPlayers === 'number' ? { maxPlayers: item.maxPlayers } : {}),
          ...(typeof item.motd === 'string' ? { motd: item.motd } : {}),
          ...(typeof item.lastConnectedAt === 'number' ? { lastConnectedAt: item.lastConnectedAt } : {}),
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function savePrivateServerHistory(target: ActivePrivateServerTarget): ActivePrivateServerTarget[] {
  const clean: ActivePrivateServerTarget = {
    serverId: target.serverId.trim(),
    serverName: target.serverName.trim() || 'Private Server',
    ...(target.ownerName ? { ownerName: target.ownerName } : {}),
    ...(target.accessMode ? { accessMode: target.accessMode } : {}),
    ...(target.inviteCode ? { inviteCode: target.inviteCode } : {}),
    ...(typeof target.onlineCount === 'number' ? { onlineCount: target.onlineCount } : {}),
    ...(typeof target.maxPlayers === 'number' ? { maxPlayers: target.maxPlayers } : {}),
    ...(typeof target.motd === 'string' ? { motd: target.motd } : {}),
    lastConnectedAt: target.lastConnectedAt ?? Date.now(),
  };
  const existing = getSavedPrivateServers().filter((s) => s.serverId !== clean.serverId);
  const next = [clean, ...existing].slice(0, 8);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_PRIVATE_SERVERS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function removePrivateServerHistory(serverId: string): ActivePrivateServerTarget[] {
  const next = getSavedPrivateServers().filter((s) => s.serverId !== serverId);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_PRIVATE_SERVERS_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function getActiveServerId(mode: ConnectionMode = getConnectionMode()): string {
  if (mode === 'offline_local') return 'offline_local';
  if (mode === 'private') {
    return getActivePrivateServer()?.serverId || '';
  }
  return 'official';
}

export function extractJoinCodeFromLocation(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const join = params.get('join') || params.get('server') || '';
    return join.trim();
  } catch {
    return '';
  }
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const custom = getCustomServerUrl();
  if (custom) {
    return `${custom}${normalizedPath}`;
  }
  return normalizedPath;
}

export function resolveWsUrl(): string {
  let baseUrl: string;
  const custom = getCustomServerUrl();
  if (custom) {
    try {
      const parsed = new URL(custom);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      baseUrl = `${wsProto}//${parsed.host}/ws`;
    } catch {
      baseUrl = 'ws://127.0.0.1:3000/ws';
    }
  } else if (typeof window === 'undefined') {
    baseUrl = 'ws://127.0.0.1:3000/ws';
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    baseUrl = `${proto}//${window.location.host}/ws`;
  }

  if (getConnectionMode() === 'private') {
    const activeServerId = getActiveServerId('private');
    if (activeServerId && activeServerId !== 'official') {
      const sep = baseUrl.includes('?') ? '&' : '?';
      return `${baseUrl}${sep}serverId=${encodeURIComponent(activeServerId)}`;
    }
  }
  return baseUrl;
}

function privateTokenKey(serverId: string): string {
  const cleanId = serverId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${PRIVATE_TOKEN_PREFIX}${cleanId}`;
}

export function getStoredAuthToken(
  mode: ConnectionMode = getConnectionMode(),
  serverIdOverride?: string
): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    if (mode === 'offline_local') {
      return localStorage.getItem(OFFLINE_TOKEN_KEY) || '';
    }
    if (mode === 'private') {
      const sid = serverIdOverride || getActivePrivateServer()?.serverId || '';
      if (!sid) return '';
      return localStorage.getItem(privateTokenKey(sid)) || '';
    }
    return (
      localStorage.getItem(ONLINE_TOKEN_KEY) ||
      localStorage.getItem(LEGACY_ONLINE_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function setStoredAuthToken(
  token: string,
  mode: ConnectionMode = getConnectionMode(),
  serverIdOverride?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    let key = ONLINE_TOKEN_KEY;
    if (mode === 'offline_local') {
      key = OFFLINE_TOKEN_KEY;
    } else if (mode === 'private') {
      const sid = serverIdOverride || getActivePrivateServer()?.serverId || '';
      if (!sid) return;
      key = privateTokenKey(sid);
    }
    if (token) {
      localStorage.setItem(key, token);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function clearStoredAuthToken(
  mode: ConnectionMode = getConnectionMode(),
  serverIdOverride?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (mode === 'offline_local') {
      localStorage.removeItem(OFFLINE_TOKEN_KEY);
    } else if (mode === 'private') {
      const sid = serverIdOverride || getActivePrivateServer()?.serverId || '';
      if (sid) {
        localStorage.removeItem(privateTokenKey(sid));
      }
    } else {
      localStorage.removeItem(ONLINE_TOKEN_KEY);
      localStorage.removeItem(LEGACY_ONLINE_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

function shouldAttachServerHeader(path: string): boolean {
  const pathname = path.split('?')[0];
  return !HOST_ROOT_ENDPOINTS.has(pathname);
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (isOfflineLocalMode()) {
    if (!localApiHandler) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Offline local host is still initializing.' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return localApiHandler(path, init);
  }

  let nextInit = init;
  if (getConnectionMode() === 'private' && shouldAttachServerHeader(path)) {
    const activeServerId = getActiveServerId('private');
    if (activeServerId) {
      const headers = new Headers(init?.headers);
      if (!headers.has('X-Server-Id')) {
        headers.set('X-Server-Id', activeServerId);
      }
      nextInit = { ...init, headers };
    }
  }

  return fetch(resolveApiUrl(path), nextInit);
}
