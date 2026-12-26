import React, { useState } from 'react';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { GameId } from '../types';
import { sfx } from '../utils/sfx';
import { SnakeGame } from '../games/SnakeGame';
import { TetrisGame } from '../games/TetrisGame';
import { PongGame } from '../games/PongGame';
import { MinesweeperGame } from '../games/MinesweeperGame';
import { MemoryGame } from '../games/MemoryGame';
import { FlappyGame } from '../games/FlappyGame';
import { Game2048 } from '../games/Game2048';
import { TicTacToeGame } from '../games/TicTacToeGame';
import { SpaceShooterGame } from '../games/SpaceShooterGame';
import { SimonGame } from '../games/SimonGame';

type FilterTab = 'all' | 'online' | 'multi' | 'action' | 'logic';

interface ArcadeSectionProps {
  activeGame: GameId | null;
  initialOnlineRoomCode?: string;
  onSelectGame: (id: GameId | null) => void;
  scores: Record<string, number>;
  playedGames: GameId[];
  onReportGameScore: (gameId: GameId, score: number) => boolean;
}

export const ArcadeSection: React.FC<ArcadeSectionProps> = ({
  activeGame,
  initialOnlineRoomCode,
  onSelectGame,
  scores,
  playedGames,
  onReportGameScore,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');

  if (activeGame) {
    const meta = GAMES_CATALOG.find((g) => g.id === activeGame)!;
    const best = scores[meta.id] ?? 0;
    const report = (val: number) => onReportGameScore(meta.id, val);

    const renderActiveGame = () => {
      switch (meta.id) {
        case 'snake':
          return <SnakeGame bestScore={best} onReportScore={report} />;
        case 'tetris':
          return <TetrisGame bestScore={best} onReportScore={report} />;
        case 'pong':
          return (
            <PongGame
              bestScore={best}
              onReportScore={report}
              initialOnlineRoomCode={initialOnlineRoomCode}
            />
          );
        case 'minesweeper':
          return <MinesweeperGame bestScore={best} onReportScore={report} />;
        case 'memory':
          return <MemoryGame bestScore={best} onReportScore={report} />;
        case 'flappy':
          return <FlappyGame bestScore={best} onReportScore={report} />;
        case 'game2048':
          return <Game2048 bestScore={best} onReportScore={report} />;
        case 'tictactoe':
          return (
            <TicTacToeGame
              bestScore={best}
              onReportScore={report}
              initialOnlineRoomCode={initialOnlineRoomCode}
            />
          );
        case 'spaceshooter':
          return <SpaceShooterGame bestScore={best} onReportScore={report} />;
        case 'simon':
          return <SimonGame bestScore={best} onReportScore={report} />;
      }
    };

    return (
      <section aria-label={`Gabinete ${meta.title}`}>
        <div className="cabinet-wrapper">
          <div className="cabinet-topbar">
            <div className="cabinet-title-group">
              <button
                type="button"
                className="btn-brutal small"
                onClick={() => {
                  sfx.click();
                  onSelectGame(null);
                }}
              >
                ← BANCADA ARCADE
              </button>
              <div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.7rem',
                    color: 'var(--yellow)',
                  }}
                >
                  GABINETE #{meta.index} &bull; {meta.tag}
                </span>
                <h2>{meta.title}</h2>
              </div>
            </div>

            <div className="cabinet-hud-metrics">
              <div className="hud-box">
                MELHOR MARCA{' '}
                <strong>
                  {best} {meta.scoreUnit}
                </strong>
              </div>
            </div>
          </div>

          <div className="cabinet-body">
            <div className="cabinet-stage">{renderActiveGame()}</div>

            <aside className="cabinet-sidebar">
              <div>
                <div className="sidebar-section">
                  <h4>SOBRE O JOGO</h4>
                  <p>{meta.shortDesc}</p>
                </div>

                <div className="sidebar-section" style={{ marginTop: '1rem' }}>
                  <h4>CONTROLES — TECLADO</h4>
                  <p>{meta.controlsDesktop}</p>
                </div>

                <div className="sidebar-section" style={{ marginTop: '1rem' }}>
                  <h4>CONTROLES — CELULAR / TOQUE</h4>
                  <p>{meta.controlsTouch}</p>
                </div>
              </div>

              <div>
                <div className="sidebar-section">
                  <h4>TROCA RÁPIDA DE GABINETE</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {GAMES_CATALOG.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className={`filter-chip ${g.id === meta.id ? 'active' : ''}`}
                        onClick={() => {
                          sfx.click();
                          onSelectGame(g.id);
                        }}
                      >
                        {g.index}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="cabinet-actions" style={{ marginTop: '1rem' }}>
                  <button
                    type="button"
                    className="btn-brutal small"
                    onClick={() => {
                      sfx.click();
                      onSelectGame(null);
                    }}
                  >
                    ← VER TODOS OS 10 JOGOS
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    );
  }

  const filteredGames = GAMES_CATALOG.filter((g) => {
    if (filter === 'online') return Boolean(g.hasOnline2P);
    if (filter === 'multi') return Boolean(g.hasLocal2P);
    if (filter === 'action') return ['snake', 'pong', 'spaceshooter', 'flappy'].includes(g.id);
    if (filter === 'logic')
      return ['tetris', 'minesweeper', 'game2048', 'memory', 'tictactoe', 'simon'].includes(g.id);
    return true;
  });

  return (
    <section aria-label="Coleção de Jogos RZERO ARCADE">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">
            10 JOGOS ORIGINAIS // SEM PRESSA // SALAS ONLINE &amp; RECORDES LOCAIS
          </span>
          <h1 className="arcade-headline">
            RZERO <span>ARCADE</span>
          </h1>
        </div>

        <div className="arcade-filter-bar" role="tablist" aria-label="Filtrar jogos">
          <button
            type="button"
            className={`filter-chip ${filter === 'all' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setFilter('all');
            }}
          >
            TODOS (10)
          </button>
          <button
            type="button"
            className={`filter-chip ${filter === 'online' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setFilter('online');
            }}
          >
            ONLINE POR CONVITE (2)
          </button>
          <button
            type="button"
            className={`filter-chip ${filter === 'multi' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setFilter('multi');
            }}
          >
            2P LOCAL
          </button>
          <button
            type="button"
            className={`filter-chip ${filter === 'action' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setFilter('action');
            }}
          >
            AÇÃO &amp; REFLEXO
          </button>
          <button
            type="button"
            className={`filter-chip ${filter === 'logic' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setFilter('logic');
            }}
          >
            PUZZLE &amp; MEMÓRIA
          </button>
        </div>
      </div>

      <div className="arcade-mosaic">
        {filteredGames.map((game) => {
          const rec = scores[game.id] ?? 0;
          const played = playedGames.includes(game.id);
          return (
            <button
              key={game.id}
              type="button"
              className={`game-poster size-${game.editorialSize} accent-${game.accent}`}
              onClick={() => {
                sfx.click();
                onSelectGame(game.id);
              }}
            >
              <div>
                <div className="poster-top">
                  <span className="poster-index">{game.index}</span>
                  <div className="poster-badges">
                    <span className="badge-pill">{game.tag}</span>
                    {game.hasOnline2P && <span className="badge-pill online">ONLINE</span>}
                    {game.hasLocal2P && <span className="badge-pill multi">2P LOCAL</span>}
                    {played && <span className="badge-pill played">JOGADO</span>}
                  </div>
                </div>

                <h2 className="poster-title">{game.title}</h2>
                <div className="poster-sub">{game.subtitle}</div>
                <p className="poster-desc">{game.shortDesc}</p>
              </div>

              <div className="poster-footer">
                <span className="poster-record">
                  RECORDE: <strong>{rec > 0 ? `${rec} ${game.scoreUnit}` : '---'}</strong>
                </span>
                <span className="poster-launch">JOGAR AGORA →</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
