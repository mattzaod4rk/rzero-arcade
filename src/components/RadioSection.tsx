import React, { useEffect, useRef } from 'react';
import { useRadio } from '../context/RadioContext';
import { sfx } from '../utils/sfx';

export const RadioSection: React.FC = () => {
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

  // Reactive Audio Spectrum & Oscilloscope Visualization
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const bars = 32;
    const heights = new Array<number>(bars).fill(4);

    const render = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#060609';
      ctx.fillRect(0, 0, w, h);

      // Background technical grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let y = 16; y < h; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const activeEnergy = status === 'playing' && !muted ? Math.max(0.18, volume) : 0;
      const barW = Math.floor((w - (bars - 1) * 4) / bars);

      for (let i = 0; i < bars; i++) {
        let target = 4;
        if (activeEnergy > 0) {
          const waveA = Math.sin(time * 0.008 + i * 0.45) * 0.5 + 0.5;
          const waveB = Math.cos(time * 0.013 - i * 0.28) * 0.5 + 0.5;
          const jitter = Math.sin(time * 0.031 + i * 1.7) * 0.25 + 0.25;
          const envelope = 1 - Math.abs(i - bars * 0.38) / (bars * 0.85);
          target = Math.max(
            6,
            Math.min(h - 10, (waveA * 0.5 + waveB * 0.35 + jitter * 0.3) * h * activeEnergy * Math.max(0.35, envelope))
          );
        } else if (status === 'loading') {
          const scan = Math.sin(time * 0.009 - i * 0.35) * 0.5 + 0.5;
          target = 4 + scan * 18;
        }

        heights[i] += (target - heights[i]) * 0.26;
        const bh = Math.round(heights[i]);
        const x = i * (barW + 4) + 4;
        const y = h - bh - 4;

        ctx.fillStyle = bh > h * 0.62 ? '#FFD000' : '#E62429';
        ctx.fillRect(x, y, barW, bh);

        // Peak phosphor cap
        ctx.fillStyle = '#F3EFE6';
        ctx.fillRect(x, Math.max(2, y - 3), barW, 2);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [status, volume, muted]);

  const statusLabel =
    status === 'playing'
      ? 'NO AR // TRANSMITINDO'
      : status === 'loading'
      ? 'SINTONIZANDO SINAL...'
      : status === 'offline'
      ? 'SINAL EXTERNO INDISPONÍVEL'
      : status === 'paused'
      ? 'PAUSADO'
      : 'EM ESPERA // CLIQUE EM PLAY';

  return (
    <section aria-label="RZERO RADIO">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">RECEPTOR SUBTERRÂNEO // SEM AUTOPLAY</span>
          <h1 className="arcade-headline">
            RZERO <span>RADIO</span>
          </h1>
        </div>
        <p style={{ maxWidth: '420px', color: 'var(--ash)', fontSize: '0.9rem' }}>
          Trilhas de videogames, cultura geek, conversas e sons do Brasil. A música continua
          tocando no mini-player enquanto você joga no Arcade ou desenha na Galeria.
        </p>
      </div>

      <div className="radio-deck-layout">
        {/* Main Hardware Tuner Unit */}
        <div className="radio-tuner-unit">
          <div className="tuner-screen">
            <div className="tuner-freq-row">
              <div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem',
                    color: 'var(--ash)',
                    display: 'block',
                  }}
                >
                  CANAL {currentStation.code} // BANDA WEB-BR
                </span>
                <div className="tuner-freq">{currentStation.freq}</div>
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
              width={560}
              height={84}
              className="eq-canvas"
              aria-label="Visualizador de espectro de áudio"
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
              {muted || volume === 0 ? '🔇 MUDO' : '🔊 ÁUDIO'}
            </button>

            {!currentStation.isSynthTape && (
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
                AVISO DE TRANSMISSÃO — {currentStation.name.toUpperCase()}
              </strong>
              <p style={{ color: 'var(--bone)', marginBottom: '0.75rem' }}>{errorMessage}</p>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <a
                  href={currentStation.radiosBrUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-brutal yellow small"
                >
                  OUVIR DIRETO NO RADIOS.COM.BR ↗
                </a>
                <button
                  type="button"
                  className="btn-brutal small"
                  onClick={() => selectStation('mirai', true)}
                >
                  SINTONIZAR RÁDIO MIRAI (AO VIVO)
                </button>
                <button
                  type="button"
                  className="btn-brutal small"
                  onClick={() => selectStation('rzero-synth', true)}
                >
                  TOCAR FITA 8-BIT RZERO
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Station Selector Rack */}
        <div className="radio-station-rack" role="list" aria-label="Estações disponíveis">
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
                  <span>
                    {st.code} // {st.freq}
                  </span>
                  <span>
                    {st.city}/{st.state}
                  </span>
                </div>
                <div className="station-slot-name">
                  {st.name}{' '}
                  {isSelected && status === 'playing' && (
                    <span style={{ color: 'var(--red-bright)', fontSize: '0.8rem' }}>● NO AR</span>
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
