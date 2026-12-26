import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type Phase = 'start' | 'watching' | 'input' | 'paused' | 'gameover';

const PADS = [
  { id: 0, keyHint: '1 / ↑', glyph: '▲', name: 'VERMELHO', base: '#701216', active: '#ff2e34' },
  { id: 1, keyHint: '2 / →', glyph: '●', name: 'AMARELO', base: '#6e5a00', active: '#FFD000' },
  { id: 2, keyHint: '3 / ↓', glyph: '■', name: 'MARFIM', base: '#57544c', active: '#F3EFE6' },
  { id: 3, keyHint: '4 / ←', glyph: '◆', name: 'SOLAR', base: '#73310d', active: '#ff7b24' },
];

export const SimonGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const playSequence = useCallback((seq: number[]) => {
    clearTimers();
    setPhase('watching');
    setUserStep(0);
    // Comfortable, non-frantic playback pace without rapid strobing
    const interval = Math.max(380, 600 - seq.length * 16);

    seq.forEach((padIdx, i) => {
      const tOn = window.setTimeout(() => {
        setLitPad(padIdx);
        sfx.simon(padIdx, interval * 0.00062);
      }, 400 + i * interval);

      const tOff = window.setTimeout(() => {
        setLitPad(null);
      }, 400 + i * interval + interval * 0.65);

      timersRef.current.push(tOn, tOff);
    });

    const tReady = window.setTimeout(() => {
      setLitPad(null);
      setPhase('input');
    }, 450 + seq.length * interval);
    timersRef.current.push(tReady);
  }, []);

  const startSimon = useCallback(() => {
    sfx.click();
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    setScore(0);
    setIsNewRecord(false);
    playSequence(first);
    window.setTimeout(() => zoneRef.current?.focus({ preventScroll: true }), 15);
  }, [playSequence]);

  const handlePadPress = useCallback(
    (padIdx: number) => {
      if (phase !== 'input') return;

      setLitPad(padIdx);
      sfx.simon(padIdx, 0.22);
      const t = window.setTimeout(() => setLitPad(null), 220);
      timersRef.current.push(t);

      if (padIdx !== sequence[userStep]) {
        clearTimers();
        sfx.gameOver();
        if (onReportScore(score)) setIsNewRecord(true);
        setPhase('gameover');
        return;
      }

      const nextStep = userStep + 1;
      if (nextStep === sequence.length) {
        const updatedScore = score + sequence.length * 100;
        setScore(updatedScore);
        if (onReportScore(updatedScore)) setIsNewRecord(true);
        const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
        setSequence(nextSeq);
        const nextTimer = window.setTimeout(() => playSequence(nextSeq), 520);
        timersRef.current.push(nextTimer);
      } else {
        setUserStep(nextStep);
      }
    },
    [phase, sequence, userStep, score, playSequence, onReportScore]
  );

  return (
    <div
      ref={zoneRef}
      tabIndex={0}
      className="focus-game-zone"
      onClick={() => zoneRef.current?.focus({ preventScroll: true })}
      onKeyDown={(e) => {
        if (phase !== 'input') return;
        if (e.key === '1' || e.key === 'ArrowUp') {
          e.preventDefault();
          handlePadPress(0);
        } else if (e.key === '2' || e.key === 'ArrowRight') {
          e.preventDefault();
          handlePadPress(1);
        } else if (e.key === '3' || e.key === 'ArrowDown') {
          e.preventDefault();
          handlePadPress(2);
        } else if (e.key === '4' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePadPress(3);
        }
      }}
    >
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
          RODADA <strong>{Math.max(1, sequence.length)}</strong>
        </div>
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, score)}</strong>
        </div>
        {(phase === 'input' || phase === 'watching') && (
          <button
            type="button"
            className="btn-brutal small"
            onClick={() => {
              clearTimers();
              setLitPad(null);
              setPhase('paused');
            }}
          >
            ❚❚ PAUSAR
          </button>
        )}
        {phase !== 'start' && (
          <button type="button" className="btn-brutal small" onClick={startSimon}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.8rem',
          color: phase === 'watching' ? 'var(--yellow)' : 'var(--bone)',
          marginBottom: '0.75rem',
          textAlign: 'center',
        }}
      >
        {phase === 'watching'
          ? '◉ OBSERVE OS SÍMBOLOS E TONS DA SEQUÊNCIA...'
          : phase === 'input'
          ? `▶ SUA VEZ! PASSO ${userStep + 1} DE ${sequence.length} (SEM LIMITE DE TEMPO)`
          : 'PAINEL DE MEMÓRIA VISUAL E SONORA'}
      </div>

      <div className="stage-frame-box" style={{ maxWidth: 360 }}>
        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '12px',
            padding: '12px',
            background: '#08080b',
            border: '2px solid var(--line-strong)',
          }}
        >
          {PADS.map((pad) => {
            const active = litPad === pad.id;
            return (
              <button
                key={pad.id}
                type="button"
                onClick={() => handlePadPress(pad.id)}
                style={{
                  aspectRatio: '1 / 1',
                  background: active ? pad.active : pad.base,
                  color: active ? '#070709' : '#F3EFE6',
                  border: active ? '3px solid #ffffff' : '2px solid var(--line-strong)',
                  boxShadow: active ? `0 0 18px ${pad.active}` : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  transition: 'background 0.1s ease',
                }}
              >
                <span style={{ fontSize: '2rem', lineHeight: 1 }}>{pad.glyph}</span>
                <span
                  style={{ fontFamily: 'var(--font-arcade)', fontWeight: 700, fontSize: '0.85rem' }}
                >
                  {pad.name}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', opacity: 0.85 }}>
                  [{pad.keyHint}]
                </span>
              </button>
            );
          })}
        </div>

        {(phase === 'start' || phase === 'paused' || phase === 'gameover') && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>SIMON SAYS</h3>
                  <p>
                    Observe os símbolos geométricos e as notas sintetizadas (também jogável sem som
                    pelos símbolos!). Repita a ordem no seu próprio ritmo.
                  </p>
                  <button type="button" className="btn-brutal primary" onClick={startSimon}>
                    ▶ INICIAR SEQUÊNCIA
                  </button>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PAINEL PAUSADO</h3>
                  <p>Rodada {sequence.length}</p>
                  <button
                    type="button"
                    className="btn-brutal yellow"
                    onClick={() => playSequence(sequence)}
                  >
                    ▶ RETOMAR RODADA
                  </button>
                </>
              )}

              {phase === 'gameover' && (
                <>
                  <h3>SEQUÊNCIA ENCERRADA</h3>
                  <p>
                    Você chegou à rodada {sequence.length} &bull;{' '}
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
                  <button type="button" className="btn-brutal primary" onClick={startSimon}>
                    ↻ TENTAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
