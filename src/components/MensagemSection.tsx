import React, { useState } from 'react';
import { ACHIEVEMENTS_CATALOG } from '../utils/storage';
import { SectionId } from '../types';
import { sfx } from '../utils/sfx';

const OPTIMIZED_THOUGHTS = [
  'Pô aí cê lançou o pensamento otimizado viu? Se o jogo não pede login nem cartão, sobra 100% de RAM mental pra bater o recorde.',
  'Pensamento otimizado #02: Ligar a RZERO RADIO no mini-player e deixar o som rolando enquanto limpa 4 linhas seguidas no Tetris.',
  'Pensamento otimizado #03: Deserto bom é deserto na ficção — zero calor real, dois sóis no horizonte e estética vermelha e amarela.',
  'Pensamento otimizado #04: 0/3 slots ocupados significa espaço livre infinito pra ouvir música, desenhar, conversar e jogar.',
  'Pensamento otimizado #05: No Jogo da Velha contra a IA Imbatível, o empate estratégico já é vitória moral.',
];

export const MensagemSection: React.FC<{
  unlockedIds: string[];
  onNavigate: (s: SectionId) => void;
}> = ({ unlockedIds, onNavigate }) => {
  const [thoughtIdx, setThoughtIdx] = useState(0);

  return (
    <section aria-label="Mensagem do Amigo Secreto">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">AMIGO SECRETO CRIATIVO // NINHO</span>
          <h1 className="arcade-headline">
            PARA <span>RZERO</span>
          </h1>
        </div>
        <p style={{ maxWidth: '400px', color: 'var(--ash)', fontSize: '0.9rem' }}>
          Dedicatória oficial, terminal de conversa rápida e quadro de conquistas desbloqueadas na
          sua sessão.
        </p>
      </div>

      <div className="letter-layout">
        <article className="editorial-letter">
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
              color: 'var(--yellow)',
              marginBottom: '1rem',
            }}
          >
            DE: SEU AMIGO SECRETO DO NINHO &bull; PARA: RZERO (@RERONOZERO)
          </div>

          <h2
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '1.85rem',
              textTransform: 'uppercase',
              marginBottom: '1.1rem',
            }}
          >
            UM CANTO PRÓPRIO NA REDE, SEM PRAZO DE VALIDADE
          </h2>

          <p>
            Salve, <strong>Rzero</strong>! Quando saiu a ficha do Amigo Secreto Criativo do{' '}
            <strong>Ninho</strong> com suas pistas — <em>vermelho, amarelo e preto</em>;{' '}
            <em>parques, praias e desertos na ficção</em>; e as quatro coisas que movem o dia
            (<em>ouvir música, desenhar, conversar e jogar</em>) — a ideia pediu pra virar um lugar
            vivo que você pudesse abrir a qualquer hora.
          </p>

          <p>
            Nada de presente estático que a gente olha uma vez só: aqui tem <strong>10 jogos
            clássicos de fliperama</strong> feitos do zero pra jogar direto no navegador (sozinho ou
            dividindo a tela com alguém do lado), uma <strong>Rádio Underground</strong> sintonizada
            em emissoras brasileiras de trilhas de games e cultura pop, e um{' '}
            <strong>Caderno de Rascunho</strong> pra rabiscar quando bater aquela inspiração.
          </p>

          <p>
            Como você mesmo mandou no recado extra:{' '}
            <strong style={{ color: 'var(--yellow)' }}>
              “Pô aí cê lançou o pensamento otimizado viu?”
            </strong>{' '}
            — que esse universo digital te acompanhe em boas madrugadas de som, traço, resenha no
            Ninho e recordes quebrados!
          </p>

          <div
            style={{
              marginTop: '1.6rem',
              padding: '1.1rem',
              background: 'var(--bg-panel)',
              borderLeft: '4px solid var(--red)',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--yellow)',
                marginBottom: '0.35rem',
              }}
            >
              TERMINAL DE CONVERSA // PENSAMENTO OTIMIZADO #{thoughtIdx + 1}
            </div>
            <p style={{ marginBottom: '0.75rem', fontSize: '0.94rem' }}>
              {OPTIMIZED_THOUGHTS[thoughtIdx]}
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-brutal yellow small"
                onClick={() => {
                  sfx.click();
                  setThoughtIdx((i) => (i + 1) % OPTIMIZED_THOUGHTS.length);
                }}
              >
                ↻ PRÓXIMA IDEIA
              </button>
              <button
                type="button"
                className="btn-brutal primary small"
                onClick={() => {
                  sfx.click();
                  onNavigate('arcade');
                }}
              >
                ▶ VOLTAR PRO FLIPERAMA
              </button>
            </div>
          </div>
        </article>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="dossier-block">
            <div className="dossier-label">
              CONQUISTAS DESBLOQUEADAS ({unlockedIds.length}/{ACHIEVEMENTS_CATALOG.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {ACHIEVEMENTS_CATALOG.map((ach) => {
                const done = unlockedIds.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    style={{
                      padding: '0.75rem',
                      background: done ? 'rgba(255, 208, 0, 0.09)' : 'var(--bg-void)',
                      border: `1px solid ${done ? 'var(--yellow)' : 'var(--line-strong)'}`,
                      opacity: done ? 1 : 0.6,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.7rem',
                        color: done ? 'var(--yellow)' : 'var(--ash)',
                      }}
                    >
                      <span>{ach.code}</span>
                      <span>{done ? '★ DESBLOQUEADA' : 'BLOQUEADA'}</span>
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-arcade)',
                        fontWeight: 700,
                        fontSize: '1rem',
                        marginTop: '0.15rem',
                      }}
                    >
                      {ach.title}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ash)' }}>
                      {ach.description}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
