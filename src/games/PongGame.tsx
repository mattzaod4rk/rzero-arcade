import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'ended';
type Mode = '1p' | '2p';

const W = 580;
const H = 360;
const PADDLE_H = 74;
const PADDLE_W = 11;
const WIN_SCORE = 7;

export const PongGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [mode, setMode] = useState<Mode>('1p');
  const [scores, setScores] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [winnerLabel, setWinnerLabel] = useState<string>('');
  const [finalPts, setFinalPts] = useState<number>(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef({
    p1Y: H / 2 - PADDLE_H / 2,
    p2Y: H / 2 - PADDLE_H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 5,
    vy: 3,
    p1Score: 0,
    p2Score: 0,
    maxRally: 0,
    rally: 0,
  });

  const resetBall = (dir: 1 | -1) => {
    const s = stateRef.current;
    s.bx = W / 2;
    s.by = H / 2;
    const angle = (Math.random() * 0.7 - 0.35);
    const speed = 5.4;
    s.vx = dir * speed * Math.cos(angle);
    s.vy = speed * Math.sin(angle);
    s.rally = 0;
  };

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, W, H);

    // Center net
    ctx.strokeStyle = 'rgba(255, 208, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // P1 Paddle (Red)
    ctx.fillStyle = '#E62429';
    ctx.fillRect(18, s.p1Y, PADDLE_W, PADDLE_H);

    // P2 / CPU Paddle (Yellow)
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(W - 18 - PADDLE_W, s.p2Y, PADDLE_W, PADDLE_H);

    // Ball
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(s.bx - 6, s.by - 6, 12, 12);
  }, []);

  const startMatch = useCallback(
    (selectedMode: Mode = mode) => {
      sfx.click();
      setMode(selectedMode);
      stateRef.current = {
        p1Y: H / 2 - PADDLE_H / 2,
        p2Y: H / 2 - PADDLE_H / 2,
        bx: W / 2,
        by: H / 2,
        vx: 5.4,
        vy: 2.6,
        p1Score: 0,
        p2Score: 0,
        maxRally: 0,
        rally: 0,
      };
      setScores({ p1: 0, p2: 0 });
      setIsNewRecord(false);
      setPhase('playing');
      drawFrame();
    },
    [mode, drawFrame]
  );

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;

    const tick = () => {
      const s = stateRef.current;
      const k = keysRef.current;
      const speed = 6.4;

      // P1 controls: W/S (and Arrows if 1P mode)
      if (k['w'] || k['W'] || (mode === '1p' && k['ArrowUp'])) s.p1Y -= speed;
      if (k['s'] || k['S'] || (mode === '1p' && k['ArrowDown'])) s.p1Y += speed;
      s.p1Y = Math.max(0, Math.min(H - PADDLE_H, s.p1Y));

      if (mode === '2p') {
        if (k['ArrowUp']) s.p2Y -= speed;
        if (k['ArrowDown']) s.p2Y += speed;
      } else {
        // Smart responsive CPU with human reaction cap
        const target = s.by - PADDLE_H / 2;
        const diff = target - s.p2Y;
        const cpuMax = 4.65;
        if (Math.abs(diff) > 6) {
          s.p2Y += Math.sign(diff) * Math.min(cpuMax, Math.abs(diff) * 0.14);
        }
      }
      s.p2Y = Math.max(0, Math.min(H - PADDLE_H, s.p2Y));

      // Move ball
      s.bx += s.vx;
      s.by += s.vy;

      // Top/bottom bounce
      if (s.by <= 6) {
        s.by = 6;
        s.vy = Math.abs(s.vy);
        sfx.wall();
      } else if (s.by >= H - 6) {
        s.by = H - 6;
        s.vy = -Math.abs(s.vy);
        sfx.wall();
      }

      // Left paddle collision
      if (
        s.vx < 0 &&
        s.bx - 6 <= 18 + PADDLE_W &&
        s.bx + 6 >= 18 &&
        s.by + 6 >= s.p1Y &&
        s.by - 6 <= s.p1Y + PADDLE_H
      ) {
        const rel = (s.by - (s.p1Y + PADDLE_H / 2)) / (PADDLE_H / 2);
        const curSpeed = Math.min(10.5, Math.hypot(s.vx, s.vy) + 0.32);
        const bounceAng = rel * 0.95;
        s.vx = Math.abs(curSpeed * Math.cos(bounceAng));
        s.vy = curSpeed * Math.sin(bounceAng);
        s.rally += 1;
        s.maxRally = Math.max(s.maxRally, s.rally);
        sfx.paddle();
      }

      // Right paddle collision
      if (
        s.vx > 0 &&
        s.bx + 6 >= W - 18 - PADDLE_W &&
        s.bx - 6 <= W - 18 &&
        s.by + 6 >= s.p2Y &&
        s.by - 6 <= s.p2Y + PADDLE_H
      ) {
        const rel = (s.by - (s.p2Y + PADDLE_H / 2)) / (PADDLE_H / 2);
        const curSpeed = Math.min(10.5, Math.hypot(s.vx, s.vy) + 0.32);
        const bounceAng = rel * 0.95;
        s.vx = -Math.abs(curSpeed * Math.cos(bounceAng));
        s.vy = curSpeed * Math.sin(bounceAng);
        s.rally += 1;
        s.maxRally = Math.max(s.maxRally, s.rally);
        sfx.paddle();
      }

      // Scoring
      if (s.bx < 0 || s.bx > W) {
        if (s.bx > W) {
          s.p1Score += 1;
          sfx.score();
          resetBall(-1);
        } else {
          s.p2Score += 1;
          if (mode === '2p') sfx.score();
          else sfx.wall();
          resetBall(1);
        }
        setScores({ p1: s.p1Score, p2: s.p2Score });

        if (s.p1Score >= WIN_SCORE || s.p2Score >= WIN_SCORE) {
          const p1Won = s.p1Score >= WIN_SCORE;
          if (mode === '1p') {
            if (p1Won) sfx.win();
            else sfx.gameOver();
            const computed = s.p1Score * 100 + s.maxRally * 15 + (p1Won ? 400 : 0);
            setFinalPts(computed);
            setIsNewRecord(onReportScore(computed));
            setWinnerLabel(p1Won ? 'VITÓRIA DO JOGADOR 1!' : 'VITÓRIA DA CPU!');
          } else {
            sfx.win();
            const computed = Math.max(s.p1Score, s.p2Score) * 100 + s.maxRally * 20;
            setFinalPts(computed);
            setIsNewRecord(onReportScore(computed));
            setWinnerLabel(p1Won ? 'JOGADOR 1 VENCEU (VERMELHO)!' : 'JOGADOR 2 VENCEU (AMARELO)!');
          }
          setPhase('ended');
          drawFrame();
          return;
        }
      }

      drawFrame();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, mode, drawFrame, onReportScore]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', ' '].includes(e.key) && phase === 'playing') {
        e.preventDefault();
      }
      if (e.key === 'p' || e.key === 'P') {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
        return;
      }
      keysRef.current[e.key] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    if (mode === '1p' || x < W / 2) {
      stateRef.current.p1Y = Math.max(0, Math.min(H - PADDLE_H, y - PADDLE_H / 2));
    } else {
      stateRef.current.p2Y = Math.max(0, Math.min(H - PADDLE_H, y - PADDLE_H / 2));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          gap: '0.65rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div className="hud-box">
          J1 (VERMELHO) <strong>{scores.p1}</strong>
        </div>
        <div className="hud-box">
          {mode === '1p' ? 'CPU' : 'J2 (AMARELO)'} <strong>{scores.p2}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, finalPts)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={() => startMatch(mode)}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          className={`filter-chip ${mode === '1p' ? 'active' : ''}`}
          onClick={() => startMatch('1p')}
        >
          1 JOGADOR (VS CPU)
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === '2p' ? 'active' : ''}`}
          onClick={() => startMatch('2p')}
        >
          2 JOGADORES (LOCAL)
        </button>
      </div>

      <div style={{ position: 'relative', width: '100%', maxWidth: W }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          style={{ width: '100%' }}
          onPointerDown={handleCanvasPointer}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handleCanvasPointer(e);
          }}
        />

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>PONG // REBATE</h3>
                  <p>
                    Primeiro a marcar <strong>7 pontos</strong> vence. Escolha jogar solo contra o
                    computador ou multiplayer local com 2 pessoas no mesmo dispositivo!
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary"
                      onClick={() => startMatch('1p')}
                    >
                      ▶ 1 JOGADOR (VS CPU)
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => startMatch('2p')}
                    >
                      ⚡ 2 JOGADORES (LOCAL)
                    </button>
                  </div>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PARTIDA PAUSADA</h3>
                  <p>
                    Placar: {scores.p1} × {scores.p2} ({mode.toUpperCase()})
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => setPhase('playing')}
                    >
                      ▶ CONTINUAR
                    </button>
                    <button type="button" className="btn-brutal" onClick={() => startMatch(mode)}>
                      ↻ REINICIAR
                    </button>
                  </div>
                </>
              )}

              {phase === 'ended' && (
                <>
                  <h3>{winnerLabel}</h3>
                  <p>
                    Placar: {scores.p1} × {scores.p2} &bull; Pontuação:{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{finalPts} pts</strong>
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
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary"
                      onClick={() => startMatch('1p')}
                    >
                      ↻ JOGAR 1P
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => startMatch('2p')}
                    >
                      ↻ JOGAR 2P LOCAL
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Auxiliary Touch Paddle Buttons */}
      <div className="touch-controls">
        <div className="touch-row" style={{ gap: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--red)' }}>
              J1
            </span>
            <button
              type="button"
              className="touch-btn"
              onClick={() => {
                stateRef.current.p1Y = Math.max(0, stateRef.current.p1Y - 34);
                drawFrame();
              }}
            >
              ▲
            </button>
            <button
              type="button"
              className="touch-btn"
              onClick={() => {
                stateRef.current.p1Y = Math.min(H - PADDLE_H, stateRef.current.p1Y + 34);
                drawFrame();
              }}
            >
              ▼
            </button>
          </div>

          {mode === '2p' && (
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.7rem',
                  color: 'var(--yellow)',
                }}
              >
                J2
              </span>
              <button
                type="button"
                className="touch-btn"
                onClick={() => {
                  stateRef.current.p2Y = Math.max(0, stateRef.current.p2Y - 34);
                  drawFrame();
                }}
              >
                ▲
              </button>
              <button
                type="button"
                className="touch-btn"
                onClick={() => {
                  stateRef.current.p2Y = Math.min(H - PADDLE_H, stateRef.current.p2Y + 34);
                  drawFrame();
                }}
              >
                ▼
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
