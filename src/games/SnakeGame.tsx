import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'gameover' | 'won';
type Point = { x: number; y: number };

const GRID = 20;
const CELL = 20;
const SIZE = GRID * CELL; // 400x400

export const SnakeGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const snakeRef = useRef<Point[]>([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const queueRef = useRef<Point[]>([]);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const bonusRef = useRef<{ pos: Point; ttl: number } | null>(null);
  const scoreRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const spawnFood = useCallback((body: Point[]): Point => {
    const free: Point[] = [];
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        if (!body.some((s) => s.x === x && s.y === y)) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) return { x: 0, y: 0 };
    return free[Math.floor(Math.random() * free.length)];
  }, []);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(SIZE, i * CELL);
      ctx.stroke();
    }

    const fd = foodRef.current;
    ctx.fillStyle = '#E62429';
    ctx.fillRect(fd.x * CELL + 3, fd.y * CELL + 3, CELL - 6, CELL - 6);
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(fd.x * CELL + 7, fd.y * CELL + 7, CELL - 14, CELL - 14);

    if (bonusRef.current) {
      const b = bonusRef.current.pos;
      ctx.fillStyle = '#FFD000';
      ctx.fillRect(b.x * CELL + 2, b.y * CELL + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = '#F3EFE6';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x * CELL + 2, b.y * CELL + 2, CELL - 4, CELL - 4);
    }

    snakeRef.current.forEach((seg, idx) => {
      const isHead = idx === 0;
      ctx.fillStyle = isHead ? '#FFD000' : idx % 2 === 0 ? '#E62429' : '#b8191e';
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
      if (isHead) {
        ctx.fillStyle = '#070709';
        ctx.fillRect(seg.x * CELL + 5, seg.y * CELL + 5, 4, 4);
        ctx.fillRect(seg.x * CELL + 11, seg.y * CELL + 5, 4, 4);
      }
    });
  }, []);

  const resetAndStart = useCallback(() => {
    sfx.click();
    const initial = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    snakeRef.current = initial;
    dirRef.current = { x: 1, y: 0 };
    queueRef.current = [];
    foodRef.current = spawnFood(initial);
    bonusRef.current = null;
    scoreRef.current = 0;
    setScore(0);
    setIsNewRecord(false);
    setPhase('playing');
    drawBoard();
    window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 15);
  }, [spawnFood, drawBoard]);

  const enqueueDirection = useCallback((nx: number, ny: number) => {
    const lastPlanned =
      queueRef.current.length > 0
        ? queueRef.current[queueRef.current.length - 1]
        : dirRef.current;
    if (lastPlanned.x === -nx && lastPlanned.y === -ny) return;
    if (lastPlanned.x === nx && lastPlanned.y === ny) return;
    if (queueRef.current.length < 2) {
      queueRef.current.push({ x: nx, y: ny });
    }
  }, []);

  useLayoutEffect(() => {
    if (phase === 'playing') {
      zoneRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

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
    drawBoard();
  }, [drawBoard]);

  useEffect(() => {
    if (phase !== 'playing') return;

    const speedMs = Math.max(72, 145 - Math.floor(scoreRef.current / 50) * 5);
    const interval = window.setInterval(() => {
      if (queueRef.current.length > 0) {
        dirRef.current = queueRef.current.shift()!;
      }

      const head = snakeRef.current[0];
      const next: Point = {
        x: head.x + dirRef.current.x,
        y: head.y + dirRef.current.y,
      };

      if (next.x < 0 || next.x >= GRID || next.y < 0 || next.y >= GRID) {
        sfx.gameOver();
        if (onReportScore(scoreRef.current)) setIsNewRecord(true);
        setPhase('gameover');
        return;
      }

      const ateFood = next.x === foodRef.current.x && next.y === foodRef.current.y;
      const ateBonus =
        bonusRef.current !== null &&
        next.x === bonusRef.current.pos.x &&
        next.y === bonusRef.current.pos.y;

      const bodyToCheck =
        ateFood || ateBonus ? snakeRef.current : snakeRef.current.slice(0, -1);
      if (bodyToCheck.some((s) => s.x === next.x && s.y === next.y)) {
        sfx.gameOver();
        if (onReportScore(scoreRef.current)) setIsNewRecord(true);
        setPhase('gameover');
        return;
      }

      const nextSnake = [next, ...snakeRef.current];
      if (!ateFood && !ateBonus) {
        nextSnake.pop();
      }

      if (bonusRef.current) {
        bonusRef.current.ttl -= 1;
        if (bonusRef.current.ttl <= 0) bonusRef.current = null;
      }

      if (ateFood) {
        sfx.score();
        scoreRef.current += 10;
        setScore(scoreRef.current);
        if (onReportScore(scoreRef.current)) setIsNewRecord(true);
        if (nextSnake.length >= GRID * GRID) {
          sfx.win();
          setPhase('won');
          return;
        }
        foodRef.current = spawnFood(nextSnake);
        if (!bonusRef.current && scoreRef.current % 50 === 0) {
          bonusRef.current = { pos: spawnFood([...nextSnake, foodRef.current]), ttl: 36 };
        }
      } else if (ateBonus) {
        sfx.win();
        scoreRef.current += 30;
        setScore(scoreRef.current);
        if (onReportScore(scoreRef.current)) setIsNewRecord(true);
        bonusRef.current = null;
      }

      snakeRef.current = nextSnake;
      drawBoard();
    }, speedMs);

    return () => clearInterval(interval);
  }, [phase, score, drawBoard, spawnFood, onReportScore]);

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
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') enqueueDirection(0, -1);
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') enqueueDirection(0, 1);
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') enqueueDirection(-1, 0);
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') enqueueDirection(1, 0);
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '0.7rem',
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
          <button
            type="button"
            className="btn-brutal small"
            onClick={() => {
              sfx.click();
              setPhase('paused');
            }}
          >
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={resetAndStart}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div className="stage-frame-box" style={{ maxWidth: SIZE }}>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className="game-canvas"
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current || phase !== 'playing') return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartRef.current.x;
            const dy = t.clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
            if (Math.abs(dx) > Math.abs(dy)) {
              enqueueDirection(dx > 0 ? 1 : -1, 0);
            } else {
              enqueueDirection(0, dy > 0 ? 1 : -1);
            }
          }}
        />

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>SNAKE // COBRA</h3>
                  <p>
                    Colete cápsulas vermelhas (+10) e orbes amarelos temporários (+30). Não bata nas
                    paredes nem no próprio corpo!
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={resetAndStart}>
                    ▶ INICIAR PARTIDA
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>JOGO PAUSADO</h3>
                  <p>Pontuação atual: {score} pts</p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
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
                    <button type="button" className="btn-brutal" onClick={resetAndStart}>
                      ↻ REINICIAR
                    </button>
                  </div>
                </>
              )}

              {(phase === 'gameover' || phase === 'won') && (
                <>
                  <h3>{phase === 'won' ? 'GRADE COMPLETA!' : 'FIM DE LINHA'}</h3>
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
                        ★ NOVO RECORDE REGISTRADO!
                      </span>
                    )}
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={resetAndStart}>
                    ↻ JOGAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="touch-controls" aria-label="Controles direcionais para toque">
        <div className="touch-row">
          <button
            type="button"
            className="touch-btn"
            onClick={() => enqueueDirection(0, -1)}
            aria-label="Cima"
          >
            ▲
          </button>
        </div>
        <div className="touch-row">
          <button
            type="button"
            className="touch-btn"
            onClick={() => enqueueDirection(-1, 0)}
            aria-label="Esquerda"
          >
            ◀
          </button>
          <button
            type="button"
            className="touch-btn"
            onClick={() => enqueueDirection(0, 1)}
            aria-label="Baixo"
          >
            ▼
          </button>
          <button
            type="button"
            className="touch-btn"
            onClick={() => enqueueDirection(1, 0)}
            aria-label="Direita"
          >
            ▶
          </button>
        </div>
      </div>
    </div>
  );
};
