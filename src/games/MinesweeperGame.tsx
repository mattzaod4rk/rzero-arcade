import React, { useCallback, useEffect, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type DifficultyKey = 'easy' | 'medium' | 'hard';
type Phase = 'start' | 'playing' | 'paused' | 'won' | 'gameover';

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

const CONFIGS: Record<
  DifficultyKey,
  { label: string; rows: number; cols: number; mines: number; basePts: number }
> = {
  easy: { label: 'FÁCIL (9×9 • 10)', rows: 9, cols: 9, mines: 10, basePts: 500 },
  medium: { label: 'MÉDIO (14×14 • 30)', rows: 14, cols: 14, mines: 30, basePts: 1400 },
  hard: { label: 'DIFÍCIL (16×20 • 55)', rows: 16, cols: 20, mines: 55, basePts: 2800 },
};

const NUM_COLORS = [
  'transparent',
  '#FFD000',
  '#F3EFE6',
  '#ff4d52',
  '#ffa600',
  '#E62429',
  '#ff85a1',
  '#ffffff',
  '#9a958b',
];

function createBlankGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

export const MinesweeperGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const [diff, setDiff] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<Phase>('start');
  const [grid, setGrid] = useState<Cell[][]>(() => createBlankGrid(9, 9));
  const [minesPlaced, setMinesPlaced] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const cfg = CONFIGS[diff];

  const startBoard = useCallback((d: DifficultyKey) => {
    sfx.click();
    setDiff(d);
    const c = CONFIGS[d];
    setGrid(createBlankGrid(c.rows, c.cols));
    setMinesPlaced(false);
    setFlagMode(false);
    setElapsed(0);
    setFinalScore(0);
    setIsNewRecord(false);
    setPhase('playing');
  }, []);

  useEffect(() => {
    if (phase !== 'playing' || !minesPlaced) return;
    const id = window.setInterval(() => setElapsed((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [phase, minesPlaced]);

  const populateMines = (base: Cell[][], safeR: number, safeC: number, d: DifficultyKey) => {
    const { rows, cols, mines } = CONFIGS[d];
    const next = base.map((row) => row.map((c) => ({ ...c })));
    const candidates: [number, number][] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        candidates.push([r, c]);
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    candidates.slice(0, mines).forEach(([mr, mc]) => {
      next[mr][mc].mine = true;
    });

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (next[r][c].mine) continue;
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && next[nr][nc].mine) {
              count++;
            }
          }
        }
        next[r][c].adjacent = count;
      }
    }
    return next;
  };

  const revealCell = (r: number, c: number) => {
    if (phase !== 'playing') return;
    let working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (working[r][c].revealed) return;

    if (flagMode) {
      working[r][c].flagged = !working[r][c].flagged;
      sfx.click();
      setGrid(working);
      return;
    }

    if (working[r][c].flagged) return;

    if (!minesPlaced) {
      working = populateMines(working, r, c, diff);
      setMinesPlaced(true);
    }

    if (working[r][c].mine) {
      // Explode & reveal all mines
      working.forEach((row) =>
        row.forEach((cell) => {
          if (cell.mine) cell.revealed = true;
        })
      );
      sfx.explosion();
      setGrid(working);
      setPhase('gameover');
      return;
    }

    // Flood-fill reveal
    const stack: [number, number][] = [[r, c]];
    while (stack.length > 0) {
      const [cr, cc] = stack.pop()!;
      const target = working[cr][cc];
      if (target.revealed || target.flagged) continue;
      target.revealed = true;
      if (target.adjacent === 0 && !target.mine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) {
              if (!working[nr][nc].revealed && !working[nr][nc].mine) {
                stack.push([nr, nc]);
              }
            }
          }
        }
      }
    }

    sfx.move();
    setGrid(working);

    // Check victory
    let unrevealedSafe = 0;
    working.forEach((row) =>
      row.forEach((cell) => {
        if (!cell.mine && !cell.revealed) unrevealedSafe++;
      })
    );

    if (unrevealedSafe === 0) {
      sfx.win();
      // Reward completion without penalizing thoughtful, unhurried play
      const pts = cfg.basePts + 300;
      setFinalScore(pts);
      setIsNewRecord(onReportScore(pts));
      setPhase('won');
    }
  };

  const toggleFlagContext = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (phase !== 'playing') return;
    const working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (working[r][c].revealed) return;
    working[r][c].flagged = !working[r][c].flagged;
    sfx.click();
    setGrid(working);
  };

  const flagsCount = grid.reduce(
    (acc, row) => acc + row.filter((cell) => cell.flagged).length,
    0
  );

  const cellSize = diff === 'easy' ? 30 : diff === 'medium' ? 26 : 23;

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
          MINAS RESTANTES <strong>{Math.max(0, cfg.mines - flagsCount)}</strong>
        </div>
        <div className="hud-box">
          TEMPO <strong>{elapsed}s</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, finalScore)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={() => startBoard(diff)}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      {/* Difficulty quick switcher */}
      <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        {(['easy', 'medium', 'hard'] as DifficultyKey[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`filter-chip ${diff === key ? 'active' : ''}`}
            onClick={() => startBoard(key)}
          >
            {CONFIGS[key].label}
          </button>
        ))}
      </div>

      <div className="stage-frame-box">
        <div
          style={{
            maxWidth: '100%',
            overflowX: 'auto',
            padding: '6px',
            border: '2px solid var(--line-strong)',
            background: '#08080b',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${cfg.cols}, ${cellSize}px)`,
              gap: '2px',
              width: 'max-content',
              margin: '0 auto',
            }}
          >
          {grid.map((row, rIdx) =>
            row.map((cell, cIdx) => (
              <button
                key={`${rIdx}-${cIdx}`}
                type="button"
                onClick={() => revealCell(rIdx, cIdx)}
                onContextMenu={(e) => toggleFlagContext(e, rIdx, cIdx)}
                style={{
                  width: cellSize,
                  height: cellSize,
                  background: cell.revealed
                    ? cell.mine
                      ? '#E62429'
                      : '#121218'
                    : '#22222c',
                  border: cell.revealed
                    ? '1px solid #1d1d26'
                    : '1px solid #3c3c4a',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: cellSize > 30 ? '0.9rem' : '0.74rem',
                  color: cell.mine
                    ? '#F3EFE6'
                    : cell.flagged
                    ? '#FFD000'
                    : NUM_COLORS[cell.adjacent],
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {cell.revealed
                  ? cell.mine
                    ? '✹'
                    : cell.adjacent > 0
                    ? cell.adjacent
                    : ''
                  : cell.flagged
                  ? '⚑'
                  : ''}
              </button>
            ))
          )}
          </div>
        </div>

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>CAMPO MINADO</h3>
                  <p>
                    Revele todas as casas seguras sem detonar minas. O primeiro clique é sempre
                    100% seguro!
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary small"
                      onClick={() => startBoard('easy')}
                    >
                      ▶ FÁCIL
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow small"
                      onClick={() => startBoard('medium')}
                    >
                      ▶ MÉDIO
                    </button>
                    <button
                      type="button"
                      className="btn-brutal small"
                      onClick={() => startBoard('hard')}
                    >
                      ▶ DIFÍCIL
                    </button>
                  </div>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>CAMPO PAUSADO</h3>
                  <p>Tempo decorrido: {elapsed}s</p>
                  <button
                    type="button"
                    className="btn-brutal yellow"
                    onClick={() => setPhase('playing')}
                  >
                    ▶ CONTINUAR
                  </button>
                </>
              )}

              {(phase === 'won' || phase === 'gameover') && (
                <>
                  <h3>{phase === 'won' ? 'SETOR DESARMADO!' : 'MINA DETONADA!'}</h3>
                  <p>
                    {phase === 'won' ? (
                      <>
                        Tempo: {elapsed}s &bull; Pontos:{' '}
                        <strong style={{ color: 'var(--yellow)' }}>{finalScore} pts</strong>
                      </>
                    ) : (
                      'Uma mina foi acionada. Tente limpar o setor novamente!'
                    )}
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
                    onClick={() => startBoard(diff)}
                  >
                    ↻ JOGAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Touch Flag Toggle */}
      <div className="touch-controls">
        <button
          type="button"
          className={`btn-brutal small ${flagMode ? 'yellow' : ''}`}
          onClick={() => {
            sfx.click();
            setFlagMode((f) => !f);
          }}
        >
          {flagMode ? '⚑ MODO BANDEIRA ATIVO (TOQUE P/ MARCAR)' : '⛏ MODO CAVAR (TOQUE P/ ALTERNAR BANDEIRA)'}
        </button>
      </div>
    </div>
  );
};
