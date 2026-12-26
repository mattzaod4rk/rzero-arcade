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
            Um fliperama independente, estação de rádio subterrânea e caderno de traços construído
            sob medida para <strong>Rzero (@reronozero)</strong> — feito para quem curte ouvir um
            som, rabiscar ideias, trocar conversa boa e virar placar sem precisar de login, ficha
            paga ou burocracia.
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
              ◉ SINTONIZAR RZERO RADIO
            </button>
            <button
              type="button"
              className="btn-brutal"
              onClick={() => {
                sfx.click();
                onNavigate('mensagem');
              }}
            >
              ✉ LER DEDICATÓRIA DO NINHO
            </button>
          </div>
        </div>

        <aside className="hero-dossier">
          <div className="dossier-block accent-yellow">
            <div className="dossier-label">FICHA DO DESTINATÁRIO // NINHO</div>
            <h2
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.5rem',
                textTransform: 'uppercase',
                marginBottom: '0.4rem',
              }}
            >
              RZERO — {slotsUnlocked ? '3/3 SLOTS ATIVOS' : '0/3 SLOTS'}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--ash)', marginBottom: '0.75rem' }}>
              Coordenadas favoritas: <strong>parques</strong>, <strong>praias</strong> e{' '}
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
            <div className="dossier-label">SISTEMA &amp; SEGREDOS</div>
            <p style={{ fontSize: '0.88rem', color: 'var(--bone)', marginBottom: '0.75rem' }}>
              Todos os recordes ficam gravados no seu navegador. Experimente o modo 2 jogadores
              local no <strong>Pong</strong> e no <strong>Jogo da Velha</strong>, ou tente o código
              clássico <code>↑ ↑ ↓ ↓ ← → ← → B A</code> no teclado.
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
            <h3>10 GABINETES JOGÁVEIS</h3>
            <p>
              Snake, Tetris, Pong (1P/2P), Campo Minado, Memória, Flappy no Deserto, 2048, Jogo da
              Velha, Space Shooter e Simon Says — teclado e tela sensível ao toque.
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
            <span className="kicker-tag">SEÇÃO 03 // DESENHO &amp; CENÁRIOS</span>
            <h3>GALERIA &amp; CADERNO</h3>
            <p>
              Tríptico generativo de Parque, Praia e Deserto Ficcional + mesa de desenho livre para
              criar, salvar e baixar seus próprios rascunhos.
            </p>
          </div>
          <span className="poster-launch">ABRIR ATELIÊ →</span>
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
            <span className="kicker-tag">SEÇÃO 02 // SOM</span>
            <h3>RZERO RADIO BR</h3>
            <p>
              Emissoras brasileiras de games, cultura geek e trilhas + sintetizador 8-bit autoral
              que toca sem parar enquanto você navega.
            </p>
          </div>
          <span className="poster-launch">ABRIR SINTONIZADOR →</span>
        </button>
      </div>
    </section>
  );
};
