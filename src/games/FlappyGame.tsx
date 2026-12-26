import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'gameover';
type SpeedTier = 'relaxado' | 'normal' | 'desafiador';

const W = 420;
const H = 460;
const DRONE_X = 94;
const DRONE_R = 12;

interface TierConfig {
  label: string;
  baseSpeed: number;
  maxSpeed: number;
  speedStep: number;
  gravity: number;
  flapImpulse: number;
  gapStart: number;
  gapMin: number;
  pillarSpacing: number;
}

const TIERS: Record<SpeedTier, TierConfig> = {
  relaxado: {
    label: 'RELAXADO (PADRÃO)',
    baseSpeed: 1.65,
    maxSpeed: 2.15,
    speedStep: 0.015,
    gravity: 0.155,
    flapImpulse: -4.15,
    gapStart: 172,
    gapMin: 156,
    pillarSpacing: 265,
  },
  normal: {
    label: 'NORMAL',
    baseSpeed: 2.15,
    maxSpeed: 2.8,
    speedStep: 0.022,
    gravity: 0.21,
    flapImpulse: -4.85,
    gapStart: 152,
    gapMin: 136,
    pillarSpacing: 238,
  },
  desafiador: {
    label: 'DESAFIADOR',
    baseSpeed: 2.65,
    maxSpeed: 3.45,
    speedStep: 0.03,
    gravity: 0.27,
    flapImpulse: -5.5,
    gapStart: 136,
    gapMin: 120,
    pillarSpacing: 215,
  },
};

interface Pillar {
  x: number;
  gapY: number;
  gapH: number;
  passed: boolean;
}

export const FlappyGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [tier, setTier] = useState<SpeedTier>('relaxado');
  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const stateRef = useRef({
    y: H * 0.45,
    vy: 0,
    pillars: [] as Pillar[],
    score: 0,
  });

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#07070A';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(230, 36, 41, 0.24)';
    ctx.beginPath();
    ctx.arc(W * 0.72, 105, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 208, 0, 0.26)';
    ctx.beginPath();
    ctx.arc(W * 0.84, 78, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140c10';
    ctx.beginPath();
    ctx.moveTo(0, H - 55);
    ctx.quadraticCurveTo(W * 0.35, H - 95, W * 0.7, H - 60);
    ctx.quadraticCurveTo(W * 0.88, H - 45, W, H - 72);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    s.pillars.forEach((p) => {
      const topH = p.gapY - p.gapH / 2;
      const botY = p.gapY + p.gapH / 2;
      const pw = 50;

      ctx.fillStyle = '#E62429';
      ctx.fillRect(p.x, 0, pw, topH);
      ctx.fillRect(p.x, botY, pw, H - 24 - botY);

      ctx.fillStyle = '#FFD000';
      ctx.fillRect(p.x - 3, topH - 10, pw + 6, 10);
      ctx.fillRect(p.x - 3, botY, pw + 6, 10);
    });

    ctx.fillStyle = '#1b1215';
    ctx.fillRect(0, H - 24, W, 24);
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(0, H - 24, W, 3);

    ctx.save();
    ctx.translate(DRONE_X, s.y);
    const tilt = Math.max(-0.4, Math.min(0.55, s.vy * 0.065));
    ctx.rotate(tilt);

    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-13, -11);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-13, 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E62429';
    ctx.fillRect(-6, -4, 12, 8);
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(4, -2, 6, 4);
    ctx.restore();
  }, []);

  const startRun = useCallback(
    (selectedTier: SpeedTier = tier) => {
      sfx.click();
      setTier(selectedTier);
      const cfg = TIERS[selectedTier];
      stateRef.current = {
        y: H * 0.45,
        vy: cfg.flapImpulse * 0.75,
        pillars: [
          { x: W + 90, gapY: 215, gapH: cfg.gapStart, passed: false },
          { x: W + 90 + cfg.pillarSpacing, gapY: 185, gapH: cfg.gapStart, passed: false },
        ],
        score: 0,
      };
      setScore(0);
      setIsNewRecord(false);
      setPhase('playing');
      drawScene();
      window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 15);
    },
    [tier, drawScene]
  );

  const impulse = useCallback(() => {
    if (phase === 'playing') {
      stateRef.current.vy = TIERS[tier].flapImpulse;
      sfx.flap();
    }
  }, [phase, tier]);

  useLayoutEffect(() => {
    if (phase === 'playing') {
      zoneRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  useEffect(() => {
    drawScene();
  }, [drawScene]);

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    const onNativeKeyDown = (e: KeyboardEvent) => {
      if (!el.contains(document.activeElement)) return;
      if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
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
    let raf = 0;
    const cfg = TIERS[tier];

    const tick = () => {
      const s = stateRef.current;
      s.vy = Math.min(6.2, s.vy + cfg.gravity);
      s.y += s.vy;

      const speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + s.score * cfg.speedStep);

      const last = s.pillars[s.pillars.length - 1];
      if (!last || last.x < W - cfg.pillarSpacing) {
        const gapH = Math.max(cfg.gapMin, cfg.gapStart - Math.floor(s.score / 10) * 3);
        const minGapY = 76 + gapH / 2;
        const maxGapY = H - 60 - gapH / 2;
        const gapY = minGapY + Math.random() * (maxGapY - minGapY);
        s.pillars.push({ x: W + 24, gapY, gapH, passed: false });
      }

      for (const p of s.pillars) {
        p.x -= speed;
        if (!p.passed && p.x + 50 < DRONE_X) {
          p.passed = true;
          s.score += 1;
          setScore(s.score);
          if (onReportScore(s.score)) setIsNewRecord(true);
          sfx.score();
        }

        const withinX = DRONE_X + DRONE_R - 3 > p.x && DRONE_X - DRONE_R + 3 < p.x + 50;
        if (withinX) {
          const topH = p.gapY - p.gapH / 2;
          const botY = p.gapY + p.gapH / 2;
          if (s.y - DRONE_R + 3 < topH || s.y + DRONE_R - 3 > botY) {
            sfx.explosion();
            if (onReportScore(s.score)) setIsNewRecord(true);
            setPhase('gameover');
            drawScene();
            return;
          }
        }
      }

      s.pillars = s.pillars.filter((p) => p.x > -80);

      if (s.y + DRONE_R >= H - 24 || s.y - DRONE_R <= 0) {
        sfx.explosion();
        if (onReportScore(s.score)) setIsNewRecord(true);
        setPhase('gameover');
        drawScene();
        return;
      }

      drawScene();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, tier, drawScene, onReportScore]);

  return (
    <div
      ref={zoneRef}
      tabIndex={0}
      className="focus-game-zone"
      onKeyDown={(e) => {
        if ([' ', 'ArrowUp', 'w', 'W'].includes(e.key)) {
          e.preventDefault();
          if (phase === 'playing') impulse();
          else if (phase === 'start' || phase === 'gameover') startRun(tier);
        } else if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          if (phase === 'playing') setPhase('paused');
          else if (phase === 'paused') setPhase('playing');
        }
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.65rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          PORTAIS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, score)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        <button type="button" className="btn-brutal small" onClick={() => startRun(tier)}>
          ↻ REINICIAR
        </button>
      </div>

      {/* 3 Speed / Difficulty options with RELAXADO default */}
      <div
        style={{
          display: 'flex',
          gap: '0.4rem',
          marginBottom: '0.7rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {(['relaxado', 'normal', 'desafiador'] as SpeedTier[]).map((t) => (
          <button
            key={t}
            type="button"
            className={`filter-chip ${tier === t ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setTier(t);
              if (phase === 'playing') startRun(t);
            }}
          >
            {TIERS[t].label}
          </button>
        ))}
      </div>

      <div className="stage-frame-box" style={{ maxWidth: W }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          onPointerDown={() => {
            zoneRef.current?.focus({ preventScroll: true });
            if (phase === 'playing') impulse();
          }}
        />

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>FLAPPY // DESERTO</h3>
                  <p>
                    Modo padrão <strong>RELAXADO</strong> com gravidade suave, aberturas amplas e
                    velocidade confortável. Toque no quadro ou pressione Espaço/↑ para subir!
                  </p>
                  <button
                    type="button"
                    className="btn-brutal primary"
                    onClick={() => startRun(tier)}
                  >
                    ▶ INICIAR VOO ({tier.toUpperCase()})
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>VOO PAUSADO</h3>
                  <p>Portais atravessados: {score}</p>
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
                    <button type="button" className="btn-brutal" onClick={() => startRun(tier)}>
                      ↻ REINICIAR
                    </button>
                  </div>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>FIM DO VOO</h3>
                  <p>
                    Portais atravessados:{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{score}</strong> ({TIERS[tier].label})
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
                    onClick={() => startRun(tier)}
                  >
                    ↻ VOAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="touch-controls">
        <button type="button" className="touch-btn wide" onPointerDown={impulse}>
          ⚡ IMPULSO
        </button>
        <p style={{ fontSize: '0.76rem', color: 'var(--ash)', textAlign: 'center', marginTop: '0.2rem' }}>
          Instruções: clique/toque ou use Espaço / Seta ↑ / W para dar pequenos impulsos. Use P para
          pausar.
        </p>
      </div>
    </div>
  );
};
