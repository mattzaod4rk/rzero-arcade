import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { RadioStation } from '../types';
import { RADIO_STATIONS } from '../data/radioStations';
import { getRadioPrefs, setRadioPrefs } from '../utils/storage';
import { sfx } from '../utils/sfx';

export type RadioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'offline';

interface RadioContextValue {
  stations: RadioStation[];
  currentStation: RadioStation;
  status: RadioStatus;
  errorMessage: string | null;
  volume: number;
  muted: boolean;
  dockMinimized: boolean;
  selectStation: (id: string, autoPlay?: boolean) => void;
  togglePlay: () => void;
  stop: () => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  setDockMinimized: (val: boolean) => void;
}

const RadioContext = createContext<RadioContextValue | null>(null);

export const RadioProvider: React.FC<{
  children: React.ReactNode;
  onUnlockAchievement?: (id: string) => void;
}> = ({ children, onUnlockAchievement }) => {
  const initialPrefs = getRadioPrefs();
  const initialStation =
    RADIO_STATIONS.find((s) => s.id === initialPrefs.stationId) || RADIO_STATIONS[0];

  const [currentStation, setCurrentStation] = useState<RadioStation>(initialStation);
  const [status, setStatus] = useState<RadioStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [volume, setVolumeState] = useState<number>(initialPrefs.volume);
  const [muted, setMuted] = useState<boolean>(false);
  const [dockMinimized, setDockMinimized] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const clearPendingTimeout = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = muted ? 0 : volume;
    audioRef.current = audio;

    return () => {
      clearPendingTimeout();
      audio.pause();
      audio.src = '';
      sfx.stopChiptuneTape();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const effective = muted ? 0 : volume;
    if (audioRef.current) {
      audioRef.current.volume = effective;
    }
    sfx.setChiptuneTapeVolume(effective);
    setRadioPrefs(currentStation.id, volume);
  }, [volume, muted, currentStation.id]);

  const startPlaybackForStation = useCallback(
    (station: RadioStation, streamIdx = 0) => {
      clearPendingTimeout();
      setErrorMessage(null);
      sfx.stopChiptuneTape();

      const audio = audioRef.current;
      if (audio) {
        audio.onplaying = null;
        audio.onerror = null;
        audio.onstalled = null;
        audio.onwaiting = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }

      if (station.isSynthTape) {
        sfx.startChiptuneTape(muted ? 0 : volume);
        setStatus('playing');
        onUnlockAchievement?.('radio_tuned');
        return;
      }

      if (!station.streamUrls || station.streamUrls.length === 0) {
        setStatus('offline');
        setErrorMessage(
          station.note ||
            'Esta estação não disponibiliza stream HTML5 direto para reprodução no navegador. Você pode abri-la diretamente no Radios.com.br.'
        );
        return;
      }

      if (!audio) return;

      const targetUrl = station.streamUrls[streamIdx];
      setStatus('loading');

      let settled = false;
      const handleFailure = () => {
        if (settled) return;
        settled = true;
        clearPendingTimeout();
        const nextIdx = streamIdx + 1;
        if (nextIdx < station.streamUrls.length) {
          startPlaybackForStation(station, nextIdx);
        } else {
          audio.pause();
          setStatus('offline');
          setErrorMessage(
            `A transmissão online da ${station.name} está indisponível ou fora do ar no momento. As demais estações continuam funcionando normalmente.`
          );
        }
      };

      audio.onplaying = () => {
        if (audio.paused || audio.readyState < 2) return;
        settled = true;
        clearPendingTimeout();
        setStatus('playing');
        setErrorMessage(null);
        onUnlockAchievement?.('radio_tuned');
      };

      audio.onerror = () => {
        handleFailure();
      };

      timeoutRef.current = window.setTimeout(() => {
        if (audio.paused || audio.readyState < 2) {
          handleFailure();
        }
      }, 8500);

      audio.src = targetUrl;
      audio.volume = muted ? 0 : volume;
      audio.play().catch(() => {
        handleFailure();
      });
    },
    [muted, volume, onUnlockAchievement]
  );

  const selectStation = useCallback(
    (id: string, autoPlay = false) => {
      const found = RADIO_STATIONS.find((s) => s.id === id);
      if (!found) return;
      const wasPlaying = status === 'playing' || status === 'loading';
      setCurrentStation(found);
      setRadioPrefs(found.id, volume);

      clearPendingTimeout();
      sfx.stopChiptuneTape();
      if (audioRef.current) {
        audioRef.current.onplaying = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
      }

      if (autoPlay || wasPlaying) {
        startPlaybackForStation(found, 0);
      } else {
        setStatus('idle');
        setErrorMessage(null);
      }
    },
    [status, volume, startPlaybackForStation]
  );

  const togglePlay = useCallback(() => {
    if (status === 'playing' || status === 'loading') {
      clearPendingTimeout();
      sfx.stopChiptuneTape();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setStatus('paused');
    } else {
      startPlaybackForStation(currentStation, 0);
    }
  }, [status, currentStation, startPlaybackForStation]);

  const stop = useCallback(() => {
    clearPendingTimeout();
    sfx.stopChiptuneTape();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
    }
    setStatus('idle');
  }, []);

  const setVolume = useCallback(
    (val: number) => {
      const clamped = Math.max(0, Math.min(1, val));
      setVolumeState(clamped);
      if (clamped > 0 && muted) {
        setMuted(false);
      }
    },
    [muted]
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  return (
    <RadioContext.Provider
      value={{
        stations: RADIO_STATIONS,
        currentStation,
        status,
        errorMessage,
        volume,
        muted,
        dockMinimized,
        selectStation,
        togglePlay,
        stop,
        setVolume,
        toggleMute,
        setDockMinimized,
      }}
    >
      {children}
    </RadioContext.Provider>
  );
};

export function useRadio(): RadioContextValue {
  const ctx = useContext(RadioContext);
  if (!ctx) throw new Error('useRadio must be used inside RadioProvider');
  return ctx;
}
