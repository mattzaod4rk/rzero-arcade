import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'gameover';

const W = 420;
const H = 460;
const DRONE_X = 96;
const DRONE_R = 13;

interface Pillar {
  x: number;
  gapY: number;
  gapH: number;
  passed: boolean;
}

export const FlappyGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const stateRef = useRef({
    y: H / 2,
    vy: 0,
    pillars: [] as Pillar[],
    frame: 0,
    score: 0,
  });

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    // Fictional desert night sky
    ctx.fillStyle = '#07070A';
    ctx.fillRect(0, 0, W, H);

    // Twin suns in background
    ctx.fillStyle = 'rgba(230, 36, 41, 0.25)';
    ctx.beginPath();
    ctx.arc(W * 0.72, 105, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 208, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(W * 0.84, 78, 16, 0, Math.PI * 2);
    ctx.fill();

    // Distant dunes silhouette
    ctx.fillStyle = '#140c10';
    ctx.beginPath();
    ctx.moveTo(0, H - 55);
    ctx.quadraticCurveTo(W * 0.35, H - 95, W * 0.7, H - 60);
    ctx.quadraticCurveTo(W * 0.88, H - 45, W, H - 72);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Monolith obstacle pillars
    s.pillars.forEach((p) => {
      const topH = p.gapY - p.gapH / 2;
      const botY = p.gapY + p.gapH / 2;
      const pw = 52;

      ctx.fillStyle = '#E62429';
      ctx.fillRect(p.x, 0, pw, topH);
      ctx.fillRect(p.x, botY, pw, H - 24 - botY);

      // Phosphor yellow gate lips
      ctx.fillStyle = '#FFD000';
      ctx.fillRect(p.x - 3, topH - 10, pw + 6, 10);
      ctx.fillRect(p.x - 3, botY, pw + 6, 10);
    });

    // Desert floor strip
    ctx.fillStyle = '#1b1215';
    ctx.fillRect(0, H - 24, W, 24);
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(0, H - 24, W, 3);

    // Player Desert Glider Drone
    ctx.save();
    ctx.translate(DRONE_X, s.y);
    const tilt = Math.max(-0.45, Math.min(0.65, s.vy * 0.06));
    ctx.rotate(tilt);

    // Wing + chassis
    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E62429';
    ctx.fillRect(-6, -4, 12, 8);
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(4, -2, 6, 4);
    ctx.restore();
  }, []);

  const startRun = useCallback(() => {
    sfx.click();
    stateRef.current = {
      y: H * 0.44,
      vy: -5.8,
      pillars: [
        { x: W + 40, gapY: 210, gapH: 136, passed: false },
        { x: W + 260, gapY: 170, gapH: 136, passed: false },
      ],
      frame: 0,
      score: 0,
    };
    setScore(0);
    setIsNewRecord(false);
    setPhase('playing');
    drawScene();
  }, [drawScene]);

  const impulse = useCallback(() => {
    if (phase === 'playing') {
      stateRef.current.vy = -6.3;
      sfx.flap();
    }
  }, [phase]);

  useEffect(() => {
    drawScene();
  }, [drawScene]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;

    const tick = () => {
      const s = stateRef.current;
      s.frame += 1;
      s.vy += 0.33;
      s.y += s.vy;

      const speed = Math.min(4.3, 2.7 + s.score * 0.04);

      // Spawn new pillars
      const last = s.pillars[s.pillars.length - 1];
      if (!last || last.x < W - 210) {
        const gapH = Math.max(112, 136 - Math.floor(s.score / 8) * 3);
        const minGapY = 85 + gapH / 2;
        const maxGapY = H - 65 - gapH / 2;
        const gapY = minGapY + Math.random() * (maxGapY - minGapY);
        s.pillars.push({ x: W + 20, gapY, gapH, passed: false });
      }

      // Move pillars & check collisions
      for (const p of s.pillars) {
        p.x -= speed;
        if (!p.passed && p.x + 52 < DRONE_X) {
          p.passed = true;
          s.score += 1;
          setScore(s.score);
          if (onReportScore(s.score)) setIsNewRecord(true);
          sfx.score();
        }

        const withinX = DRONE_X + DRONE_R - 2 > p.x && DRONE_X - DRONE_R + 2 < p.x + 52;
        if (withinX) {
          const topH = p.gapY - p.gapH / 2;
          const botY = p.gapY + p.gapH / 2;
          if (s.y - DRONE_R + 3 < topH || s.y + DRONE_R - 3 > botY) {
            sfx.explosion();
            setIsNewRecord(onReportScore(s.score));
            setPhase('gameover');
            drawScene();
            return;
          }
        }
      }

      s.pillars = s.pillars.filter((p) => p.x > -80);

      // Ceiling / Floor collision
      if (s.y + DRONE_R >= H - 24 || s.y - DRONE_R <= 0) {
        sfx.explosion();
        setIsNewRecord(onReportScore(s.score));
        setPhase('gameover');
        drawScene();
        return;
      }

      drawScene();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, drawScene, onReportScore]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ([' ', 'ArrowUp', 'w', 'W'].includes(e.key) && phase === 'playing') {
        e.preventDefault();
        impulse();
      } else if (e.key === 'p' || e.key === 'P') {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, impulse]);

  const medal =
    score >= 25
      ? 'PENSAMENTO OTIMIZADO (PLATINA)'
      : score >= 15
      ? 'MEDALHA DE OURO'
      : score >= 7
      ? 'MEDALHA DE PRATA'
      : score >= 3
      ? 'MEDALHA DE BRONZE'
      : 'PILOTO INICIANTE';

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
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={startRun}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div className="stage-frame-box">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          onPointerDown={() => {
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
                    Atravesse os monolitos vermelhos do Deserto Ficcional. Toque na tela ou aperte
                    Espaço/↑ para manter o planador no ar!
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={startRun}>
                    ▶ INICIAR VOO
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
                      onClick={() => setPhase('playing')}
                    >
                      ▶ CONTINUAR
                    </button>
                    <button type="button" className="btn-brutal" onClick={startRun}>
                      ↻ REINICIAR
                    </button>
                  </div>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>IMPACTO NO MONOLITO</h3>
                  <p>
                    Portais: <strong style={{ color: 'var(--yellow)' }}>{score}</strong> &bull;{' '}
                    {medal}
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
                  <button type="button" className="btn-brutal primary" onClick={startRun}>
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
      </div>
    </div>
  );
};
