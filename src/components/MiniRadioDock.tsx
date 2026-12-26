import React from 'react';
import { useRadio } from '../context/RadioContext';
import { SectionId } from '../types';
import { sfx } from '../utils/sfx';

export const MiniRadioDock: React.FC<{
  currentSection: SectionId;
  onNavigateRadio: () => void;
}> = ({ currentSection, onNavigateRadio }) => {
  const {
    currentStation,
    status,
    muted,
    volume,
    dockMinimized,
    togglePlay,
    toggleMute,
    setDockMinimized,
  } = useRadio();

  // Hide mini-dock while already viewing the full RZERO RADIO section
  if (currentSection === 'radio') return null;

  const isPlaying = status === 'playing';

  if (dockMinimized) {
    return (
      <div className="mini-radio-dock minimized" aria-label="Mini player RZERO RADIO">
        <div className={`mini-eq-bars ${isPlaying ? 'playing' : ''}`}>
          <span />
          <span />
          <span />
        </div>
        <button
          type="button"
          className="sfx-mute-btn"
          onClick={() => {
            sfx.click();
            togglePlay();
          }}
          title={isPlaying ? 'Pausar rádio' : 'Reproduzir rádio'}
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>
        <button
          type="button"
          className="sfx-mute-btn"
          onClick={() => setDockMinimized(false)}
          title="Expandir player da rádio"
        >
          {currentStation.freq} ▴
        </button>
      </div>
    );
  }

  return (
    <div className="mini-radio-dock" aria-label="Player flutuante RZERO RADIO">
      <div className={`mini-eq-bars ${isPlaying ? 'playing' : ''}`}>
        <span />
        <span />
        <span />
      </div>

      <button
        type="button"
        className="mini-radio-info"
        onClick={onNavigateRadio}
        style={{ textAlign: 'left' }}
        title="Abrir painel completo da RZERO RADIO"
      >
        <span className="mini-radio-freq">
          RZERO RADIO &bull; {currentStation.freq}{' '}
          {status === 'loading' ? '(SINTONIZANDO...)' : status === 'offline' ? '(OFFLINE)' : ''}
        </span>
        <span className="mini-radio-name">{currentStation.name}</span>
      </button>

      <button
        type="button"
        className="sfx-mute-btn"
        onClick={() => {
          sfx.click();
          togglePlay();
        }}
        title={isPlaying ? 'Pausar' : 'Tocar'}
      >
        {isPlaying ? '❚❚' : '▶'}
      </button>

      <button
        type="button"
        className={`sfx-mute-btn ${muted || volume === 0 ? 'muted' : ''}`}
        onClick={() => {
          sfx.click();
          toggleMute();
        }}
        title="Silenciar rádio"
      >
        {muted || volume === 0 ? 'MUTE' : 'SOM'}
      </button>

      <button
        type="button"
        className="sfx-mute-btn"
        onClick={() => setDockMinimized(true)}
        title="Minimizar player"
      >
        ▾
      </button>
    </div>
  );
};
