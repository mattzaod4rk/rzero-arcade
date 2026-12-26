export type SectionId = 'universo' | 'arcade' | 'radio' | 'galeria' | 'mensagem';

export type GameId =
  | 'snake'
  | 'tetris'
  | 'pong'
  | 'minesweeper'
  | 'memory'
  | 'flappy'
  | 'game2048'
  | 'tictactoe'
  | 'spaceshooter'
  | 'simon';

export interface GameMeta {
  id: GameId;
  index: string;
  title: string;
  subtitle: string;
  tag: string;
  accent: 'red' | 'yellow' | 'bone';
  hasLocal2P?: boolean;
  hasOnline2P?: boolean;
  scoreUnit: 'pts' | 'tempo' | 'nível' | 'vitórias';
  lowerIsBetter?: boolean;
  shortDesc: string;
  controlsDesktop: string;
  controlsTouch: string;
  editorialSize: 'hero' | 'wide' | 'tall' | 'standard';
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
}

export interface RadioStation {
  id: string;
  channelLabel: string;
  code: string;
  name: string;
  city: string;
  state: string;
  country: string;
  category: string;
  description: string;
  radiosBrUrl?: string;
  officialUrl?: string;
  streamUrls: string[];
  isSynthTape?: boolean;
  isOptionalAnime?: boolean;
  note?: string;
}
