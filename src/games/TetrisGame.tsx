import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'gameover';

const COLS = 10;
const ROWS = 20;
const CELL = 24;

interface PieceDef {
  shape: number[][];
  color: string;
}

const TETROMINOES: PieceDef[] = [
  { shape: [[1, 1, 1, 1]], color: '#FFD000' },
  {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: '#F3EFE6',
  },
  {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: '#E62429',
  },
  {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: '#ff6b35',
  },
  {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: '#ff2e34',
  },
  {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: '#e6a800',
  },
  {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: '#d4cfc4',
  },
];

interface ActivePiece {
  shape: number[][];
  color: string;
  x: number;
  y: number;
}

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null));
}

function randomPieceDef(): PieceDef {
  const p = TETROMINOES[Math.floor(Math.random() * TETROMINOES.length)];
  return { shape: p.shape.map((r) => [...r]), color: p.color };
}

function rotateMatrix(mat: number[][]): number[][] {
  const rows = mat.length;
  const cols = mat[0].length;
  const res: number[][] = Array.from({ length: cols }, () => Array<number>(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      res[c][rows - 1 - r] = mat[r][c];
    }
  }
  return res;
}

export const TetrisGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [nextPiece, setNextPiece] = useState<PieceDef>(() => randomPieceDef());
  const [isNewRecord, setIsNewRecord] = useState(false);

  const boardRef = useRef<(string | null)[][]>(emptyBoard());
  const activeRef = useRef<ActivePiece | null>(null);
  const nextRef = useRef<PieceDef>(nextPiece);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const levelRef = useRef(1);

  const collides = useCallback(
    (board: (string | null)[][], shape: number[][], px: number, py: number): boolean => {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const bx = px + c;
          const by = py + r;
          if (bx < 0 || bx >= COLS || by >= ROWS) return true;
          if (by >= 0 && board[by][bx] !== null) return true;
        }
      }
      return false;
    },
    []
  );

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = COLS * CELL;
    const h = ROWS * CELL;
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, h);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(w, y * CELL);
      ctx.stroke();
    }

    const drawBlock = (gx: number, gy: number, color: string, ghost = false) => {
      if (gy < 0) return;
      if (ghost) {
        ctx.strokeStyle = 'rgba(255, 208, 0, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx * CELL + 2, gy * CELL + 2, CELL - 4, CELL - 4);
        return;
      }
      ctx.fillStyle = color;
      ctx.fillRect(gx * CELL + 1, gy * CELL + 1, CELL - 2, CELL - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(gx * CELL + 2, gy * CELL + 2, CELL - 4, 3);
    };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = boardRef.current[r][c];
        if (cell) drawBlock(c, r, cell);
      }
    }

    const act = activeRef.current;
    if (act) {
      let ghostY = act.y;
      while (!collides(boardRef.current, act.shape, act.x, ghostY + 1)) {
        ghostY++;
      }
      for (let r = 0; r < act.shape.length; r++) {
        for (let c = 0; c < act.shape[r].length; c++) {
          if (act.shape[r][c]) {
            drawBlock(act.x + c, ghostY + r, act.color, true);
            drawBlock(act.x + c, act.y + r, act.color, false);
          }
        }
      }
    }
  }, [collides]);

  const spawnNext = useCallback((): boolean => {
    const def = nextRef.current;
    const upcoming = randomPieceDef();
    nextRef.current = upcoming;
    setNextPiece(upcoming);

    const startX = Math.floor((COLS - def.shape[0].length) / 2);
    const piece: ActivePiece = {
      shape: def.shape,
      color: def.color,
      x: startX,
      y: 0,
    };

    if (collides(boardRef.current, piece.shape, piece.x, piece.y)) {
      activeRef.current = piece;
      renderCanvas();
      return false;
    }
    activeRef.current = piece;
    return true;
  }, [collides, renderCanvas]);

  const startGame = useCallback(() => {
    sfx.click();
    boardRef.current = emptyBoard();
    scoreRef.current = 0;
    linesRef.current = 0;
    levelRef.current = 1;
    setScore(0);
    setLines(0);
    setLevel(1);
    setIsNewRecord(false);
    nextRef.current = randomPieceDef();
    spawnNext();
    setPhase('playing');
    renderCanvas();
    window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 15);
  }, [spawnNext, renderCanvas]);

  const lockAndSweep = useCallback(() => {
    const act = activeRef.current;
    if (!act) return;

    const board = boardRef.current.map((row) => [...row]);
    for (let r = 0; r < act.shape.length; r++) {
      for (let c = 0; c < act.shape[r].length; c++) {
        if (act.shape[r][c]) {
          const by = act.y + r;
          const bx = act.x + c;
          if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
            board[by][bx] = act.color;
          }
        }
      }
    }

    let cleared = 0;
    const filtered = board.filter((row) => {
      const full = row.every((cell) => cell !== null);
      if (full) cleared++;
      return !full;
    });
    while (filtered.length < ROWS) {
      filtered.unshift(Array<string | null>(COLS).fill(null));
    }
    boardRef.current = filtered;

    if (cleared > 0) {
      sfx.lineClear(cleared);
      const table = [0, 100, 300, 500, 800];
      scoreRef.current += (table[cleared] || 800) * levelRef.current;
      linesRef.current += cleared;
      levelRef.current = 1 + Math.floor(linesRef.current / 10);
      setScore(scoreRef.current);
      setLines(linesRef.current);
      setLevel(levelRef.current);
      if (onReportScore(scoreRef.current)) setIsNewRecord(true);
    } else {
      sfx.move();
    }

    if (!spawnNext()) {
      sfx.gameOver();
      if (onReportScore(scoreRef.current)) setIsNewRecord(true);
      setPhase('gameover');
    }
    renderCanvas();
  }, [spawnNext, renderCanvas, onReportScore]);

  const stepDown = useCallback(() => {
    const act = activeRef.current;
    if (!act) return;
    if (!collides(boardRef.current, act.shape, act.x, act.y + 1)) {
      act.y += 1;
      renderCanvas();
    } else {
      lockAndSweep();
    }
  }, [collides, renderCanvas, lockAndSweep]);

  const moveHorizontal = useCallback(
    (dx: number) => {
      if (phase !== 'playing' || !activeRef.current) return;
      const act = activeRef.current;
      if (!collides(boardRef.current, act.shape, act.x + dx, act.y)) {
        act.x += dx;
        sfx.move();
        renderCanvas();
      }
    },
    [phase, collides, renderCanvas]
  );

  const rotateActive = useCallback(() => {
    if (phase !== 'playing' || !activeRef.current) return;
    const act = activeRef.current;
    const rotated = rotateMatrix(act.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(boardRef.current, rotated, act.x + kick, act.y)) {
        act.shape = rotated;
        act.x += kick;
        sfx.rotate();
        renderCanvas();
        return;
      }
    }
  }, [phase, collides, renderCanvas]);

  const hardDrop = useCallback(() => {
    if (phase !== 'playing' || !activeRef.current) return;
    const act = activeRef.current;
    let dropped = 0;
    while (!collides(boardRef.current, act.shape, act.x, act.y + 1)) {
      act.y += 1;
      dropped++;
    }
    if (dropped > 0) {
      scoreRef.current += dropped * 2;
      setScore(scoreRef.current);
      if (onReportScore(scoreRef.current)) setIsNewRecord(true);
    }
    lockAndSweep();
  }, [phase, collides, lockAndSweep, onReportScore]);

  useLayoutEffect(() => {
    if (phase === 'playing') {
      zoneRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    const onNativeKeyDown = (e: KeyboardEvent) => {
      if (!el.contains(document.activeElement)) return;
      if (
        e.code === 'Space' ||
        e.key === ' ' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onNativeKeyDown, { capture: true });
    window.addEventListener('keypress', onNativeKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', onNativeKeyDown, { capture: true });
      window.removeEventListener('keypress', onNativeKeyDown, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const speed = Math.max(120, 740 - (level - 1) * 55);
    const id = window.setInterval(stepDown, speed);
    return () => clearInterval(id);
  }, [phase, level, stepDown]);

  return (
    <div
      ref={zoneRef}
      tabIndex={0}
      className="focus-game-zone"
      onClick={() => zoneRef.current?.focus({ preventScroll: true })}
      onKeyDown={(e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
          e.preventDefault();
        }
        if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          if (phase === 'playing') setPhase('paused');
          else if (phase === 'paused') setPhase('playing');
          return;
        }
        if (phase !== 'playing') return;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveHorizontal(-1);
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveHorizontal(1);
        else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') rotateActive();
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          scoreRef.current += 1;
          setScore(scoreRef.current);
          if (onReportScore(scoreRef.current)) setIsNewRecord(true);
          stepDown();
        } else if (e.key === ' ') hardDrop();
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.7rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          NÍVEL <strong>{level}</strong>
        </div>
        <div className="hud-box">
          LINHAS <strong>{lines}</strong>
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
          <button type="button" className="btn-brutal small" onClick={startGame}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          gap: '0.85rem',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          justifyContent: 'center',
          width: '100%',
        }}
      >
        <div className="stage-frame-box" style={{ width: 'auto', flex: '1 1 250px', maxWidth: 380 }}>
          <canvas
            ref={canvasRef}
            width={COLS * CELL}
            height={ROWS * CELL}
            className="game-canvas"
          />

          {phase !== 'playing' && (
            <div className="stage-overlay">
              <div className="overlay-card">
                {phase === 'start' && (
                  <>
                    <h3>TETRIS // BLOCOS</h3>
                    <p>
                      Complete linhas horizontais para pontuar e subir de nível. Use a sombra-guia
                      amarela para mirar quedas instantâneas!
                    </p>
                    <button type="button" className="btn-brutal primary" onClick={startGame}>
                      ▶ INICIAR PARTIDA
                    </button>
                  </>
                )}
                {phase === 'paused' && (
                  <>
                    <h3>PAUSADO</h3>
                    <p>
                      Nível {level} &bull; {score} pts
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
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
                      <button type="button" className="btn-brutal" onClick={startGame}>
                        ↻ REINICIAR
                      </button>
                    </div>
                  </>
                )}
                {phase === 'gameover' && (
                  <>
                    <h3>TORRE BLOQUEADA</h3>
                    <p>
                      Pontuação: <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong> (
                      {lines} linhas)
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
                    <button type="button" className="btn-brutal primary" onClick={startGame}>
                      ↻ JOGAR NOVAMENTE
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            background: 'var(--bg-void)',
            border: '2px solid var(--line-strong)',
            padding: '0.7rem',
            minWidth: '100px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.68rem',
              color: 'var(--yellow)',
              marginBottom: '0.5rem',
            }}
          >
            PRÓXIMA
          </div>
          <div
            style={{
              display: 'inline-grid',
              gridTemplateColumns: `repeat(${nextPiece.shape[0].length}, 18px)`,
              gap: '2px',
            }}
          >
            {nextPiece.shape.flatMap((row, rIdx) =>
              row.map((val, cIdx) => (
                <div
                  key={`${rIdx}-${cIdx}`}
                  style={{
                    width: 18,
                    height: 18,
                    background: val ? nextPiece.color : 'transparent',
                  }}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <div className="touch-controls">
        <div className="touch-row">
          <button type="button" className="touch-btn" onClick={() => moveHorizontal(-1)}>
            ◀
          </button>
          <button type="button" className="touch-btn" onClick={rotateActive}>
            ⟳ GIRAR
          </button>
          <button type="button" className="touch-btn" onClick={stepDown}>
            ▼
          </button>
          <button type="button" className="touch-btn" onClick={() => moveHorizontal(1)}>
            ▶
          </button>
        </div>
        <div className="touch-row">
          <button type="button" className="touch-btn wide" onClick={hardDrop}>
            ⚡ QUEDA RÁPIDA
          </button>
        </div>
      </div>
    </div>
  );
};
