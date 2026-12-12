import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  APP_VERSION,
  createEmptyAdminPermissions,
  createFullAdminPermissions,
  type HostedAccessMode,
  type HostedAdminPermissionKey,
  type HostedAdminPermissions,
  type HostedServerMemberSummary,
  type HostedServerPublicSummary,
  type HostedServerStatsSnapshot,
  type ServerIdentityInfo,
  HOSTED_ADMIN_PERMISSION_KEYS,
} from '../src/game/version.ts';
import {
  AuthoritativeWorldStore,
  getDefaultDataRootDir,
  type PlayerAccount,
} from './worldStore.ts';

export interface HostedServerRecord {
  serverId: string;
  serverName: string;
  accessMode: HostedAccessMode;
  inviteCode: string;
  serverPasswordHash?: string;
  maxPlayers: number;
  motd: string;
  ownerAccountId: string;
  ownerName: string;
  adminPermissionsByAccount: Record<string, HostedAdminPermissions>;
  bannedAccountIds: string[];
  createdAt: number;
  updatedAt: number;
}

const VALID_SERVER_ID_RE = /^[a-z0-9_-]{3,40}$/;
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clampMaxPlayers(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 16;
  return Math.max(2, Math.min(50, Math.floor(num)));
}

function sanitizeServerName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
}

function sanitizeMotd(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function normalizeAccessMode(raw: unknown): HostedAccessMode {
  if (raw === 'public' || raw === 'password' || raw === 'invite') {
    return raw;
  }
  return 'invite';
}

export function sanitizeAdminPermissions(
  raw: Partial<HostedAdminPermissions> | Record<string, unknown> | undefined
): HostedAdminPermissions {
  const clean = createEmptyAdminPermissions();
  if (!raw || typeof raw !== 'object') return clean;
  for (const key of HOSTED_ADMIN_PERMISSION_KEYS) {
    clean[key] = Boolean((raw as Record<string, unknown>)[key]);
  }
  return clean;
}

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifySecret(secret: string, stored: string | undefined): boolean {
  if (!stored || !secret) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const storedBuf = Buffer.from(hash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function extractInviteCodeCandidate(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('join=')) {
      const url = trimmed.includes('://') ? new URL(trimmed) : new URL(`https://local/?${trimmed.replace(/^\?/, '')}`);
      const join = url.searchParams.get('join');
      if (join) return join.trim().toUpperCase();
    }
  } catch {
    // ignore URL parse error and fall back to string normalization
  }
  const match = trimmed.toUpperCase().match(/(?:JOIN=)?(PXR-[A-Z0-9]{4,8})/);
  if (match) return match[1];
  return trimmed.toUpperCase();
}

export class HostedServerManager {
  readonly rootDataDir: string;
  readonly hostedRootDir: string;
  readonly registryFile: string;
  private records = new Map<string, HostedServerRecord>();
  private stores = new Map<string, AuthoritativeWorldStore>();

  constructor(rootDataDir: string = getDefaultDataRootDir()) {
    this.rootDataDir = path.resolve(rootDataDir);
    this.hostedRootDir = path.join(this.rootDataDir, 'hosted-servers');
    this.registryFile = path.join(this.hostedRootDir, 'registry.json');
    fs.mkdirSync(this.hostedRootDir, { recursive: true });
    this.loadRegistry();
  }

  private resolveServerDataDir(serverId: string): string | null {
    const clean = String(serverId ?? '').trim().toLowerCase();
    if (!VALID_SERVER_ID_RE.test(clean)) return null;
    const base = path.resolve(this.hostedRootDir);
    const target = path.resolve(base, clean);
    if (!target.startsWith(base + path.sep)) return null;
    return target;
  }

  private generateInviteCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let suffix = '';
      for (let i = 0; i < 4; i++) {
        suffix += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
      }
      const candidate = `PXR-${suffix}`;
      const exists = Array.from(this.records.values()).some((r) => r.inviteCode === candidate);
      if (!exists) return candidate;
    }
    return `PXR-${crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 6)}`;
  }

  private loadRegistry() {
    if (!fs.existsSync(this.registryFile)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.registryFile, 'utf8'));
      const list = Array.isArray(parsed?.servers) ? parsed.servers : [];
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const serverId = String(raw.serverId ?? '').trim().toLowerCase();
        if (!this.resolveServerDataDir(serverId)) continue;
        const adminPermissionsByAccount: Record<string, HostedAdminPermissions> = {};
        if (raw.adminPermissionsByAccount && typeof raw.adminPermissionsByAccount === 'object') {
          for (const [accId, perms] of Object.entries(raw.adminPermissionsByAccount)) {
            adminPermissionsByAccount[accId] = sanitizeAdminPermissions(
              perms as Partial<HostedAdminPermissions>
            );
          }
        }
        const ownerId = String(raw.ownerAccountId ?? '').trim();
        if (ownerId) {
          adminPermissionsByAccount[ownerId] = createFullAdminPermissions();
        }
        const record: HostedServerRecord = {
          serverId,
          serverName: sanitizeServerName(raw.serverName) || 'Private Realm',
          accessMode: normalizeAccessMode(raw.accessMode),
          inviteCode: String(raw.inviteCode ?? '').trim().toUpperCase() || this.generateInviteCode(),
          serverPasswordHash:
            typeof raw.serverPasswordHash === 'string' ? raw.serverPasswordHash : undefined,
          maxPlayers: clampMaxPlayers(raw.maxPlayers),
          motd: sanitizeMotd(raw.motd),
          ownerAccountId: ownerId,
          ownerName: String(raw.ownerName ?? 'Owner').trim() || 'Owner',
          adminPermissionsByAccount,
          bannedAccountIds: Array.isArray(raw.bannedAccountIds)
            ? raw.bannedAccountIds.map((x: unknown) => String(x))
            : [],
          createdAt: Number(raw.createdAt ?? Date.now()),
          updatedAt: Number(raw.updatedAt ?? Date.now()),
        };
        this.records.set(serverId, record);
      }
    } catch {
      // ignore corrupted registry file
    }
  }

  private saveRegistry() {
    fs.mkdirSync(this.hostedRootDir, { recursive: true });
    const payload = {
      version: 1,
      servers: Array.from(this.records.values()),
    };
    fs.writeFileSync(this.registryFile, JSON.stringify(payload, null, 2), 'utf8');
  }

  isRegisteredHostedServer(serverId: string): boolean {
    return this.records.has(String(serverId ?? '').trim().toLowerCase());
  }

  getServerRecord(serverId: string): HostedServerRecord | null {
    return this.records.get(String(serverId ?? '').trim().toLowerCase()) ?? null;
  }

  getAllServerRecords(): HostedServerRecord[] {
    return Array.from(this.records.values());
  }

  getOrLoadServerStore(serverId: string): AuthoritativeWorldStore | null {
    const cleanId = String(serverId ?? '').trim().toLowerCase();
    const record = this.records.get(cleanId);
    if (!record) return null;
    const cached = this.stores.get(cleanId);
    if (cached) return cached;
    const dir = this.resolveServerDataDir(cleanId);
    if (!dir) return null;
    const store = new AuthoritativeWorldStore({
      serverId: cleanId,
      dataDir: dir,
      enableDatabaseSync: false,
      seedDefaultAccounts: false,
    });
    this.stores.set(cleanId, store);
    return store;
  }

  getLoadedStore(serverId: string): AuthoritativeWorldStore | null {
    return this.stores.get(String(serverId ?? '').trim().toLowerCase()) ?? null;
  }

  createHostedServer(input: {
    serverName: string;
    accessMode?: HostedAccessMode;
    roomPassword?: string;
    maxPlayers?: number;
    motd?: string;
    ownerUsername: string;
    ownerPassword: string;
    ownerEmail?: string;
  }):
    | {
        ok: true;
        record: HostedServerRecord;
        store: AuthoritativeWorldStore;
        token: string;
        account: PlayerAccount;
        serverInfo: ServerIdentityInfo;
      }
    | { ok: false; message: string } {
    const serverName = sanitizeServerName(input.serverName);
    if (serverName.length < 2) {
      return { ok: false, message: 'Server name must be 2–32 characters.' };
    }
    const accessMode = normalizeAccessMode(input.accessMode);
    const roomPassword = String(input.roomPassword ?? '');
    if (accessMode === 'password' && roomPassword.length < 4) {
      return { ok: false, message: 'Password-protected servers require a room password of at least 4 characters.' };
    }

    const ownerUsername = String(input.ownerUsername ?? '').trim();
    const ownerPassword = String(input.ownerPassword ?? '');
    const ownerEmail = String(input.ownerEmail ?? '').trim();
    if (!/^[a-zA-Z0-9_-]{2,16}$/.test(ownerUsername)) {
      return { ok: false, message: 'Owner username must be 2–16 letters, numbers, _ or -.' };
    }
    if (ownerPassword.length < 6 || ownerPassword.length > 64) {
      return { ok: false, message: 'Owner password must be at least 6 characters.' };
    }

    let serverId = `srv_${crypto.randomBytes(4).toString('hex')}`;
    while (this.records.has(serverId)) {
      serverId = `srv_${crypto.randomBytes(4).toString('hex')}`;
    }
    const dataDir = this.resolveServerDataDir(serverId);
    if (!dataDir) {
      return { ok: false, message: 'Failed to allocate isolated server storage path.' };
    }

    const store = new AuthoritativeWorldStore({
      serverId,
      dataDir,
      enableDatabaseSync: false,
      seedDefaultAccounts: false,
    });

    const ownerReg = store.registerAccount({
      email: ownerEmail,
      username: ownerUsername,
      password: ownerPassword,
      allowOptionalEmail: true,
      role: 'admin',
    });

    if (!ownerReg.ok) {
      try {
        fs.rmSync(dataDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup error
      }
      return { ok: false, message: ownerReg.message };
    }

    const now = Date.now();
    const record: HostedServerRecord = {
      serverId,
      serverName,
      accessMode,
      inviteCode: this.generateInviteCode(),
      serverPasswordHash: accessMode === 'password' ? hashSecret(roomPassword) : undefined,
      maxPlayers: clampMaxPlayers(input.maxPlayers),
      motd: sanitizeMotd(input.motd) || `Welcome to ${serverName}!`,
      ownerAccountId: ownerReg.account.id,
      ownerName: ownerReg.account.name,
      adminPermissionsByAccount: {
        [ownerReg.account.id]: createFullAdminPermissions(),
      },
      bannedAccountIds: [],
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(serverId, record);
    this.stores.set(serverId, store);
    this.saveRegistry();

    const serverInfo = this.getServerIdentityForAccount(serverId, ownerReg.account)!;
    return {
      ok: true,
      record,
      store,
      token: ownerReg.token,
      account: ownerReg.account,
      serverInfo,
    };
  }

  private buildPublicSummary(
    record: HostedServerRecord,
    getOnlineCount?: (serverId: string) => number
  ): HostedServerPublicSummary {
    const store = this.getLoadedStore(record.serverId);
    const stats = store?.getStoreStatsSummary();
    return {
      serverId: record.serverId,
      serverName: record.serverName,
      ownerName: record.ownerName,
      accessMode: record.accessMode,
      onlineCount: getOnlineCount ? getOnlineCount(record.serverId) : 0,
      maxPlayers: record.maxPlayers,
      worldCount: stats?.totalSavedWorlds ?? 7,
      accountCount: stats?.totalRegisteredAccounts ?? 1,
      motd: record.motd,
      createdAt: record.createdAt,
      version: APP_VERSION,
    };
  }

  listPublicServers(getOnlineCount?: (serverId: string) => number): HostedServerPublicSummary[] {
    const items: HostedServerPublicSummary[] = [];
    for (const record of this.records.values()) {
      if (record.accessMode === 'invite') continue;
      items.push(this.buildPublicSummary(record, getOnlineCount));
    }
    return items.sort((a, b) => b.onlineCount - a.onlineCount || b.createdAt - a.createdAt);
  }

  resolveServer(
    input: { query: string; password?: string },
    getOnlineCount?: (serverId: string) => number
  ):
    | {
        ok: true;
        server: HostedServerPublicSummary;
        requiresPassword: boolean;
        authorized: boolean;
      }
    | { ok: false; status: number; message: string } {
    const rawQuery = String(input.query ?? '').trim();
    if (!rawQuery) {
      return { ok: false, status: 400, message: 'Enter an Invite Code, Server ID, or Server Name.' };
    }
    const candidateCode = extractInviteCodeCandidate(rawQuery);
    const lowerQuery = rawQuery.toLowerCase();

    let matched: HostedServerRecord | null = null;
    let matchedViaInvite = false;
    for (const rec of this.records.values()) {
      if (rec.inviteCode === candidateCode || rec.inviteCode === `PXR-${candidateCode}`) {
        matched = rec;
        matchedViaInvite = true;
        break;
      }
      if (rec.serverId === lowerQuery) {
        matched = rec;
        break;
      }
    }
    if (!matched) {
      for (const rec of this.records.values()) {
        if (rec.accessMode !== 'invite' && rec.serverName.toLowerCase() === lowerQuery) {
          matched = rec;
          break;
        }
      }
    }

    if (!matched) {
      return { ok: false, status: 404, message: 'No private server matched that invite code or server ID.' };
    }

    const summary = this.buildPublicSummary(matched, getOnlineCount);
    if (matched.accessMode === 'password' && !matchedViaInvite) {
      const provided = String(input.password ?? '');
      if (!provided) {
        return {
          ok: true,
          server: summary,
          requiresPassword: true,
          authorized: false,
        };
      }
      if (!verifySecret(provided, matched.serverPasswordHash)) {
        return { ok: false, status: 401, message: 'Incorrect room password for this server.' };
      }
    }

    return {
      ok: true,
      server: summary,
      requiresPassword: false,
      authorized: true,
    };
  }

  verifyAccessForAuth(
    serverId: string,
    opts: { roomPassword?: string; inviteCode?: string; accountId?: string }
  ): { ok: true } | { ok: false; status: number; message: string } {
    const record = this.getServerRecord(serverId);
    if (!record) {
      return { ok: false, status: 404, message: 'Hosted server not found.' };
    }
    if (opts.accountId && this.isAccountBanned(serverId, opts.accountId)) {
      return { ok: false, status: 403, message: 'This account has been banned from this private server.' };
    }
    if (opts.accountId && opts.accountId === record.ownerAccountId) {
      return { ok: true };
    }
    if (record.accessMode === 'password') {
      const inviteCandidate = opts.inviteCode ? extractInviteCodeCandidate(opts.inviteCode) : '';
      const validInvite =
        Boolean(inviteCandidate) &&
        (inviteCandidate === record.inviteCode || `PXR-${inviteCandidate}` === record.inviteCode);
      if (!validInvite && !verifySecret(String(opts.roomPassword ?? ''), record.serverPasswordHash)) {
        return { ok: false, status: 401, message: 'Room password required to access this server.' };
      }
    }
    return { ok: true };
  }

  getOfficialServerInfo(account?: PlayerAccount | null): ServerIdentityInfo {
    const isAdmin = account?.role === 'admin';
    return {
      serverId: 'official',
      serverName: 'PixaByte Official',
      serverType: 'official',
      accessMode: 'public',
      ownerName: 'PixaByte Realms',
      isOwner: false,
      isServerAdmin: Boolean(isAdmin),
      ...(isAdmin ? { adminPermissions: createFullAdminPermissions() } : {}),
      maxPlayers: 200,
      motd: 'Official persistent PixaByte Realms network.',
    };
  }

  getAdminPermissions(record: HostedServerRecord, account: PlayerAccount | null | undefined): HostedAdminPermissions {
    if (!account || account.role !== 'admin') {
      return createEmptyAdminPermissions();
    }
    if (account.id === record.ownerAccountId) {
      return createFullAdminPermissions();
    }
    return sanitizeAdminPermissions(record.adminPermissionsByAccount[account.id]);
  }

  getServerIdentityForAccount(
    serverId: string,
    account?: PlayerAccount | null
  ): ServerIdentityInfo | null {
    if (serverId === 'official') {
      return this.getOfficialServerInfo(account);
    }
    const record = this.getServerRecord(serverId);
    if (!record) return null;
    const isOwner = Boolean(account && account.id === record.ownerAccountId);
    const isServerAdmin = Boolean(account && (isOwner || account.role === 'admin'));
    const info: ServerIdentityInfo = {
      serverId: record.serverId,
      serverName: record.serverName,
      serverType: 'private_hosted',
      accessMode: record.accessMode,
      ownerName: record.ownerName,
      isOwner,
      isServerAdmin,
      maxPlayers: record.maxPlayers,
      motd: record.motd,
    };
    if (isServerAdmin && account) {
      info.adminPermissions = this.getAdminPermissions(record, account);
      info.inviteCode = record.inviteCode;
      info.sharePath = `/?join=${encodeURIComponent(record.inviteCode)}`;
    }
    return info;
  }

  hasPermission(
    serverId: string,
    account: PlayerAccount | null | undefined,
    permKey: HostedAdminPermissionKey
  ): boolean {
    if (!account || account.role !== 'admin') return false;
    if (serverId === 'official') return true;
    const record = this.getServerRecord(serverId);
    if (!record) return false;
    if (account.id === record.ownerAccountId) return true;
    const perms = this.getAdminPermissions(record, account);
    return Boolean(perms[permKey]);
  }

  isAccountBanned(serverId: string, accountId: string): boolean {
    const record = this.getServerRecord(serverId);
    if (!record || accountId === record.ownerAccountId) return false;
    return record.bannedAccountIds.includes(accountId);
  }

  updateSettings(
    serverId: string,
    actor: PlayerAccount | null | undefined,
    updates: {
      serverName?: string;
      accessMode?: HostedAccessMode;
      roomPassword?: string;
      maxPlayers?: number;
      motd?: string;
      rotateInviteCode?: boolean;
    }
  ): { ok: true; record: HostedServerRecord; notice: string } | { ok: false; status: number; message: string } {
    const record = this.getServerRecord(serverId);
    if (!record) return { ok: false, status: 404, message: 'Hosted server not found.' };
    if (!this.hasPermission(serverId, actor, 'serverSettings')) {
      return { ok: false, status: 403, message: 'Forbidden: Server Settings permission required.' };
    }

    if (updates.serverName !== undefined) {
      const nextName = sanitizeServerName(updates.serverName);
      if (nextName.length < 2) {
        return { ok: false, status: 400, message: 'Server name must be 2–32 characters.' };
      }
      record.serverName = nextName;
    }

    if (updates.accessMode !== undefined) {
      const nextMode = normalizeAccessMode(updates.accessMode);
      if (nextMode === 'password') {
        const nextPw = String(updates.roomPassword ?? '');
        if (!record.serverPasswordHash && nextPw.length < 4) {
          return {
            ok: false,
            status: 400,
            message: 'Set a room password of at least 4 characters when enabling password protection.',
          };
        }
        if (nextPw) {
          if (nextPw.length < 4) {
            return { ok: false, status: 400, message: 'Room password must be at least 4 characters.' };
          }
          record.serverPasswordHash = hashSecret(nextPw);
        }
      } else if (nextMode !== record.accessMode && updates.roomPassword === '') {
        record.serverPasswordHash = undefined;
      }
      record.accessMode = nextMode;
    } else if (updates.roomPassword !== undefined && updates.roomPassword.length > 0) {
      if (updates.roomPassword.length < 4) {
        return { ok: false, status: 400, message: 'Room password must be at least 4 characters.' };
      }
      record.serverPasswordHash = hashSecret(updates.roomPassword);
    }

    if (updates.maxPlayers !== undefined) {
      record.maxPlayers = clampMaxPlayers(updates.maxPlayers);
    }
    if (updates.motd !== undefined) {
      record.motd = sanitizeMotd(updates.motd) || `Welcome to ${record.serverName}!`;
    }
    if (updates.rotateInviteCode) {
      record.inviteCode = this.generateInviteCode();
    }
    record.updatedAt = Date.now();
    this.saveRegistry();
    return {
      ok: true,
      record,
      notice: updates.rotateInviteCode
        ? `Invite code rotated to ${record.inviteCode}.`
        : 'Server settings updated.',
    };
  }

  updateMemberPermissions(
    serverId: string,
    actor: PlayerAccount | null | undefined,
    store: AuthoritativeWorldStore,
    input: {
      targetAccountId: string;
      role?: 'admin' | 'player';
      permissions?: Partial<HostedAdminPermissions>;
    }
  ):
    | { ok: true; targetAccount: PlayerAccount; notice: string }
    | { ok: false; status: number; message: string } {
    const record = this.getServerRecord(serverId);
    if (!record) return { ok: false, status: 404, message: 'Hosted server not found.' };
    if (!this.hasPermission(serverId, actor, 'serverSettings')) {
      return { ok: false, status: 403, message: 'Forbidden: Server Settings permission required.' };
    }
    const targetId = String(input.targetAccountId ?? '').trim();
    if (!targetId) return { ok: false, status: 400, message: 'Target account ID is required.' };
    if (targetId === record.ownerAccountId) {
      return { ok: false, status: 400, message: 'The Server Owner keeps immutable full administrative power.' };
    }

    const existingTarget = store.listAllPlayerAccounts(true).find((a) => a.id === targetId);
    if (!existingTarget) {
      return { ok: false, status: 404, message: 'Member account not found on this server.' };
    }

    const nextRole = input.role ?? (existingTarget.role === 'admin' ? 'admin' : 'player');
    const updated = store.setAccountRoleDirect(targetId, nextRole);
    if (!updated) {
      return { ok: false, status: 404, message: 'Member account not found.' };
    }

    if (nextRole === 'admin') {
      const currentPerms = record.adminPermissionsByAccount[targetId] ?? createEmptyAdminPermissions();
      record.adminPermissionsByAccount[targetId] = input.permissions
        ? sanitizeAdminPermissions({ ...currentPerms, ...input.permissions })
        : sanitizeAdminPermissions(currentPerms);
    } else {
      delete record.adminPermissionsByAccount[targetId];
    }

    record.updatedAt = Date.now();
    this.saveRegistry();
    return {
      ok: true,
      targetAccount: updated,
      notice:
        nextRole === 'admin'
          ? `Updated Admin permissions for ${updated.name}.`
          : `Set ${updated.name} to Player role.`,
    };
  }

  manageMemberModeration(
    serverId: string,
    actor: PlayerAccount | null | undefined,
    store: AuthoritativeWorldStore,
    input: { targetAccountId: string; action: 'kick' | 'ban' | 'unban' }
  ):
    | { ok: true; targetAccountId: string; targetName: string; action: 'kick' | 'ban' | 'unban'; notice: string }
    | { ok: false; status: number; message: string } {
    const record = this.getServerRecord(serverId);
    if (!record) return { ok: false, status: 404, message: 'Hosted server not found.' };
    if (!this.hasPermission(serverId, actor, 'moderation')) {
      return { ok: false, status: 403, message: 'Forbidden: Moderation permission required.' };
    }
    const targetId = String(input.targetAccountId ?? '').trim();
    if (!targetId) return { ok: false, status: 400, message: 'Target account ID is required.' };
    if (targetId === record.ownerAccountId) {
      return { ok: false, status: 400, message: 'The Server Owner cannot be kicked or banned.' };
    }
    if (actor && targetId === actor.id) {
      return { ok: false, status: 400, message: 'You cannot kick or ban yourself.' };
    }

    const target = store.listAllPlayerAccounts(true).find((a) => a.id === targetId);
    const targetName = target?.name ?? targetId;

    if (input.action === 'ban') {
      if (!record.bannedAccountIds.includes(targetId)) {
        record.bannedAccountIds.push(targetId);
      }
      store.invalidateSessionsForAccount(targetId);
      record.updatedAt = Date.now();
      this.saveRegistry();
      return { ok: true, targetAccountId: targetId, targetName, action: 'ban', notice: `Banned ${targetName} from ${record.serverName}.` };
    }
    if (input.action === 'unban') {
      record.bannedAccountIds = record.bannedAccountIds.filter((id) => id !== targetId);
      record.updatedAt = Date.now();
      this.saveRegistry();
      return { ok: true, targetAccountId: targetId, targetName, action: 'unban', notice: `Unbanned ${targetName}.` };
    }

    return { ok: true, targetAccountId: targetId, targetName, action: 'kick', notice: `Kicked ${targetName} from ${record.serverName}.` };
  }

  buildStatsSnapshot(params: {
    serverId: string;
    caller: PlayerAccount;
    store: AuthoritativeWorldStore;
    onlinePlayerIds: Set<string>;
    activeWorldCount: number;
    uptimeMs: number;
    storageMode: string;
  }): HostedServerStatsSnapshot | null {
    const { serverId, caller, store, onlinePlayerIds, activeWorldCount, uptimeMs, storageMode } = params;
    const isOfficial = serverId === 'official';
    const record = isOfficial ? null : this.getServerRecord(serverId);
    if (!isOfficial && !record) return null;

    if (caller.role !== 'admin') return null;

    const accounts = store.listAllPlayerAccounts(true);
    const bannedSet = new Set(record?.bannedAccountIds ?? []);
    const members: HostedServerMemberSummary[] = accounts
      .map((acc) => {
        const isOwner = Boolean(record && acc.id === record.ownerAccountId);
        const role: 'owner' | 'admin' | 'player' = isOwner
          ? 'owner'
          : acc.role === 'admin'
            ? 'admin'
            : 'player';
        const permissions = isOfficial
          ? acc.role === 'admin'
            ? createFullAdminPermissions()
            : createEmptyAdminPermissions()
          : this.getAdminPermissions(record!, acc);
        return {
          accountId: acc.id,
          name: acc.name,
          email: acc.email,
          role,
          isOnline: onlinePlayerIds.has(acc.id),
          isBanned: bannedSet.has(acc.id),
          level: acc.level,
          permissions,
          lastSeenAt: acc.lastSeenAt ?? null,
        };
      })
      .sort((a, b) => {
        const rank = (r: 'owner' | 'admin' | 'player') => (r === 'owner' ? 0 : r === 'admin' ? 1 : 2);
        return rank(a.role) - rank(b.role) || Number(b.isOnline) - Number(a.isOnline) || a.name.localeCompare(b.name);
      });

    const summary = store.getStoreStatsSummary();
    const isOwner = Boolean(record && caller.id === record.ownerAccountId);
    const myPermissions = isOfficial
      ? createFullAdminPermissions()
      : this.getAdminPermissions(record!, caller);

    return {
      serverId,
      serverName: isOfficial ? 'PixaByte Official' : record!.serverName,
      serverType: isOfficial ? 'official' : 'private_hosted',
      version: APP_VERSION,
      accessMode: isOfficial ? 'public' : record!.accessMode,
      ownerName: isOfficial ? 'PixaByte Realms' : record!.ownerName,
      isOwner,
      ...(record
        ? {
            inviteCode: record.inviteCode,
            sharePath: `/?join=${encodeURIComponent(record.inviteCode)}`,
          }
        : {}),
      onlinePlayers: onlinePlayerIds.size,
      maxPlayers: isOfficial ? 200 : record!.maxPlayers,
      activeWorlds: activeWorldCount,
      totalWorlds: summary.totalSavedWorlds,
      registeredAccounts: summary.totalRegisteredAccounts,
      uptimeMs,
      motd: isOfficial ? 'Official persistent PixaByte Realms network.' : record!.motd,
      storageMode,
      members,
      myPermissions,
    };
  }

  deleteHostedServer(serverId: string): boolean {
    const cleanId = String(serverId ?? '').trim().toLowerCase();
    const dir = this.resolveServerDataDir(cleanId);
    const loaded = this.stores.get(cleanId);
    if (loaded) {
      loaded.persistAllState();
      this.stores.delete(cleanId);
    }
    const existed = this.records.delete(cleanId);
    if (existed) {
      this.saveRegistry();
    }
    if (dir && fs.existsSync(dir)) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // ignore fs deletion error
      }
    }
    return existed;
  }
}
