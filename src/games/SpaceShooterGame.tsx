import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<Phase>('start');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [autoFire, setAutoFire] = useState(true);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const keysRef = useRef<Record<string, boolean>>({});
  const touchLeftRef = useRef(false);
  const touchRightRef = useRef(false);

  const stateRef = useRef({
    px: W / 2,
    py: H - 44,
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
    stars: Array.from({ length: 34 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 0.7 + Math.random() * 1.8,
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

    s.stars.forEach((st) => {
      ctx.fillStyle = st.s > 1.9 ? '#FFD000' : 'rgba(243,239,230,0.4)';
      ctx.fillRect(st.x, st.y, st.s > 1.9 ? 2 : 1.5, st.s > 1.9 ? 2 : 1.5);
    });

    s.powerups.forEach((pw) => {
      ctx.fillStyle = pw.kind === 'spread' ? '#FFD000' : '#F3EFE6';
      ctx.fillRect(pw.x - 9, pw.y - 9, 18, 18);
      ctx.fillStyle = '#070709';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pw.kind === 'spread' ? '3X' : '+1', pw.x, pw.y + 4);
    });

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

    s.bullets.forEach((b) => {
      ctx.fillStyle = b.enemy ? '#E62429' : '#FFD000';
      ctx.fillRect(b.x - 2, b.y - 6, 4, 11);
    });

    s.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 3, 3);
    });

    // Player Starfighter — steady amber shield ring during invulnerability (no harsh flashes)
    ctx.save();
    ctx.translate(s.px, s.py);
    if (s.invuln > 0) {
      ctx.strokeStyle = 'rgba(255, 208, 0, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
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
  }, []);

  useLayoutEffect(() => {
    if (phase === 'playing') {
      zoneRef.current?.focus({ preventScroll: true });
      setIsFocused(true);
    }
  }, [phase]);

  const startMission = useCallback(() => {
    sfx.click();
    keysRef.current = {};
    stateRef.current = {
      ...stateRef.current,
      px: W / 2,
      py: H - 44,
      lives: 3,
      score: 0,
      wave: 1,
      spreadTimer: 0,
      invuln: 0,
      fireCooldown: 0,
      spawnTimer: 18,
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
    zoneRef.current?.focus({ preventScroll: true });
  }, [drawWorld]);

  const fireShot = useCallback(() => {
    const s = stateRef.current;
    if (s.fireCooldown > 0) return;
    s.fireCooldown = 12;
    sfx.laser();
    const py = s.py - 16;
    if (s.spreadTimer > 0) {
      s.bullets.push({ x: s.px, y: py, vx: 0, vy: -8.2 });
      s.bullets.push({ x: s.px - 8, y: py + 4, vx: -1.7, vy: -7.9 });
      s.bullets.push({ x: s.px + 8, y: py + 4, vx: 1.7, vy: -7.9 });
    } else {
      s.bullets.push({ x: s.px, y: py, vx: 0, vy: -8.2 });
    }
  }, []);

  useEffect(() => {
    drawWorld();
  }, [drawWorld]);

  // Native keydown guard scoped strictly to zoneRef focus so Space & Arrows NEVER scroll page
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
    let raf = 0;

    const explode = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 2.8;
        stateRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 16 + Math.random() * 8,
          color,
        });
      }
    };

    const tick = () => {
      const s = stateRef.current;
      const k = keysRef.current;

      if (k['ArrowLeft'] || k['a'] || k['A'] || touchLeftRef.current) s.px -= 5.0;
      if (k['ArrowRight'] || k['d'] || k['D'] || touchRightRef.current) s.px += 5.0;
      if (k['ArrowUp'] || k['w'] || k['W']) s.py -= 4.0;
      if (k['ArrowDown'] || k['s'] || k['S']) s.py += 4.0;

      s.px = Math.max(22, Math.min(W - 22, s.px));
      s.py = Math.max(H * 0.55, Math.min(H - 28, s.py));

      if (s.fireCooldown > 0) s.fireCooldown--;
      if (s.spreadTimer > 0) s.spreadTimer--;
      if (s.invuln > 0) s.invuln--;

      if (k[' '] || autoFire) {
        fireShot();
      }

      s.stars.forEach((st) => {
        st.y += st.s;
        if (st.y > H) {
          st.y = 0;
          st.x = Math.random() * W;
        }
      });

      s.spawnTimer--;
      if (s.spawnTimer <= 0) {
        const roll = Math.random();
        const kind: Enemy['kind'] =
          s.wave >= 2 && roll > 0.78 ? 'heavy' : roll > 0.48 ? 'zigzag' : 'scout';
        s.enemies.push({
          x: 30 + Math.random() * (W - 60),
          y: -20,
          hp: kind === 'heavy' ? 3 : 1,
          kind,
          phaseOffset: Math.random() * Math.PI * 2,
        });
        s.spawnTimer = Math.max(24, 58 - s.wave * 3);
      }

      s.bullets.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy;
      });
      s.bullets = s.bullets.filter((b) => b.y > -20 && b.y < H + 20 && b.x > 0 && b.x < W);

      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const en = s.enemies[i];
        const baseSpd = en.kind === 'heavy' ? 1.35 : 2.0 + Math.min(1.6, s.wave * 0.14);
        en.y += baseSpd;
        if (en.kind === 'zigzag') {
          en.x += Math.sin(en.y * 0.045 + en.phaseOffset) * 2.1;
          en.x = Math.max(20, Math.min(W - 20, en.x));
        }

        if (Math.random() < 0.006 + Math.min(0.008, s.wave * 0.001)) {
          s.bullets.push({ x: en.x, y: en.y + 14, vx: 0, vy: 4.1, enemy: true });
        }

        if (s.invuln === 0 && Math.abs(en.x - s.px) < 22 && Math.abs(en.y - s.py) < 22) {
          s.enemies.splice(i, 1);
          s.lives -= 1;
          s.invuln = 60;
          setLives(s.lives);
          sfx.explosion();
          explode(s.px, s.py, '#E62429');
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

      for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
        const b = s.bullets[bi];
        if (b.enemy) {
          if (s.invuln === 0 && Math.abs(b.x - s.px) < 15 && Math.abs(b.y - s.py) < 15) {
            s.bullets.splice(bi, 1);
            s.lives -= 1;
            s.invuln = 60;
            setLives(s.lives);
            sfx.explosion();
            explode(s.px, s.py, '#E62429');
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
                if (Math.random() < 0.16) {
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

      for (let pi = s.powerups.length - 1; pi >= 0; pi--) {
        const pw = s.powerups[pi];
        pw.y += 2.0;
        if (Math.abs(pw.x - s.px) < 22 && Math.abs(pw.y - s.py) < 22) {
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

  // Scoped keyboard handlers ONLY active when this game container has focus
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const controlKeys = [
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      ' ',
      'w',
      'W',
      'a',
      'A',
      's',
      'S',
      'd',
      'D',
    ];
    if (controlKeys.includes(e.key) || e.code === 'Space') {
      e.preventDefault();
    }
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (phase === 'playing') {
        keysRef.current = {};
        setPhase('paused');
      } else if (phase === 'paused') {
        setPhase('playing');
      }
      return;
    }
    if (phase === 'playing') {
      keysRef.current[e.key] = true;
      if (e.code === 'Space') keysRef.current[' '] = true;
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLDivElement>) => {
    keysRef.current[e.key] = false;
    if (e.code === 'Space') keysRef.current[' '] = false;
  };

  return (
    <div
      ref={zoneRef}
      tabIndex={0}
      className="focus-game-zone"
      aria-label="Área interativa do Space Shooter"
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        window.requestAnimationFrame(() => {
          const stillInside = Boolean(zoneRef.current?.contains(document.activeElement));
          setIsFocused(stillInside);
          if (!stillInside) {
            keysRef.current = {};
            touchLeftRef.current = false;
            touchRightRef.current = false;
          }
        });
      }}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onClick={(e) => {
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          zoneRef.current?.focus({ preventScroll: true });
        }
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '0.6rem',
          marginBottom: '0.55rem',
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
          <button
            type="button"
            className="btn-brutal small"
            onClick={(e) => {
              e.stopPropagation();
              keysRef.current = {};
              setPhase('paused');
            }}
          >
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={(e) => {
              e.stopPropagation();
              startMission();
            }}
          >
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div className={`focus-status-pill ${isFocused ? 'focused' : ''}`}>
        {isFocused
          ? '⌨ CONTROLES FOCADOS: SETAS OU WASD MOVEM A NAVE (SEM ROLAR A PÁGINA)'
          : 'CLIQUE NO QUADRO DO JOGO PARA ATIVAR AS SETAS DO TECLADO'}
      </div>

      <div className="stage-frame-box" style={{ maxWidth: W }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="game-canvas"
          onMouseDown={(e) => {
            e.preventDefault();
            zoneRef.current?.focus({ preventScroll: true });
          }}
          onPointerDown={() => zoneRef.current?.focus({ preventScroll: true })}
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
                    Use <strong>Setas</strong> ou <strong>WASD</strong> para pilotar e{' '}
                    <strong>Espaço</strong> (ou tiro contínuo) para disparar. Colete{' '}
                    <strong>3X</strong> e <strong>+1</strong>!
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
                      onClick={() => {
                        setPhase('playing');
                      }}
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
