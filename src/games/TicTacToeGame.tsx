import React, { useCallback, useEffect, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Mark = 'X' | 'O' | null;
type GameMode = '2p' | 'cpu-casual' | 'cpu-optimal';
type Phase = 'start' | 'playing' | 'paused' | 'roundover';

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

function pickCpuMove(board: Mark[], optimal: boolean): number {
  const free = board.map((v, idx) => (v === null ? idx : -1)).filter((i) => i !== -1);
  if (free.length === 0) return -1;

  if (!optimal && Math.random() < 0.42) {
    return free[Math.floor(Math.random() * free.length)];
  }

  let bestScore = -Infinity;
  let bestMove = free[0];
  const copy = [...board];
  for (const idx of free) {
    copy[idx] = 'O';
    const val = minimax(copy, false);
    copy[idx] = null;
    if (val > bestScore) {
      bestScore = val;
      bestMove = idx;
    }
  }
  return bestMove;
}

export const TicTacToeGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const [mode, setMode] = useState<GameMode>('cpu-casual');
  const [phase, setPhase] = useState<Phase>('start');
  const [board, setBoard] = useState<Mark[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [resultText, setResultText] = useState<string>('');
  const [stats, setStats] = useState({ x: 0, o: 0, draw: 0 });
  const [sessionPoints, setSessionPoints] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const startRound = useCallback(
    (selectedMode: GameMode = mode, resetSession = false) => {
      sfx.click();
      setMode(selectedMode);
      setBoard(Array(9).fill(null));
      setTurn('X');
      setWinLine(null);
      setResultText('');
      if (resetSession) {
        setStats({ x: 0, o: 0, draw: 0 });
        setSessionPoints(0);
        setIsNewRecord(false);
      }
      setPhase('playing');
    },
    [mode]
  );

  const finalizeIfEnded = useCallback(
    (nextBoard: Mark[], currentMode: GameMode): boolean => {
      const outcome = evaluateWinner(nextBoard);
      if (!outcome.winner) return false;

      setWinLine(outcome.line);
      if (outcome.winner === 'X') {
        sfx.win();
        const gained = currentMode === 'cpu-optimal' ? 350 : currentMode === 'cpu-casual' ? 150 : 120;
        const nextPts = sessionPoints + gained;
        setSessionPoints(nextPts);
        setStats((s) => ({ ...s, x: s.x + 1 }));
        setResultText(currentMode === '2p' ? 'JOGADOR X VENCEU!' : 'VOCÊ VENCEU A CPU!');
        if (onReportScore(nextPts)) setIsNewRecord(true);
      } else if (outcome.winner === 'O') {
        if (currentMode === '2p') {
          sfx.win();
          const nextPts = sessionPoints + 120;
          setSessionPoints(nextPts);
          setResultText('JOGADOR O VENCEU!');
          if (onReportScore(nextPts)) setIsNewRecord(true);
        } else {
          sfx.gameOver();
          setResultText('VITÓRIA DA CPU!');
        }
        setStats((s) => ({ ...s, o: s.o + 1 }));
      } else {
        sfx.score();
        const drawPts = currentMode === 'cpu-optimal' ? 100 : 40;
        const nextPts = sessionPoints + drawPts;
        setSessionPoints(nextPts);
        setStats((s) => ({ ...s, draw: s.draw + 1 }));
        setResultText('EMPATE TÁTICO (VELHA)!');
        if (onReportScore(nextPts)) setIsNewRecord(true);
      }
      setPhase('roundover');
      return true;
    },
    [sessionPoints, onReportScore]
  );

  const playCell = useCallback(
    (idx: number) => {
      if (phase !== 'playing' || board[idx] !== null) return;
      if (mode !== '2p' && turn === 'O') return;

      sfx.move();
      const next = [...board];
      next[idx] = turn;
      setBoard(next);

      if (!finalizeIfEnded(next, mode)) {
        setTurn(turn === 'X' ? 'O' : 'X');
      }
    },
    [phase, board, mode, turn, finalizeIfEnded]
  );

  // CPU Turn
  useEffect(() => {
    if (phase !== 'playing' || mode === '2p' || turn !== 'O') return;
    const timer = window.setTimeout(() => {
      const move = pickCpuMove(board, mode === 'cpu-optimal');
      if (move !== -1) {
        sfx.move();
        const next = [...board];
        next[move] = 'O';
        setBoard(next);
        if (!finalizeIfEnded(next, mode)) {
          setTurn('X');
        }
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [phase, mode, turn, board, finalizeIfEnded]);

  // Keyboard 1-9 support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'playing' && e.key >= '1' && e.key <= '9') {
        playCell(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, playCell]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          gap: '0.6rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          X (VERMELHO) <strong>{stats.x}</strong>
        </div>
        <div className="hud-box">
          EMPATES <strong>{stats.draw}</strong>
        </div>
        <div className="hud-box">
          O ({mode === '2p' ? 'J2' : 'CPU'}) <strong>{stats.o}</strong>
        </div>
        <div className="hud-box">
          PONTOS <strong>{sessionPoints}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, sessionPoints)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={() => startRound(mode, false)}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.8rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className={`filter-chip ${mode === 'cpu-casual' ? 'active' : ''}`}
          onClick={() => startRound('cpu-casual', true)}
        >
          1P VS CPU (CASUAL)
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === 'cpu-optimal' ? 'active' : ''}`}
          onClick={() => startRound('cpu-optimal', true)}
        >
          1P VS CPU (PENSAMENTO OTIMIZADO)
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === '2p' ? 'active' : ''}`}
          onClick={() => startRound('2p', true)}
        >
          2 JOGADORES (LOCAL)
        </button>
      </div>

      <div
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.8rem',
          color: 'var(--yellow)',
          marginBottom: '0.6rem',
        }}
      >
        {phase === 'playing'
          ? `VEZ DE: ${turn === 'X' ? 'JOGADOR X (VERMELHO)' : mode === '2p' ? 'JOGADOR O (AMARELO)' : 'CPU (O)...'}`
          : 'SELECIONE OU INICIE A RODADA'}
      </div>

      <div style={{ position: 'relative', width: '100%', maxWidth: 340 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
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
                style={{
                  aspectRatio: '1 / 1',
                  background: isWinCell ? 'rgba(255, 208, 0, 0.18)' : '#14141c',
                  border: isWinCell ? '2px solid var(--yellow)' : '2px solid var(--line-strong)',
                  fontFamily: 'var(--font-arcade)',
                  fontWeight: 700,
                  fontSize: '2.6rem',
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

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>JOGO DA VELHA</h3>
                  <p>
                    Jogue contra a CPU (Casual ou IA Imbatível) ou chame alguém para jogar 2P local
                    no mesmo dispositivo!
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary small"
                      onClick={() => startRound('cpu-casual', true)}
                    >
                      ▶ 1P VS CPU
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow small"
                      onClick={() => startRound('2p', true)}
                    >
                      ⚡ 2 JOGADORES LOCAL
                    </button>
                  </div>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PAUSADO</h3>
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
                  <button
                    type="button"
                    className="btn-brutal primary"
                    onClick={() => startRound(mode, false)}
                  >
                    ↻ PRÓXIMA RODADA
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
