import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Crown,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  APP_NAME,
  APP_VERSION,
  HOSTED_ADMIN_PERMISSION_KEYS,
  HOSTED_ADMIN_PERMISSION_LABELS,
  type HostedAccessMode,
  type HostedAdminPermissionKey,
  type HostedAdminPermissions,
  type HostedServerMemberSummary,
  type HostedServerStatsSnapshot,
  type ServerIdentityInfo,
} from '../../game/version.ts';
import { apiFetch, getStoredAuthToken } from '../../lib/connectionMode.ts';
import { AlteriaWindow } from '../AlteriaWindow.tsx';

export interface ServerInfoModalProps {
  open: boolean;
  onClose: () => void;
  serverInfo?: ServerIdentityInfo | null;
  onServerInfoUpdated?: (next: ServerIdentityInfo) => void;
  onNotify?: (message: string) => void;
}

function formatUptime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const ServerInfoModal: React.FC<ServerInfoModalProps> = ({
  open,
  onClose,
  serverInfo,
  onServerInfoUpdated,
  onNotify,
}) => {
  const [stats, setStats] = useState<HostedServerStatsSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  // Settings Form State
  const [nameDraft, setNameDraft] = useState('');
  const [accessDraft, setAccessDraft] = useState<HostedAccessMode>('invite');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [maxPlayersDraft, setMaxPlayersDraft] = useState<number>(20);
  const [motdDraft, setMotdDraft] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  const hydrateDrafts = useCallback((snap: HostedServerStatsSnapshot) => {
    setNameDraft(snap.serverName);
    setAccessDraft(snap.accessMode);
    setMaxPlayersDraft(snap.maxPlayers);
    setMotdDraft(snap.motd || '');
    setPasswordDraft('');
  }, []);

  const loadStats = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) {
      setErrorText('Missing session token.');
      return;
    }
    setLoading(true);
    setErrorText(null);
    try {
      const res = await apiFetch('/api/server/stats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        stats?: HostedServerStatsSnapshot;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.stats) {
        setErrorText(data.message || 'Unable to load server console statistics.');
        return;
      }
      setStats(data.stats);
      hydrateDrafts(data.stats);
    } catch {
      setErrorText('Failed to connect to server statistics endpoint.');
    } finally {
      setLoading(false);
    }
  }, [hydrateDrafts]);

  useEffect(() => {
    if (open) {
      setStatusNotice(null);
      setErrorText(null);
      void loadStats();
    }
  }, [open, loadStats]);

  const shareUrl = useMemo(() => {
    if (!stats?.sharePath || typeof window === 'undefined') return '';
    return `${window.location.origin}${stats.sharePath}`;
  }, [stats?.sharePath]);

  const filteredMembers = useMemo(() => {
    if (!stats?.members) return [];
    const q = memberSearch.trim().toLowerCase();
    if (!q) return stats.members;
    return stats.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.accountId.toLowerCase().includes(q)
    );
  }, [memberSearch, stats?.members]);

  if (!open) return null;

  const isPrivateHosted = stats?.serverType === 'private_hosted';
  const isOfflineLocal = stats?.serverType === 'offline_local';
  const canEditSettings = Boolean(stats?.myPermissions?.serverSettings) && (isPrivateHosted || isOfflineLocal);
  const canModerate = Boolean(stats?.myPermissions?.moderation) && isPrivateHosted;

  const handleCopy = async (text: string, kind: 'code' | 'link') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey((cur) => (cur === kind ? null : cur)), 1800);
    } catch {
      setStatusNotice(text);
    }
  };

  const applyResponseUpdate = (data: {
    notice?: string;
    serverInfo?: ServerIdentityInfo;
    stats?: HostedServerStatsSnapshot | null;
  }) => {
    if (data.notice) {
      setStatusNotice(data.notice);
      onNotify?.(data.notice);
    }
    if (data.serverInfo) {
      onServerInfoUpdated?.(data.serverInfo);
    }
    if (data.stats) {
      setStats(data.stats);
      hydrateDrafts(data.stats);
    }
  };

  const handleSaveSettings = async (rotateInviteCode = false) => {
    const token = getStoredAuthToken();
    if (!token || !stats) return;
    setSaving(true);
    setErrorText(null);
    setStatusNotice(null);
    try {
      const payload: Record<string, unknown> = {
        serverName: nameDraft.trim(),
      };
      if (isPrivateHosted) {
        payload.accessMode = accessDraft;
        payload.maxPlayers = maxPlayersDraft;
        payload.motd = motdDraft;
        if (passwordDraft.trim()) {
          payload.roomPassword = passwordDraft.trim();
        }
        if (rotateInviteCode) {
          payload.rotateInviteCode = true;
        }
      }
      const res = await apiFetch('/api/servers/manage/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        notice?: string;
        serverInfo?: ServerIdentityInfo;
        stats?: HostedServerStatsSnapshot | null;
      };
      if (!res.ok || !data.ok) {
        setErrorText(data.message || 'Could not update server settings.');
        return;
      }
      applyResponseUpdate(data);
    } catch {
      setErrorText('Failed to save server settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMemberRole = async (member: HostedServerMemberSummary) => {
    const token = getStoredAuthToken();
    if (!token) return;
    const nextRole = member.role === 'admin' ? 'player' : 'admin';
    setSaving(true);
    setErrorText(null);
    setStatusNotice(null);
    try {
      const res = await apiFetch('/api/servers/manage/member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'update_permissions',
          targetAccountId: member.accountId,
          role: nextRole,
          permissions:
            nextRole === 'admin'
              ? {
                  moderation: member.permissions.moderation || true,
                  announcements: member.permissions.announcements || true,
                  worldBuilder: member.permissions.worldBuilder,
                  economyConfig: member.permissions.economyConfig,
                  serverSettings: member.permissions.serverSettings,
                }
              : member.permissions,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorText(data.message || 'Could not update member role.');
        return;
      }
      applyResponseUpdate(data);
    } catch {
      setErrorText('Failed to update member role.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePermissionKey = async (
    member: HostedServerMemberSummary,
    key: HostedAdminPermissionKey
  ) => {
    const token = getStoredAuthToken();
    if (!token) return;
    const nextPermissions: HostedAdminPermissions = {
      ...member.permissions,
      [key]: !member.permissions[key],
    };
    setSaving(true);
    setErrorText(null);
    setStatusNotice(null);
    try {
      const res = await apiFetch('/api/servers/manage/member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'update_permissions',
          targetAccountId: member.accountId,
          role: 'admin',
          permissions: nextPermissions,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorText(data.message || 'Could not update permission.');
        return;
      }
      applyResponseUpdate(data);
    } catch {
      setErrorText('Failed to update member permission.');
    } finally {
      setSaving(false);
    }
  };

  const handleModerationAction = async (
    member: HostedServerMemberSummary,
    action: 'kick' | 'ban' | 'unban'
  ) => {
    const token = getStoredAuthToken();
    if (!token) return;
    setSaving(true);
    setErrorText(null);
    setStatusNotice(null);
    try {
      const res = await apiFetch('/api/servers/manage/member', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          targetAccountId: member.accountId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorText(data.message || `Could not ${action} member.`);
        return;
      }
      applyResponseUpdate(data);
    } catch {
      setErrorText(`Failed to ${action} member.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AlteriaWindow
      title={stats?.serverName || serverInfo?.serverName || 'Connected Server Console'}
      subtitle={`${APP_NAME} ${stats?.version || APP_VERSION} · Admin & Owner Telemetry`}
      icon={<Server className="w-4 h-4 text-[#fde047]" />}
      accent="gold"
      testId="server-info-modal"
      closeTestId="server-info-close-btn"
      maxWidthClass="max-w-[780px]"
      heightClass="max-h-[90dvh]"
      headerExtra={
        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={loading}
          data-testid="server-info-refresh-btn"
          className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] inline-flex items-center gap-1"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
      onClose={onClose}
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 flex flex-col gap-3.5 text-xs text-[#e0f2fe]">
        {errorText && (
          <div
            role="alert"
            className="rounded-[8px] border border-[#f87171]/70 bg-[#7f1d1d]/75 px-3 py-2 text-xs font-semibold text-[#fecaca]"
          >
            {errorText}
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            className="rounded-[8px] border border-[#34d399]/65 bg-[#064e3b]/70 px-3 py-2 text-xs font-semibold text-[#a7f3d0]"
          >
            {statusNotice}
          </div>
        )}

        {loading && !stats ? (
          <div className="py-10 text-center font-pixel text-xs text-[#93c5fd]">
            Loading Server Statistics...
          </div>
        ) : stats ? (
          <>
            {/* Top Telemetry Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-[9px] border border-[#38bdf8]/35 bg-[#08152e]/85 p-2.5 flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-[#93c5fd]">Players Online</span>
                <span
                  data-testid="server-stat-online"
                  className="font-mono-num text-base font-bold text-[#6ee7b7]"
                >
                  {stats.onlinePlayers} / {stats.maxPlayers}
                </span>
              </div>
              <div className="rounded-[9px] border border-[#38bdf8]/35 bg-[#08152e]/85 p-2.5 flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-[#93c5fd]">Worlds Active</span>
                <span
                  data-testid="server-stat-worlds"
                  className="font-mono-num text-base font-bold text-[#e0f2fe]"
                >
                  {stats.activeWorlds} / {stats.totalWorlds}
                </span>
              </div>
              <div className="rounded-[9px] border border-[#38bdf8]/35 bg-[#08152e]/85 p-2.5 flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-[#93c5fd]">Accounts</span>
                <span
                  data-testid="server-stat-accounts"
                  className="font-mono-num text-base font-bold text-[#fde047]"
                >
                  {stats.registeredAccounts}
                </span>
              </div>
              <div className="rounded-[9px] border border-[#38bdf8]/35 bg-[#08152e]/85 p-2.5 flex flex-col gap-0.5">
                <span className="text-[10px] uppercase tracking-wider text-[#93c5fd]">Uptime</span>
                <span className="font-mono-num text-base font-bold text-[#7dd3fc]">
                  {formatUptime(stats.uptimeMs)}
                </span>
              </div>
            </div>

            {/* Identity + Join Link & Invite Code Card */}
            <div className="rounded-[10px] border border-[#38bdf8]/40 bg-[#071329]/90 p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {stats.accessMode === 'public' ? (
                    <Globe className="w-4 h-4 text-[#34d399] shrink-0" />
                  ) : stats.accessMode === 'password' ? (
                    <Lock className="w-4 h-4 text-[#fde047] shrink-0" />
                  ) : (
                    <KeyRound className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-pixel text-xs text-[#f0f9ff] truncate">
                      {stats.serverName}
                    </div>
                    <div className="text-[10px] text-[#93c5fd] truncate">
                      Host: {stats.ownerName} · {stats.storageMode} · Access: {stats.accessMode.toUpperCase()}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#0c2448] border border-[#38bdf8]/40 font-mono-num text-[10px] text-[#bae6fd]">
                  ID: {stats.serverId}
                </span>
              </div>

              {(stats.inviteCode || shareUrl) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {stats.inviteCode && (
                    <div className="rounded-[8px] border border-[#38bdf8]/35 bg-[#040c1f] px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[9px] uppercase tracking-wider text-[#93c5fd]">
                          Invite Code
                        </div>
                        <div
                          data-testid="server-invite-code-value"
                          className="font-mono-num text-sm font-bold text-[#fde047] truncate"
                        >
                          {stats.inviteCode}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopy(stats.inviteCode || '', 'code')}
                          data-testid="server-copy-invite-code"
                          className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'code' ? (
                            <Check className="w-3 h-3 text-[#34d399]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
                        </button>
                        {canEditSettings && isPrivateHosted && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSaveSettings(true)}
                            data-testid="server-rotate-invite-btn"
                            title="Generate a fresh Invite Code (invalidates old invite code)"
                            className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px]"
                          >
                            Rotate
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {shareUrl && (
                    <div className="rounded-[8px] border border-[#38bdf8]/35 bg-[#040c1f] px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[9px] uppercase tracking-wider text-[#93c5fd]">
                          Direct Join Link
                        </div>
                        <div
                          data-testid="server-share-link-value"
                          className="font-mono-num text-[11px] font-semibold text-[#7dd3fc] truncate"
                        >
                          {shareUrl}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(shareUrl, 'link')}
                        data-testid="server-copy-share-link"
                        className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedKey === 'link' ? (
                          <Check className="w-3 h-3 text-[#34d399]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === 'link' ? 'Copied' : 'Share'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Host / Settings Configuration (Private Hosted or Local Offline Host) */}
            {canEditSettings && (
              <div className="rounded-[10px] border border-[#facc15]/35 bg-[#08132a]/90 p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-[11px] text-[#fde047] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Server Configuration
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#bae6fd]">
                    <span>Server Name</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      data-testid="server-settings-name-input"
                      className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </label>

                  {isPrivateHosted && (
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#bae6fd]">
                      <span>Access Mode</span>
                      <select
                        value={accessDraft}
                        onChange={(e) => setAccessDraft(e.target.value as HostedAccessMode)}
                        data-testid="server-settings-access-select"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="invite">Invite Only (Hidden from Public List)</option>
                        <option value="password">Password Protected (Listed)</option>
                        <option value="public">Public Open Join (Listed)</option>
                      </select>
                    </label>
                  )}
                </div>

                {isPrivateHosted && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#bae6fd]">
                      <span>Max Players (2–50)</span>
                      <input
                        type="number"
                        min={2}
                        max={50}
                        value={maxPlayersDraft}
                        onChange={(e) =>
                          setMaxPlayersDraft(Math.max(2, Math.min(50, Number(e.target.value) || 2)))
                        }
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                    <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-[#bae6fd]">
                      <span>
                        {accessDraft === 'password'
                          ? 'New Room Password (leave blank to keep current)'
                          : 'Room Password (only needed in Password mode)'}
                      </span>
                      <input
                        type="password"
                        value={passwordDraft}
                        onChange={(e) => setPasswordDraft(e.target.value)}
                        placeholder={accessDraft === 'password' ? 'Update room password' : 'Optional'}
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                  </div>
                )}

                {isPrivateHosted && (
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#bae6fd]">
                    <span>Server MOTD / Description</span>
                    <input
                      type="text"
                      maxLength={140}
                      value={motdDraft}
                      onChange={(e) => setMotdDraft(e.target.value)}
                      placeholder="Welcome to our realm!"
                      className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </label>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveSettings(false)}
                    data-testid="server-save-settings-btn"
                    className="hub-press-btn alteria-cta-btn px-4 py-1.5 text-xs disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Server Settings'}
                  </button>
                </div>
              </div>
            )}

            {/* Members & Per-Server Administrative Powers Roster */}
            <div className="rounded-[10px] border border-[#38bdf8]/35 bg-[#071329]/90 p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-pixel text-[11px] text-[#7dd3fc] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Server Accounts & Admin Permissions ({stats.members.length})
                </span>
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Filter player..."
                  className="alteria-input px-2.5 py-1 text-[11px] w-44"
                />
              </div>

              <div className="flex flex-col gap-2">
                {filteredMembers.length === 0 ? (
                  <div className="text-center py-4 text-[11px] text-[#94a3b8]">
                    No accounts match your filter.
                  </div>
                ) : (
                  filteredMembers.map((member) => {
                    const isMemberOwner = member.role === 'owner';
                    const isMemberAdmin = member.role === 'admin' || isMemberOwner;
                    const canManageTarget =
                      isPrivateHosted &&
                      !isMemberOwner &&
                      member.name.toLowerCase() !== (stats.ownerName || '').toLowerCase();

                    return (
                      <div
                        key={member.accountId}
                        data-testid={`server-member-row-${member.accountId}`}
                        className="rounded-[8px] border border-[#38bdf8]/25 bg-[#040c1f]/90 p-2.5 flex flex-col gap-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                member.isBanned
                                  ? 'bg-[#ef4444]'
                                  : member.isOnline
                                    ? 'bg-[#34d399]'
                                    : 'bg-[#64748b]'
                              }`}
                            />
                            <span className="font-bold text-xs text-[#f8fafc] truncate">
                              {member.name}
                            </span>
                            <span className="text-[10px] font-mono-num text-[#94a3b8]">
                              Lv.{member.level}
                            </span>
                            {isMemberOwner ? (
                              <span className="px-1.5 py-0.5 rounded bg-[#422006] border border-[#facc15]/60 text-[9px] font-pixel text-[#fde047] inline-flex items-center gap-1">
                                <Crown className="w-2.5 h-2.5" />
                                OWNER
                              </span>
                            ) : isMemberAdmin ? (
                              <span className="px-1.5 py-0.5 rounded bg-[#0c2d48] border border-[#38bdf8]/60 text-[9px] font-pixel text-[#7dd3fc] inline-flex items-center gap-1">
                                <Shield className="w-2.5 h-2.5" />
                                ADMIN
                              </span>
                            ) : null}
                            {member.isBanned && (
                              <span className="px-1.5 py-0.5 rounded bg-[#450a0a] border border-[#f87171]/60 text-[9px] font-pixel text-[#fecaca]">
                                BANNED
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {canEditSettings && canManageTarget && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleMemberRole(member)}
                                data-testid={`member-toggle-admin-${member.accountId}`}
                                className={`hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] ${
                                  isMemberAdmin ? '!border-[#f59e0b]/60 !text-[#fde68a]' : '!border-[#38bdf8]/60 !text-[#bae6fd]'
                                }`}
                              >
                                {isMemberAdmin ? 'Demote Player' : 'Promote Admin'}
                              </button>
                            )}

                            {canModerate && canManageTarget && member.isOnline && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleModerationAction(member, 'kick')}
                                data-testid={`member-kick-${member.accountId}`}
                                className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] !border-[#fbbf24]/55 !text-[#fde68a] inline-flex items-center gap-1"
                              >
                                <UserMinus className="w-3 h-3" />
                                Kick
                              </button>
                            )}

                            {canModerate && canManageTarget && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleModerationAction(member, member.isBanned ? 'unban' : 'ban')
                                }
                                data-testid={`member-${member.isBanned ? 'unban' : 'ban'}-${member.accountId}`}
                                className={`hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] inline-flex items-center gap-1 ${
                                  member.isBanned
                                    ? '!border-[#34d399]/60 !text-[#a7f3d0]'
                                    : '!border-[#f87171]/60 !text-[#fecaca]'
                                }`}
                              >
                                {member.isBanned ? (
                                  <>
                                    <UserCheck className="w-3 h-3" />
                                    Unban
                                  </>
                                ) : (
                                  <>
                                    <Ban className="w-3 h-3" />
                                    Ban
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Granular Per-Admin Capability Matrix */}
                        {isPrivateHosted && member.role === 'admin' && canEditSettings && (
                          <div className="pt-1 border-t border-[#1e3a5f]/60 flex flex-wrap gap-1.5">
                            {HOSTED_ADMIN_PERMISSION_KEYS.map((permKey) => {
                              const enabled = Boolean(member.permissions[permKey]);
                              const meta = HOSTED_ADMIN_PERMISSION_LABELS[permKey];
                              return (
                                <button
                                  key={permKey}
                                  type="button"
                                  disabled={saving}
                                  title={meta.description}
                                  onClick={() => void handleTogglePermissionKey(member, permKey)}
                                  data-testid={`member-perm-${member.accountId}-${permKey}`}
                                  className={`px-2 py-1 rounded-[6px] border text-[10px] font-semibold cursor-pointer transition-colors ${
                                    enabled
                                      ? 'bg-[#0369a1]/45 border-[#38bdf8] text-[#f0f9ff]'
                                      : 'bg-[#09142b] border-[#334155] text-[#94a3b8] hover:text-[#e2e8f0]'
                                  }`}
                                >
                                  {enabled ? '✓ ' : ''}
                                  {meta.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </AlteriaWindow>
  );
};

export default ServerInfoModal;
