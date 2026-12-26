import React, { useEffect, useRef } from 'react';
import { useRadio } from '../context/RadioContext';
import { sfx } from '../utils/sfx';

export const RadioSection: React.FC<{ reducedMotion?: boolean }> = ({
  reducedMotion = false,
}) => {
  const {
    stations,
    currentStation,
    status,
    errorMessage,
    volume,
    muted,
    selectStation,
    togglePlay,
    setVolume,
    toggleMute,
  } = useRadio();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const bars = 28;
    const heights = new Array<number>(bars).fill(6);

    const render = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#060609';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let y = 16; y < h; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const activeEnergy = status === 'playing' && !muted ? Math.max(0.2, volume) : 0;
      const barW = Math.floor((w - (bars - 1) * 4) / bars);

      for (let i = 0; i < bars; i++) {
        let target = 5;
        if (activeEnergy > 0) {
          if (reducedMotion) {
            // Calm static waveform envelope when reduced motion is active
            const env = 0.35 + Math.sin((i / bars) * Math.PI) * 0.5;
            target = Math.max(8, h * env * activeEnergy);
          } else {
            const waveA = Math.sin(time * 0.005 + i * 0.45) * 0.5 + 0.5;
            const waveB = Math.cos(time * 0.008 - i * 0.28) * 0.5 + 0.5;
            const envelope = 1 - Math.abs(i - bars * 0.42) / (bars * 0.9);
            target = Math.max(
              6,
              Math.min(h - 10, (waveA * 0.55 + waveB * 0.45) * h * activeEnergy * Math.max(0.35, envelope))
            );
          }
        } else if (status === 'loading') {
          const scan = reducedMotion ? 0.4 : Math.sin(time * 0.006 - i * 0.3) * 0.5 + 0.5;
          target = 5 + scan * 16;
        }

        heights[i] += (target - heights[i]) * (reducedMotion ? 1 : 0.18);
        const bh = Math.round(heights[i]);
        const x = i * (barW + 4) + 4;
        const y = h - bh - 4;

        ctx.fillStyle = bh > h * 0.62 ? '#FFD000' : '#E62429';
        ctx.fillRect(x, y, barW, bh);

        ctx.fillStyle = '#F3EFE6';
        ctx.fillRect(x, Math.max(2, y - 3), barW, 2);
      }

      if (!reducedMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    render(0);
    if (!reducedMotion) {
      animId = requestAnimationFrame(render);
    }
    return () => cancelAnimationFrame(animId);
  }, [status, volume, muted, reducedMotion]);

  const statusLabel =
    status === 'playing'
      ? currentStation.isSynthTape
        ? 'REPRODUZINDO // SYNTH ATIVO'
        : 'REPRODUZINDO // NO AR'
      : status === 'loading'
      ? 'CONECTANDO...'
      : status === 'offline'
      ? 'INDISPONÍVEL'
      : status === 'paused'
      ? 'PAUSADA'
      : 'EM ESPERA // SEM AUTOPLAY';

  return (
    <section aria-label="RZERO RADIO">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">WEBRÁDIOS BRASILEIRAS &amp; SYNTH LOCAL // SEM AUTOPLAY</span>
          <h1 className="arcade-headline">
            RZERO <span>RADIO</span>
          </h1>
        </div>
        <p style={{ maxWidth: '460px', color: 'var(--ash)', fontSize: '0.9rem' }}>
          Canais de streaming online do Brasil voltados a cultura pop, synthwave, trilhas
          instrumentais, games e cena independente — sem frequências FM inventadas.
        </p>
      </div>

      <div className="radio-deck-layout">
        <div className="radio-tuner-unit">
          <div className="tuner-screen">
            <div className="tuner-freq-row">
              <div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    color: 'var(--ash)',
                    display: 'block',
                  }}
                >
                  IDENTIFICADOR DO CANAL
                </span>
                <div className="tuner-freq">{currentStation.channelLabel}</div>
              </div>
              <span
                className={`tuner-status-tag ${
                  status === 'playing'
                    ? 'live'
                    : status === 'loading'
                    ? 'loading'
                    : status === 'offline'
                    ? 'offline'
                    : ''
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <h2 className="tuner-station-title">{currentStation.name}</h2>
            <div className="tuner-location">
              {currentStation.city}/{currentStation.state} — {currentStation.country} &bull;{' '}
              {currentStation.category}
            </div>
            <p className="tuner-desc">{currentStation.description}</p>

            <canvas
              ref={canvasRef}
              width={540}
              height={80}
              className="eq-canvas"
              aria-label="Visualizador de áudio"
            />
          </div>

          <div className="tuner-controls-row">
            <button
              type="button"
              className={`btn-brutal ${status === 'playing' ? 'yellow' : 'primary'}`}
              onClick={() => {
                sfx.click();
                togglePlay();
              }}
            >
              {status === 'playing' || status === 'loading' ? '❚❚ PAUSAR' : '▶ REPRODUZIR'}
            </button>

            <button
              type="button"
              className="btn-brutal small"
              onClick={() => {
                sfx.click();
                toggleMute();
              }}
            >
              {muted || volume === 0 ? 'MUDO' : 'SOM ATIVO'}
            </button>

            {!currentStation.isSynthTape && currentStation.radiosBrUrl && (
              <a
                href={currentStation.radiosBrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-brutal small"
              >
                ↗ RADIOS.COM.BR
              </a>
            )}

            {currentStation.officialUrl && (
              <a
                href={currentStation.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-brutal small"
              >
                ↗ SITE OFICIAL
              </a>
            )}

            <div className="radio-vol-group">
              <label htmlFor="radio-vol-range">VOL</label>
              <input
                id="radio-vol-range"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
              />
              <span>{Math.round((muted ? 0 : volume) * 100)}%</span>
            </div>
          </div>

          {errorMessage && (
            <div className="radio-alert-box" role="status">
              <strong style={{ color: 'var(--yellow)', display: 'block', marginBottom: '0.35rem' }}>
                ESTAÇÃO INDISPONÍVEL NO NAVEGADOR — {currentStation.name.toUpperCase()}
              </strong>
              <p style={{ color: 'var(--bone)', marginBottom: '0.75rem' }}>{errorMessage}</p>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {currentStation.radiosBrUrl && (
                  <a
                    href={currentStation.radiosBrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-brutal yellow small"
                  >
                    ABRIR NO RADIOS.COM.BR ↗
                  </a>
                )}
                <button
                  type="button"
                  className="btn-brutal small"
                  onClick={() => selectStation('elektra', true)}
                >
                  TESTAR ELEKTRA RÁDIO (CH-02)
                </button>
                <button
                  type="button"
                  className="btn-brutal small"
                  onClick={() => selectStation('rzero-synth', true)}
                >
                  ATIVAR RZERO 8-BIT TAPE (SYNTH / LOCAL)
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="radio-station-rack" role="list" aria-label="Canais disponíveis">
          {stations.map((st) => {
            const isSelected = st.id === currentStation.id;
            return (
              <button
                key={st.id}
                type="button"
                className={`station-slot ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  sfx.click();
                  selectStation(st.id, false);
                }}
              >
                <div className="station-slot-head">
                  <span>{st.channelLabel}</span>
                  <span>
                    {st.city}/{st.state}
                  </span>
                </div>
                <div className="station-slot-name">
                  {st.name}{' '}
                  {isSelected && status === 'playing' && (
                    <span style={{ color: 'var(--red-bright)', fontSize: '0.78rem' }}>
                      ● REPRODUZINDO
                    </span>
                  )}
                </div>
                <div className="station-slot-meta">{st.category}</div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
