import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserSessionPersistence,
  getAuth,
  setPersistence,
  signInAnonymously,
} from 'firebase/auth';
import {
  Database,
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  Unsubscribe,
  update,
} from 'firebase/database';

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

const FIREBASE_CONFIG = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || '',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || '',
  databaseURL: (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)?.trim() || '',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || '',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || '',
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || '',
};

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const RECENT_ROOMS_KEY = 'rzero_firebase_recent_rooms_v1';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Database | null = null;
let authInitPromise: Promise<string> | null = null;
let serverTimeOffsetMs = 0;
let offsetSubscribed = false;

export function isFirebaseMultiplayerConfigured(): boolean {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.authDomain &&
      FIREBASE_CONFIG.databaseURL &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.appId
  );
}

function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Database } | null {
  if (!isFirebaseMultiplayerConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
    authInstance = getAuth(appInstance);
    dbInstance = getDatabase(appInstance, FIREBASE_CONFIG.databaseURL);
  }
  return { app: appInstance!, auth: authInstance!, db: dbInstance! };
}

function ensureServerOffsetSubscription(db: Database): void {
  if (offsetSubscribed) return;
  offsetSubscribed = true;
  onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    const val = snap.val();
    if (typeof val === 'number' && Number.isFinite(val)) {
      serverTimeOffsetMs = val;
    }
  });
}

function getServerNow(): number {
  return Date.now() + serverTimeOffsetMs;
}

async function ensureAnonymousUid(auth: Auth): Promise<string> {
  if (auth.currentUser) return auth.currentUser.uid;
  if (!authInitPromise) {
    authInitPromise = (async () => {
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch {
        // Fallback to default persistence if sessionStorage is unavailable
      }
      if (auth.currentUser) return auth.currentUser.uid;
      const cred = await signInAnonymously(auth);
      return cred.user.uid;
    })().finally(() => {
      authInitPromise = null;
    });
  }
  return authInitPromise;
}

interface StoredRoomEntry {
  game: OnlineGameType;
  code: string;
  expiresAt: number;
}

function recordRecentRoom(game: OnlineGameType, code: string, expiresAt: number): void {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    const list: StoredRoomEntry[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((r) => !(r.game === game && r.code === code));
    filtered.push({ game, code, expiresAt });
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(filtered.slice(-16)));
  } catch {
    // Ignore storage quota errors
  }
}

function sweepExpiredKnownRooms(db: Database): void {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return;
    const list: StoredRoomEntry[] = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return;
    const now = getServerNow();
    const keep: StoredRoomEntry[] = [];
    for (const item of list) {
      if (!item?.game || !item?.code) continue;
      if (item.expiresAt < now) {
        remove(ref(db, `rooms/${item.game}/${item.code}`)).catch(() => {});
      } else {
        keep.push(item);
      }
    }
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(keep));
  } catch {
    // Ignore cleanup errors
  }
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
  onParticipantsChange: (
    p1: RoomParticipant | null,
    p2: RoomParticipant | null,
    mySlot: PlayerSlot
  ) => void;
  onGameEvent: (payload: TPayload) => void;
}

export interface OnlineRoomHandle<TPayload = Record<string, unknown>> {
  roomCode: string;
  myPeerId: string;
  sendEvent: (payload: TPayload) => void;
  leave: () => void;
}

interface RawPlayerNode {
  uid: string;
  nickname: string;
  connected: boolean;
  joinedAt: number;
}

interface RawTttNode {
  board: string;
  turn: 'X' | 'O';
  round: number;
  starter: 'X' | 'O';
  lastIndex: number;
  lastMark: 'X' | 'O' | '-';
  updatedBy: string;
}

/**
 * Connects to a private 2-player ephemeral room via Firebase Realtime Database + Anonymous Auth.
 * Enforces 2-player slots, transactional Tic-Tac-Toe moves, authoritative 20Hz Pong sync,
 * automatic onDisconnect presence, and abandoned room expiration cleanup.
 */
export function connectOnlineRoom<TPayload = Record<string, unknown>>(params: {
  game: OnlineGameType;
  roomCode: string;
  mode: 'create' | 'join';
  nickname: string;
  callbacks: OnlineRoomCallbacks<TPayload>;
}): OnlineRoomHandle<TPayload> {
  const code = normalizeRoomCode(params.roomCode);
  const cleanNick =
    params.nickname.trim().slice(0, 18) ||
    (params.mode === 'create' ? 'Jogador 1' : 'Jogador 2');

  const services = getFirebaseServices();
  if (!services) {
    params.callbacks.onStateChange(
      'error',
      'Multiplayer online aguardando configuração do Firebase Realtime Database (consulte FIREBASE_SETUP.md).'
    );
    return {
      roomCode: code,
      myPeerId: '',
      sendEvent: () => {},
      leave: () => {},
    };
  }

  const { auth, db } = services;
  const mySlot: PlayerSlot = params.mode === 'create' ? 'p1' : 'p2';
  const peerSlot: PlayerSlot = mySlot === 'p1' ? 'p2' : 'p1';

  let myUid = auth.currentUser?.uid || '';
  let closed = false;
  let seated = false;
  let hadTwoPlayers = false;
  let roomAutoRemoveRegistered = false;
  let lastEmittedState: RoomConnectionState = 'idle';

  // Per-room game synchronization state
  let currentRound = 1;
  let syncedTttRound = 1;
  let knownTttBoard = '.........';
  let pongHostSeq = 0;
  let pongGuestSeq = 0;
  let lastSentP2Y = -999;
  let lastPongEndedRound = 0;
  let lastNotifiedPeerRematchRound = 0;

  const unsubscribers: Unsubscribe[] = [];

  const emitState = (nextState: RoomConnectionState, message?: string) => {
    if (closed) return;
    if (nextState === lastEmittedState && !message) return;
    lastEmittedState = nextState;
    params.callbacks.onStateChange(nextState, message);
  };

  const emitGame = (payload: Record<string, unknown>) => {
    if (closed) return;
    params.callbacks.onGameEvent(payload as unknown as TPayload);
  };

  const roomPath = `rooms/${params.game}/${code}`;
  const roomRef = ref(db, roomPath);
  const metaRef = ref(db, `${roomPath}/meta`);
  const playersRef = ref(db, `${roomPath}/players`);
  const myPlayerRef = ref(db, `${roomPath}/players/${mySlot}`);
  const tttRef = ref(db, `${roomPath}/ttt`);
  const pongHostRef = ref(db, `${roomPath}/pong/hostState`);
  const pongGuestRef = ref(db, `${roomPath}/pong/guestState`);
  const pongMatchEndRef = ref(db, `${roomPath}/pong/matchEnd`);
  const pongRoundRef = ref(db, `${roomPath}/pong/round`);
  const myRematchRef = ref(db, `${roomPath}/rematch/${mySlot}`);
  const peerRematchRef = ref(db, `${roomPath}/rematch/${peerSlot}`);

  const detachListeners = () => {
    while (unsubscribers.length > 0) {
      const unsub = unsubscribers.pop();
      try {
        unsub?.();
      } catch {
        // Ignore listener detach errors
      }
    }
  };

  const cleanup = (voluntaryLeave: boolean) => {
    if (closed) return;
    closed = true;
    detachListeners();

    if (!seated) return;

    if (roomAutoRemoveRegistered) {
      roomAutoRemoveRegistered = false;
      onDisconnect(roomRef).cancel().catch(() => {});
    }
    onDisconnect(myPlayerRef).cancel().catch(() => {});

    if (voluntaryLeave) {
      (async () => {
        try {
          if (mySlot === 'p1' && !hadTwoPlayers) {
            await remove(roomRef);
            return;
          }
          await update(myPlayerRef, { connected: false });
          const pSnap = await get(playersRef);
          const pVal = pSnap.val() as { p1?: RawPlayerNode; p2?: RawPlayerNode } | null;
          const p1Conn = Boolean(pVal?.p1?.connected);
          const p2Conn = Boolean(pVal?.p2?.connected);
          if (!p1Conn && !p2Conn) {
            await remove(roomRef);
          }
        } catch {
          // Ignore post-leave cleanup errors
        }
      })();
    }
  };

  const attachRealtimeSubscriptions = () => {
    // 1. Re-assert presence if underlying WebSocket reconnects mid-session
    unsubscribers.push(
      onValue(ref(db, '.info/connected'), (snap) => {
        if (closed || !seated || snap.val() !== true) return;
        if (mySlot === 'p1' && !hadTwoPlayers) {
          roomAutoRemoveRegistered = true;
          onDisconnect(roomRef).remove().catch(() => {});
        } else {
          onDisconnect(myPlayerRef).update({ connected: false }).catch(() => {});
        }
        update(myPlayerRef, { connected: true }).catch(() => {});
      })
    );

    // 2. Presence & slot listener
    unsubscribers.push(
      onValue(playersRef, (snap) => {
        if (closed) return;
        if (!snap.exists()) {
          if (hadTwoPlayers || mySlot === 'p2') {
            emitState('opponent_left', 'O outro jogador saiu ou encerrou a sala.');
            cleanup(false);
          }
          return;
        }

        const val = snap.val() as { p1?: RawPlayerNode; p2?: RawPlayerNode };
        const p1Node = val.p1 && val.p1.connected ? val.p1 : null;
        const p2Node = val.p2 && val.p2.connected ? val.p2 : null;

        const part1: RoomParticipant | null = p1Node
          ? {
              peerId: p1Node.uid,
              nickname: p1Node.nickname,
              roleIntent: 'host',
              joinedAt: Number(p1Node.joinedAt) || 0,
            }
          : null;

        const part2: RoomParticipant | null = p2Node
          ? {
              peerId: p2Node.uid,
              nickname: p2Node.nickname,
              roleIntent: 'guest',
              joinedAt: Number(p2Node.joinedAt) || 0,
            }
          : null;

        params.callbacks.onParticipantsChange(part1, part2, mySlot);

        if (part1 && part2) {
          if (!hadTwoPlayers) {
            hadTwoPlayers = true;
            if (mySlot === 'p1' && roomAutoRemoveRegistered) {
              roomAutoRemoveRegistered = false;
              onDisconnect(roomRef).cancel().catch(() => {});
              onDisconnect(myPlayerRef).update({ connected: false }).catch(() => {});
            }
            emitState('ready');
          }
        } else if (hadTwoPlayers) {
          emitState('opponent_left', 'O outro jogador saiu ou desconectou da sala.');
        } else if (mySlot === 'p1') {
          emitState('waiting_opponent');
        }
      })
    );

    // 3. Peer rematch request listener
    unsubscribers.push(
      onValue(peerRematchRef, (snap) => {
        if (closed) return;
        const requestedRound = snap.val();
        if (
          typeof requestedRound === 'number' &&
          requestedRound === currentRound + 1 &&
          lastNotifiedPeerRematchRound !== requestedRound
        ) {
          lastNotifiedPeerRematchRound = requestedRound;
          if (params.game === 'tictactoe') {
            emitGame({ type: 'rematch_req', slot: peerSlot });
          } else {
            emitGame({ type: 'rematch_req' });
          }
        }
      })
    );

    // 4. Game-specific state listeners
    if (params.game === 'tictactoe') {
      unsubscribers.push(
        onValue(tttRef, (snap) => {
          if (closed || !snap.exists()) return;
          const val = snap.val() as RawTttNode;
          if (!val || typeof val.board !== 'string' || val.board.length !== 9) return;

          if (val.round > syncedTttRound) {
            const startedByPeer = val.updatedBy !== myUid;
            syncedTttRound = val.round;
            currentRound = val.round;
            knownTttBoard = '.........';
            if (startedByPeer) {
              emitGame({ type: 'rematch_start', starter: val.starter });
            }
          }

          if (val.round === currentRound && val.board !== knownTttBoard) {
            for (let i = 0; i < 9; i++) {
              const prevChar = knownTttBoard[i];
              const nextChar = val.board[i];
              if (prevChar === '.' && (nextChar === 'X' || nextChar === 'O')) {
                knownTttBoard =
                  knownTttBoard.slice(0, i) + nextChar + knownTttBoard.slice(i + 1);
                emitGame({ type: 'move', index: i, mark: nextChar });
              }
            }
          }
        })
      );
    } else if (params.game === 'pong') {
      if (mySlot === 'p2') {
        unsubscribers.push(
          onValue(pongHostRef, (snap) => {
            if (closed || !snap.exists()) return;
            const v = snap.val();
            if (!v) return;
            emitGame({
              type: 'sync',
              p1Y: v.p1Y,
              bx: v.bx,
              by: v.by,
              vx: v.vx,
              vy: v.vy,
              p1Score: v.p1Score,
              p2Score: v.p2Score,
            });
          })
        );

        unsubscribers.push(
          onValue(pongMatchEndRef, (snap) => {
            if (closed || !snap.exists()) return;
            const v = snap.val();
            if (!v || typeof v.round !== 'number') return;
            if (v.round === currentRound && lastPongEndedRound !== v.round) {
              lastPongEndedRound = v.round;
              emitGame({
                type: 'match_end',
                p1Score: v.p1Score,
                p2Score: v.p2Score,
                p1Won: Boolean(v.p1Won),
              });
            }
          })
        );
      } else {
        unsubscribers.push(
          onValue(pongGuestRef, (snap) => {
            if (closed || !snap.exists()) return;
            const v = snap.val();
            if (!v || typeof v.p2Y !== 'number') return;
            emitGame({ type: 'p2_move', p2Y: v.p2Y });
          })
        );
      }

      unsubscribers.push(
        onValue(pongRoundRef, (snap) => {
          if (closed || !snap.exists()) return;
          const r = snap.val();
          if (typeof r === 'number' && r > currentRound) {
            currentRound = r;
            lastSentP2Y = -999;
            emitGame({ type: 'rematch_start' });
          }
        })
      );
    }
  };

  // Start async connection flow
  emitState('connecting');

  (async () => {
    try {
      if (!/^[A-Z0-9]{8}$/.test(code)) {
        emitState('room_not_found', 'Código inválido. Informe exatamente 8 letras/números.');
        return;
      }

      myUid = await ensureAnonymousUid(auth);
      if (closed) return;

      ensureServerOffsetSubscription(db);
      sweepExpiredKnownRooms(db);

      if (params.mode === 'create') {
        const existingSnap = await get(roomRef);
        if (closed) return;

        if (existingSnap.exists()) {
          const ex = existingSnap.val();
          const now = getServerNow();
          const expired = !ex?.meta?.expiresAt || ex.meta.expiresAt < now;
          const abandoned = !ex?.players?.p1?.connected && !ex?.players?.p2?.connected;
          if (expired || abandoned) {
            await remove(roomRef);
          } else {
            emitState('error', 'Este código acabou de ser utilizado. Clique para gerar uma nova sala.');
            return;
          }
        }

        const now = Math.round(getServerNow());
        const expiresAt = now + ROOM_TTL_MS;

        await set(metaRef, {
          hostUid: myUid,
          createdAt: serverTimestamp(),
          expiresAt,
        });

        await set(myPlayerRef, {
          uid: myUid,
          nickname: cleanNick,
          connected: true,
          joinedAt: serverTimestamp(),
        });

        if (params.game === 'tictactoe') {
          await set(tttRef, {
            board: '.........',
            turn: 'X',
            round: 1,
            starter: 'X',
            lastIndex: -1,
            lastMark: '-',
            updatedBy: myUid,
          });
        } else {
          await set(pongRoundRef, 1);
        }

        if (closed) {
          await remove(roomRef).catch(() => {});
          return;
        }

        seated = true;
        roomAutoRemoveRegistered = true;
        await onDisconnect(roomRef).remove();
        recordRecentRoom(params.game, code, expiresAt);
        attachRealtimeSubscriptions();
      } else {
        // mode === 'join'
        const snap = await get(roomRef);
        if (closed) return;

        if (!snap.exists()) {
          emitState(
            'room_not_found',
            'Sala não encontrada ou já encerrada. Verifique o código de 8 caracteres.'
          );
          return;
        }

        const roomVal = snap.val();
        const now = getServerNow();

        if (!roomVal?.meta?.expiresAt || roomVal.meta.expiresAt < now) {
          await remove(roomRef).catch(() => {});
          emitState('room_not_found', 'Esta sala expirou por inatividade. Crie uma nova sala.');
          return;
        }

        if (!roomVal?.players?.p1 || roomVal.players.p1.connected !== true) {
          if (!roomVal?.players?.p2?.connected) {
            await remove(roomRef).catch(() => {});
          }
          emitState('room_not_found', 'O anfitrião já saiu desta sala. Peça um novo código.');
          return;
        }

        if (roomVal.players.p1.uid === myUid) {
          emitState(
            'error',
            'Você já é o Jogador 1 desta sala nesta sessão. Abra outra aba/dispositivo ou envie o convite a um amigo.'
          );
          return;
        }

        if (
          roomVal.players.p2 &&
          roomVal.players.p2.connected === true &&
          roomVal.players.p2.uid !== myUid
        ) {
          emitState('room_full', 'Esta sala já está cheia (2/2 jogadores).');
          return;
        }

        // Sync current round before seating
        if (params.game === 'tictactoe' && typeof roomVal?.ttt?.round === 'number') {
          currentRound = roomVal.ttt.round;
          syncedTttRound = roomVal.ttt.round;
        } else if (params.game === 'pong' && typeof roomVal?.pong?.round === 'number') {
          currentRound = roomVal.pong.round;
        }

        let rejectedFull = false;
        try {
          const tx = await runTransaction(
            myPlayerRef,
            (current: RawPlayerNode | null) => {
              if (current && current.connected === true && current.uid !== myUid) {
                rejectedFull = true;
                return; // Abort transaction
              }
              rejectedFull = false;
              return {
                uid: myUid,
                nickname: cleanNick,
                connected: true,
                joinedAt: Math.round(getServerNow()),
              };
            },
            { applyLocally: false }
          );

          if (!tx.committed || rejectedFull) {
            emitState('room_full', 'Esta sala já está cheia (2/2 jogadores).');
            return;
          }
        } catch {
          emitState('room_full', 'Esta sala já está cheia (2/2 jogadores).');
          return;
        }

        if (closed) {
          await update(myPlayerRef, { connected: false }).catch(() => {});
          return;
        }

        seated = true;
        await onDisconnect(myPlayerRef).update({ connected: false });
        recordRecentRoom(params.game, code, roomVal.meta.expiresAt);
        attachRealtimeSubscriptions();
      }
    } catch (err) {
      if (closed) return;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('PERMISSION_DENIED') && params.mode === 'join') {
        emitState('room_full', 'Esta sala já está cheia (2/2 jogadores).');
      } else {
        emitState(
          'error',
          'Não foi possível conectar ao Firebase Realtime Database. Verifique sua conexão.'
        );
      }
    }
  })();

  const handleSendEvent = (payload: TPayload) => {
    if (closed || !seated || !myUid) return;
    const evt = payload as unknown as Record<string, unknown>;
    const type = evt.type as string | undefined;

    if (params.game === 'tictactoe') {
      if (type === 'move') {
        const idx = Number(evt.index);
        const mark = evt.mark as 'X' | 'O';
        const expectedMark: 'X' | 'O' = mySlot === 'p1' ? 'X' : 'O';
        if (mark !== expectedMark || !Number.isInteger(idx) || idx < 0 || idx > 8) return;

        const roundAtMove = currentRound;
        runTransaction(
          tttRef,
          (cur: RawTttNode | null) => {
            if (!cur) return cur;
            if (cur.round !== roundAtMove) return;
            if (cur.turn !== mark) return;
            if (typeof cur.board !== 'string' || cur.board.length !== 9) return;
            if (cur.board[idx] !== '.') return;

            const nextBoard = cur.board.slice(0, idx) + mark + cur.board.slice(idx + 1);
            const nextTurn: 'X' | 'O' = mark === 'X' ? 'O' : 'X';
            return {
              board: nextBoard,
              turn: nextTurn,
              round: cur.round,
              starter: cur.starter || 'X',
              lastIndex: idx,
              lastMark: mark,
              updatedBy: myUid,
            };
          },
          { applyLocally: false }
        )
          .then((res) => {
            if (res.committed && res.snapshot.exists()) {
              const committedVal = res.snapshot.val() as RawTttNode;
              if (committedVal.round === currentRound) {
                knownTttBoard = committedVal.board;
              }
            }
          })
          .catch(() => {});
      } else if (type === 'rematch_req') {
        set(myRematchRef, currentRound + 1).catch(() => {});
      } else if (type === 'rematch_start') {
        const starter: 'X' | 'O' = evt.starter === 'O' ? 'O' : 'X';
        const targetRound = currentRound + 1;
        currentRound = targetRound;
        knownTttBoard = '.........';
        set(myRematchRef, targetRound).catch(() => {});
        runTransaction(
          tttRef,
          (cur: RawTttNode | null) => {
            if (!cur) return cur;
            if (cur.round !== targetRound - 1) return;
            return {
              board: '.........',
              turn: starter,
              round: targetRound,
              starter,
              lastIndex: -1,
              lastMark: '-',
              updatedBy: myUid,
            };
          },
          { applyLocally: false }
        ).catch(() => {});
      }
    } else if (params.game === 'pong') {
      if (type === 'sync' && mySlot === 'p1') {
        set(pongHostRef, {
          p1Y: Number(evt.p1Y) || 0,
          bx: Number(evt.bx) || 0,
          by: Number(evt.by) || 0,
          vx: Number(evt.vx) || 0,
          vy: Number(evt.vy) || 0,
          p1Score: Number(evt.p1Score) || 0,
          p2Score: Number(evt.p2Score) || 0,
          seq: ++pongHostSeq,
        }).catch(() => {});
      } else if (type === 'p2_move' && mySlot === 'p2') {
        const nextY = Number(evt.p2Y) || 0;
        if (nextY === lastSentP2Y) return;
        lastSentP2Y = nextY;
        set(pongGuestRef, {
          p2Y: nextY,
          seq: ++pongGuestSeq,
        }).catch(() => {});
      } else if (type === 'match_end' && mySlot === 'p1') {
        lastPongEndedRound = currentRound;
        set(pongMatchEndRef, {
          round: currentRound,
          p1Score: Number(evt.p1Score) || 0,
          p2Score: Number(evt.p2Score) || 0,
          p1Won: Boolean(evt.p1Won),
        }).catch(() => {});
      } else if (type === 'rematch_req') {
        set(myRematchRef, currentRound + 1).catch(() => {});
      } else if (type === 'rematch_start') {
        const targetRound = currentRound + 1;
        currentRound = targetRound;
        lastSentP2Y = -999;
        set(myRematchRef, targetRound).catch(() => {});
        runTransaction(
          pongRoundRef,
          (cur: number | null) => {
            const base = typeof cur === 'number' ? cur : 1;
            if (base !== targetRound - 1) return;
            return targetRound;
          },
          { applyLocally: false }
        ).catch(() => {});
      }
    }
  };

  return {
    roomCode: code,
    get myPeerId() {
      return myUid;
    },
    sendEvent: handleSendEvent,
    leave: () => cleanup(true),
  };
}
