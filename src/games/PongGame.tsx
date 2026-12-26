import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';
import {
  clearInviteUrlParams,
  connectOnlineRoom,
  generateRoomCode,
  OnlineRoomHandle,
  PlayerSlot,
  RoomConnectionState,
  RoomParticipant,
} from '../utils/multiplayer';
import { OnlineRoomPanel, PlayLocationTab } from '../components/OnlineRoomPanel';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
  initialOnlineRoomCode?: string;
}

type Phase = 'start' | 'playing' | 'paused' | 'ended';
type LocalMode = '1p' | '2p';
type CpuDifficulty = 'relaxada' | 'normal';
type BallSpeedPreset = 'suave' | 'padrao';

type PongNetEvent =
  | {
      type: 'sync';
      p1Y: number;
      bx: number;
      by: number;
      vx: number;
      vy: number;
      p1Score: number;
      p2Score: number;
    }
  | { type: 'p2_move'; p2Y: number }
  | { type: 'match_end'; p1Score: number; p2Score: number; p1Won: boolean }
  | { type: 'rematch_req' }
  | { type: 'rematch_start' };

const W = 580;
const H = 360;
const PADDLE_W = 12;
const WIN_SCORE = 7;

export const PongGame: React.FC<GameProps> = ({
  bestScore,
  onReportScore,
  initialOnlineRoomCode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);

  const [locationTab, setLocationTab] = useState<PlayLocationTab>(() =>
    initialOnlineRoomCode ? 'join_online' : 'local'
  );
  const [phase, setPhase] = useState<Phase>('start');
  const [mode, setMode] = useState<LocalMode>('1p');
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>('relaxada');
  const [ballPreset, setBallPreset] = useState<BallSpeedPreset>('suave');
  const [isFocused, setIsFocused] = useState(false);

  const [scores, setScores] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [winnerLabel, setWinnerLabel] = useState<string>('');
  const [finalPts, setFinalPts] = useState<number>(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  // Online state
  const roomRef = useRef<OnlineRoomHandle<PongNetEvent> | null>(null);
  const [roomCode, setRoomCode] = useState<string>('');
  const [connState, setConnState] = useState<RoomConnectionState>('idle');
  const [connMessage, setConnMessage] = useState<string | undefined>();
  const [p1, setP1] = useState<RoomParticipant | null>(null);
  const [p2, setP2] = useState<RoomParticipant | null>(null);
  const [mySlot, setMySlot] = useState<PlayerSlot>('p1');
  const [myRematch, setMyRematch] = useState(false);
  const [peerRematch, setPeerRematch] = useState(false);

  const isOnline = locationTab !== 'local';
  const paddleH = !isOnline && mode === '1p' && cpuDiff === 'relaxada' ? 88 : 80;
  const paddleHRef = useRef(paddleH);
  paddleHRef.current = paddleH;

  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef({
    p1Y: H / 2 - 42,
    p2Y: H / 2 - 42,
    targetP1Y: H / 2 - 42,
    targetBx: W / 2,
    targetBy: H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 3.6,
    vy: 1.8,
    p1Score: 0,
    p2Score: 0,
    maxRally: 0,
    rally: 0,
    cpuAimError: 0,
  });

  const getInitialBallSpeed = useCallback(() => {
    if (isOnline) return 4.0;
    return ballPreset === 'suave' ? 3.5 : 4.4;
  }, [isOnline, ballPreset]);

  const resetBall = useCallback(
    (dir: 1 | -1) => {
      const s = stateRef.current;
      s.bx = W / 2;
      s.by = H / 2;
      s.targetBx = W / 2;
      s.targetBy = H / 2;
      const angle = Math.random() * 0.5 - 0.25;
      const speed = getInitialBallSpeed();
      s.vx = dir * speed * Math.cos(angle);
      s.vy = speed * Math.sin(angle);
      s.rally = 0;
      s.cpuAimError = (Math.random() - 0.5) * (cpuDiff === 'relaxada' ? 56 : 30);
    },
    [getInitialBallSpeed, cpuDiff]
  );

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;
    const ph = paddleHRef.current;

    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 208, 0, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#E62429';
    ctx.fillRect(18, s.p1Y, PADDLE_W, ph);

    ctx.fillStyle = '#FFD000';
    ctx.fillRect(W - 18 - PADDLE_W, s.p2Y, PADDLE_W, ph);

    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(s.bx - 6, s.by - 6, 12, 12);
  }, []);

  const initMatchState = useCallback(() => {
    const ph = paddleHRef.current;
    const spd = getInitialBallSpeed();
    stateRef.current = {
      p1Y: H / 2 - ph / 2,
      p2Y: H / 2 - ph / 2,
      targetP1Y: H / 2 - ph / 2,
      targetBx: W / 2,
      targetBy: H / 2,
      bx: W / 2,
      by: H / 2,
      vx: spd,
      vy: 1.7,
      p1Score: 0,
      p2Score: 0,
      maxRally: 0,
      rally: 0,
      cpuAimError: (Math.random() - 0.5) * 44,
    };
    setScores({ p1: 0, p2: 0 });
    setMyRematch(false);
    setPeerRematch(false);
    setIsNewRecord(false);
    setPhase('playing');
    window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 20);
  }, [getInitialBallSpeed]);

  const startLocalMatch = useCallback(
    (selectedMode: LocalMode = mode) => {
      sfx.click();
      setMode(selectedMode);
      initMatchState();
    },
    [mode, initMatchState]
  );

  const leaveOnlineRoom = useCallback(() => {
    roomRef.current?.leave();
    roomRef.current = null;
    setConnState('idle');
    setConnMessage(undefined);
    setP1(null);
    setP2(null);
    setPhase('start');
    clearInviteUrlParams();
  }, []);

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
    drawFrame();
    return () => {
      roomRef.current?.leave();
    };
  }, [drawFrame]);

  const mySlotRef = useRef(mySlot);
  const myRematchRef = useRef(myRematch);
  mySlotRef.current = mySlot;
  myRematchRef.current = myRematch;

  const openOnlineRoom = useCallback(
    (action: 'create' | 'join', code: string, nickname: string) => {
      leaveOnlineRoom();
      setRoomCode(code);
      const handle = connectOnlineRoom<PongNetEvent>({
        game: 'pong',
        roomCode: code,
        mode: action,
        nickname,
        callbacks: {
          onStateChange: (st, msg) => {
            setConnState(st);
            setConnMessage(msg);
            if (st === 'ready') {
              initMatchState();
            } else if (st === 'opponent_left') {
              setPhase('paused');
            }
          },
          onParticipantsChange: (part1, part2, slot) => {
            setP1(part1);
            setP2(part2);
            setMySlot(slot);
          },
          onGameEvent: (evt) => {
            const s = stateRef.current;
            if (evt.type === 'p2_move' && mySlotRef.current === 'p1') {
              s.p2Y = evt.p2Y;
            } else if (evt.type === 'sync' && mySlotRef.current === 'p2') {
              s.targetP1Y = evt.p1Y;
              s.targetBx = evt.bx;
              s.targetBy = evt.by;
              s.vx = evt.vx;
              s.vy = evt.vy;
              if (evt.p1Score !== s.p1Score || evt.p2Score !== s.p2Score) {
                s.p1Score = evt.p1Score;
                s.p2Score = evt.p2Score;
                setScores({ p1: evt.p1Score, p2: evt.p2Score });
                sfx.score();
              }
            } else if (evt.type === 'match_end') {
              s.p1Score = evt.p1Score;
              s.p2Score = evt.p2Score;
              setScores({ p1: evt.p1Score, p2: evt.p2Score });
              const iWon =
                (evt.p1Won && mySlotRef.current === 'p1') ||
                (!evt.p1Won && mySlotRef.current === 'p2');
              if (iWon) sfx.win();
              else sfx.gameOver();
              const pts = (mySlotRef.current === 'p1' ? evt.p1Score : evt.p2Score) * 120 + (iWon ? 350 : 0);
              setFinalPts(pts);
              if (onReportScore(pts)) setIsNewRecord(true);
              setWinnerLabel(iWon ? 'VOCÊ VENCEU A PARTIDA ONLINE!' : 'VITÓRIA DO ADVERSÁRIO!');
              setPhase('ended');
            } else if (evt.type === 'rematch_req') {
              setPeerRematch(true);
              if (myRematchRef.current) {
                roomRef.current?.sendEvent({ type: 'rematch_start' });
                initMatchState();
              }
            } else if (evt.type === 'rematch_start') {
              sfx.click();
              initMatchState();
            }
          },
        },
      });
      roomRef.current = handle;
    },
    [leaveOnlineRoom, initMatchState, onReportScore]
  );

  // Main 60fps Game & Network Sync Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    if (isOnline && connState !== 'ready') return;

    let raf = 0;
    let lastNetSend = 0;

    const tick = (now: number) => {
      const s = stateRef.current;
      const k = keysRef.current;
      const ph = paddleHRef.current;
      const playerSpeed = 6.0;

      if (isOnline) {
        if (mySlot === 'p1') {
          // Host controls left paddle & runs authoritative simulation
          if (k['w'] || k['W'] || k['ArrowUp']) s.p1Y -= playerSpeed;
          if (k['s'] || k['S'] || k['ArrowDown']) s.p1Y += playerSpeed;
          s.p1Y = Math.max(0, Math.min(H - ph, s.p1Y));
        } else {
          // Guest controls right paddle & smoothly interpolates host ball/p1Y
          if (k['w'] || k['W'] || k['ArrowUp']) s.p2Y -= playerSpeed;
          if (k['s'] || k['S'] || k['ArrowDown']) s.p2Y += playerSpeed;
          s.p2Y = Math.max(0, Math.min(H - ph, s.p2Y));

          // Predict & interpolate ball smoothly between 20Hz sync packets
          s.targetBx += s.vx;
          s.targetBy += s.vy;
          if (s.targetBy <= 6 || s.targetBy >= H - 6) s.vy = -s.vy;
          s.bx += (s.targetBx - s.bx) * 0.38;
          s.by += (s.targetBy - s.by) * 0.38;
          s.p1Y += (s.targetP1Y - s.p1Y) * 0.42;

          if (now - lastNetSend >= 50) {
            lastNetSend = now;
            roomRef.current?.sendEvent({ type: 'p2_move', p2Y: Math.round(s.p2Y) });
          }

          drawFrame();
          raf = requestAnimationFrame(tick);
          return;
        }
      } else {
        // Local mode
        if (k['w'] || k['W'] || (mode === '1p' && k['ArrowUp'])) s.p1Y -= playerSpeed;
        if (k['s'] || k['S'] || (mode === '1p' && k['ArrowDown'])) s.p1Y += playerSpeed;
        s.p1Y = Math.max(0, Math.min(H - ph, s.p1Y));

        if (mode === '2p') {
          if (k['ArrowUp']) s.p2Y -= playerSpeed;
          if (k['ArrowDown']) s.p2Y += playerSpeed;
        } else {
          // Rebalanced fair CPU with reaction threshold, margin of error & capped speed
          const reactionX = cpuDiff === 'relaxada' ? W * 0.38 : W * 0.22;
          const cpuMaxSpd = cpuDiff === 'relaxada' ? 2.65 : 3.85;

          if (s.vx > 0 && s.bx > reactionX) {
            const desiredY = s.by - ph / 2 + s.cpuAimError;
            const diff = desiredY - s.p2Y;
            if (Math.abs(diff) > 8) {
              s.p2Y += Math.sign(diff) * Math.min(cpuMaxSpd, Math.abs(diff) * 0.11);
            }
          } else {
            // Drift slowly toward center when ball is heading away
            const centerDiff = H / 2 - ph / 2 - s.p2Y;
            if (Math.abs(centerDiff) > 12) {
              s.p2Y += Math.sign(centerDiff) * 1.25;
            }
          }
        }
        s.p2Y = Math.max(0, Math.min(H - ph, s.p2Y));
      }

      // Authoritative Ball Physics (Local or Online Host P1)
      s.bx += s.vx;
      s.by += s.vy;

      if (s.by <= 6) {
        s.by = 6;
        s.vy = Math.abs(s.vy);
        sfx.wall();
      } else if (s.by >= H - 6) {
        s.by = H - 6;
        s.vy = -Math.abs(s.vy);
        sfx.wall();
      }

      const maxBallSpeed = !isOnline && cpuDiff === 'relaxada' ? 6.2 : 7.4;

      // Left paddle bounce
      if (
        s.vx < 0 &&
        s.bx - 6 <= 18 + PADDLE_W &&
        s.bx + 6 >= 16 &&
        s.by + 6 >= s.p1Y &&
        s.by - 6 <= s.p1Y + ph
      ) {
        const rel = Math.max(-1, Math.min(1, (s.by - (s.p1Y + ph / 2)) / (ph / 2)));
        const curSpeed = Math.min(maxBallSpeed, Math.hypot(s.vx, s.vy) + 0.16);
        const bounceAng = rel * 0.68; // Predictable angle cap (~39 deg)
        s.vx = Math.abs(curSpeed * Math.cos(bounceAng));
        s.vy = curSpeed * Math.sin(bounceAng);
        s.rally += 1;
        s.maxRally = Math.max(s.maxRally, s.rally);
        // Refresh CPU aim offset for incoming shot
        s.cpuAimError = (Math.random() - 0.5) * (cpuDiff === 'relaxada' ? 60 : 28);
        sfx.paddle();
      }

      // Right paddle bounce
      if (
        s.vx > 0 &&
        s.bx + 6 >= W - 18 - PADDLE_W &&
        s.bx - 6 <= W - 16 &&
        s.by + 6 >= s.p2Y &&
        s.by - 6 <= s.p2Y + ph
      ) {
        const rel = Math.max(-1, Math.min(1, (s.by - (s.p2Y + ph / 2)) / (ph / 2)));
        const curSpeed = Math.min(maxBallSpeed, Math.hypot(s.vx, s.vy) + 0.16);
        const bounceAng = rel * 0.68;
        s.vx = -Math.abs(curSpeed * Math.cos(bounceAng));
        s.vy = curSpeed * Math.sin(bounceAng);
        s.rally += 1;
        s.maxRally = Math.max(s.maxRally, s.rally);
        sfx.paddle();
      }

      // Score check
      if (s.bx < 0 || s.bx > W) {
        if (s.bx > W) {
          s.p1Score += 1;
          sfx.score();
          resetBall(-1);
        } else {
          s.p2Score += 1;
          if (mode === '2p' || isOnline) sfx.score();
          else sfx.wall();
          resetBall(1);
        }
        setScores({ p1: s.p1Score, p2: s.p2Score });
        if (s.p1Score > 0) {
          onReportScore(s.p1Score * 100 + s.maxRally * 15);
        }

        if (s.p1Score >= WIN_SCORE || s.p2Score >= WIN_SCORE) {
          const p1Won = s.p1Score >= WIN_SCORE;
          if (isOnline) {
            roomRef.current?.sendEvent({
              type: 'match_end',
              p1Score: s.p1Score,
              p2Score: s.p2Score,
              p1Won,
            });
            if (p1Won) sfx.win();
            else sfx.gameOver();
            const pts = s.p1Score * 120 + (p1Won ? 350 : 0);
            setFinalPts(pts);
            if (onReportScore(pts)) setIsNewRecord(true);
            setWinnerLabel(p1Won ? 'VOCÊ VENCEU A PARTIDA ONLINE!' : 'VITÓRIA DO ADVERSÁRIO!');
          } else if (mode === '1p') {
            if (p1Won) sfx.win();
            else sfx.gameOver();
            const computed = s.p1Score * 100 + s.maxRally * 15 + (p1Won ? 400 : 0);
            setFinalPts(computed);
            if (onReportScore(computed)) setIsNewRecord(true);
            setWinnerLabel(p1Won ? 'VITÓRIA DO JOGADOR 1!' : 'VITÓRIA DA CPU!');
          } else {
            sfx.win();
            const computed = Math.max(s.p1Score, s.p2Score) * 100 + s.maxRally * 20;
            setFinalPts(computed);
            if (onReportScore(computed)) setIsNewRecord(true);
            setWinnerLabel(
              p1Won ? 'JOGADOR 1 VENCEU (VERMELHO)!' : 'JOGADOR 2 VENCEU (AMARELO)!'
            );
          }
          setPhase('ended');
          drawFrame();
          return;
        }
      }

      // Throttled 20Hz state broadcast from Host P1 to Guest P2
      if (isOnline && mySlot === 'p1' && now - lastNetSend >= 50) {
        lastNetSend = now;
        roomRef.current?.sendEvent({
          type: 'sync',
          p1Y: Math.round(s.p1Y),
          bx: Math.round(s.bx * 10) / 10,
          by: Math.round(s.by * 10) / 10,
          vx: Math.round(s.vx * 100) / 100,
          vy: Math.round(s.vy * 100) / 100,
          p1Score: s.p1Score,
          p2Score: s.p2Score,
        });
      }

      drawFrame();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    phase,
    isOnline,
    connState,
    mySlot,
    mode,
    cpuDiff,
    drawFrame,
    resetBall,
    onReportScore,
  ]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    zoneRef.current?.focus({ preventScroll: true });
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ph = paddleHRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const clampedY = Math.max(0, Math.min(H - ph, y - ph / 2));

    if (isOnline) {
      if (mySlot === 'p1') stateRef.current.p1Y = clampedY;
      else stateRef.current.p2Y = clampedY;
    } else if (mode === '1p' || x < W / 2) {
      stateRef.current.p1Y = clampedY;
    } else {
      stateRef.current.p2Y = clampedY;
    }
  };

  const requestOnlineRematch = () => {
    sfx.click();
    setMyRematch(true);
    if (peerRematch) {
      roomRef.current?.sendEvent({ type: 'rematch_start' });
      initMatchState();
    } else {
      roomRef.current?.sendEvent({ type: 'rematch_req' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <OnlineRoomPanel
        game="pong"
        activeTab={locationTab}
        onChangeTab={(tab) => {
          setLocationTab(tab);
          setPhase('start');
        }}
        roomCode={roomCode}
        connState={connState}
        statusMessage={connMessage}
        p1={p1}
        p2={p2}
        mySlot={mySlot}
        initialJoinCode={initialOnlineRoomCode}
        onCreateRoom={(nick) => openOnlineRoom('create', generateRoomCode(), nick)}
        onJoinRoom={(code, nick) => openOnlineRoom('join', code, nick)}
        onLeaveRoom={leaveOnlineRoom}
      />

      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.7rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div className="hud-box">
          J1 (VERMELHO) <strong>{scores.p1}</strong>
        </div>
        <div className="hud-box">
          {isOnline ? 'J2 (AMARELO)' : mode === '1p' ? 'CPU' : 'J2 (AMARELO)'}{' '}
          <strong>{scores.p2}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, finalPts)}</strong>
        </div>
        {!isOnline && phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {!isOnline && (phase === 'playing' || phase === 'paused') && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={() => startLocalMatch(mode)}
          >
            ↻ REINICIAR
          </button>
        )}
      </div>

      {/* Local Difficulty & Speed Configuration */}
      {!isOnline && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.45rem',
            marginBottom: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className={`filter-chip ${mode === '1p' ? 'active' : ''}`}
              onClick={() => startLocalMatch('1p')}
            >
              1 JOGADOR (VS CPU)
            </button>
            <button
              type="button"
              className={`filter-chip ${mode === '2p' ? 'active' : ''}`}
              onClick={() => startLocalMatch('2p')}
            >
              2 JOGADORES (MESMO DISPOSITIVO)
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
            {mode === '1p' && (
              <>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ash)' }}>
                  CPU:
                </span>
                <button
                  type="button"
                  className={`filter-chip ${cpuDiff === 'relaxada' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setCpuDiff('relaxada');
                  }}
                >
                  RELAXADA (PADRÃO)
                </button>
                <button
                  type="button"
                  className={`filter-chip ${cpuDiff === 'normal' ? 'active' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setCpuDiff('normal');
                  }}
                >
                  NORMAL
                </button>
              </>
            )}

            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ash)', marginLeft: '0.35rem' }}>
              BOLA:
            </span>
            <button
              type="button"
              className={`filter-chip ${ballPreset === 'suave' ? 'active' : ''}`}
              onClick={() => {
                sfx.click();
                setBallPreset('suave');
              }}
            >
              SUAVE
            </button>
            <button
              type="button"
              className={`filter-chip ${ballPreset === 'padrao' ? 'active' : ''}`}
              onClick={() => {
                sfx.click();
                setBallPreset('padrao');
              }}
            >
              PADRÃO
            </button>
          </div>
        </div>
      )}

      {(!isOnline || connState === 'ready') && (
        <div
          ref={zoneRef}
          tabIndex={0}
          className="focus-game-zone"
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            keysRef.current = {};
          }}
          onKeyDown={(e) => {
            if (['ArrowUp', 'ArrowDown', ' '].includes(e.key) && phase === 'playing') {
              e.preventDefault();
            }
            if (!isOnline && (e.key === 'p' || e.key === 'P')) {
              if (phase === 'playing') setPhase('paused');
              else if (phase === 'paused') setPhase('playing');
              return;
            }
            keysRef.current[e.key] = true;
          }}
          onKeyUp={(e) => {
            keysRef.current[e.key] = false;
          }}
        >
          <div className={`focus-status-pill ${isFocused ? 'focused' : ''}`}>
            {isFocused
              ? '⌨ CONTROLES EM FOCO (W/S OU SETAS ↑/↓)'
              : 'CLIQUE NA QUADRA PARA USAR AS SETAS DO TECLADO SEM ROLAR A PÁGINA'}
          </div>

          <div className="stage-frame-box" style={{ maxWidth: W }}>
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

            {!isOnline && phase !== 'playing' && (
              <div className="stage-overlay">
                <div className="overlay-card">
                  {phase === 'start' && (
                    <>
                      <h3>PONG // REBATE</h3>
                      <p>
                        Primeiro a marcar <strong>7 pontos</strong> vence. A dificuldade padrão{' '}
                        <strong>RELAXADA</strong> tem CPU com tempo de reação humano e bola suave!
                      </p>
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.6rem',
                          justifyContent: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          className="btn-brutal primary small"
                          onClick={() => startLocalMatch('1p')}
                        >
                          ▶ 1P VS CPU ({cpuDiff.toUpperCase()})
                        </button>
                        <button
                          type="button"
                          className="btn-brutal yellow small"
                          onClick={() => startLocalMatch('2p')}
                        >
                          ⚡ 2 JOGADORES LOCAL
                        </button>
                      </div>
                    </>
                  )}

                  {phase === 'paused' && (
                    <>
                      <h3>PARTIDA PAUSADA</h3>
                      <p>
                        Placar: {scores.p1} × {scores.p2}
                      </p>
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
                        <button
                          type="button"
                          className="btn-brutal"
                          onClick={() => startLocalMatch(mode)}
                        >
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
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.6rem',
                          justifyContent: 'center',
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          className="btn-brutal primary small"
                          onClick={() => startLocalMatch('1p')}
                        >
                          ↻ JOGAR 1P
                        </button>
                        <button
                          type="button"
                          className="btn-brutal yellow small"
                          onClick={() => startLocalMatch('2p')}
                        >
                          ↻ JOGAR 2P LOCAL
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {isOnline && phase === 'ended' && (
              <div className="stage-overlay">
                <div className="overlay-card">
                  <h3>{winnerLabel}</h3>
                  <p>
                    Placar final: {scores.p1} × {scores.p2}
                  </p>
                  {peerRematch && !myRematch && (
                    <p style={{ color: 'var(--yellow)' }}>
                      ★ O adversário quer jogar uma revanche!
                    </p>
                  )}
                  {myRematch && !peerRematch && (
                    <p style={{ color: 'var(--ash)' }}>Aguardando confirmação do adversário...</p>
                  )}
                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary small"
                      disabled={myRematch}
                      onClick={requestOnlineRematch}
                    >
                      {peerRematch ? '▶ ACEITAR REVANCHE' : '↻ PEDIR REVANCHE'}
                    </button>
                    <button type="button" className="btn-brutal small" onClick={leaveOnlineRoom}>
                      SAIR DA SALA
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="touch-controls">
            <div className="touch-row" style={{ gap: '1.25rem' }}>
              {(!isOnline || mySlot === 'p1') && (
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.7rem',
                      color: 'var(--red-bright)',
                    }}
                  >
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
                      stateRef.current.p1Y = Math.min(
                        H - paddleHRef.current,
                        stateRef.current.p1Y + 34
                      );
                      drawFrame();
                    }}
                  >
                    ▼
                  </button>
                </div>
              )}

              {((!isOnline && mode === '2p') || (isOnline && mySlot === 'p2')) && (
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
                      stateRef.current.p2Y = Math.min(
                        H - paddleHRef.current,
                        stateRef.current.p2Y + 34
                      );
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
      )}
    </div>
  );
};
