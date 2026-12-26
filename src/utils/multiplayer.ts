import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

export type OnlineGameType = 'tictactoe' | 'pong';
export type PlayerSlot = 'p1' | 'p2';

export interface RoomParticipant {
  peerId: string;
  nickname: string;
  roleIntent: 'host' | 'guest';
  joinedAt: number;
}

export type RoomConnectionState =
  | 'idle'
  | 'connecting'
  | 'waiting_opponent'
  | 'ready'
  | 'room_not_found'
  | 'room_full'
  | 'opponent_left'
  | 'error';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  '';

let sharedClient: SupabaseClient | null = null;

function isDevQaLocalTransport(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('__qa_transport') === 'local';
}

export function isSupabaseMultiplayerConfigured(): boolean {
  if (isDevQaLocalTransport()) return true;
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function getSupabaseClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  if (!sharedClient) {
    sharedClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 25,
        },
      },
    });
  }
  return sharedClient;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  const arr = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function buildInviteUrl(game: OnlineGameType, roomCode: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.set('game', game);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export function clearInviteUrlParams(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.has('room') || url.searchParams.has('game')) {
    url.searchParams.delete('room');
    url.searchParams.delete('game');
    window.history.replaceState({}, '', url.toString());
  }
}

export interface OnlineRoomCallbacks<TPayload = Record<string, unknown>> {
  onStateChange: (state: RoomConnectionState, message?: string) => void;
  onParticipantsChange: (p1: RoomParticipant | null, p2: RoomParticipant | null, mySlot: PlayerSlot) => void;
  onGameEvent: (payload: TPayload) => void;
}

export interface OnlineRoomHandle<TPayload = Record<string, unknown>> {
  roomCode: string;
  myPeerId: string;
  sendEvent: (payload: TPayload) => void;
  leave: () => void;
}

function createPeerId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `peer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Connects to a private 2-player ephemeral room via Supabase Realtime (Presence + Broadcast).
 * Never writes game messages to any database table.
 */
export function connectOnlineRoom<TPayload = Record<string, unknown>>(params: {
  game: OnlineGameType;
  roomCode: string;
  mode: 'create' | 'join';
  nickname: string;
  callbacks: OnlineRoomCallbacks<TPayload>;
}): OnlineRoomHandle<TPayload> {
  const code = normalizeRoomCode(params.roomCode);
  const myPeerId = createPeerId();
  const cleanNick =
    params.nickname.trim().slice(0, 18) ||
    (params.mode === 'create' ? 'Jogador 1' : 'Jogador 2');

  const me: RoomParticipant = {
    peerId: myPeerId,
    nickname: cleanNick,
    roleIntent: params.mode === 'create' ? 'host' : 'guest',
    joinedAt: Date.now(),
  };

  // DEV-only multi-tab QA harness when ?__qa_transport=local is present on localhost
  if (isDevQaLocalTransport() && typeof BroadcastChannel !== 'undefined') {
    return connectLocalDevQaChannel(params.game, code, params.mode, me, params.callbacks);
  }

  const client = getSupabaseClient();
  if (!client) {
    params.callbacks.onStateChange(
      'error',
      'Multiplayer online aguardando configuração do Supabase (VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY).'
    );
    return {
      roomCode: code,
      myPeerId,
      sendEvent: () => {},
      leave: () => {},
    };
  }

  params.callbacks.onStateChange('connecting');

  const channelName = `rzero-room:${params.game}:${code}`;
  const channel: RealtimeChannel = client.channel(channelName, {
    config: {
      broadcast: { self: false, ack: false },
      presence: { key: myPeerId },
    },
  });

  let tracked = false;
  let hadTwoPlayers = false;
  let closed = false;
  let joinVerifyTimer: number | null = null;

  const extractParticipants = (): RoomParticipant[] => {
    const state = channel.presenceState<RoomParticipant>();
    const list: RoomParticipant[] = [];
    Object.values(state).forEach((entries) => {
      if (entries && entries.length > 0) {
        const entry = entries[0];
        if (entry && entry.peerId) {
          list.push(entry);
        }
      }
    });
    list.sort((a, b) => {
      if (a.roleIntent !== b.roleIntent) return a.roleIntent === 'host' ? -1 : 1;
      if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
      return a.peerId.localeCompare(b.peerId);
    });
    return list;
  };

  const evaluatePresence = () => {
    if (closed || !tracked) return;
    const list = extractParticipants();
    const myIdx = list.findIndex((p) => p.peerId === myPeerId);

    // Reject 3rd participant race condition
    if (myIdx >= 2) {
      params.callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
      cleanup();
      return;
    }

    const p1 = list[0] || null;
    const p2 = list[1] || null;
    const mySlot: PlayerSlot = p1?.peerId === myPeerId ? 'p1' : 'p2';
    params.callbacks.onParticipantsChange(p1, p2, mySlot);

    if (p1 && p2) {
      hadTwoPlayers = true;
      params.callbacks.onStateChange('ready');
    } else if (hadTwoPlayers && list.length < 2) {
      params.callbacks.onStateChange('opponent_left', 'O outro jogador saiu ou desconectou da sala.');
    } else if (params.mode === 'create') {
      params.callbacks.onStateChange('waiting_opponent');
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (joinVerifyTimer !== null) {
      window.clearTimeout(joinVerifyTimer);
      joinVerifyTimer = null;
    }
    if (tracked) {
      channel.untrack().catch(() => {});
    }
    client.removeChannel(channel).catch(() => {});
  };

  channel
    .on('presence', { event: 'sync' }, () => {
      if (closed) return;
      if (!tracked && params.mode === 'join') {
        const existing = extractParticipants();
        if (existing.length >= 2) {
          if (joinVerifyTimer !== null) window.clearTimeout(joinVerifyTimer);
          params.callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
          cleanup();
          return;
        }
        if (existing.length === 1) {
          if (joinVerifyTimer !== null) window.clearTimeout(joinVerifyTimer);
          tracked = true;
          channel.track(me).then(() => evaluatePresence());
          return;
        }
      } else {
        evaluatePresence();
      }
    })
    .on('presence', { event: 'leave' }, () => {
      evaluatePresence();
    })
    .on('broadcast', { event: 'game_evt' }, ({ payload }) => {
      if (closed) return;
      params.callbacks.onGameEvent(payload as TPayload);
    })
    .subscribe(async (status) => {
      if (closed) return;
      if (status === 'SUBSCRIBED') {
        if (params.mode === 'create') {
          tracked = true;
          await channel.track(me);
          evaluatePresence();
        } else {
          // Wait briefly for initial presence sync to verify room exists and has <2 players
          joinVerifyTimer = window.setTimeout(() => {
            if (closed || tracked) return;
            const existing = extractParticipants();
            if (existing.length === 0) {
              params.callbacks.onStateChange(
                'room_not_found',
                'Sala não encontrada ou já encerrada. Verifique o código de 8 caracteres.'
              );
              cleanup();
            } else if (existing.length >= 2) {
              params.callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
              cleanup();
            } else {
              tracked = true;
              channel.track(me).then(() => evaluatePresence());
            }
          }, 1400);
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        params.callbacks.onStateChange(
          'error',
          'Não foi possível conectar ao canal em tempo real. Verifique sua conexão.'
        );
        cleanup();
      }
    });

  return {
    roomCode: code,
    myPeerId,
    sendEvent: (payload: TPayload) => {
      if (closed) return;
      channel.send({
        type: 'broadcast',
        event: 'game_evt',
        payload,
      });
    },
    leave: cleanup,
  };
}

function connectLocalDevQaChannel<TPayload>(
  game: OnlineGameType,
  code: string,
  mode: 'create' | 'join',
  me: RoomParticipant,
  callbacks: OnlineRoomCallbacks<TPayload>
): OnlineRoomHandle<TPayload> {
  const bc = new BroadcastChannel(`rzero-devqa:${game}:${code}`);
  const peers = new Map<string, RoomParticipant>();
  let closed = false;
  let joined = mode === 'create';
  let hadTwo = false;

  if (mode === 'create') {
    peers.set(me.peerId, me);
    callbacks.onParticipantsChange(me, null, 'p1');
    callbacks.onStateChange('waiting_opponent');
  } else {
    callbacks.onStateChange('connecting');
  }

  const syncAll = () => {
    const list = Array.from(peers.values()).sort((a, b) => {
      if (a.roleIntent !== b.roleIntent) return a.roleIntent === 'host' ? -1 : 1;
      return a.joinedAt - b.joinedAt;
    });
    const myIdx = list.findIndex((p) => p.peerId === me.peerId);
    if (myIdx >= 2) {
      callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
      cleanup();
      return;
    }
    const p1 = list[0] || null;
    const p2 = list[1] || null;
    const slot: PlayerSlot = p1?.peerId === me.peerId ? 'p1' : 'p2';
    callbacks.onParticipantsChange(p1, p2, slot);
    if (p1 && p2) {
      hadTwo = true;
      callbacks.onStateChange('ready');
    } else if (hadTwo && list.length < 2) {
      callbacks.onStateChange('opponent_left', 'O outro jogador saiu ou desconectou da sala.');
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (joined) {
      bc.postMessage({ kind: 'leave', peerId: me.peerId });
    }
    bc.close();
  };

  bc.onmessage = (ev) => {
    if (closed) return;
    const msg = ev.data;
    if (msg.kind === 'probe') {
      if (joined) {
        bc.postMessage({ kind: 'announce', peer: me, count: peers.size });
      }
    } else if (msg.kind === 'announce') {
      peers.set(msg.peer.peerId, msg.peer);
      if (!joined && mode === 'join') {
        if (msg.count >= 2 || peers.size >= 2) {
          callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
          cleanup();
          return;
        }
        joined = true;
        peers.set(me.peerId, me);
        bc.postMessage({ kind: 'join', peer: me });
      }
      if (joined) syncAll();
    } else if (msg.kind === 'join') {
      if (!joined) return;
      if (peers.size >= 2 && !peers.has(msg.peer.peerId)) {
        bc.postMessage({ kind: 'full', targetPeerId: msg.peer.peerId });
        return;
      }
      peers.set(msg.peer.peerId, msg.peer);
      bc.postMessage({ kind: 'announce', peer: me, count: peers.size });
      syncAll();
    } else if (msg.kind === 'full') {
      if (msg.targetPeerId === me.peerId) {
        callbacks.onStateChange('room_full', 'Esta sala já está cheia (2/2 jogadores).');
        cleanup();
      }
    } else if (msg.kind === 'leave') {
      peers.delete(msg.peerId);
      if (joined) syncAll();
    } else if (msg.kind === 'game_evt') {
      if (joined) callbacks.onGameEvent(msg.payload as TPayload);
    }
  };

  if (mode === 'join') {
    bc.postMessage({ kind: 'probe' });
    window.setTimeout(() => {
      if (closed || joined) return;
      if (peers.size === 0) {
        callbacks.onStateChange(
          'room_not_found',
          'Sala não encontrada ou já encerrada. Verifique o código de 8 caracteres.'
        );
        cleanup();
      }
    }, 600);
  }

  return {
    roomCode: code,
    myPeerId: me.peerId,
    sendEvent: (payload: TPayload) => {
      if (!closed && joined) {
        bc.postMessage({ kind: 'game_evt', payload });
      }
    },
    leave: cleanup,
  };
}
