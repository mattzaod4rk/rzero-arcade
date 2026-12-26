import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'won' | 'gameover';
type Grid = number[][];

interface HistorySnapshot {
  grid: Grid;
  score: number;
}

function emptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function cloneGrid(g: Grid): Grid {
  return g.map((r) => [...r]);
}

function addRandomTile(grid: Grid): Grid {
  const next = cloneGrid(grid);
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return next;
  const [tr, tc] = empty[Math.floor(Math.random() * empty.length)];
  next[tr][tc] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideLine(line: number[]): { row: number[]; gained: number } {
  const nonZero = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;
  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }
  while (merged.length < 4) merged.push(0);
  return { row: merged, gained };
}

function hasValidMoves(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

function tileStyle(val: number): { bg: string; fg: string; border: string } {
  if (val === 0) return { bg: '#101016', fg: 'transparent', border: '#23232e' };
  if (val === 2) return { bg: '#1b1b24', fg: '#F3EFE6', border: '#3e3e4e' };
  if (val === 4) return { bg: '#2c1e24', fg: '#F3EFE6', border: '#6e343c' };
  if (val === 8) return { bg: '#73161b', fg: '#F3EFE6', border: '#E62429' };
  if (val === 16) return { bg: '#ad1b21', fg: '#F3EFE6', border: '#ff474d' };
  if (val === 32) return { bg: '#E62429', fg: '#F3EFE6', border: '#FFD000' };
  if (val === 64) return { bg: '#ff4726', fg: '#070709', border: '#FFD000' };
  if (val === 128) return { bg: '#c9a000', fg: '#070709', border: '#F3EFE6' };
  if (val === 256) return { bg: '#e6b800', fg: '#070709', border: '#F3EFE6' };
  if (val === 512) return { bg: '#FFD000', fg: '#070709', border: '#F3EFE6' };
  if (val === 1024) return { bg: '#ffe35c', fg: '#070709', border: '#E62429' };
  return { bg: '#F3EFE6', fg: '#E62429', border: '#FFD000' };
}

export const Game2048: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<Phase>('start');
  const [grid, setGrid] = useState<Grid>(() => addRandomTile(addRandomTile(emptyGrid())));
  const [score, setScore] = useState(0);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [acknowledged2048, setAcknowledged2048] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const touchRef = useRef<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    if (phase === 'playing') {
      zoneRef.current?.focus({ preventScroll: true });
      setIsFocused(true);
    }
  }, [phase]);

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    const onNativeKeyDown = (e: KeyboardEvent) => {
      if (!el.contains(document.activeElement)) return;
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onNativeKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onNativeKeyDown, { capture: true });
  }, []);

  const startNewGame = useCallback(() => {
    sfx.click();
    const g = addRandomTile(addRandomTile(emptyGrid()));
    setGrid(g);
    setScore(0);
    setHistory([]);
    setConfirmRestart(false);
    setAcknowledged2048(false);
    setIsNewRecord(false);
    setPhase('playing');
    window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 15);
  }, []);

  const performMove = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (phase !== 'playing') return;

      let totalGain = 0;
      const next = emptyGrid();

      if (dir === 'left' || dir === 'right') {
        for (let r = 0; r < 4; r++) {
          const base = dir === 'left' ? [...grid[r]] : [...grid[r]].reverse();
          const { row, gained } = slideLine(base);
          totalGain += gained;
          next[r] = dir === 'left' ? row : row.reverse();
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
          const base = dir === 'up' ? col : col.reverse();
          const { row, gained } = slideLine(base);
          totalGain += gained;
          const finalCol = dir === 'up' ? row : row.reverse();
          for (let r = 0; r < 4; r++) next[r][c] = finalCol[r];
        }
      }

      // Only spawn a new tile if at least one tile actually moved or merged
      const changed = next.some((row, r) => row.some((val, c) => val !== grid[r][c]));
      if (!changed) return;

      setHistory((prev) => [...prev.slice(-19), { grid: cloneGrid(grid), score }]);
      setConfirmRestart(false);

      const withSpawn = addRandomTile(next);
      const updatedScore = score + totalGain;
      setGrid(withSpawn);
      setScore(updatedScore);

      if (totalGain > 0) {
        sfx.score();
        if (onReportScore(updatedScore)) setIsNewRecord(true);
      } else {
        sfx.move();
      }

      const reached2048 = withSpawn.some((row) => row.some((v) => v >= 2048));
      if (reached2048 && !acknowledged2048) {
        sfx.win();
        onReportScore(updatedScore);
        setPhase('won');
        return;
      }

      if (!hasValidMoves(withSpawn)) {
        sfx.gameOver();
        if (onReportScore(updatedScore)) setIsNewRecord(true);
        setPhase('gameover');
      }
    },
    [phase, grid, score, acknowledged2048, onReportScore]
  );

  const undoLastMove = useCallback(() => {
    if (history.length === 0) return;
    sfx.click();
    const last = history[history.length - 1];
    setGrid(last.grid);
    setScore(last.score);
    setHistory((prev) => prev.slice(0, -1));
    setConfirmRestart(false);
    if (phase === 'gameover') {
      setPhase('playing');
    }
    zoneRef.current?.focus({ preventScroll: true });
  }, [history, phase]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Prevent key-repeat from generating multiple involuntary moves!
    if (e.repeat) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (phase === 'playing') setPhase('paused');
      else if (phase === 'paused') setPhase('playing');
      return;
    }

    if (phase !== 'playing') return;

    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      performMove('left');
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      performMove('right');
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      performMove('up');
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      performMove('down');
    }
  };

  return (
    <div
      ref={zoneRef}
      tabIndex={0}
      className="focus-game-zone"
      aria-label="Tabuleiro manual 2048"
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      onKeyDown={handleKeyDown}
      onClick={() => {
        if (!isFocused) zoneRef.current?.focus({ preventScroll: true });
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.65rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, score)}</strong>
        </div>

        {(phase === 'playing' || phase === 'gameover') && (
          <button
            type="button"
            className="btn-brutal small"
            disabled={history.length === 0}
            onClick={(e) => {
              e.stopPropagation();
              undoLastMove();
            }}
            title="Recuperar o estado anterior do tabuleiro"
          >
            ↶ DESFAZER ({history.length})
          </button>
        )}

        {phase === 'playing' && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={(e) => {
              e.stopPropagation();
              setPhase('paused');
            }}
          >
            ❚❚ PAUSAR
          </button>
        )}

        {(phase === 'playing' || phase === 'paused') && !confirmRestart && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={(e) => {
              e.stopPropagation();
              sfx.click();
              setConfirmRestart(true);
            }}
          >
            ↻ REINICIAR
          </button>
        )}

        {confirmRestart && (
          <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-brutal primary small"
              onClick={(e) => {
                e.stopPropagation();
                startNewGame();
              }}
            >
              CONFIRMAR REINÍCIO
            </button>
            <button
              type="button"
              className="btn-brutal small"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmRestart(false);
              }}
            >
              CANCELAR
            </button>
          </div>
        )}
      </div>

      <div className={`focus-status-pill ${isFocused ? 'focused' : ''}`}>
        {isFocused
          ? '⌨ CONTROLE 100% MANUAL: 1 COMANDO = 1 DESLIZE (SEM PRESSÃO DE TEMPO)'
          : 'CLIQUE NO TABULEIRO PARA USAR SETAS OU WASD'}
      </div>

      <div
        className="stage-frame-box"
        style={{
          maxWidth: 368,
          padding: '10px',
          background: '#08080b',
          border: '2px solid var(--line-strong)',
          touchAction: 'none',
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchRef.current || phase !== 'playing') return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchRef.current.x;
          const dy = t.clientY - touchRef.current.y;
          touchRef.current = null;
          if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            performMove(dx > 0 ? 'right' : 'left');
          } else {
            performMove(dy > 0 ? 'down' : 'up');
          }
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
          }}
        >
          {grid.flatMap((row, r) =>
            row.map((val, c) => {
              const st = tileStyle(val);
              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    aspectRatio: '1 / 1',
                    background: st.bg,
                    color: st.fg,
                    border: `2px solid ${st.border}`,
                    display: 'grid',
                    placeItems: 'center',
                    fontFamily: 'var(--font-arcade)',
                    fontWeight: 700,
                    fontSize:
                      val >= 1024 ? '1.15rem' : val >= 128 ? '1.38rem' : '1.65rem',
                  }}
                >
                  {val > 0 ? val : ''}
                </div>
              );
            })
          )}
        </div>

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>2048 // CONTROLE MANUAL</h3>
                  <p>
                    Sem relógio e sem movimentos automáticos: você escolhe a direção e as peças só
                    se movem uma vez por comando válido. Inclui botão <strong>DESFAZER</strong>!
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={startNewGame}>
                    ▶ INICIAR GRADE
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PARTIDA PAUSADA</h3>
                  <p>Pontuação atual: {score}</p>
                  <button
                    type="button"
                    className="btn-brutal yellow"
                    onClick={() => {
                      setPhase('playing');
                      zoneRef.current?.focus({ preventScroll: true });
                    }}
                  >
                    ▶ CONTINUAR
                  </button>
                </>
              )}

              {phase === 'won' && (
                <>
                  <h3>2048 ALCANÇADO!</h3>
                  <p>
                    Você formou a peça 2048 com{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong>!
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal yellow small"
                      onClick={() => {
                        setAcknowledged2048(true);
                        setPhase('playing');
                        zoneRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      ▶ CONTINUAR JOGANDO
                    </button>
                    <button type="button" className="btn-brutal primary small" onClick={startNewGame}>
                      ↻ NOVA PARTIDA
                    </button>
                  </div>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>NÃO HÁ MAIS MOVIMENTOS</h3>
                  <p>
                    Todas as 16 casas estão ocupadas e nenhuma peça vizinha tem valor igual para
                    combinar. Pontuação:{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong>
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
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {history.length > 0 && (
                      <button
                        type="button"
                        className="btn-brutal yellow small"
                        onClick={undoLastMove}
                      >
                        ↶ DESFAZER ÚLTIMA JOGADA
                      </button>
                    )}
                    <button type="button" className="btn-brutal primary small" onClick={startNewGame}>
                      ↻ NOVA GRADE
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Permanent Visual D-Pad & Instructions */}
      <div className="touch-controls">
        <div className="touch-row">
          <button
            type="button"
            className="touch-btn"
            onClick={() => performMove('up')}
            aria-label="Deslizar para cima"
          >
            ▲
          </button>
        </div>
        <div className="touch-row">
          <button
            type="button"
            className="touch-btn"
            onClick={() => performMove('left')}
            aria-label="Deslizar para a esquerda"
          >
            ◀
          </button>
          <button
            type="button"
            className="touch-btn"
            onClick={() => performMove('down')}
            aria-label="Deslizar para baixo"
          >
            ▼
          </button>
          <button
            type="button"
            className="touch-btn"
            onClick={() => performMove('right')}
            aria-label="Deslizar para a direita"
          >
            ▶
          </button>
        </div>
        <p style={{ fontSize: '0.76rem', color: 'var(--ash)', textAlign: 'center', maxWidth: 380 }}>
          Instruções sempre visíveis: use Setas, WASD, deslize na grade ou clique no D-Pad acima.
          Uma nova peça (2 ou 4) só surge quando o tabuleiro realmente se move.
        </p>
      </div>
    </div>
  );
};
