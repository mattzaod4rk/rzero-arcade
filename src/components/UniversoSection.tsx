import React from 'react';
import { SectionId } from '../types';
import { sfx } from '../utils/sfx';

interface UniversoProps {
  onNavigate: (section: SectionId) => void;
  playedCount: number;
  recordsCount: number;
  achievementsCount: number;
  slotsUnlocked: boolean;
  onTriggerEasterEgg: () => void;
}

export const UniversoSection: React.FC<UniversoProps> = ({
  onNavigate,
  playedCount,
  recordsCount,
  achievementsCount,
  slotsUnlocked,
  onTriggerEasterEgg,
}) => {
  return (
    <section aria-label="Universo Principal RZERO">
      <div className="universo-grid">
        <div className="hero-manifesto">
          <div className="hero-stripe" aria-hidden="true" />
          <span className="kicker-tag">
            AMIGO SECRETO CRIATIVO DO NINHO // EDIÇÃO @RERONOZERO
          </span>

          <h1 className="hero-title">
            RZERO <span className="stroke-red">ARCADE</span>
            <span className="stroke-yellow">&amp; FREQUÊNCIA</span>
          </h1>

          <p className="hero-lead">
            Um fliperama independente, central de webrádios brasileiras e ateliê digital construído
            sob medida para <strong>Rzero (@reronozero)</strong> — feito para quem curte ouvir um
            bom som, desenhar, trocar ideia e jogar no próprio ritmo, sem login e sem burocracia.
          </p>

          <blockquote className="hero-quote-box">
            “Pô aí cê lançou o pensamento otimizado viu?”
            <cite>— Recado oficial do @reronozero &bull; Protocolo base de todo este site</cite>
          </blockquote>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn-brutal primary"
              onClick={() => {
                sfx.click();
                onNavigate('arcade');
              }}
            >
              ▶ EXPLORAR OS 10 JOGOS
            </button>
            <button
              type="button"
              className="btn-brutal yellow"
              onClick={() => {
                sfx.click();
                onNavigate('radio');
              }}
            >
              ◉ OUVIR RZERO RADIO
            </button>
            <button
              type="button"
              className="btn-brutal"
              onClick={() => {
                sfx.click();
                onNavigate('galeria');
              }}
            >
              ◈ WALLPAPERS &amp; GALERIA
            </button>
          </div>
        </div>

        <aside className="hero-dossier">
          <div className="dossier-block accent-yellow">
            <div className="dossier-label">FICHA DO DESTINATÁRIO // NINHO</div>
            <h2
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: 'clamp(1.2rem, 2vw, 1.5rem)',
                textTransform: 'uppercase',
                marginBottom: '0.4rem',
              }}
            >
              RZERO — {slotsUnlocked ? '3/3 SLOTS ATIVOS' : '0/3 SLOTS'}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--ash)', marginBottom: '0.75rem' }}>
              Cenários favoritos: <strong>parques</strong>, <strong>praias</strong> e{' '}
              <strong>desertos (na ficção)</strong>. Paleta calibrada em vermelho, amarelo e preto.
            </p>

            <div className="dossier-stat-row">
              <div className="stat-cell">
                <div className="stat-val">{playedCount}/10</div>
                <div className="stat-key">JOGOS TESTADOS</div>
              </div>
              <div className="stat-cell">
                <div className="stat-val">{recordsCount}</div>
                <div className="stat-key">RECORDES SALVOS</div>
              </div>
              <div className="stat-cell">
                <div className="stat-val">{achievementsCount}/7</div>
                <div className="stat-key">CONQUISTAS</div>
              </div>
            </div>
          </div>

          <div className="dossier-block">
            <div className="dossier-label">CONFORTO, MULTIPLAYER &amp; SEGREDOS</div>
            <p style={{ fontSize: '0.88rem', color: 'var(--bone)', marginBottom: '0.75rem' }}>
              Dificuldades relaxadas por padrão, controle de animações e som no topo, salas online
              por convite no <strong>Pong</strong> e no <strong>Jogo da Velha</strong>, além do
              código secreto <code>↑ ↑ ↓ ↓ ← → ← → B A</code>.
            </p>
            <button
              type="button"
              className="btn-brutal small"
              onClick={() => {
                sfx.click();
                onTriggerEasterEgg();
              }}
            >
              {slotsUnlocked
                ? '★ PENSAMENTO OTIMIZADO ATIVO (3/3)'
                : '⚡ OTIMIZAR SLOTS (0/3 → 3/3)'}
            </button>
          </div>
        </aside>
      </div>

      <div className="universo-portals">
        <button
          type="button"
          className="portal-strip"
          onClick={() => {
            sfx.click();
            onNavigate('arcade');
          }}
        >
          <div>
            <span className="kicker-tag">SEÇÃO 01 // FLIPERAMA</span>
            <h3>10 GABINETES + SALAS ONLINE</h3>
            <p>
              Snake, Tetris, Pong (Local &amp; Online), Campo Minado, Memória Fotográfica, Flappy
              no Deserto, 2048 com Desfazer, Jogo da Velha (Local &amp; Online), Space Shooter e
              Simon Says.
            </p>
          </div>
          <span className="poster-launch">ENTRAR NO ARCADE →</span>
        </button>

        <button
          type="button"
          className="portal-strip"
          onClick={() => {
            sfx.click();
            onNavigate('galeria');
          }}
        >
          <div>
            <span className="kicker-tag">SEÇÃO 03 // ARTE &amp; WALLPAPERS</span>
            <h3>GALERIA, WALLPAPERS &amp; TRAÇO</h3>
            <p>
              Tríptico de Parque, Praia e Deserto Ficcional, coleção de Wallpapers RZERO (Desktop
              1920×1080 e Celular 1080×1920) e mesa de desenho livre.
            </p>
          </div>
          <span className="poster-launch">ABRIR GALERIA →</span>
        </button>

        <button
          type="button"
          className="portal-strip"
          onClick={() => {
            sfx.click();
            onNavigate('radio');
          }}
        >
          <div>
            <span className="kicker-tag">SEÇÃO 02 // WEBRÁDIOS</span>
            <h3>RZERO RADIO BR</h3>
            <p>
              Canais brasileiros de synthwave, trilhas instrumentais, cultura pop e games +
              sintetizador 8-bit local que continua tocando enquanto você navega.
            </p>
          </div>
          <span className="poster-launch">ABRIR CANAIS →</span>
        </button>
      </div>
    </section>
  );
};
