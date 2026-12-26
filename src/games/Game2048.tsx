import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'won' | 'gameover';
type Grid = number[][];

function emptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: Grid): Grid {
  const next = grid.map((r) => [...r]);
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
  if (val === 2) return { bg: '#1b1b24', fg: '#F3EFE6', border: '#383846' };
  if (val === 4) return { bg: '#281d22', fg: '#F3EFE6', border: '#5e2c33' };
  if (val === 8) return { bg: '#6e161a', fg: '#F3EFE6', border: '#E62429' };
  if (val === 16) return { bg: '#a81b20', fg: '#F3EFE6', border: '#ff4248' };
  if (val === 32) return { bg: '#E62429', fg: '#F3EFE6', border: '#FFD000' };
  if (val === 64) return { bg: '#ff3b1f', fg: '#070709', border: '#FFD000' };
  if (val === 128) return { bg: '#cca300', fg: '#070709', border: '#F3EFE6' };
  if (val === 256) return { bg: '#e6b800', fg: '#070709', border: '#F3EFE6' };
  if (val === 512) return { bg: '#FFD000', fg: '#070709', border: '#F3EFE6' };
  if (val === 1024) return { bg: '#ffe047', fg: '#070709', border: '#E62429' };
  return { bg: '#F3EFE6', fg: '#E62429', border: '#FFD000' };
}

export const Game2048: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const [phase, setPhase] = useState<Phase>('start');
  const [grid, setGrid] = useState<Grid>(() => addRandomTile(addRandomTile(emptyGrid())));
  const [score, setScore] = useState(0);
  const [acknowledged2048, setAcknowledged2048] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const startNewGame = useCallback(() => {
    sfx.click();
    const g = addRandomTile(addRandomTile(emptyGrid()));
    setGrid(g);
    setScore(0);
    setAcknowledged2048(false);
    setIsNewRecord(false);
    setPhase('playing');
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

      const changed = next.some((row, r) => row.some((val, c) => val !== grid[r][c]));
      if (!changed) return;

      const withSpawn = addRandomTile(next);
      const updatedScore = score + totalGain;
      setGrid(withSpawn);
      setScore(updatedScore);

      if (totalGain > 0) {
        sfx.score();
        const rec = onReportScore(updatedScore);
        if (rec) setIsNewRecord(true);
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
        const rec = onReportScore(updatedScore);
        if (rec) setIsNewRecord(true);
        setPhase('gameover');
      }
    },
    [phase, grid, score, acknowledged2048, onReportScore]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && phase === 'playing') {
        e.preventDefault();
      }
      if (e.key === 'p' || e.key === 'P') {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
        return;
      }
      if (phase !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') performMove('left');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') performMove('right');
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') performMove('up');
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') performMove('down');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, performMove]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, score)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={startNewGame}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 372,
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
          if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            performMove(dx > 0 ? 'right' : 'left');
          } else {
            performMove(dy > 0 ? 'down' : 'up');
          }
          touchRef.current = null;
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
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
                    fontSize: val >= 1024 ? '1.25rem' : val >= 128 ? '1.5rem' : '1.75rem',
                    transition: 'background 0.12s ease',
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
                  <h3>2048 // FUSÃO</h3>
                  <p>
                    Deslize os blocos com as Setas, WASD ou toque para combinar valores idênticos
                    até alcançar <strong>2048</strong>!
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={startNewGame}>
                    ▶ INICIAR GRADE
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>GRADE PAUSADA</h3>
                  <p>Pontuação atual: {score}</p>
                  <button
                    type="button"
                    className="btn-brutal yellow"
                    onClick={() => setPhase('playing')}
                  >
                    ▶ CONTINUAR
                  </button>
                </>
              )}

              {phase === 'won' && (
                <>
                  <h3>2048 FORJADO!</h3>
                  <p>
                    Você alcançou o bloco 2048 com{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong>!
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => {
                        setAcknowledged2048(true);
                        setPhase('playing');
                      }}
                    >
                      ▶ CONTINUAR ALÉM DE 2048
                    </button>
                    <button type="button" className="btn-brutal primary" onClick={startNewGame}>
                      ↻ NOVA PARTIDA
                    </button>
                  </div>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>SEM MOVIMENTOS</h3>
                  <p>
                    Pontuação final: <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong>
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
                  <button type="button" className="btn-brutal primary" onClick={startNewGame}>
                    ↻ JOGAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Touch D-Pad */}
      <div className="touch-controls">
        <div className="touch-row">
          <button type="button" className="touch-btn" onClick={() => performMove('up')}>
            ▲
          </button>
        </div>
        <div className="touch-row">
          <button type="button" className="touch-btn" onClick={() => performMove('left')}>
            ◀
          </button>
          <button type="button" className="touch-btn" onClick={() => performMove('down')}>
            ▼
          </button>
          <button type="button" className="touch-btn" onClick={() => performMove('right')}>
            ▶
          </button>
        </div>
      </div>
    </div>
  );
};
