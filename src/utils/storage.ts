import { Achievement, GameId } from '../types';

const KEYS = {
  SCORES: 'rzero_arcade_scores_v1',
  PLAYED: 'rzero_arcade_played_v1',
  ACHIEVEMENTS: 'rzero_achievements_v1',
  SFX_VOL: 'rzero_sfx_vol_v1',
  SFX_MUTE: 'rzero_sfx_mute_v1',
  REDUCED_MOTION: 'rzero_reduced_motion_v1',
  RADIO_STATION: 'rzero_radio_station_v1',
  RADIO_VOL: 'rzero_radio_vol_v1',
  SKETCHES: 'rzero_sketches_v1',
  SLOTS_UNLOCKED: 'rzero_slots_unlocked_v1',
  NICKNAME: 'rzero_online_nick_v1',
};

export const ACHIEVEMENTS_CATALOG: Achievement[] = [
  {
    id: 'first_boot',
    code: 'SLOT-01',
    title: 'FICHA INSERIDA',
    description: 'Iniciou sua primeira partida no RZERO ARCADE.',
  },
  {
    id: 'first_record',
    code: 'REC-01',
    title: 'NOVO RECORDE LOCAL',
    description: 'Registrou ou superou uma pontuação máxima em qualquer gabinete.',
  },
  {
    id: 'arcade_explorer',
    code: 'ARC-05',
    title: 'ROTA DO FLIPERAMA',
    description: 'Experimentou pelo menos 5 jogos diferentes da coleção.',
  },
  {
    id: 'arcade_master',
    code: 'ARC-10',
    title: 'ZEROU A BANCADA',
    description: 'Jogou todos os 10 gabinetes do RZERO ARCADE.',
  },
  {
    id: 'radio_tuned',
    code: 'WEB-CH',
    title: 'CONEXÃO SUBTERRÂNEA',
    description: 'Conectou e reproduziu um canal de áudio na RZERO RADIO.',
  },
  {
    id: 'artist_sketch',
    code: 'ART-01',
    title: 'TRAÇO NO DESERTO',
    description: 'Salvou ou exportou uma arte original ou papel de parede na Galeria.',
  },
  {
    id: 'pensamento_otimizado',
    code: 'OPT-3/3',
    title: 'PENSAMENTO OTIMIZADO',
    description: 'Desbloqueou os 3/3 slots secretos do @reronozero!',
  },
];

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function getHighScores(): Record<string, number> {
  return safeGet<Record<string, number>>(KEYS.SCORES, {});
}

export function getHighScore(key: string): number {
  const scores = getHighScores();
  return scores[key] ?? 0;
}

export function saveHighScore(key: string, score: number, lowerIsBetter = false): boolean {
  if (score <= 0) return false;
  const scores = getHighScores();
  const prev = scores[key];
  const isNew =
    prev === undefined || prev === 0 || (lowerIsBetter ? score < prev : score > prev);
  if (isNew) {
    scores[key] = score;
    safeSet(KEYS.SCORES, scores);
  }
  return isNew;
}

export function markGamePlayed(gameId: GameId): GameId[] {
  const played = safeGet<GameId[]>(KEYS.PLAYED, []);
  if (!played.includes(gameId)) {
    const next = [...played, gameId];
    safeSet(KEYS.PLAYED, next);
    return next;
  }
  return played;
}

export function getPlayedGames(): GameId[] {
  return safeGet<GameId[]>(KEYS.PLAYED, []);
}

export function getUnlockedAchievements(): string[] {
  return safeGet<string[]>(KEYS.ACHIEVEMENTS, []);
}

export function unlockAchievementStore(id: string): boolean {
  const list = getUnlockedAchievements();
  if (list.includes(id)) return false;
  safeSet(KEYS.ACHIEVEMENTS, [...list, id]);
  return true;
}

export function getSfxPrefs(): { volume: number; muted: boolean } {
  return {
    volume: safeGet<number>(KEYS.SFX_VOL, 0.5),
    muted: safeGet<boolean>(KEYS.SFX_MUTE, false),
  };
}

export function setSfxPrefs(volume: number, muted: boolean): void {
  safeSet(KEYS.SFX_VOL, volume);
  safeSet(KEYS.SFX_MUTE, muted);
}

export function getInitialReducedMotion(): boolean {
  try {
    const raw = localStorage.getItem(KEYS.REDUCED_MOTION);
    if (raw !== null) return JSON.parse(raw) as boolean;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // ignore
  }
  return false;
}

export function setReducedMotionStore(val: boolean): void {
  safeSet(KEYS.REDUCED_MOTION, val);
}

export function getRadioPrefs(): { stationId: string; volume: number } {
  return {
    stationId: safeGet<string>(KEYS.RADIO_STATION, 'mirai'),
    volume: safeGet<number>(KEYS.RADIO_VOL, 0.7),
  };
}

export function setRadioPrefs(stationId: string, volume: number): void {
  safeSet(KEYS.RADIO_STATION, stationId);
  safeSet(KEYS.RADIO_VOL, volume);
}

export interface SavedSketch {
  id: string;
  title: string;
  date: string;
  dataUrl: string;
}

export function getSavedSketches(): SavedSketch[] {
  return safeGet<SavedSketch[]>(KEYS.SKETCHES, []);
}

export function saveSketchToStore(sketch: SavedSketch): SavedSketch[] {
  const list = getSavedSketches();
  const next = [sketch, ...list].slice(0, 8);
  safeSet(KEYS.SKETCHES, next);
  return next;
}

export function deleteSketchFromStore(id: string): SavedSketch[] {
  const next = getSavedSketches().filter((s) => s.id !== id);
  safeSet(KEYS.SKETCHES, next);
  return next;
}

export function getSlotsUnlocked(): boolean {
  return safeGet<boolean>(KEYS.SLOTS_UNLOCKED, false);
}

export function setSlotsUnlockedStore(val: boolean): void {
  safeSet(KEYS.SLOTS_UNLOCKED, val);
}

export function getStoredNickname(): string {
  return safeGet<string>(KEYS.NICKNAME, '');
}

export function setStoredNickname(nick: string): void {
  safeSet(KEYS.NICKNAME, nick.slice(0, 18));
}
