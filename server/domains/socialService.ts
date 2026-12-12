import { ACHIEVEMENTS } from '../../src/game/catalog.ts';
import type { ChatMessage } from '../../src/game/network.ts';
import { addXp, validateWorldName } from '../../src/game/rules.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleFriendActionService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  action: 'send_request' | 'accept' | 'decline' | 'remove',
  targetNameOrId: string
): { ok: true; targetAccount?: PlayerAccount; notice: string } | { ok: false; message: string } {
  const cleanTarget = targetNameOrId.trim();
  if (!cleanTarget) return { ok: false, message: 'Enter a player name.' };

  if (action === 'send_request') {
    const target = ctx.findPlayerByNameOrId(cleanTarget);
    if (!target) {
      return { ok: false, message: `Player "${cleanTarget}" not found.` };
    }
    if (target.id === account.id) {
      return { ok: false, message: 'You cannot send a friend request to yourself.' };
    }
    if (account.friends.includes(target.id)) {
      return { ok: false, message: `${target.name} is already on your Friend List.` };
    }
    if (!target.incomingRequests.some((r) => r.fromId === account.id)) {
      target.incomingRequests.push({
        fromId: account.id,
        fromName: account.name,
        timestamp: Date.now(),
      });
      ctx.savePlayer(target);
    }
    return { ok: true, targetAccount: target, notice: `Friend request sent to ${target.name}.` };
  }

  if (action === 'accept') {
    const req = account.incomingRequests.find((r) => r.fromId === cleanTarget || r.fromName === cleanTarget);
    if (!req) return { ok: false, message: 'Friend request not found.' };
    account.incomingRequests = account.incomingRequests.filter((r) => r.fromId !== req.fromId);
    if (!account.friends.includes(req.fromId)) {
      account.friends.push(req.fromId);
      account.stats.friendsAdded = (account.stats.friendsAdded ?? 0) + 1;
    }
    const sender = ctx.findPlayerByNameOrId(req.fromId);
    if (sender && !sender.friends.includes(account.id)) {
      sender.friends.push(account.id);
      sender.stats.friendsAdded = (sender.stats.friendsAdded ?? 0) + 1;
      ctx.savePlayer(sender);
    }
    ctx.savePlayer(account);
    return { ok: true, targetAccount: sender ?? undefined, notice: `You and ${req.fromName} are now friends!` };
  }

  if (action === 'decline') {
    account.incomingRequests = account.incomingRequests.filter(
      (r) => r.fromId !== cleanTarget && r.fromName !== cleanTarget
    );
    ctx.savePlayer(account);
    return { ok: true, notice: 'Declined friend request.' };
  }

  if (action === 'remove') {
    account.friends = account.friends.filter((id) => id !== cleanTarget);
    const target = ctx.findPlayerByNameOrId(cleanTarget);
    if (target) {
      target.friends = target.friends.filter((id) => id !== account.id);
      ctx.savePlayer(target);
    }
    ctx.savePlayer(account);
    return { ok: true, targetAccount: target ?? undefined, notice: 'Removed friend.' };
  }

  return { ok: false, message: 'Unknown friend action.' };
}

export function handleClaimAchievementService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  achievementId: string
): { ok: true; notice: string } | { ok: false; message: string } {
  const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!ach) return { ok: false, message: 'Achievement not found.' };
  if (account.claimedAchievements.includes(ach.id)) {
    return { ok: false, message: 'Achievement reward already claimed.' };
  }
  const progress = account.stats[ach.statKey] ?? 0;
  if (progress < ach.target) {
    return { ok: false, message: `Progress ${progress}/${ach.target} — not yet complete.` };
  }

  account.claimedAchievements.push(ach.id);
  account.gems += ach.gemReward;
  const leveled = addXp(account.level, account.xp, ach.xpReward);
  account.level = leveled.level;
  account.xp = leveled.xp;
  ctx.savePlayer(account);
  return {
    ok: true,
    notice: `Claimed "${ach.name}": +${ach.gemReward} Gems & +${ach.xpReward} XP!`,
  };
}

export function handleToggleFavoriteWorldService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  rawWorldName: string
): string {
  const v = validateWorldName(rawWorldName);
  if (!v.ok) return 'Invalid world name.';
  const name = v.normalized;
  if (account.favoriteWorlds.includes(name)) {
    account.favoriteWorlds = account.favoriteWorlds.filter((w) => w !== name);
    ctx.savePlayer(account);
    return `Removed ${name} from Favorites.`;
  }
  account.favoriteWorlds.push(name);
  ctx.savePlayer(account);
  return `Added ${name} to Favorites!`;
}

export function handleChatService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  rawText: string
): ChatMessage | null {
  const now = Date.now();
  const prev = ctx.lastChatAt.get(account.id) ?? 0;
  if (now - prev < 500) return null;
  const text = rawText.trim().slice(0, 140);
  if (!text) return null;
  ctx.lastChatAt.set(account.id, now);

  const msg: ChatMessage = {
    id: `msg_${now}_${Math.random().toString(36).slice(2, 6)}`,
    senderId: account.id,
    senderName: account.name,
    text,
    timestamp: now,
  };
  live.chatHistory.push(msg);
  if (live.chatHistory.length > 40) {
    live.chatHistory.shift();
  }
  return msg;
}
