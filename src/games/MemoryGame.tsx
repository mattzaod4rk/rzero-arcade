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
  symbolId: number;
  flipped: boolean;
  matched: boolean;
}

const SYMBOLS: { label: string; glyph: string; color: string }[] = [
  { label: 'FONE', glyph: '🎧', color: '#FFD000' },
  { label: 'TRAÇO', glyph: '✒', color: '#E62429' },
  { label: 'SOL DUPLO', glyph: '☀', color: '#FFD000' },
  { label: 'ONDA', glyph: '≈', color: '#F3EFE6' },
  { label: 'ESTRELA', glyph: '★', color: '#E62429' },
  { label: 'RAIO', glyph: '⚡', color: '#FFD000' },
  { label: 'FITA', glyph: '📼', color: '#F3EFE6' },
  { label: 'JOYSTICK', glyph: '🕹', color: '#E62429' },
  { label: 'LOSANGO', glyph: '◈', color: '#FFD000' },
  { label: 'COROA', glyph: '♛', color: '#E62429' },
];

const LEVELS: Record<LevelKey, { name: string; pairs: number; cols: number; base: number }> = {
  l1: { name: 'NÍVEL 1 (12 CARTAS)', pairs: 6, cols: 4, base: 600 },
  l2: { name: 'NÍVEL 2 (16 CARTAS)', pairs: 8, cols: 4, base: 1000 },
  l3: { name: 'NÍVEL 3 (20 CARTAS)', pairs: 10, cols: 5, base: 1500 },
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

  const startLevel = useCallback((lv: LevelKey) => {
    sfx.click();
    setLevel(lv);
    const { pairs } = LEVELS[lv];
    const deck: CardItem[] = [];
    for (let i = 0; i < pairs; i++) {
      deck.push({ uid: i * 2, symbolId: i, flipped: false, matched: false });
      deck.push({ uid: i * 2 + 1, symbolId: i, flipped: false, matched: false });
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
      setMoves((m) => m + 1);
      const [aIdx, bIdx] = nextPicked;
      const cardA = nextCards[aIdx];
      const cardB = nextCards[bIdx];

      if (cardA.symbolId === cardB.symbolId) {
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
          const efficiencyBonus = Math.max(0, LEVELS[level].base - moves * 20);
          const total = updatedScore + efficiencyBonus;
          setScore(total);
          sfx.win();
          setIsNewRecord(onReportScore(total));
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
        }, 650);
      }
    }
  };

  useEffect(() => {
    if (cards.length === 0) {
      const { pairs } = LEVELS.l1;
      const preview: CardItem[] = Array.from({ length: pairs * 2 }, (_, idx) => ({
        uid: idx,
        symbolId: Math.floor(idx / 2),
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
          gap: '0.65rem',
          marginBottom: '0.75rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <div className="hud-box">
          PONTOS <strong>{score}</strong>
        </div>
        <div className="hud-box">
          JOGADAS <strong>{moves}</strong>
        </div>
        <div className="hud-box">
          COMBO <strong>×{streak}</strong>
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

      <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.85rem', flexWrap: 'wrap', justifyContent: 'center' }}>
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

      <div style={{ position: 'relative', width: '100%', maxWidth: 460 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: '0.6rem',
            padding: '0.75rem',
            background: '#09090d',
            border: '2px solid var(--line-strong)',
          }}
        >
          {cards.map((card, idx) => {
            const sym = SYMBOLS[card.symbolId];
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(idx)}
                style={{
                  aspectRatio: '3 / 3.6',
                  border: card.matched
                    ? '2px solid var(--yellow)'
                    : revealed
                    ? '2px solid var(--red)'
                    : '2px solid var(--line-strong)',
                  background: revealed ? '#171720' : '#111117',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  transform: revealed ? 'scale(1)' : 'scale(0.98)',
                  transition: 'all 0.18s ease',
                  boxShadow: card.matched ? '3px 3px 0 var(--red)' : 'none',
                }}
              >
                {revealed ? (
                  <>
                    <span style={{ fontSize: '1.65rem', color: sym.color, lineHeight: 1 }}>
                      {sym.glyph}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.58rem',
                        color: 'var(--ash)',
                      }}
                    >
                      {sym.label}
                    </span>
                  </>
                ) : (
                  <span
                    style={{
                      fontFamily: 'var(--font-arcade)',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      color: 'rgba(230, 36, 41, 0.55)',
                    }}
                  >
                    RZ
                  </span>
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
                  <h3>JOGO DA MEMÓRIA</h3>
                  <p>
                    Encontre todos os pares de emblemas do universo RZERO. Acertos consecutivos
                    multiplicam sua pontuação!
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-brutal primary small"
                      onClick={() => startLevel('l1')}
                    >
                      ▶ NÍVEL 1
                    </button>
                    <button
                      type="button"
                      className="btn-brutal yellow small"
                      onClick={() => startLevel('l2')}
                    >
                      ▶ NÍVEL 2
                    </button>
                    <button
                      type="button"
                      className="btn-brutal small"
                      onClick={() => startLevel('l3')}
                    >
                      ▶ NÍVEL 3
                    </button>
                  </div>
                </>
              )}

              {phase === 'paused' && (
                <>
                  <h3>PARTIDA PAUSADA</h3>
                  <p>{moves} jogadas realizadas</p>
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
                  <h3>MEMÓRIA OTIMIZADA!</h3>
                  <p>
                    Concluído em {moves} jogadas &bull;{' '}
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
    </div>
  );
};
