import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'playing' | 'paused' | 'gameover';

const W = 440;
const H = 480;

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  enemy?: boolean;
}

interface Enemy {
  x: number;
  y: number;
  hp: number;
  kind: 'scout' | 'zigzag' | 'heavy';
  phaseOffset: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface PowerUp {
  x: number;
  y: number;
  kind: 'spread' | 'shield';
}

export const SpaceShooterGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [autoFire, setAutoFire] = useState(true);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const keysRef = useRef<Record<string, boolean>>({});
  const touchLeftRef = useRef(false);
  const touchRightRef = useRef(false);

  const stateRef = useRef({
    px: W / 2,
    lives: 3,
    score: 0,
    wave: 1,
    spreadTimer: 0,
    invuln: 0,
    fireCooldown: 0,
    spawnTimer: 0,
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    particles: [] as Particle[],
    powerups: [] as PowerUp[],
    stars: Array.from({ length: 38 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 0.8 + Math.random() * 2.2,
    })),
  });

  const drawWorld = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#060609';
    ctx.fillRect(0, 0, W, H);

    // Stars
    s.stars.forEach((st) => {
      ctx.fillStyle = st.s > 2 ? '#FFD000' : 'rgba(243,239,230,0.45)';
      ctx.fillRect(st.x, st.y, st.s > 2 ? 2 : 1.5, st.s > 2 ? 2 : 1.5);
    });

    // Powerups
    s.powerups.forEach((pw) => {
      ctx.fillStyle = pw.kind === 'spread' ? '#FFD000' : '#F3EFE6';
      ctx.fillRect(pw.x - 9, pw.y - 9, 18, 18);
      ctx.fillStyle = '#070709';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pw.kind === 'spread' ? '3X' : '+1', pw.x, pw.y + 4);
    });

    // Enemies
    s.enemies.forEach((en) => {
      ctx.save();
      ctx.translate(en.x, en.y);
      if (en.kind === 'heavy') {
        ctx.fillStyle = '#E62429';
        ctx.fillRect(-18, -14, 36, 24);
        ctx.fillStyle = '#FFD000';
        ctx.fillRect(-10, -6, 20, 10);
      } else if (en.kind === 'zigzag') {
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(-14, -12);
        ctx.lineTo(14, -12);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff2e34';
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(-12, -10);
        ctx.lineTo(0, -4);
        ctx.lineTo(12, -10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    // Bullets
    s.bullets.forEach((b) => {
      ctx.fillStyle = b.enemy ? '#E62429' : '#FFD000';
      ctx.fillRect(b.x - 2, b.y - 6, 4, 11);
    });

    // Particles
    s.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 3, 3);
    });

    // Player Starfighter
    if (s.invuln % 6 < 4) {
      ctx.save();
      ctx.translate(s.px, H - 42);
      ctx.fillStyle = '#E62429';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(-18, 14);
      ctx.lineTo(-5, 9);
      ctx.lineTo(5, 9);
      ctx.lineTo(18, 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFD000';
      ctx.fillRect(-4, -6, 8, 12);
      ctx.fillStyle = '#F3EFE6';
      ctx.fillRect(-2, 11, 4, 6);
      ctx.restore();
    }
  }, []);

  const startMission = useCallback(() => {
    sfx.click();
    stateRef.current = {
      ...stateRef.current,
      px: W / 2,
      lives: 3,
      score: 0,
      wave: 1,
      spreadTimer: 0,
      invuln: 0,
      fireCooldown: 0,
      spawnTimer: 15,
      bullets: [],
      enemies: [],
      particles: [],
      powerups: [],
    };
    setScore(0);
    setLives(3);
    setWave(1);
    setIsNewRecord(false);
    setPhase('playing');
    drawWorld();
  }, [drawWorld]);

  const fireShot = useCallback(() => {
    const s = stateRef.current;
    if (s.fireCooldown > 0) return;
    s.fireCooldown = 11;
    sfx.laser();
    const py = H - 58;
    if (s.spreadTimer > 0) {
      s.bullets.push({ x: s.px, y: py, vx: 0, vy: -8.5 });
      s.bullets.push({ x: s.px - 8, y: py + 4, vx: -1.8, vy: -8.2 });
      s.bullets.push({ x: s.px + 8, y: py + 4, vx: 1.8, vy: -8.2 });
    } else {
      s.bullets.push({ x: s.px, y: py, vx: 0, vy: -8.5 });
    }
  }, []);

  useEffect(() => {
    drawWorld();
  }, [drawWorld]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;

    const explode = (x: number, y: number, color: string) => {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 3.2;
        stateRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 18 + Math.random() * 10,
          color,
        });
      }
    };

    const tick = () => {
      const s = stateRef.current;
      const k = keysRef.current;

      if (k['ArrowLeft'] || k['a'] || k['A'] || touchLeftRef.current) s.px -= 5.4;
      if (k['ArrowRight'] || k['d'] || k['D'] || touchRightRef.current) s.px += 5.4;
      s.px = Math.max(22, Math.min(W - 22, s.px));

      if (s.fireCooldown > 0) s.fireCooldown--;
      if (s.spreadTimer > 0) s.spreadTimer--;
      if (s.invuln > 0) s.invuln--;

      if (k[' '] || autoFire) {
        fireShot();
      }

      // Scroll stars
      s.stars.forEach((st) => {
        st.y += st.s;
        if (st.y > H) {
          st.y = 0;
          st.x = Math.random() * W;
        }
      });

      // Spawn enemies
      s.spawnTimer--;
      if (s.spawnTimer <= 0) {
        const roll = Math.random();
        const kind: Enemy['kind'] =
          s.wave >= 2 && roll > 0.78 ? 'heavy' : roll > 0.45 ? 'zigzag' : 'scout';
        s.enemies.push({
          x: 30 + Math.random() * (W - 60),
          y: -20,
          hp: kind === 'heavy' ? 3 : 1,
          kind,
          phaseOffset: Math.random() * Math.PI * 2,
        });
        s.spawnTimer = Math.max(20, 54 - s.wave * 4);
      }

      // Move bullets
      s.bullets.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy;
      });
      s.bullets = s.bullets.filter((b) => b.y > -20 && b.y < H + 20 && b.x > 0 && b.x < W);

      // Move enemies & enemy fire
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const en = s.enemies[i];
        const baseSpd = en.kind === 'heavy' ? 1.5 : 2.3 + s.wave * 0.16;
        en.y += baseSpd;
        if (en.kind === 'zigzag') {
          en.x += Math.sin(en.y * 0.05 + en.phaseOffset) * 2.4;
          en.x = Math.max(20, Math.min(W - 20, en.x));
        }

        if (Math.random() < 0.008 + s.wave * 0.0015) {
          s.bullets.push({ x: en.x, y: en.y + 14, vx: 0, vy: 4.5, enemy: true });
        }

        // Player collision with enemy body
        if (s.invuln === 0 && Math.abs(en.x - s.px) < 24 && Math.abs(en.y - (H - 42)) < 24) {
          s.enemies.splice(i, 1);
          s.lives -= 1;
          s.invuln = 55;
          setLives(s.lives);
          sfx.explosion();
          explode(s.px, H - 42, '#E62429');
          if (s.lives <= 0) {
            setIsNewRecord(onReportScore(s.score));
            setPhase('gameover');
            drawWorld();
            return;
          }
          continue;
        }

        if (en.y > H + 24) {
          s.enemies.splice(i, 1);
        }
      }

      // Bullet hits
      for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
        const b = s.bullets[bi];
        if (b.enemy) {
          if (s.invuln === 0 && Math.abs(b.x - s.px) < 16 && Math.abs(b.y - (H - 42)) < 16) {
            s.bullets.splice(bi, 1);
            s.lives -= 1;
            s.invuln = 55;
            setLives(s.lives);
            sfx.explosion();
            explode(s.px, H - 42, '#E62429');
            if (s.lives <= 0) {
              setIsNewRecord(onReportScore(s.score));
              setPhase('gameover');
              drawWorld();
              return;
            }
          }
        } else {
          for (let ei = s.enemies.length - 1; ei >= 0; ei--) {
            const en = s.enemies[ei];
            const hitR = en.kind === 'heavy' ? 20 : 15;
            if (Math.abs(b.x - en.x) < hitR && Math.abs(b.y - en.y) < hitR) {
              s.bullets.splice(bi, 1);
              en.hp -= 1;
              if (en.hp <= 0) {
                const pts = en.kind === 'heavy' ? 60 : en.kind === 'zigzag' ? 35 : 20;
                s.score += pts;
                setScore(s.score);
                if (onReportScore(s.score)) setIsNewRecord(true);
                const nextWave = 1 + Math.floor(s.score / 250);
                if (nextWave !== s.wave) {
                  s.wave = nextWave;
                  setWave(nextWave);
                }
                explode(en.x, en.y, '#FFD000');
                sfx.explosion();
                if (Math.random() < 0.14) {
                  s.powerups.push({
                    x: en.x,
                    y: en.y,
                    kind: Math.random() < 0.7 ? 'spread' : 'shield',
                  });
                }
                s.enemies.splice(ei, 1);
              }
              break;
            }
          }
        }
      }

      // Powerups
      for (let pi = s.powerups.length - 1; pi >= 0; pi--) {
        const pw = s.powerups[pi];
        pw.y += 2.1;
        if (Math.abs(pw.x - s.px) < 22 && Math.abs(pw.y - (H - 42)) < 22) {
          sfx.score();
          if (pw.kind === 'spread') s.spreadTimer = 420;
          else {
            s.lives = Math.min(5, s.lives + 1);
            setLives(s.lives);
          }
          s.powerups.splice(pi, 1);
        } else if (pw.y > H + 20) {
          s.powerups.splice(pi, 1);
        }
      }

      // Particles
      s.particles.forEach((pt) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 1;
      });
      s.particles = s.particles.filter((pt) => pt.life > 0);

      drawWorld();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, autoFire, fireShot, drawWorld, onReportScore]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key) && phase === 'playing') {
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
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          ONDA <strong>{wave}</strong>
        </div>
        <div className="hud-box">
          VIDAS <strong>{'♥'.repeat(Math.max(0, lives))}</strong>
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
          <button type="button" className="btn-brutal small" onClick={startMission}>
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
          onPointerMove={(e) => {
            if (phase !== 'playing') return;
            if (e.buttons > 0 || e.pointerType === 'touch') {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * W;
              stateRef.current.px = Math.max(22, Math.min(W - 22, x));
            }
          }}
        />

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>SPACE SHOOTER</h3>
                  <p>
                    Defenda a órbita do Setor Zero! Colete módulos <strong>3X</strong> para tiro
                    triplo e <strong>+1</strong> para escudo extra.
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={startMission}>
                    ▶ DECOLAR NAVE
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>MISSÃO PAUSADA</h3>
                  <p>
                    Onda {wave} &bull; {score} pts
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn-brutal yellow"
                      onClick={() => setPhase('playing')}
                    >
                      ▶ CONTINUAR
                    </button>
                    <button type="button" className="btn-brutal" onClick={startMission}>
                      ↻ REINICIAR
                    </button>
                  </div>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>NAVE ABATIDA</h3>
                  <p>
                    Onda alcançada: {wave} &bull;{' '}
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
                  <button type="button" className="btn-brutal primary" onClick={startMission}>
                    ↻ JOGAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Touch Pilot Bar */}
      <div className="touch-controls">
        <div className="touch-row">
          <button
            type="button"
            className="touch-btn"
            onPointerDown={() => (touchLeftRef.current = true)}
            onPointerUp={() => (touchLeftRef.current = false)}
            onPointerLeave={() => (touchLeftRef.current = false)}
          >
            ◀ ESQ
          </button>
          <button type="button" className="touch-btn wide" onPointerDown={fireShot}>
            🔥 DISPARAR
          </button>
          <button
            type="button"
            className="touch-btn"
            onPointerDown={() => (touchRightRef.current = true)}
            onPointerUp={() => (touchRightRef.current = false)}
            onPointerLeave={() => (touchRightRef.current = false)}
          >
            DIR ▶
          </button>
        </div>
        <button
          type="button"
          className={`filter-chip ${autoFire ? 'active' : ''}`}
          onClick={() => setAutoFire((a) => !a)}
        >
          {autoFire ? '● TIRO CONTÍNUO: LIGADO' : '○ TIRO CONTÍNUO: MANUAL (ESPAÇO)'}
        </button>
      </div>
    </div>
  );
};
