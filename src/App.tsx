import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameId, SectionId } from './types';
import {
  ACHIEVEMENTS_CATALOG,
  getHighScores,
  getInitialReducedMotion,
  getPlayedGames,
  getSlotsUnlocked,
  getUnlockedAchievements,
  markGamePlayed,
  saveHighScore,
  setReducedMotionStore,
  setSlotsUnlockedStore,
  unlockAchievementStore,
} from './utils/storage';
import { normalizeRoomCode } from './utils/multiplayer';
import { sfx } from './utils/sfx';
import { RadioProvider, useRadio } from './context/RadioContext';
import { UniversoSection } from './components/UniversoSection';
import { ArcadeSection } from './components/ArcadeSection';
import { RadioSection } from './components/RadioSection';
import { GaleriaSection } from './components/GaleriaSection';
import { MensagemSection } from './components/MensagemSection';
import { MiniRadioDock } from './components/MiniRadioDock';

const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

const HeaderNav: React.FC<{
  section: SectionId;
  onNavigate: (s: SectionId) => void;
  slotsUnlocked: boolean;
  onSlotBadgeClick: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
}> = ({
  section,
  onNavigate,
  slotsUnlocked,
  onSlotBadgeClick,
  reducedMotion,
  onToggleReducedMotion,
}) => {
  const { status: radioStatus } = useRadio();
  const [sfxVol, setSfxVol] = useState(() => sfx.getVolume());
  const [sfxMuted, setSfxMuted] = useState(() => sfx.isMuted());

  const handleSfxToggle = () => {
    const nextMuted = !sfxMuted;
    setSfxMuted(nextMuted);
    sfx.updatePrefs(sfxVol, nextMuted);
    if (!nextMuted) sfx.click();
  };

  const handleSfxSlider = (val: number) => {
    setSfxVol(val);
    const nextMuted = val <= 0.01;
    setSfxMuted(nextMuted);
    sfx.updatePrefs(val, nextMuted);
  };

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="brand-cluster">
          <button
            type="button"
            className="brand-logo-btn"
            onClick={() => {
              sfx.click();
              onNavigate('universo');
            }}
          >
            <div className="brand-monogram">RZ</div>
            <div className="brand-titles">
              <span className="brand-name">
                RZERO <em>ARCADE</em>
              </span>
              <span className="brand-handle">@reronozero // NINHO</span>
            </div>
          </button>

          <button
            type="button"
            className={`slots-badge ${slotsUnlocked ? 'unlocked' : ''}`}
            onClick={onSlotBadgeClick}
            title="Clique 3 vezes para otimizar os slots!"
          >
            {slotsUnlocked ? '3/3 SLOTS ★' : '0/3 SLOTS'}
          </button>
        </div>

        <nav className="main-nav" aria-label="Navegação principal RZERO">
          {(
            [
              { id: 'universo', num: '00', label: 'UNIVERSO' },
              { id: 'arcade', num: '01', label: 'ARCADE' },
              { id: 'radio', num: '02', label: 'RÁDIO' },
              { id: 'galeria', num: '03', label: 'GALERIA' },
              { id: 'mensagem', num: '04', label: 'MENSAGEM' },
            ] as { id: SectionId; num: string; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-tab ${section === item.id ? 'active' : ''}`}
              onClick={() => {
                sfx.click();
                onNavigate(item.id);
              }}
            >
              <span className="nav-num">{item.num}</span>
              {item.label}
              {item.id === 'radio' && radioStatus === 'playing' && (
                <span className="nav-live-dot" title="Rádio reproduzindo" />
              )}
            </button>
          ))}
        </nav>

        <div className="utility-cluster">
          <button
            type="button"
            className={`sfx-mute-btn ${reducedMotion ? 'active-toggle' : ''}`}
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            title="Reduzir animações e movimentos na tela para maior conforto visual"
          >
            {reducedMotion ? 'MOVIMENTO: REDUZIDO' : 'REDUZIR ANIMAÇÕES'}
          </button>

          <div className="sfx-bar" aria-label="Controle global de efeitos sonoros dos jogos">
            <button
              type="button"
              className={`sfx-mute-btn ${sfxMuted ? 'muted' : ''}`}
              onClick={handleSfxToggle}
              aria-pressed={!sfxMuted}
              title="Silenciar ou ativar efeitos sonoros dos jogos"
            >
              {sfxMuted ? 'SFX OFF' : 'SFX ON'}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sfxMuted ? 0 : sfxVol}
              onChange={(e) => handleSfxSlider(parseFloat(e.target.value))}
              className="sfx-slider"
              aria-label="Volume dos efeitos sonoros"
            />
          </div>
        </div>
      </div>
    </header>
  );
};

export const App: React.FC = () => {
  // Parse invite deep-link (?game=tictactoe&room=ABCD1234) on initial boot
  const initialInvite = (() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const g = params.get('game');
    const r = normalizeRoomCode(params.get('room') || '');
    if ((g === 'tictactoe' || g === 'pong') && r.length === 8) {
      return { game: g as GameId, room: r };
    }
    return null;
  })();

  const [section, setSection] = useState<SectionId>(() =>
    initialInvite ? 'arcade' : 'universo'
  );
  const [activeGame, setActiveGame] = useState<GameId | null>(() =>
    initialInvite ? initialInvite.game : null
  );
  const [inviteRoomCode, setInviteRoomCode] = useState<string | undefined>(() =>
    initialInvite?.room
  );

  const [scores, setScores] = useState<Record<string, number>>(() => getHighScores());
  const [playedGames, setPlayedGames] = useState<GameId[]>(() => getPlayedGames());
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>(() =>
    getUnlockedAchievements()
  );
  const [slotsUnlocked, setSlotsUnlocked] = useState<boolean>(() => getSlotsUnlocked());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => getInitialReducedMotion());
  const [toast, setToast] = useState<{ title: string; desc: string } | null>(null);

  const slotClicksRef = useRef(0);
  const konamiIdxRef = useRef(0);

  const toggleReducedMotion = () => {
    sfx.click();
    setReducedMotion((prev) => {
      const next = !prev;
      setReducedMotionStore(next);
      return next;
    });
  };

  const triggerAchievement = useCallback((id: string) => {
    if (unlockAchievementStore(id)) {
      setUnlockedAchievements(getUnlockedAchievements());
      const meta = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
      if (meta) {
        sfx.achievement();
        setToast({ title: `CONQUISTA: ${meta.title}`, desc: meta.description });
      }
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const activatePensamentoOtimizado = useCallback(() => {
    if (!slotsUnlocked) {
      setSlotsUnlocked(true);
      setSlotsUnlockedStore(true);
    }
    triggerAchievement('pensamento_otimizado');
    setToast({
      title: 'PENSAMENTO OTIMIZADO ATIVADO!',
      desc: '“Pô aí cê lançou o pensamento otimizado viu?” — 3/3 slots liberados para @reronozero!',
    });
  }, [slotsUnlocked, triggerAchievement]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === KONAMI[konamiIdxRef.current]) {
        konamiIdxRef.current += 1;
        if (konamiIdxRef.current === KONAMI.length) {
          konamiIdxRef.current = 0;
          activatePensamentoOtimizado();
        }
      } else {
        konamiIdxRef.current = k === KONAMI[0] ? 1 : 0;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activatePensamentoOtimizado]);

  const handleSelectGame = (id: GameId | null) => {
    setActiveGame(id);
    if (!id) setInviteRoomCode(undefined);
    if (id) {
      const updatedPlayed = markGamePlayed(id);
      setPlayedGames(updatedPlayed);
      triggerAchievement('first_boot');
      if (updatedPlayed.length >= 5) triggerAchievement('arcade_explorer');
      if (updatedPlayed.length >= 10) triggerAchievement('arcade_master');
    }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleReportGameScore = useCallback(
    (gameId: GameId, score: number): boolean => {
      const isNew = saveHighScore(gameId, score);
      if (isNew) {
        setScores(getHighScores());
        triggerAchievement('first_record');
      }
      return isNew;
    },
    [triggerAchievement]
  );

  const handleNavigate = (target: SectionId) => {
    setSection(target);
    if (target !== 'arcade') {
      setActiveGame(null);
      setInviteRoomCode(undefined);
    }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleSlotBadgeClick = () => {
    sfx.click();
    slotClicksRef.current += 1;
    if (slotClicksRef.current >= 3 || slotsUnlocked) {
      slotClicksRef.current = 0;
      activatePensamentoOtimizado();
    }
  };

  const recordsCount = Object.values(scores).filter((v) => v > 0).length;

  return (
    <RadioProvider onUnlockAchievement={triggerAchievement}>
      <div className={`rzero-app ${reducedMotion ? 'reduced-motion' : ''}`}>
        <div className="editorial-ticker" aria-hidden="true">
          <div className="editorial-ticker-track">
            <span>★ RZERO ARCADE // PRESENTE DIGITAL EXCLUSIVO PARA @RERONOZERO</span>
            <span>● PALETA VERMELHO, AMARELO &amp; PRETO</span>
            <span>▲ PARQUES • PRAIAS • DESERTOS NA FICÇÃO</span>
            <span>⚡ “PÔ AÍ CÊ LANÇOU O PENSAMENTO OTIMIZADO VIU?”</span>
            <span>◉ 10 JOGOS + WEBRÁDIOS BR + WALLPAPERS + SALAS ONLINE</span>
            <span className="ticker-dup">
              ★ RZERO ARCADE // PRESENTE DIGITAL EXCLUSIVO PARA @RERONOZERO
            </span>
            <span className="ticker-dup">● PALETA VERMELHO, AMARELO &amp; PRETO</span>
            <span className="ticker-dup">▲ PARQUES • PRAIAS • DESERTOS NA FICÇÃO</span>
            <span className="ticker-dup">⚡ “PÔ AÍ CÊ LANÇOU O PENSAMENTO OTIMIZADO VIU?”</span>
            <span className="ticker-dup">
              ◉ 10 JOGOS + WEBRÁDIOS BR + WALLPAPERS + SALAS ONLINE
            </span>
          </div>
        </div>

        <HeaderNav
          section={section}
          onNavigate={handleNavigate}
          slotsUnlocked={slotsUnlocked}
          onSlotBadgeClick={handleSlotBadgeClick}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={toggleReducedMotion}
        />

        {toast && (
          <div className="achievement-toast" role="status">
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontWeight: 700,
                color: 'var(--yellow)',
                fontSize: '0.95rem',
                marginBottom: '0.2rem',
              }}
            >
              ★ {toast.title}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--bone)' }}>{toast.desc}</div>
          </div>
        )}

        <main className="page-shell">
          {section === 'universo' && (
            <UniversoSection
              onNavigate={handleNavigate}
              playedCount={playedGames.length}
              recordsCount={recordsCount}
              achievementsCount={unlockedAchievements.length}
              slotsUnlocked={slotsUnlocked}
              onTriggerEasterEgg={activatePensamentoOtimizado}
            />
          )}

          {section === 'arcade' && (
            <ArcadeSection
              activeGame={activeGame}
              initialOnlineRoomCode={inviteRoomCode}
              onSelectGame={handleSelectGame}
              scores={scores}
              playedGames={playedGames}
              onReportGameScore={handleReportGameScore}
            />
          )}

          {section === 'radio' && <RadioSection reducedMotion={reducedMotion} />}

          {section === 'galeria' && (
            <GaleriaSection
              onUnlockAchievement={triggerAchievement}
              reducedMotion={reducedMotion}
            />
          )}

          {section === 'mensagem' && (
            <MensagemSection unlockedIds={unlockedAchievements} onNavigate={handleNavigate} />
          )}
        </main>

        <footer
          style={{
            borderTop: '2px solid var(--line-strong)',
            background: 'var(--bg-coal)',
            padding: '1.35rem 1rem',
            textAlign: 'center',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.73rem',
            color: 'var(--ash)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div style={{ color: 'var(--bone)', letterSpacing: '0.05em' }}>
            FEITO POR MATHEUS PARA RZERO — COM CARINHO, NO AMIGO SECRETO CRIATIVO DO NINHO.
          </div>
          <div>
            RZERO ARCADE &amp; RADIO &bull; @RERONOZERO &bull; SEM LOGIN, SEM ANÚNCIOS, 100%
            NAVEGADOR
          </div>
        </footer>

        <MiniRadioDock
          currentSection={section}
          onNavigateRadio={() => handleNavigate('radio')}
        />
      </div>
    </RadioProvider>
  );
};
