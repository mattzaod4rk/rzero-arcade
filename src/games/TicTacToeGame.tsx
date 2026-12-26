import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';
import {
  clearInviteUrlParams,
  connectOnlineRoom,
  generateRoomCode,
  OnlineRoomHandle,
  PlayerSlot,
  RoomConnectionState,
  RoomParticipant,
} from '../utils/multiplayer';
import { OnlineRoomPanel, PlayLocationTab } from '../components/OnlineRoomPanel';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
  initialOnlineRoomCode?: string;
}

type Mark = 'X' | 'O' | null;
type CpuDifficulty = 'relaxado' | 'normal' | 'desafiador';
type LocalSubMode = 'cpu' | '2p';
type Phase = 'start' | 'playing' | 'paused' | 'roundover';

type TttNetEvent =
  | { type: 'move'; index: number; mark: 'X' | 'O' }
  | { type: 'rematch_req'; slot: PlayerSlot }
  | { type: 'rematch_start'; starter: 'X' | 'O' };

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const DIFF_LABELS: Record<CpuDifficulty, string> = {
  relaxado: 'RELAXADO (PADRÃO)',
  normal: 'NORMAL',
  desafiador: 'DESAFIADOR',
};

function evaluateWinner(board: Mark[]): { winner: 'X' | 'O' | 'draw' | null; line: number[] | null } {
  for (const ln of LINES) {
    const [a, b, c] = ln;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: ln };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return { winner: null, line: null };
}

function findImmediateLineMove(board: Mark[], targetMark: 'X' | 'O'): number {
  for (const [a, b, c] of LINES) {
    const cells = [board[a], board[b], board[c]];
    const idxList = [a, b, c];
    const countMark = cells.filter((v) => v === targetMark).length;
    const countEmpty = cells.filter((v) => v === null).length;
    if (countMark === 2 && countEmpty === 1) {
      return idxList[cells.indexOf(null)];
    }
  }
  return -1;
}

function minimax(board: Mark[], isMax: boolean): number {
  const res = evaluateWinner(board);
  if (res.winner === 'O') return 10;
  if (res.winner === 'X') return -10;
  if (res.winner === 'draw') return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'O';
        best = Math.max(best, minimax(board, false));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'X';
        best = Math.min(best, minimax(board, true));
        board[i] = null;
      }
    }
    return best;
  }
}

function pickCpuMove(board: Mark[], difficulty: CpuDifficulty): number {
  const free = board.map((v, idx) => (v === null ? idx : -1)).filter((i) => i !== -1);
  if (free.length === 0) return -1;

  if (difficulty === 'relaxado') {
    // Primarily random moves with occasional (~25%) basic tactical move
    if (Math.random() < 0.25) {
      const winMove = findImmediateLineMove(board, 'O');
      if (winMove !== -1) return winMove;
      const blockMove = findImmediateLineMove(board, 'X');
      if (blockMove !== -1) return blockMove;
    }
    return free[Math.floor(Math.random() * free.length)];
  }

  if (difficulty === 'normal') {
    // Attempts to win (85%) and block threats (72%), but still makes human slips
    if (Math.random() < 0.85) {
      const winMove = findImmediateLineMove(board, 'O');
      if (winMove !== -1) return winMove;
    }
    if (Math.random() < 0.72) {
      const blockMove = findImmediateLineMove(board, 'X');
      if (blockMove !== -1) return blockMove;
    }
    if (board[4] === null && Math.random() < 0.5) return 4;
    return free[Math.floor(Math.random() * free.length)];
  }

  // Desafiador: Minimax strategy
  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  const copy = [...board];
  for (const idx of free) {
    copy[idx] = 'O';
    const val = minimax(copy, false);
    copy[idx] = null;
    if (val > bestScore) {
      bestScore = val;
      bestMoves = [idx];
    } else if (val === bestScore) {
      bestMoves.push(idx);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export const TicTacToeGame: React.FC<GameProps> = ({
  bestScore,
  onReportScore,
  initialOnlineRoomCode,
}) => {
  const [locationTab, setLocationTab] = useState<PlayLocationTab>(() =>
    initialOnlineRoomCode ? 'join_online' : 'local'
  );
  const [localSubMode, setLocalSubMode] = useState<LocalSubMode>('cpu');
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>('relaxado');
  const [phase, setPhase] = useState<Phase>('start');
  const [board, setBoard] = useState<Mark[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [resultText, setResultText] = useState<string>('');
  const [stats, setStats] = useState({ x: 0, o: 0, draw: 0 });
  const [sessionPoints, setSessionPoints] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  // Online room state
  const roomRef = useRef<OnlineRoomHandle<TttNetEvent> | null>(null);
  const [roomCode, setRoomCode] = useState<string>('');
  const [connState, setConnState] = useState<RoomConnectionState>('idle');
  const [connMessage, setConnMessage] = useState<string | undefined>();
  const [p1, setP1] = useState<RoomParticipant | null>(null);
  const [p2, setP2] = useState<RoomParticipant | null>(null);
  const [mySlot, setMySlot] = useState<PlayerSlot>('p1');
  const [myRematchWanted, setMyRematchWanted] = useState(false);
  const [peerRematchWanted, setPeerRematchWanted] = useState(false);

  const isOnline = locationTab !== 'local';
  const myOnlineMark: 'X' | 'O' = mySlot === 'p1' ? 'X' : 'O';

  const leaveOnlineRoom = useCallback(() => {
    roomRef.current?.leave();
    roomRef.current = null;
    setConnState('idle');
    setConnMessage(undefined);
    setP1(null);
    setP2(null);
    setMyRematchWanted(false);
    setPeerRematchWanted(false);
    clearInviteUrlParams();
  }, []);

  useEffect(() => {
    return () => {
      roomRef.current?.leave();
    };
  }, []);

  const resetBoardForMatch = useCallback((starter: 'X' | 'O' = 'X') => {
    setBoard(Array(9).fill(null));
    setTurn(starter);
    setWinLine(null);
    setResultText('');
    setMyRematchWanted(false);
    setPeerRematchWanted(false);
    setPhase('playing');
  }, []);

  const finalizeIfEnded = useCallback(
    (nextBoard: Mark[], onlineMatch: boolean, slot: PlayerSlot): boolean => {
      const outcome = evaluateWinner(nextBoard);
      if (!outcome.winner) return false;

      setWinLine(outcome.line);
      if (outcome.winner === 'X') {
        setStats((s) => ({ ...s, x: s.x + 1 }));
        if (onlineMatch) {
          const iWon = slot === 'p1';
          if (iWon) {
            sfx.win();
            const pts = sessionPoints + 200;
            setSessionPoints(pts);
            if (onReportScore(pts)) setIsNewRecord(true);
            setResultText('VOCÊ VENCEU A RODADA ONLINE!');
          } else {
            sfx.gameOver();
            setResultText('VITÓRIA DO JOGADOR 1 (X)!');
          }
        } else if (localSubMode === '2p') {
          sfx.win();
          const pts = sessionPoints + 120;
          setSessionPoints(pts);
          if (onReportScore(pts)) setIsNewRecord(true);
          setResultText('JOGADOR 1 (X) VENCEU!');
        } else {
          sfx.win();
          const gained = cpuDiff === 'desafiador' ? 300 : cpuDiff === 'normal' ? 180 : 120;
          const pts = sessionPoints + gained;
          setSessionPoints(pts);
          if (onReportScore(pts)) setIsNewRecord(true);
          setResultText('VOCÊ VENCEU A CPU!');
        }
      } else if (outcome.winner === 'O') {
        setStats((s) => ({ ...s, o: s.o + 1 }));
        if (onlineMatch) {
          const iWon = slot === 'p2';
          if (iWon) {
            sfx.win();
            const pts = sessionPoints + 200;
            setSessionPoints(pts);
            if (onReportScore(pts)) setIsNewRecord(true);
            setResultText('VOCÊ VENCEU A RODADA ONLINE!');
          } else {
            sfx.gameOver();
            setResultText('VITÓRIA DO JOGADOR 2 (O)!');
          }
        } else if (localSubMode === '2p') {
          sfx.win();
          const pts = sessionPoints + 120;
          setSessionPoints(pts);
          if (onReportScore(pts)) setIsNewRecord(true);
          setResultText('JOGADOR 2 (O) VENCEU!');
        } else {
          sfx.gameOver();
          setResultText('VITÓRIA DA CPU!');
        }
      } else {
        sfx.score();
        setStats((s) => ({ ...s, draw: s.draw + 1 }));
        const pts = sessionPoints + 50;
        setSessionPoints(pts);
        if (onReportScore(pts)) setIsNewRecord(true);
        setResultText('EMPATE (DEU VELHA)!');
      }
      setPhase('roundover');
      return true;
    },
    [cpuDiff, localSubMode, onReportScore, sessionPoints]
  );

  // Refs for latest state inside realtime callback
  const boardRef = useRef(board);
  const turnRef = useRef(turn);
  const mySlotRef = useRef(mySlot);
  const myRematchRef = useRef(myRematchWanted);
  boardRef.current = board;
  turnRef.current = turn;
  mySlotRef.current = mySlot;
  myRematchRef.current = myRematchWanted;

  const openRoom = useCallback(
    (mode: 'create' | 'join', code: string, nickname: string) => {
      leaveOnlineRoom();
      setRoomCode(code);
      setStats({ x: 0, o: 0, draw: 0 });
      const handle = connectOnlineRoom<TttNetEvent>({
        game: 'tictactoe',
        roomCode: code,
        mode,
        nickname,
        callbacks: {
          onStateChange: (st, msg) => {
            setConnState(st);
            setConnMessage(msg);
            if (st === 'ready') {
              resetBoardForMatch('X');
            }
          },
          onParticipantsChange: (part1, part2, slot) => {
            setP1(part1);
            setP2(part2);
            setMySlot(slot);
          },
          onGameEvent: (evt) => {
            if (evt.type === 'move') {
              const cur = boardRef.current;
              if (cur[evt.index] !== null || turnRef.current !== evt.mark) return;
              sfx.move();
              const next = [...cur];
              next[evt.index] = evt.mark;
              setBoard(next);
              if (!finalizeIfEnded(next, true, mySlotRef.current)) {
                setTurn(evt.mark === 'X' ? 'O' : 'X');
              }
            } else if (evt.type === 'rematch_req') {
              setPeerRematchWanted(true);
              if (myRematchRef.current) {
                const starter: 'X' | 'O' = Math.random() < 0.5 ? 'X' : 'O';
                roomRef.current?.sendEvent({ type: 'rematch_start', starter });
                resetBoardForMatch(starter);
              }
            } else if (evt.type === 'rematch_start') {
              sfx.click();
              resetBoardForMatch(evt.starter);
            }
          },
        },
      });
      roomRef.current = handle;
    },
    [leaveOnlineRoom, resetBoardForMatch, finalizeIfEnded]
  );

  const startLocalRound = useCallback(
    (sub: LocalSubMode = localSubMode, diff: CpuDifficulty = cpuDiff, resetStats = false) => {
      sfx.click();
      setLocalSubMode(sub);
      setCpuDiff(diff);
      if (resetStats) {
        setStats({ x: 0, o: 0, draw: 0 });
        setSessionPoints(0);
        setIsNewRecord(false);
      }
      resetBoardForMatch('X');
    },
    [localSubMode, cpuDiff, resetBoardForMatch]
  );

  const playCell = useCallback(
    (idx: number) => {
      if (phase !== 'playing' || board[idx] !== null) return;

      if (isOnline) {
        if (connState !== 'ready') return;
        if (turn !== myOnlineMark) return;
        sfx.move();
        const next = [...board];
        next[idx] = myOnlineMark;
        setBoard(next);
        roomRef.current?.sendEvent({ type: 'move', index: idx, mark: myOnlineMark });
        if (!finalizeIfEnded(next, true, mySlot)) {
          setTurn(myOnlineMark === 'X' ? 'O' : 'X');
        }
        return;
      }

      if (localSubMode === 'cpu' && turn === 'O') return;
      sfx.move();
      const next = [...board];
      next[idx] = turn;
      setBoard(next);

      if (!finalizeIfEnded(next, false, 'p1')) {
        setTurn(turn === 'X' ? 'O' : 'X');
      }
    },
    [
      phase,
      board,
      isOnline,
      connState,
      turn,
      myOnlineMark,
      mySlot,
      localSubMode,
      finalizeIfEnded,
    ]
  );

  // Local CPU turn
  useEffect(() => {
    if (isOnline || phase !== 'playing' || localSubMode !== 'cpu' || turn !== 'O') return;
    const timer = window.setTimeout(() => {
      const move = pickCpuMove(board, cpuDiff);
      if (move !== -1 && board[move] === null) {
        sfx.move();
        const next = [...board];
        next[move] = 'O';
        setBoard(next);
        if (!finalizeIfEnded(next, false, 'p1')) {
          setTurn('X');
        }
      }
    }, 360);
    return () => clearTimeout(timer);
  }, [isOnline, phase, localSubMode, turn, board, cpuDiff, finalizeIfEnded]);

  const requestOnlineRematch = () => {
    sfx.click();
    setMyRematchWanted(true);
    if (peerRematchWanted) {
      const starter: 'X' | 'O' = Math.random() < 0.5 ? 'X' : 'O';
      roomRef.current?.sendEvent({ type: 'rematch_start', starter });
      resetBoardForMatch(starter);
    } else {
      roomRef.current?.sendEvent({ type: 'rematch_req', slot: mySlot });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <OnlineRoomPanel
        game="tictactoe"
        activeTab={locationTab}
        onChangeTab={(tab) => {
          setLocationTab(tab);
          setPhase('start');
        }}
        roomCode={roomCode}
        connState={connState}
        statusMessage={connMessage}
        p1={p1}
        p2={p2}
        mySlot={mySlot}
        initialJoinCode={initialOnlineRoomCode}
        onCreateRoom={(nick) => openRoom('create', generateRoomCode(), nick)}
        onJoinRoom={(code, nick) => openRoom('join', code, nick)}
        onLeaveRoom={() => {
          leaveOnlineRoom();
          setPhase('start');
        }}
      />

      {/* Scoreboard & Controls */}
      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          {localSubMode === 'cpu' && !isOnline ? 'VITÓRIAS' : 'X (J1)'} <strong>{stats.x}</strong>
        </div>
        <div className="hud-box">
          EMPATES <strong>{stats.draw}</strong>
        </div>
        <div className="hud-box">
          {localSubMode === 'cpu' && !isOnline ? 'DERROTAS' : 'O (J2)'} <strong>{stats.o}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, sessionPoints)}</strong>
        </div>
        {!isOnline && phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {!isOnline && (phase === 'playing' || phase === 'paused') && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={() => startLocalRound(localSubMode, cpuDiff, false)}
          >
            ↻ REINICIAR PARTIDA
          </button>
        )}
      </div>

      {/* Local Mode & CPU Difficulty Selector */}
      {!isOnline && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.45rem',
            marginBottom: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className={`filter-chip ${localSubMode === 'cpu' ? 'active' : ''}`}
              onClick={() => startLocalRound('cpu', cpuDiff, false)}
            >
              JOGADOR VS CPU
            </button>
            <button
              type="button"
              className={`filter-chip ${localSubMode === '2p' ? 'active' : ''}`}
              onClick={() => startLocalRound('2p', cpuDiff, false)}
            >
              2 JOGADORES NO MESMO DISPOSITIVO
            </button>
          </div>

          {localSubMode === 'cpu' && (
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash)' }}>
                DIFICULDADE DA CPU:
              </span>
              {(['relaxado', 'normal', 'desafiador'] as CpuDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`filter-chip ${cpuDiff === d ? 'active' : ''}`}
                  onClick={() => startLocalRound('cpu', d, false)}
                >
                  {DIFF_LABELS[d]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Turn Status Indicator */}
      <div
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.8rem',
          color: 'var(--yellow)',
          marginBottom: '0.6rem',
          textAlign: 'center',
        }}
      >
        {isOnline
          ? connState !== 'ready'
            ? 'CONECTE OS 2 JOGADORES NA SALA PARA INICIAR'
            : phase === 'playing'
            ? turn === myOnlineMark
              ? `★ SUA VEZ DE JOGAR (${myOnlineMark})`
              : `AGUARDANDO JOGADA DO ADVERSÁRIO (${turn})...`
            : 'RODADA FINALIZADA'
          : phase === 'playing'
          ? `DIFICULDADE: ${
              localSubMode === '2p' ? '2P LOCAL' : cpuDiff.toUpperCase()
            } • VEZ DE: ${
              turn === 'X'
                ? 'JOGADOR X (VERMELHO)'
                : localSubMode === '2p'
                ? 'JOGADOR O (AMARELO)'
                : 'CPU (O)...'
            }`
          : `MODO SELECIONADO: ${
              localSubMode === '2p' ? '2 JOGADORES LOCAL' : `CPU ${cpuDiff.toUpperCase()}`
            }`}
      </div>

      {/* 3x3 Board */}
      {(locationTab === 'local' || connState === 'ready') && (
        <div
          className="stage-frame-box"
          style={{ maxWidth: 340 }}
          tabIndex={0}
          onKeyDown={(e) => {
            if (phase === 'playing' && e.key >= '1' && e.key <= '9') {
              e.preventDefault();
              playCell(Number(e.key) - 1);
            }
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '8px',
              padding: '10px',
              background: '#08080b',
              border: '2px solid var(--line-strong)',
            }}
          >
            {board.map((cell, idx) => {
              const isWinCell = winLine?.includes(idx) ?? false;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => playCell(idx)}
                  aria-label={`Casa ${idx + 1}: ${cell ?? 'vazia'}`}
                  style={{
                    aspectRatio: '1 / 1',
                    background: isWinCell ? 'rgba(255, 208, 0, 0.18)' : '#14141c',
                    border: isWinCell
                      ? '2px solid var(--yellow)'
                      : '2px solid var(--line-strong)',
                    fontFamily: 'var(--font-arcade)',
                    fontWeight: 700,
                    fontSize: 'clamp(1.9rem, 6vw, 2.5rem)',
                    color: cell === 'X' ? '#E62429' : '#FFD000',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {cell ?? ''}
                </button>
              );
            })}
          </div>

          {!isOnline && phase !== 'playing' && (
            <div className="stage-overlay">
              <div className="overlay-card">
                {phase === 'start' && (
                  <>
                    <h3>JOGO DA VELHA</h3>
                    <p>
                      Dificuldade padrão <strong>RELAXADO</strong> para partidas leves, ou alterne
                      para Normal, Desafiador ou 2 Jogadores!
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        className="btn-brutal primary small"
                        onClick={() => startLocalRound('cpu', cpuDiff, false)}
                      >
                        ▶ INICIAR ({cpuDiff.toUpperCase()})
                      </button>
                      <button
                        type="button"
                        className="btn-brutal yellow small"
                        onClick={() => startLocalRound('2p', cpuDiff, false)}
                      >
                        ⚡ 2 JOGADORES LOCAL
                      </button>
                    </div>
                  </>
                )}

                {phase === 'paused' && (
                  <>
                    <h3>PARTIDA PAUSADA</h3>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => setPhase('playing')}
                    >
                      ▶ CONTINUAR
                    </button>
                  </>
                )}

                {phase === 'roundover' && (
                  <>
                    <h3>{resultText}</h3>
                    <p>
                      Pontos acumulados:{' '}
                      <strong style={{ color: 'var(--yellow)' }}>{sessionPoints} pts</strong>
                      {isNewRecord && (
                        <span
                          style={{
                            display: 'block',
                            color: 'var(--red-bright)',
                            fontWeight: 700,
                            marginTop: '0.35rem',
                          }}
                        >
                          ★ NOVO RECORDE!
                        </span>
                      )}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        className="btn-brutal primary small"
                        onClick={() => startLocalRound(localSubMode, cpuDiff, false)}
                      >
                        ▶ PRÓXIMA RODADA
                      </button>
                      <button
                        type="button"
                        className="btn-brutal small"
                        onClick={() => startLocalRound(localSubMode, cpuDiff, true)}
                      >
                        ↻ ZERAR PLACAR
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {isOnline && phase === 'roundover' && (
            <div className="stage-overlay">
              <div className="overlay-card">
                <h3>{resultText}</h3>
                {peerRematchWanted && !myRematchWanted && (
                  <p style={{ color: 'var(--yellow)' }}>
                    ★ O adversário está chamando para uma revanche!
                  </p>
                )}
                {myRematchWanted && !peerRematchWanted && (
                  <p style={{ color: 'var(--ash)' }}>
                    Aguardando o adversário aceitar a revanche...
                  </p>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-brutal primary small"
                    disabled={myRematchWanted}
                    onClick={requestOnlineRematch}
                  >
                    {peerRematchWanted ? '▶ ACEITAR REVANCHE' : '↻ PEDIR REVANCHE'}
                  </button>
                  <button type="button" className="btn-brutal small" onClick={leaveOnlineRoom}>
                    SAIR DA SALA
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
