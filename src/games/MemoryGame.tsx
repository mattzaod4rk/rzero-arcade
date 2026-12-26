import React, { useCallback, useEffect, useState } from 'react';
import { sfx } from '../utils/sfx';

interface GameProps {
  bestScore: number;
  onReportScore: (score: number) => boolean;
}

type LevelKey = 'l1' | 'l2' | 'l3';
type Phase = 'start' | 'playing' | 'paused' | 'won';

interface CardItem {
  uid: number;
  photoId: number;
  flipped: boolean;
  matched: boolean;
}

interface LicensedPhoto {
  src: string;
  label: string;
  theme: string;
  author: string;
  license: string;
  sourceName: string;
  sourceUrl: string;
}

export const LICENSED_MEMORY_PHOTOS: LicensedPhoto[] = [
  {
    src: '/memory-photos/01-desert.jpg',
    label: 'DUNAS DO DESERTO',
    theme: 'Deserto & Paisagem',
    author: 'Rawpixel Archive',
    license: 'CC0 1.0 (Domínio Público)',
    sourceName: 'Rawpixel / Openverse',
    sourceUrl: 'https://www.rawpixel.com/image/5916961/image-public-domain-free-landscape',
  },
  {
    src: '/memory-photos/02-beach.jpg',
    label: 'PRAIA AO ENTARDECER',
    theme: 'Praias & Oceanos',
    author: 'Steenaire',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/58189808@N03/9900425056',
  },
  {
    src: '/memory-photos/03-park.jpg',
    label: 'PARQUE NOTURNO',
    theme: 'Parques & Natureza',
    author: 'Horosho.Gromko.',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/76958872@N05/51678649116',
  },
  {
    src: '/memory-photos/04-stars.jpg',
    label: 'VIA LÁCTEA',
    theme: 'Céu Estrelado',
    author: 'Yellowstone National Park (NPS)',
    license: 'Public Domain Mark 1.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/80223459@N05/14582291897',
  },
  {
    src: '/memory-photos/05-canyon.jpg',
    label: 'HORIZONTE ÁRIDO',
    theme: 'Paisagem Ficcional',
    author: 'Rawpixel Archive',
    license: 'CC0 1.0 (Domínio Público)',
    sourceName: 'Rawpixel / Openverse',
    sourceUrl: 'https://www.rawpixel.com/image/5917297/image-public-domain-free-landscape',
  },
  {
    src: '/memory-photos/06-arcade.jpg',
    label: 'CONTROLES ARCADE',
    theme: 'Videogames Retrô',
    author: 'PattayaPatrol',
    license: 'CC BY-SA 4.0',
    sourceName: 'Wikimedia Commons',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:DFC_0797_Close-up_of_a_row_of_retro_arcade_game_joysticks_glowing_with_neon_blue_and_pink_lights.jpg',
  },
  {
    src: '/memory-photos/07-headphones.jpg',
    label: 'FONES DE ESTÚDIO',
    theme: 'Ouvir Música',
    author: 'GuitarChalk',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/161844010@N02/46173306114',
  },
  {
    src: '/memory-photos/08-vinyl.jpg',
    label: 'VITROLA & VINIL',
    theme: 'Música Analógica',
    author: 'nan palmero',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/97402086@N00/9759224905',
  },
  {
    src: '/memory-photos/09-abstract.jpg',
    label: 'FEIXES ABSTRATOS',
    theme: 'Arte Abstrata',
    author: 'kevin dooley',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/12836528@N00/4160256672',
  },
  {
    src: '/memory-photos/10-guitar.jpg',
    label: 'VIOLÃO ACÚSTICO',
    theme: 'Instrumentos Musicais',
    author: 'geishaboy500',
    license: 'CC BY 2.0',
    sourceName: 'Flickr / Openverse',
    sourceUrl: 'https://www.flickr.com/photos/49503154413@N01/3077574029',
  },
];

const LEVELS: Record<LevelKey, { name: string; pairs: number; cols: number; base: number }> = {
  l1: { name: 'RELAXADO (12 CARTAS)', pairs: 6, cols: 4, base: 600 },
  l2: { name: 'NORMAL (16 CARTAS)', pairs: 8, cols: 4, base: 1000 },
  l3: { name: 'COMPLETO (20 CARTAS)', pairs: 10, cols: 5, base: 1500 },
};

export const MemoryGame: React.FC<GameProps> = ({ bestScore, onReportScore }) => {
  const [level, setLevel] = useState<LevelKey>('l1');
  const [phase, setPhase] = useState<Phase>('start');
  const [cards, setCards] = useState<CardItem[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  const startLevel = useCallback((lv: LevelKey) => {
    sfx.click();
    setLevel(lv);
    const { pairs } = LEVELS[lv];
    const deck: CardItem[] = [];
    for (let i = 0; i < pairs; i++) {
      deck.push({ uid: i * 2, photoId: i, flipped: false, matched: false });
      deck.push({ uid: i * 2 + 1, photoId: i, flipped: false, matched: false });
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    setCards(deck);
    setPicked([]);
    setLocked(false);
    setMoves(0);
    setScore(0);
    setStreak(0);
    setIsNewRecord(false);
    setPhase('playing');
  }, []);

  const handleCardClick = (idx: number) => {
    if (phase !== 'playing' || locked) return;
    const target = cards[idx];
    if (target.flipped || target.matched) return;

    sfx.flip();
    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextPicked = [...picked, idx];
    setCards(nextCards);
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [aIdx, bIdx] = nextPicked;
      const cardA = nextCards[aIdx];
      const cardB = nextCards[bIdx];

      if (cardA.photoId === cardB.photoId) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        const gained = 120 + nextStreak * 35;
        const updatedScore = score + gained;
        setScore(updatedScore);
        if (onReportScore(updatedScore)) setIsNewRecord(true);
        sfx.score();

        const matchedDeck = nextCards.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        setCards(matchedDeck);
        setPicked([]);

        if (matchedDeck.every((c) => c.matched)) {
          // Non-punitive gentle bonus for completion without rushing
          const completionBonus = Math.max(200, LEVELS[level].base - nextMoves * 12);
          const total = updatedScore + completionBonus;
          setScore(total);
          sfx.win();
          if (onReportScore(total)) setIsNewRecord(true);
          setPhase('won');
        }
      } else {
        setStreak(0);
        setLocked(true);
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === aIdx || i === bIdx ? { ...c, flipped: false } : c))
          );
          setPicked([]);
          setLocked(false);
        }, 780);
      }
    }
  };

  useEffect(() => {
    if (cards.length === 0) {
      const { pairs } = LEVELS.l1;
      const preview: CardItem[] = Array.from({ length: pairs * 2 }, (_, idx) => ({
        uid: idx,
        photoId: Math.floor(idx / 2),
        flipped: false,
        matched: false,
      }));
      setCards(preview);
    }
  }, [cards.length]);

  const cols = LEVELS[level].cols;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          gap: '0.55rem',
          marginBottom: '0.7rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          TENTATIVAS <strong>{moves}</strong>
        </div>
        <div className="hud-box">
          SEQUÊNCIA <strong>×{streak}</strong>
        </div>
        <div className="hud-box">
          RECORDE <strong>{Math.max(bestScore, score)}</strong>
        </div>
        {phase === 'playing' && (
          <button type="button" className="btn-brutal small" onClick={() => setPhase('paused')}>
            ❚❚ PAUSAR
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && (
          <button type="button" className="btn-brutal small" onClick={() => startLevel(level)}>
            ↻ REINICIAR
          </button>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          gap: '0.45rem',
          marginBottom: '0.8rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {(['l1', 'l2', 'l3'] as LevelKey[]).map((lv) => (
          <button
            key={lv}
            type="button"
            className={`filter-chip ${level === lv ? 'active' : ''}`}
            onClick={() => startLevel(lv)}
          >
            {LEVELS[lv].name}
          </button>
        ))}
      </div>

      <div className="stage-frame-box" style={{ maxWidth: level === 'l3' ? 520 : 450 }}>
        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gap: '0.55rem',
            padding: '0.7rem',
            background: '#09090d',
            border: '2px solid var(--line-strong)',
          }}
        >
          {cards.map((card, idx) => {
            const photo = LICENSED_MEMORY_PHOTOS[card.photoId];
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(idx)}
                aria-label={
                  revealed ? `Carta revelada: ${photo.label}` : `Carta virada ${idx + 1}`
                }
                style={{
                  aspectRatio: '1 / 1.12',
                  border: card.matched
                    ? '2px solid var(--yellow)'
                    : revealed
                    ? '2px solid var(--red)'
                    : '2px solid var(--line-strong)',
                  background: revealed ? '#14141b' : '#111117',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: 0,
                  overflow: 'hidden',
                  transition: 'border-color 0.16s ease, transform 0.16s ease',
                  boxShadow: card.matched ? '3px 3px 0 var(--red)' : 'none',
                }}
              >
                {revealed ? (
                  <>
                    <img
                      src={photo.src}
                      alt={photo.label}
                      loading="eager"
                      style={{
                        width: '100%',
                        height: '78%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    <span
                      style={{
                        width: '100%',
                        height: '22%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 3px',
                        background: card.matched ? 'var(--yellow)' : '#0c0c10',
                        color: card.matched ? '#070709' : 'var(--bone)',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        fontSize: 'clamp(0.5rem, 1.2vw, 0.62rem)',
                        textAlign: 'center',
                        lineHeight: 1.1,
                      }}
                    >
                      {photo.label}
                    </span>
                  </>
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.2rem',
                      background:
                        'repeating-linear-gradient(45deg, #111117, #111117 8px, #16161e 8px, #16161e 16px)',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-arcade)',
                        fontWeight: 700,
                        fontSize: '1rem',
                        color: 'var(--red-bright)',
                      }}
                    >
                      RZ
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.58rem',
                        color: 'var(--ash)',
                      }}
                    >
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {phase !== 'playing' && (
          <div className="stage-overlay">
            <div className="overlay-card">
              {phase === 'start' && (
                <>
                  <h3>MEMÓRIA FOTOGRÁFICA</h3>
                  <p>
                    Fotografias reais de parques, praias, desertos, céu estrelado, música e
                    fliperamas — sem limite de tempo!
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.5rem',
                      justifyContent: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      type="button"
                      className="btn-brutal primary small"
                      onClick={() => startLevel('l1')}
                    >
                      ▶ 12 CARTAS
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow small"
                      onClick={() => startLevel('l2')}
                    >
                      ▶ 16 CARTAS
                    </button>
                    <button
                      type="button"
                      className="btn-brutal small"
                      onClick={() => startLevel('l3')}
                    >
                      ▶ 20 CARTAS
                    </button>
                  </div>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PARTIDA PAUSADA</h3>
                  <p>{moves} tentativas realizadas</p>
                  <button
                    type="button"
                    className="btn-brutal yellow"
                    onClick={() => setPhase('playing')}
                  >
                    ▶ CONTINUAR
                  </button>
                </>
              )}

              {phase === 'won' && (
                <>
                  <h3>COLEÇÃO COMPLETA!</h3>
                  <p>
                    Concluído em {moves} tentativas &bull;{' '}
                    <strong style={{ color: 'var(--yellow)' }}>{score} pts</strong>
                    {isNewRecord && (
                      <span
                        style={{
                          display: 'block',
                          color: 'var(--red-bright)',
                          fontWeight: 700,
                          marginTop: '0.35rem',
                        }}
                      >
                        ★ NOVO RECORDE!
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    className="btn-brutal primary"
                    onClick={() => startLevel(level)}
                  >
                    ↻ JOGAR NOVAMENTE
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Discrete Photo Credits & Open Licenses Accordion */}
      <div style={{ width: '100%', maxWidth: 520, marginTop: '0.85rem' }}>
        <button
          type="button"
          className="filter-chip"
          style={{ width: '100%', justifyContent: 'space-between' }}
          onClick={() => setShowCredits((v) => !v)}
          aria-expanded={showCredits}
        >
          <span>CRÉDITOS E LICENÇAS DAS FOTOGRAFIAS (CC0 / DOMÍNIO PÚBLICO / CC BY)</span>
          <span>{showCredits ? '▴' : '▾'}</span>
        </button>

        {showCredits && (
          <div
            style={{
              background: 'var(--bg-void)',
              border: '1px solid var(--line-strong)',
              borderTop: 'none',
              padding: '0.75rem',
              fontSize: '0.75rem',
              color: 'var(--ash)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
            }}
          >
            {LICENSED_MEMORY_PHOTOS.map((p) => (
              <div key={p.src} style={{ lineHeight: 1.35 }}>
                <strong style={{ color: 'var(--bone)' }}>{p.label}</strong> — Foto por{' '}
                <em>{p.author}</em> ({p.license}) via{' '}
                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--yellow)', textDecoration: 'underline' }}
                >
                  {p.sourceName} ↗
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
