export const APP_NAME = 'PixaByte Realms';
export const APP_VERSION_BASE = '0.0.1';
export const APP_VERSION_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
export type AppVersionLetter = '' | (typeof APP_VERSION_LETTERS)[number];

// Optional letter release tag ('' for base release, or 'a'..'g' for lettered patches)
export const APP_VERSION_LETTER: AppVersionLetter = '';

export function formatAppVersion(letter: AppVersionLetter = APP_VERSION_LETTER): string {
  return `v${APP_VERSION_BASE}${letter}`;
}

export const APP_VERSION = formatAppVersion(APP_VERSION_LETTER);

export type HostedAccessMode = 'invite' | 'password' | 'public';

export type HostedAdminPermissionKey =
  | 'moderation'
  | 'worldBuilder'
  | 'economyConfig'
  | 'announcements'
  | 'serverSettings';

export type HostedAdminPermissions = Record<HostedAdminPermissionKey, boolean>;

export const HOSTED_ADMIN_PERMISSION_KEYS: ReadonlyArray<HostedAdminPermissionKey> = [
  'moderation',
  'worldBuilder',
  'economyConfig',
  'announcements',
  'serverSettings',
];

export const HOSTED_ADMIN_PERMISSION_LABELS: Record<
  HostedAdminPermissionKey,
  { label: string; description: string }
> = {
  moderation: {
    label: 'Moderation',
    description: 'Kick or ban players and manage whitelist access',
  },
  worldBuilder: {
    label: 'World Builder',
    description: 'Edit system worlds, rebuild NEXUS, and teleport entities',
  },
  economyConfig: {
    label: 'Economy & Config',
    description: 'Grant items/currencies and tune server GameConfig rates',
  },
  announcements: {
    label: 'Announcements',
    description: 'Publish, pin, and broadcast Hub & live announcements',
  },
  serverSettings: {
    label: 'Server Settings',
    description: 'Rename server, switch access mode, and rotate invite codes',
  },
};

export const DEFAULT_FULL_ADMIN_PERMISSIONS: HostedAdminPermissions = {
  moderation: true,
  worldBuilder: true,
  economyConfig: true,
  announcements: true,
  serverSettings: true,
};

export const EMPTY_ADMIN_PERMISSIONS: HostedAdminPermissions = {
  moderation: false,
  worldBuilder: false,
  economyConfig: false,
  announcements: false,
  serverSettings: false,
};

export function createEmptyAdminPermissions(): HostedAdminPermissions {
  return { ...EMPTY_ADMIN_PERMISSIONS };
}

export function createFullAdminPermissions(): HostedAdminPermissions {
  return { ...DEFAULT_FULL_ADMIN_PERMISSIONS };
}

export interface ServerIdentityInfo {
  serverId: string;
  serverName: string;
  serverType: 'official' | 'private_hosted' | 'offline_local' | 'custom_remote';
  accessMode?: HostedAccessMode;
  ownerName?: string;
  isOwner?: boolean;
  isServerAdmin?: boolean;
  adminPermissions?: HostedAdminPermissions;
  inviteCode?: string;
  sharePath?: string;
  maxPlayers?: number;
  motd?: string;
}

export interface HostedServerPublicSummary {
  serverId: string;
  serverName: string;
  ownerName: string;
  accessMode: HostedAccessMode;
  onlineCount: number;
  maxPlayers: number;
  worldCount: number;
  accountCount: number;
  motd: string;
  createdAt: number;
  version: string;
}

export interface HostedServerMemberSummary {
  accountId: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'player';
  isOnline: boolean;
  isBanned: boolean;
  level: number;
  permissions: HostedAdminPermissions;
  lastSeenAt: number | null;
}

export interface HostedServerStatsSnapshot {
  serverId: string;
  serverName: string;
  serverType: 'official' | 'private_hosted' | 'offline_local' | 'custom_remote';
  version: string;
  accessMode: HostedAccessMode;
  ownerName: string;
  isOwner: boolean;
  inviteCode?: string;
  sharePath?: string;
  onlinePlayers: number;
  maxPlayers: number;
  activeWorlds: number;
  totalWorlds: number;
  registeredAccounts: number;
  uptimeMs: number;
  motd: string;
  storageMode: string;
  members: HostedServerMemberSummary[];
  myPermissions: HostedAdminPermissions;
}
