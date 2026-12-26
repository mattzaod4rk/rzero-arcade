import React, { useEffect, useRef, useState } from 'react';
import {
  deleteSketchFromStore,
  getSavedSketches,
  SavedSketch,
  saveSketchToStore,
} from '../utils/storage';
import { sfx } from '../utils/sfx';
import { WallpapersGallery } from './WallpapersGallery';

type BiomeKey = 'parque' | 'praia' | 'deserto';

const BIOMES: { key: BiomeKey; code: string; title: string; caption: string }[] = [
  {
    key: 'parque',
    code: 'LUGAR 01 // PARQUE NOTURNO',
    title: 'Parque das Luzes Âmbar',
    caption: 'Copa das árvores ao vento, vaga-lumes amarelos e banco sob poste vermelho.',
  },
  {
    key: 'praia',
    code: 'LUGAR 02 // PRAIA CRESCENTE',
    title: 'Praia da Maré Carmesim',
    caption: 'Ondas em camadas refletindo horizonte escarlate e brisa costeira em 16-bit.',
  },
  {
    key: 'deserto',
    code: 'LUGAR 03 // DESERTO NA FICÇÃO',
    title: 'Deserto Ficcional: Setor Zero',
    caption: 'Dois sóis gêmeos, monolitos antigos e dunas vermelhas cortando o céu escuro.',
  },
];

const BiomeCanvas: React.FC<{ biome: BiomeKey; reducedMotion?: boolean }> = ({
  biome,
  reducedMotion = false,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let anim = 0;
    const draw = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#07070A';
      ctx.fillRect(0, 0, w, h);

      if (biome === 'parque') {
        ctx.fillStyle = '#140b10';
        ctx.fillRect(0, 0, w, h * 0.72);
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.8, h * 0.24, 18, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 7; i++) {
          const tx = 28 + i * 48;
          const sway = reducedMotion ? 0 : Math.sin(t * 0.0014 + i) * 2.5;
          ctx.fillStyle = i % 2 === 0 ? '#1c1216' : '#261318';
          ctx.beginPath();
          ctx.moveTo(tx + sway, h * 0.28 + (i % 3) * 10);
          ctx.lineTo(tx - 24, h * 0.72);
          ctx.lineTo(tx + 24, h * 0.72);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = '#0d0d11';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = '#E62429';
        ctx.fillRect(0, h * 0.72, w, 2);

        ctx.fillStyle = '#F3EFE6';
        ctx.fillRect(88, h * 0.42, 3, h * 0.3);
        ctx.fillStyle = '#FFD000';
        ctx.fillRect(82, h * 0.4, 15, 6);
        ctx.fillStyle = 'rgba(255, 208, 0, 0.12)';
        ctx.beginPath();
        ctx.moveTo(89, h * 0.46);
        ctx.lineTo(54, h * 0.73);
        ctx.lineTo(126, h * 0.73);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#E62429';
        ctx.fillRect(104, h * 0.65, 36, 4);
        ctx.fillRect(108, h * 0.69, 4, 6);
        ctx.fillRect(132, h * 0.69, 4, 6);

        for (let f = 0; f < 12; f++) {
          const fx = ((f * 67 + (reducedMotion ? 0 : t * 0.014)) % (w - 20)) + 10;
          const fy = h * 0.38 + Math.sin((reducedMotion ? 1 : t * 0.002) + f * 1.9) * 24;
          ctx.fillStyle = 'rgba(255, 208, 0, 0.8)';
          ctx.fillRect(fx, fy, 3, 3);
        }
      } else if (biome === 'praia') {
        ctx.fillStyle = '#0a080d';
        ctx.fillRect(0, 0, w, h * 0.55);
        ctx.fillStyle = '#240b11';
        ctx.fillRect(0, h * 0.38, w, h * 0.17);

        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.54, 34, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.54, 21, Math.PI, 0);
        ctx.fill();

        ctx.fillStyle = '#0b0b10';
        ctx.fillRect(0, h * 0.54, w, h * 0.3);
        for (let row = 0; row < 9; row++) {
          const ry = h * 0.56 + row * 6;
          const rw = 52 - row * 4 + (reducedMotion ? 0 : Math.sin(t * 0.003 + row) * 8);
          const rx = w * 0.5 - rw / 2;
          ctx.fillStyle = row % 2 === 0 ? '#FFD000' : '#E62429';
          ctx.fillRect(rx, ry, Math.max(8, rw), 2);
        }

        ctx.fillStyle = '#151214';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.8);
        ctx.lineTo(w, h * 0.86);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#09070a';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.arc(w * 0.34, h * 0.28, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.46, h * 0.22, 11, 0, Math.PI * 2);
        ctx.fill();

        const floatY = reducedMotion ? 0 : Math.sin(t * 0.002) * 4;
        ctx.fillStyle = '#14141b';
        ctx.strokeStyle = '#FFD000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.72, h * 0.2 + floatY);
        ctx.lineTo(w * 0.78, h * 0.35 + floatY);
        ctx.lineTo(w * 0.72, h * 0.5 + floatY);
        ctx.lineTo(w * 0.66, h * 0.35 + floatY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#4a1116';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.68);
        ctx.quadraticCurveTo(w * 0.35, h * 0.52, w * 0.7, h * 0.66);
        ctx.quadraticCurveTo(w * 0.88, h * 0.72, w, h * 0.61);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.8);
        ctx.quadraticCurveTo(w * 0.48, h * 0.63, w, h * 0.78);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      }

      if (!reducedMotion) {
        anim = requestAnimationFrame(draw);
      }
    };

    draw(0);
    if (!reducedMotion) {
      anim = requestAnimationFrame(draw);
    }
    return () => cancelAnimationFrame(anim);
  }, [biome, reducedMotion]);

  return (
    <canvas
      ref={ref}
      width={340}
      height={190}
      className="game-canvas"
      style={{ width: '100%' }}
    />
  );
};

const PALETTE = [
  { label: 'Vermelho', hex: '#E62429' },
  { label: 'Amarelo', hex: '#FFD000' },
  { label: 'Marfim', hex: '#F3EFE6' },
  { label: 'Borracha', hex: '#070709' },
];

export const GaleriaSection: React.FC<{
  onUnlockAchievement: (id: string) => void;
  reducedMotion?: boolean;
}> = ({ onUnlockAchievement, reducedMotion = false }) => {
  const [selectedBiome, setSelectedBiome] = useState<BiomeKey>('deserto');
  const [brushColor, setBrushColor] = useState<string>('#E62429');
  const [brushSize, setBrushSize] = useState<number>(5);
  const [mirrorMode, setMirrorMode] = useState<boolean>(false);
  const [sketchTitle, setSketchTitle] = useState<string>('Rascunho Setor Zero');
  const [sketches, setSketches] = useState<SavedSketch[]>(() => getSavedSketches());

  const padRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const drawStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    if (mirrorMode) {
      const w = canvas.width;
      ctx.beginPath();
      ctx.moveTo(w - from.x, from.y);
      ctx.lineTo(w - to.x, to.y);
      ctx.stroke();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getCoords(e);
    lastPosRef.current = pos;
    drawStroke(pos, pos);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const pos = getCoords(e);
    drawStroke(lastPosRef.current, pos);
    lastPosRef.current = pos;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPosRef.current = null;
  };

  const clearCanvas = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    sfx.click();
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveSketch = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    sfx.score();
    const item: SavedSketch = {
      id: String(Date.now()),
      title: sketchTitle.trim() || 'Sem título',
      date: new Date().toLocaleDateString('pt-BR'),
      dataUrl: canvas.toDataURL('image/png'),
    };
    setSketches(saveSketchToStore(item));
    onUnlockAchievement('artist_sketch');
  };

  const exportPng = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    sfx.click();
    const link = document.createElement('a');
    link.download = `${(sketchTitle || 'rzero-arte').toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onUnlockAchievement('artist_sketch');
  };

  return (
    <section aria-label="Galeria, Wallpapers e Caderno de Desenho RZERO">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">PAISAGENS FAVORITAS, WALLPAPERS &amp; MESA DE TRAÇO</span>
          <h1 className="arcade-headline">
            GALERIA <span>RZERO</span>
          </h1>
        </div>
        <p style={{ maxWidth: '460px', color: 'var(--ash)', fontSize: '0.9rem' }}>
          Janelas para parques, praias e desertos na ficção, seguidas da coleção de{' '}
          <strong>Wallpapers RZERO</strong> (Desktop e Celular) e do caderno de desenho livre.
        </p>
      </div>

      {/* Original Triptych Preserved */}
      <div className="galeria-triptych">
        {BIOMES.map((b) => (
          <div
            key={b.key}
            className={`biome-frame ${selectedBiome === b.key ? 'active' : ''}`}
            onClick={() => setSelectedBiome(b.key)}
          >
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                color: 'var(--yellow)',
              }}
            >
              {b.code}
            </div>
            <BiomeCanvas biome={b.key} reducedMotion={reducedMotion} />
            <h3 style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.15rem' }}>{b.title}</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--ash)' }}>{b.caption}</p>
          </div>
        ))}
      </div>

      {/* Dedicated Subdivision: WALLPAPERS RZERO */}
      <WallpapersGallery onUnlockAchievement={onUnlockAchievement} />

      {/* Interactive Sketchpad Studio */}
      <div className="sketch-studio">
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              marginBottom: '0.85rem',
            }}
          >
            <div>
              <span className="kicker-tag" style={{ marginBottom: 0 }}>
                CADERNO DE RASCUNHO INTERATIVO
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {PALETTE.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setBrushColor(c.hex);
                  }}
                  style={{
                    minHeight: 36,
                    padding: '0.35rem 0.65rem',
                    border:
                      brushColor === c.hex
                        ? '2px solid var(--yellow)'
                        : '1px solid var(--line-strong)',
                    background: 'var(--bg-panel)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      background: c.hex,
                      border: '1px solid var(--bone)',
                      display: 'inline-block',
                    }}
                  />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={padRef}
            width={680}
            height={380}
            className="game-canvas"
            style={{ width: '100%', cursor: 'crosshair' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          />
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
          <div>
            <label
              htmlFor="sketch-title-input"
              style={{
                display: 'block',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--yellow)',
                marginBottom: '0.35rem',
              }}
            >
              TÍTULO DO RASCUNHO
            </label>
            <input
              id="sketch-title-input"
              type="text"
              value={sketchTitle}
              onChange={(e) => setSketchTitle(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                background: 'var(--bg-void)',
                border: '1px solid var(--line-strong)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor="brush-size-range"
              style={{
                display: 'block',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                color: 'var(--yellow)',
                marginBottom: '0.35rem',
              }}
            >
              ESPESSURA DO TRAÇO: {brushSize}PX
            </label>
            <input
              id="brush-size-range"
              type="range"
              min={2}
              max={24}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--red)' }}
            />
          </div>

          <button
            type="button"
            className={`btn-brutal small ${mirrorMode ? 'yellow' : ''}`}
            onClick={() => {
              sfx.click();
              setMirrorMode((m) => !m);
            }}
          >
            {mirrorMode ? '◈ SIMETRIA ATIVA' : '◇ ATIVAR SIMETRIA'}
          </button>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button type="button" className="btn-brutal primary small" onClick={saveSketch}>
              ★ SALVAR NA GALERIA LOCAL
            </button>
            <button type="button" className="btn-brutal small" onClick={exportPng}>
              ↓ BAIXAR PNG
            </button>
            <button type="button" className="btn-brutal small" onClick={clearCanvas}>
              ✕ LIMPAR TELA
            </button>
          </div>

          {sketches.length > 0 && (
            <div style={{ marginTop: '0.5rem' }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  color: 'var(--ash)',
                  marginBottom: '0.5rem',
                }}
              >
                SALVOS NO NAVEGADOR ({sketches.length})
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '0.5rem',
                }}
              >
                {sketches.map((sk) => (
                  <div
                    key={sk.id}
                    style={{
                      border: '1px solid var(--line-strong)',
                      padding: '0.35rem',
                      background: 'var(--bg-void)',
                      minWidth: 0,
                    }}
                  >
                    <img
                      src={sk.dataUrl}
                      alt={sk.title}
                      style={{ width: '100%', display: 'block', marginBottom: '0.3rem' }}
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.7rem',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {sk.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSketches(deleteSketchFromStore(sk.id))}
                        style={{ color: 'var(--red-bright)', padding: '0 4px' }}
                        title="Excluir rascunho"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};
