import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Download,
  Globe,
  HardDrive,
  KeyRound,
  Link2,
  Lock,
  PlusCircle,
  RefreshCw,
  Server,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { soundEngine } from '../game/audio.ts';
import {
  APP_NAME,
  APP_VERSION,
  type HostedAccessMode,
  type HostedServerPublicSummary,
} from '../game/version.ts';
import {
  apiFetch,
  getSavedPrivateServers,
  removePrivateServerHistory,
  type ActivePrivateServerTarget,
  type ConnectionMode,
} from '../lib/connectionMode.ts';

export interface LocalHostSummary {
  accountCount: number;
  worldCount: number;
  accountNames: string[];
}

export interface HostPrivateServerPayload {
  serverName: string;
  accessMode: HostedAccessMode;
  roomPassword?: string;
  maxPlayers: number;
  motd?: string;
  ownerUsername: string;
  ownerPassword: string;
  ownerEmail?: string;
}

interface TitleScreenProps {
  connectionMode: ConnectionMode;
  onChangeConnectionMode: (mode: ConnectionMode) => void;
  customServerUrl: string;
  onChangeCustomServerUrl: (url: string) => void;
  activePrivateServer: ActivePrivateServerTarget | null;
  onSelectPrivateServer: (target: ActivePrivateServerTarget | null) => void;
  pendingJoinCode?: string | null;
  onClearPendingJoinCode?: () => void;
  localHostSummary: LocalHostSummary | null;
  onExportLocalBackup: () => Promise<void>;
  onImportLocalBackup: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  onLogin: (
    identifier: string,
    password: string,
    privateAccess?: { roomPassword?: string; inviteCode?: string }
  ) => Promise<void>;
  onRegister: (
    email: string,
    username: string,
    password: string,
    privateAccess?: { roomPassword?: string; inviteCode?: string }
  ) => Promise<void>;
  onHostPrivateServer: (payload: HostPrivateServerPayload) => Promise<void>;
  onSupabaseOAuth?: (provider: 'google') => Promise<void>;
  supabaseOAuthReady?: boolean;
  onlineHostStatus?: 'checking' | 'online' | 'unreachable';
  isPackagedApp?: boolean;
  effectiveServerUrl?: string;
  pendingOAuthUrl?: string | null;
  errorMessage: string | null;
  submitting: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  connectionMode,
  onChangeConnectionMode,
  customServerUrl,
  onChangeCustomServerUrl,
  activePrivateServer,
  onSelectPrivateServer,
  pendingJoinCode,
  onClearPendingJoinCode,
  localHostSummary,
  onExportLocalBackup,
  onImportLocalBackup,
  onLogin,
  onRegister,
  onHostPrivateServer,
  onSupabaseOAuth,
  supabaseOAuthReady = false,
  onlineHostStatus = 'online',
  isPackagedApp = false,
  effectiveServerUrl = '',
  pendingOAuthUrl = null,
  errorMessage,
  submitting,
}) => {
  const isOfficial = connectionMode === 'official';
  const isPrivate = connectionMode === 'private';
  const isOfflineLocal = connectionMode === 'offline_local';

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [privateSubTab, setPrivateSubTab] = useState<'join' | 'host'>('join');

  // Account auth fields (Official / Private Join / Offline Local)
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Private Server Join / Lookup state
  const [joinQuery, setJoinQuery] = useState('');
  const [joinRoomPassword, setJoinRoomPassword] = useState('');
  const [joinPasswordRequired, setJoinPasswordRequired] = useState(false);
  const [resolvingServer, setResolvingServer] = useState(false);
  const [publicServers, setPublicServers] = useState<HostedServerPublicSummary[]>([]);
  const [loadingPublicServers, setLoadingPublicServers] = useState(false);
  const [recentServers, setRecentServers] = useState<ActivePrivateServerTarget[]>(() =>
    getSavedPrivateServers()
  );

  // Private Server Host Wizard fields
  const [hostServerName, setHostServerName] = useState('');
  const [hostAccessMode, setHostAccessMode] = useState<HostedAccessMode>('invite');
  const [hostRoomPassword, setHostRoomPassword] = useState('');
  const [hostMaxPlayers, setHostMaxPlayers] = useState<number>(20);
  const [hostMotd, setHostMotd] = useState('');
  const [hostOwnerUsername, setHostOwnerUsername] = useState('');
  const [hostOwnerPassword, setHostOwnerPassword] = useState('');
  const [hostOwnerConfirm, setHostOwnerConfirm] = useState('');
  const [hostOwnerEmail, setHostOwnerEmail] = useState('');

  // General UI state
  const [localError, setLocalError] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [showEndpointInput, setShowEndpointInput] = useState(Boolean(customServerUrl));
  const [endpointDraft, setEndpointDraft] = useState(customServerUrl);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEndpointDraft(customServerUrl);
  }, [customServerUrl]);

  useEffect(() => {
    if (!isOfflineLocal && onlineHostStatus === 'unreachable') {
      setShowEndpointInput(true);
    }
  }, [isOfflineLocal, onlineHostStatus]);

  useEffect(() => {
    if (isOfflineLocal && localHostSummary && localHostSummary.accountCount === 0) {
      setAuthTab('register');
    }
  }, [isOfflineLocal, localHostSummary]);

  const refreshPublicServers = useCallback(async () => {
    setLoadingPublicServers(true);
    try {
      const res = await apiFetch('/api/servers/public');
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          servers?: HostedServerPublicSummary[];
        };
        if (Array.isArray(data.servers)) {
          setPublicServers(data.servers);
        }
      }
    } catch {
      // ignore transient network error
    } finally {
      setLoadingPublicServers(false);
    }
  }, []);

  useEffect(() => {
    if (isPrivate && privateSubTab === 'join') {
      void refreshPublicServers();
      setRecentServers(getSavedPrivateServers());
    }
  }, [isPrivate, privateSubTab, customServerUrl, refreshPublicServers]);

  const resolveAndSelectPrivateServer = useCallback(
    async (rawQuery: string, roomPass?: string) => {
      const clean = rawQuery.trim();
      if (!clean) {
        setLocalError('Enter an Invite Code, Share Link, or Server Name.');
        return;
      }
      setResolvingServer(true);
      setLocalError(null);
      setBackupNotice(null);
      try {
        const res = await apiFetch('/api/servers/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: clean,
            ...(roomPass ? { password: roomPass } : {}),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          requiresPassword?: boolean;
          authorized?: boolean;
          server?: HostedServerPublicSummary;
        };
        if (!res.ok || !data.ok || !data.server) {
          setLocalError(data.message || 'Server not found.');
          return;
        }
        const target: ActivePrivateServerTarget = {
          serverId: data.server.serverId,
          serverName: data.server.serverName,
          ownerName: data.server.ownerName,
          accessMode: data.server.accessMode,
          inviteCode: /^PXR-[A-Z0-9]{4,}$/i.test(clean)
            ? clean.toUpperCase()
            : clean.includes('join=')
              ? clean.split('join=')[1]?.split('&')[0]?.toUpperCase()
              : undefined,
          onlineCount: data.server.onlineCount,
          maxPlayers: data.server.maxPlayers,
          motd: data.server.motd,
        };
        onSelectPrivateServer(target);
        setJoinPasswordRequired(Boolean(data.requiresPassword));
        if (data.requiresPassword && !data.authorized) {
          setBackupNotice({
            tone: 'ok',
            text: `Selected "${data.server.serverName}". Enter the room password below with your profile login.`,
          });
        } else {
          setBackupNotice({
            tone: 'ok',
            text: `Connected target: ${data.server.serverName} (${data.server.onlineCount}/${data.server.maxPlayers} online)`,
          });
        }
        onClearPendingJoinCode?.();
      } catch {
        setLocalError('Could not reach host directory to resolve server.');
      } finally {
        setResolvingServer(false);
      }
    },
    [onClearPendingJoinCode, onSelectPrivateServer]
  );

  // Auto-resolve ?join=PXR-XXXX link on arrival
  useEffect(() => {
    if (isPrivate && pendingJoinCode) {
      setPrivateSubTab('join');
      setJoinQuery(pendingJoinCode);
      void resolveAndSelectPrivateServer(pendingJoinCode);
    }
  }, [isPrivate, pendingJoinCode, resolveAndSelectPrivateServer]);

  const unlockSfxAudio = () => {
    soundEngine.unlock();
  };

  const handleSelectMode = (nextMode: ConnectionMode) => {
    unlockSfxAudio();
    setLocalError(null);
    setBackupNotice(null);
    if (nextMode !== connectionMode) {
      onChangeConnectionMode(nextMode);
    }
  };

  const handleSaveEndpoint = () => {
    unlockSfxAudio();
    onChangeCustomServerUrl(endpointDraft);
    setBackupNotice({
      tone: 'ok',
      text: endpointDraft.trim()
        ? 'Custom server host URL saved.'
        : 'Using default PixaByte Realms host.',
    });
  };

  const handleExportClick = async () => {
    unlockSfxAudio();
    setBackupNotice(null);
    try {
      await onExportLocalBackup();
      setBackupNotice({ tone: 'ok', text: 'Local save backup downloaded.' });
    } catch {
      setBackupNotice({ tone: 'err', text: 'Could not export local save backup.' });
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupNotice(null);
    try {
      const text = await file.text();
      const result = await onImportLocalBackup(text);
      setBackupNotice({ tone: result.ok ? 'ok' : 'err', text: result.message });
    } catch {
      setBackupNotice({ tone: 'err', text: 'Could not read the selected backup file.' });
    }
  };

  const handleSelectDirectoryServer = (srv: HostedServerPublicSummary | ActivePrivateServerTarget) => {
    unlockSfxAudio();
    setLocalError(null);
    setBackupNotice(null);
    setJoinRoomPassword('');
    setJoinPasswordRequired(srv.accessMode === 'password');
    onSelectPrivateServer({
      serverId: srv.serverId,
      serverName: srv.serverName,
      ownerName: srv.ownerName,
      accessMode: srv.accessMode,
      inviteCode: 'inviteCode' in srv ? srv.inviteCode : undefined,
      onlineCount: srv.onlineCount,
      maxPlayers: srv.maxPlayers,
      motd: srv.motd,
    });
  };

  const handleRemoveRecent = (e: React.MouseEvent, serverId: string) => {
    e.stopPropagation();
    const next = removePrivateServerHistory(serverId);
    setRecentServers(next);
    if (activePrivateServer?.serverId === serverId) {
      onSelectPrivateServer(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockSfxAudio();
    setLocalError(null);
    setBackupNotice(null);

    if (isPrivate && privateSubTab === 'host') {
      const cleanSrvName = hostServerName.trim();
      const cleanOwner = hostOwnerUsername.trim();
      if (cleanSrvName.length < 3 || cleanSrvName.length > 32) {
        setLocalError('Server Name must be 3–32 characters.');
        return;
      }
      if (hostAccessMode === 'password' && hostRoomPassword.trim().length < 4) {
        setLocalError('Room Password must be at least 4 characters.');
        return;
      }
      if (cleanOwner.length < 3) {
        setLocalError('Owner Username must be 3–16 characters.');
        return;
      }
      if (hostOwnerPassword.length < 6) {
        setLocalError('Owner Password must be at least 6 characters.');
        return;
      }
      if (hostOwnerPassword !== hostOwnerConfirm) {
        setLocalError('Owner passwords do not match.');
        return;
      }
      await onHostPrivateServer({
        serverName: cleanSrvName,
        accessMode: hostAccessMode,
        roomPassword: hostAccessMode === 'password' ? hostRoomPassword : undefined,
        maxPlayers: Math.max(2, Math.min(50, Number(hostMaxPlayers) || 20)),
        motd: hostMotd.trim() || undefined,
        ownerUsername: cleanOwner,
        ownerPassword: hostOwnerPassword,
        ownerEmail: hostOwnerEmail.trim() || undefined,
      });
      return;
    }

    if (isPrivate && !activePrivateServer) {
      setLocalError('Select a Private Server from the list or resolve an Invite Code first.');
      return;
    }

    const privateAccess = isPrivate
      ? {
          roomPassword: joinRoomPassword || undefined,
          inviteCode: activePrivateServer?.inviteCode || undefined,
        }
      : undefined;

    if (authTab === 'login') {
      if (!identifier.trim() || !password) {
        setLocalError('Enter your username or email and password.');
        return;
      }
      await onLogin(identifier.trim(), password, privateAccess);
      return;
    }

    const cleanUsername = username.trim();
    const effectiveEmail =
      email.trim() ||
      ((isOfflineLocal || isPrivate) && cleanUsername
        ? `${cleanUsername.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'explorer'}@local.pixabyte`
        : '');

    if (!effectiveEmail || !cleanUsername || !password) {
      setLocalError(
        isOfflineLocal || isPrivate
          ? 'Enter a username and password for your server profile.'
          : 'Complete all profile registration fields.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    await onRegister(effectiveEmail, cleanUsername, password, privateAccess);
  };

  const displayError = localError || errorMessage;
  const emailOptional = isOfflineLocal || isPrivate;

  return (
    <div
      onPointerDown={unlockSfxAudio}
      onKeyDown={unlockSfxAudio}
      className="fixed inset-0 z-20 h-dvh max-h-dvh overflow-y-auto overflow-x-hidden flex flex-col items-center justify-center px-3 sm:px-6 py-2.5 sm:py-4 pointer-events-none"
    >
      <div className="alteria-screen-enter flex flex-col items-center justify-center gap-2 sm:gap-3 my-auto w-full min-h-0">
        {/* Futuristic Sci-Fi PixaByte Realms Header & Pixel Cosmic Crest */}
        <svg
          viewBox="0 0 640 112"
          className="shrink-0 w-full max-w-[270px] sm:max-w-[490px] h-auto drop-shadow-[0_6px_18px_rgba(56,189,248,0.32)]"
          role="img"
          aria-label={APP_NAME}
        >
          <defs>
            <linearGradient id="alteriaCoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
            <linearGradient id="alteriaTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#7dd3fc" />
            </linearGradient>
          </defs>

          {/* Cosmic Hex/Orbital Emblem */}
          <g transform="translate(12, 14)">
            <ellipse
              cx="40"
              cy="40"
              rx="35"
              ry="13"
              transform="rotate(-22 40 40)"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeOpacity="0.72"
            />
            <polygon
              points="40,8 66,23 66,57 40,72 14,57 14,23"
              fill="#0b1330"
              stroke="#7dd3fc"
              strokeWidth="3.5"
            />
            <polygon
              points="40,18 55,54 46,54 40,39 34,54 25,54"
              fill="url(#alteriaCoreGrad)"
            />
            <rect x="33" y="45" width="14" height="5" fill="#e0f2fe" />
            <rect x="6" y="16" width="4" height="4" fill="#a5f3fc" />
            <rect x="70" y="18" width="5" height="5" fill="#c084fc" />
            <rect x="64" y="64" width="4" height="4" fill="#fde047" />
          </g>

          <text
            x="102"
            y="58"
            fill="url(#alteriaTextGrad)"
            stroke="#060c22"
            strokeWidth="8"
            paintOrder="stroke fill"
            fontFamily="'Silkscreen', 'Pixelify Sans', monospace"
            fontWeight="700"
            fontSize="38"
            letterSpacing="2"
          >
            PIXABYTE REALMS
          </text>
          <text
            x="104"
            y="86"
            fill="#a5f3fc"
            stroke="#060c22"
            strokeWidth="5"
            paintOrder="stroke fill"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontWeight="800"
            fontSize="12"
            letterSpacing="2.2"
          >
            2D-MMO SANDBOX PLATFORMER CONCEPT · {APP_VERSION}
          </text>
        </svg>

        <form
          onSubmit={handleSubmit}
          className="hub-modal-spring pointer-events-auto w-full max-w-[476px] alteria-login-box p-3.5 sm:p-5 flex flex-col gap-3"
        >
          {/* Card Header Strip */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-pixel uppercase tracking-[0.14em] text-[#7dd3fc]">
              {isOfflineLocal
                ? 'Local Device Host'
                : isPrivate
                  ? 'Private Server Hosting & Join'
                  : 'Official Server'}
            </span>
            <div className="flex items-center gap-2">
              <span
                data-testid="title-app-version"
                className="font-mono-num text-[10px] font-bold text-[#93c5fd]"
              >
                {APP_VERSION}
              </span>
              {!isOfflineLocal ? (
                <button
                  type="button"
                  onClick={() => {
                    unlockSfxAudio();
                    setShowEndpointInput((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#93c5fd] hover:text-[#e0f2fe] cursor-pointer"
                  data-testid="toggle-custom-endpoint-btn"
                >
                  <Link2 className="w-3 h-3" />
                  {customServerUrl ? 'Custom Host' : 'Host URL'}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportClick}
                    data-testid="offline-export-btn"
                    title="Export Offline Local Save JSON"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border border-[#38bdf8]/40 bg-[#0b1f3b] text-[10px] font-semibold text-[#bae6fd] hover:border-[#38bdf8] hover:text-white cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Backup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      unlockSfxAudio();
                      fileInputRef.current?.click();
                    }}
                    data-testid="offline-import-btn"
                    title="Import Offline Local Save JSON"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border border-[#34d399]/40 bg-[#07261f] text-[10px] font-semibold text-[#a7f3d0] hover:border-[#34d399] hover:text-white cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Restore
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFileChange}
                    className="hidden"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 3-Tab Connection Target Selector (Official | Private | Offline Local Host) */}
          <div
            className="alteria-subpanel grid grid-cols-3 gap-1 p-1"
            role="radiogroup"
            aria-label="Server connection mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={isOfficial}
              data-testid="mode-official-btn"
              onClick={() => handleSelectMode('official')}
              className={`hub-press-btn py-1.5 px-1 rounded-[7px] text-[9px] sm:text-[10px] font-pixel cursor-pointer transition-all border flex items-center justify-center gap-1 ${
                isOfficial
                  ? 'bg-[#0284c7]/40 border-[#38bdf8] text-[#f0f9ff] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                  : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
              }`}
            >
              <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Official Server</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={isPrivate}
              data-testid="mode-private-btn"
              onClick={() => handleSelectMode('private')}
              className={`hub-press-btn py-1.5 px-1.5 rounded-[7px] text-[10px] font-pixel cursor-pointer transition-all border flex items-center justify-center gap-1 ${
                isPrivate
                  ? 'bg-[#6366f1]/40 border-[#a5b4fc] text-[#eef2ff] shadow-[0_0_12px_rgba(129,140,248,0.28)]'
                  : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
              }`}
            >
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Private</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={isOfflineLocal}
              data-testid="mode-offline-local-btn"
              onClick={() => handleSelectMode('offline_local')}
              className={`hub-press-btn py-1.5 px-1.5 rounded-[7px] text-[10px] font-pixel cursor-pointer transition-all border flex items-center justify-center gap-1 ${
                isOfflineLocal
                  ? 'bg-[#059669]/40 border-[#34d399] text-[#ecfdf5] shadow-[0_0_12px_rgba(52,211,153,0.28)]'
                  : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Offline</span>
            </button>
          </div>

          {/* Optional Custom Server URL (Official / Private Modes) */}
          {!isOfflineLocal && showEndpointInput && (
            <div
              data-testid="custom-host-url-panel"
              className="rounded-[8px] border border-[#38bdf8]/30 bg-[#08152c]/85 p-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#93c5fd]">
                  Remote / LAN Server Host URL
                </span>
                {customServerUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setEndpointDraft('');
                      onChangeCustomServerUrl('');
                      setBackupNotice({ tone: 'ok', text: 'Reset to default server host.' });
                    }}
                    className="text-[10px] font-semibold text-[#fca5a5] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={endpointDraft}
                  onChange={(e) => setEndpointDraft(e.target.value)}
                  data-testid="custom-host-url-input"
                  placeholder="https://your-server.run.app"
                  className="alteria-input flex-1 px-2.5 py-1 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={handleSaveEndpoint}
                  data-testid="custom-host-url-save-btn"
                  className="px-2.5 py-1 rounded-[7px] border border-[#38bdf8]/60 bg-[#0369a1]/60 text-[11px] font-semibold text-[#f0f9ff] hover:bg-[#0284c7]/75 cursor-pointer"
                >
                  Save
                </button>
              </div>
              {onlineHostStatus === 'unreachable' && (
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-[#fde68a]">
                  <span>
                    {isPackagedApp && !effectiveServerUrl
                      ? 'Packaged APK needs your live server URL for online play.'
                      : 'Server host is unreachable. Verify the URL or play Offline.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('offline_local')}
                    className="shrink-0 px-2 py-0.5 rounded-[6px] border border-[#34d399]/50 bg-[#064e3b]/70 text-[#d1fae5] font-semibold hover:bg-[#047857]/80 cursor-pointer"
                  >
                    Play Offline
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Offline Local Host Banner */}
          {isOfflineLocal && (
            <div
              data-testid="offline-local-info-banner"
              className="rounded-[8px] border border-[#34d399]/35 bg-[#06241d]/75 px-2.5 py-1.5 text-[11px] text-[#a7f3d0] flex flex-col gap-0.5"
            >
              <div className="font-semibold text-[#d1fae5]">
                Runs fully offline on this device — zero internet required.
              </div>
              <div className="text-[10px] text-[#6ee7b7]/90">
                {localHostSummary && localHostSummary.accountCount > 0
                  ? `${localHostSummary.accountCount} local profile${localHostSummary.accountCount === 1 ? '' : 's'} · ${localHostSummary.worldCount} saved world${localHostSummary.worldCount === 1 ? '' : 's'} on device`
                  : 'Create your first local profile to start — first account receives Admin access.'}
              </div>
            </div>
          )}

          {/* Private Server Join / Host Switcher */}
          {isPrivate && (
            <div className="flex flex-col gap-2.5">
              <div className="alteria-subpanel grid grid-cols-2 gap-1.5 p-1">
                <button
                  type="button"
                  data-testid="private-subtab-join"
                  onClick={() => {
                    unlockSfxAudio();
                    setPrivateSubTab('join');
                    setLocalError(null);
                  }}
                  className={`hub-press-btn py-1.5 px-2 rounded-[7px] text-[10px] font-pixel cursor-pointer border flex items-center justify-center gap-1.5 ${
                    privateSubTab === 'join'
                      ? 'bg-[#0284c7]/35 border-[#38bdf8] text-[#f0f9ff]'
                      : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Join Server</span>
                </button>
                <button
                  type="button"
                  data-testid="private-subtab-host"
                  onClick={() => {
                    unlockSfxAudio();
                    setPrivateSubTab('host');
                    setLocalError(null);
                  }}
                  className={`hub-press-btn py-1.5 px-2 rounded-[7px] text-[10px] font-pixel cursor-pointer border flex items-center justify-center gap-1.5 ${
                    privateSubTab === 'host'
                      ? 'bg-[#7c3aed]/40 border-[#c084fc] text-[#faf5ff]'
                      : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Host Server</span>
                </button>
              </div>

              {privateSubTab === 'join' ? (
                <div className="flex flex-col gap-2">
                  {/* Direct Invite Code / Share Link / Server Name Resolver */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={joinQuery}
                      onChange={(e) => setJoinQuery(e.target.value)}
                      data-testid="private-join-query-input"
                      placeholder="Invite code (PXR-XXXX), share link, or name"
                      className="alteria-input flex-1 px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      disabled={resolvingServer}
                      onClick={() => void resolveAndSelectPrivateServer(joinQuery, joinRoomPassword)}
                      data-testid="private-resolve-btn"
                      className="hub-press-btn px-3 py-1.5 rounded-[7px] border border-[#38bdf8]/60 bg-[#0369a1]/60 text-[11px] font-semibold text-[#f0f9ff] hover:bg-[#0284c7]/80 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {resolvingServer ? '...' : 'Find'}
                    </button>
                  </div>

                  {/* Active Private Server Selection Card */}
                  {activePrivateServer ? (
                    <div
                      data-testid="selected-private-server-card"
                      className="rounded-[8px] border border-[#38bdf8]/55 bg-[#081a38]/90 px-2.5 py-2 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f0f9ff] truncate">
                              {activePrivateServer.serverName}
                            </div>
                            <div className="text-[10px] text-[#93c5fd] truncate">
                              Host: {activePrivateServer.ownerName || 'Private Host'}
                              {typeof activePrivateServer.onlineCount === 'number'
                                ? ` · ${activePrivateServer.onlineCount}/${activePrivateServer.maxPlayers ?? 20} online`
                                : ''}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPrivateServer(null);
                            setJoinPasswordRequired(false);
                            setJoinRoomPassword('');
                          }}
                          className="text-[10px] font-semibold text-[#93c5fd] hover:text-white cursor-pointer shrink-0"
                        >
                          Change
                        </button>
                      </div>

                      {(joinPasswordRequired || activePrivateServer.accessMode === 'password') && (
                        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#fde68a]">
                          <span>Room Password Required</span>
                          <input
                            type="password"
                            value={joinRoomPassword}
                            onChange={(e) => setJoinRoomPassword(e.target.value)}
                            data-testid="private-room-password-input"
                            placeholder="Enter room password"
                            className="alteria-input px-2.5 py-1 text-xs font-semibold"
                          />
                        </label>
                      )}
                    </div>
                  ) : (
                    /* Directory of Listed & Recent Private Servers */
                    <div className="rounded-[8px] border border-[#38bdf8]/30 bg-[#071329]/85 p-2 flex flex-col gap-1.5 max-h-[168px] overflow-y-auto">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#93c5fd]">
                          Discover & Recent Servers
                        </span>
                        <button
                          type="button"
                          onClick={() => void refreshPublicServers()}
                          className="text-[10px] font-semibold text-[#7dd3fc] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingPublicServers ? 'animate-spin' : ''}`} />
                          Refresh
                        </button>
                      </div>

                      {recentServers.map((srv) => (
                        <div
                          key={`recent-${srv.serverId}`}
                          onClick={() => handleSelectDirectoryServer(srv)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') handleSelectDirectoryServer(srv);
                          }}
                          className="rounded-[7px] border border-[#818cf8]/35 bg-[#0f172a]/90 hover:border-[#a5b4fc] px-2.5 py-1.5 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#e0e7ff] truncate">
                              {srv.serverName}
                            </div>
                            <div className="text-[10px] text-[#94a3b8] truncate">
                              Recent · Host: {srv.ownerName || 'Private'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleRemoveRecent(e, srv.serverId)}
                            title="Remove from recent list"
                            className="p-1 text-[#94a3b8] hover:text-[#f87171] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {publicServers
                        .filter((p) => !recentServers.some((r) => r.serverId === p.serverId))
                        .map((srv) => (
                          <button
                            key={srv.serverId}
                            type="button"
                            onClick={() => handleSelectDirectoryServer(srv)}
                            className="rounded-[7px] border border-[#38bdf8]/25 bg-[#040c1f]/90 hover:border-[#38bdf8] px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#f0f9ff] truncate flex items-center gap-1.5">
                                {srv.accessMode === 'password' ? (
                                  <Lock className="w-3 h-3 text-[#fde047] shrink-0" />
                                ) : (
                                  <Globe className="w-3 h-3 text-[#34d399] shrink-0" />
                                )}
                                <span className="truncate">{srv.serverName}</span>
                              </div>
                              <div className="text-[10px] text-[#93c5fd] truncate">
                                Host: {srv.ownerName}
                                {srv.motd ? ` · ${srv.motd}` : ''}
                              </div>
                            </div>
                            <span className="font-mono-num text-[10px] font-bold text-[#6ee7b7] inline-flex items-center gap-1 shrink-0">
                              <Users className="w-3 h-3" />
                              {srv.onlineCount}/{srv.maxPlayers}
                            </span>
                          </button>
                        ))}

                      {!loadingPublicServers &&
                        publicServers.length === 0 &&
                        recentServers.length === 0 && (
                          <div className="text-[11px] text-[#94a3b8] text-center py-2">
                            No public servers listed yet. Enter an Invite Code above or switch to{' '}
                            <strong className="text-[#c084fc]">Host Server</strong> to launch your own!
                          </div>
                        )}
                    </div>
                  )}
                </div>
              ) : (
                /* 1-Screen Host Private Server Wizard */
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Server Name</span>
                      <input
                        type="text"
                        maxLength={32}
                        value={hostServerName}
                        onChange={(e) => setHostServerName(e.target.value)}
                        data-testid="host-server-name-input"
                        placeholder="My Realm Server"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>

                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Max Players (2–50)</span>
                      <input
                        type="number"
                        min={2}
                        max={50}
                        value={hostMaxPlayers}
                        onChange={(e) =>
                          setHostMaxPlayers(Math.max(2, Math.min(50, Number(e.target.value) || 2)))
                        }
                        data-testid="host-max-players-input"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#bae6fd]">Access Privacy</span>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        data-testid="host-access-invite"
                        onClick={() => setHostAccessMode('invite')}
                        className={`py-1.5 px-2 rounded-[7px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          hostAccessMode === 'invite'
                            ? 'bg-[#0369a1]/45 border-[#38bdf8] text-[#f0f9ff]'
                            : 'bg-[#071329] border-[#334155] text-[#94a3b8]'
                        }`}
                      >
                        <KeyRound className="w-3 h-3" />
                        Invite
                      </button>
                      <button
                        type="button"
                        data-testid="host-access-password"
                        onClick={() => setHostAccessMode('password')}
                        className={`py-1.5 px-2 rounded-[7px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          hostAccessMode === 'password'
                            ? 'bg-[#854d0e]/45 border-[#facc15] text-[#fef08a]'
                            : 'bg-[#071329] border-[#334155] text-[#94a3b8]'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        Password
                      </button>
                      <button
                        type="button"
                        data-testid="host-access-public"
                        onClick={() => setHostAccessMode('public')}
                        className={`py-1.5 px-2 rounded-[7px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          hostAccessMode === 'public'
                            ? 'bg-[#065f46]/45 border-[#34d399] text-[#d1fae5]'
                            : 'bg-[#071329] border-[#334155] text-[#94a3b8]'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        Public
                      </button>
                    </div>
                  </div>

                  {hostAccessMode === 'password' && (
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#fde68a]">
                      <span>Server Room Password (for players joining)</span>
                      <input
                        type="password"
                        value={hostRoomPassword}
                        onChange={(e) => setHostRoomPassword(e.target.value)}
                        data-testid="host-room-password-input"
                        placeholder="Min 4 characters"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                  )}

                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                    <span>Welcome MOTD (Optional)</span>
                    <input
                      type="text"
                      maxLength={140}
                      value={hostMotd}
                      onChange={(e) => setHostMotd(e.target.value)}
                      data-testid="host-motd-input"
                      placeholder="Friends & community sandbox world"
                      className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </label>

                  <div className="pt-1 border-t border-[#38bdf8]/25 grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Owner Username</span>
                      <input
                        type="text"
                        maxLength={16}
                        value={hostOwnerUsername}
                        onChange={(e) => setHostOwnerUsername(e.target.value)}
                        data-testid="host-owner-username-input"
                        placeholder="HostOwner"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Email (Optional)</span>
                      <input
                        type="email"
                        value={hostOwnerEmail}
                        onChange={(e) => setHostOwnerEmail(e.target.value)}
                        placeholder="Optional"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Owner Password</span>
                      <input
                        type="password"
                        value={hostOwnerPassword}
                        onChange={(e) => setHostOwnerPassword(e.target.value)}
                        data-testid="host-owner-password-input"
                        placeholder="Min 6 chars"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Confirm Password</span>
                      <input
                        type="password"
                        value={hostOwnerConfirm}
                        onChange={(e) => setHostOwnerConfirm(e.target.value)}
                        data-testid="host-owner-confirm-input"
                        placeholder="Repeat password"
                        className="alteria-input px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Account Login / New Profile Tabs (Hidden when creating a new Private Server in Host tab) */}
          {(!isPrivate || privateSubTab === 'join') && (
            <>
              <div className="alteria-subpanel grid grid-cols-2 gap-1.5 p-1">
                <button
                  type="button"
                  data-testid="auth-tab-login"
                  onClick={() => {
                    unlockSfxAudio();
                    setAuthTab('login');
                    setLocalError(null);
                  }}
                  className={`hub-press-btn py-1.5 rounded-[7px] text-[11px] font-pixel cursor-pointer transition-all border ${
                    authTab === 'login'
                      ? 'bg-[#0284c7]/35 border-[#38bdf8] text-[#f0f9ff] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                      : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
                  }`}
                >
                  User Login
                </button>
                <button
                  type="button"
                  data-testid="auth-tab-register"
                  onClick={() => {
                    unlockSfxAudio();
                    setAuthTab('register');
                    setLocalError(null);
                  }}
                  className={`hub-press-btn py-1.5 rounded-[7px] text-[11px] font-pixel cursor-pointer transition-all border ${
                    authTab === 'register'
                      ? 'bg-[#4f46e5]/40 border-[#818cf8] text-[#f0f9ff] shadow-[0_0_12px_rgba(129,140,248,0.28)]'
                      : 'border-transparent text-[#94a3b8] hover:text-[#e0f2fe]'
                  }`}
                >
                  New Profile
                </button>
              </div>

              <div
                key={`${connectionMode}-${authTab}`}
                className={authTab === 'login' ? 'hub-subview-left' : 'hub-subview-right'}
              >
                {authTab === 'login' ? (
                  <div className="flex flex-col gap-2">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>{emailOptional ? 'Username or Email' : 'Email or Username'}</span>
                      <input
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={
                          isOfflineLocal && localHostSummary?.accountNames?.[0]
                            ? `e.g. ${localHostSummary.accountNames[0]}`
                            : 'Enter email or username'
                        }
                        className="alteria-input px-3 py-2 text-sm font-semibold"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                      <span>Password</span>
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="alteria-input px-3 py-2 text-sm font-semibold"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                        <span>{emailOptional ? 'Email (Optional)' : 'Email'}</span>
                        <input
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={emailOptional ? 'Optional' : 'you@example.com'}
                          className="alteria-input px-2.5 py-1.5 text-sm font-semibold"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                        <span>Username</span>
                        <input
                          type="text"
                          maxLength={16}
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="Explorer"
                          className="alteria-input px-2.5 py-1.5 text-sm font-semibold"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                        <span>Password</span>
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          className="alteria-input px-2.5 py-1.5 text-sm font-semibold"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-[#bae6fd]">
                        <span>Confirm Password</span>
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat password"
                          className="alteria-input px-2.5 py-1.5 text-sm font-semibold"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {backupNotice && (
            <div
              role="status"
              className={`rounded-[8px] text-xs font-semibold px-2.5 py-1.5 border ${
                backupNotice.tone === 'ok'
                  ? 'text-[#a7f3d0] bg-[#064e3b]/70 border-[#34d399]/60'
                  : 'text-[#fecaca] bg-[#7f1d1d]/75 border-[#f87171]/75'
              }`}
            >
              {backupNotice.text}
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="hub-inline-morph rounded-[8px] text-xs font-semibold text-[#fecaca] bg-[#7f1d1d]/75 border border-[#f87171]/75 px-2.5 py-1.5"
            >
              {displayError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-start="true"
            data-testid={
              isPrivate && privateSubTab === 'host'
                ? 'host-create-submit-btn'
                : 'title-submit-btn'
            }
            className="hub-press-btn alteria-cta-btn w-full py-2.5 text-sm disabled:opacity-50 whitespace-nowrap"
          >
            {submitting
              ? isPrivate && privateSubTab === 'host'
                ? 'Provisioning Private Server...'
                : isOfflineLocal
                  ? 'Starting Local Host...'
                  : 'Connecting to PixaByte Realms...'
              : isPrivate && privateSubTab === 'host'
                ? 'Create & Launch Private Server'
                : isOfflineLocal
                  ? authTab === 'login'
                    ? 'Launch Offline Local Host'
                    : 'Create Local Profile & Play'
                  : isPrivate
                    ? authTab === 'login'
                      ? `Log In to ${activePrivateServer?.serverName || 'Private Server'}`
                      : `Join ${activePrivateServer?.serverName || 'Private Server'}`
                    : authTab === 'login'
                      ? 'Log In to Official Server'
                      : 'Create Profile & Launch'}
          </button>

          {isOfficial && onSupabaseOAuth && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                <span className="h-px flex-1 bg-[#1e3a5f]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[#1e3a5f]" />
              </div>
              <button
                type="button"
                disabled={submitting}
                data-testid="official-supabase-oauth-btn"
                title={
                  supabaseOAuthReady
                    ? 'Sign in to the Official Server with Supabase OAuth'
                    : 'Supabase OAuth (requires live Official Server with Supabase Auth configured)'
                }
                onClick={() => {
                  unlockSfxAudio();
                  setLocalError(null);
                  void onSupabaseOAuth('google');
                }}
                className="hub-press-btn w-full py-2 px-3 rounded-[9px] border border-[#34d399]/55 bg-[#07261f]/85 hover:bg-[#0b3a2f] hover:border-[#6ee7b7] text-xs font-semibold text-[#ecfdf5] flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                <Globe className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                <span>Supabase OAuth · Official Server</span>
              </button>
              {pendingOAuthUrl && /^https?:\/\//i.test(pendingOAuthUrl) && (
                <a
                  href={pendingOAuthUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="oauth-external-browser-link"
                  className="w-full py-1.5 px-3 rounded-[8px] border border-[#38bdf8]/55 bg-[#082f49]/85 hover:bg-[#0c4a6e] text-[11px] font-semibold text-[#e0f2fe] text-center"
                >
                  Browser didn&apos;t open? Tap here to finish sign-in
                </a>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
