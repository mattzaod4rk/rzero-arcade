import React, { useEffect, useRef, useState } from 'react';
import {
  deleteSketchFromStore,
  getSavedSketches,
  SavedSketch,
  saveSketchToStore,
} from '../utils/storage';
import { sfx } from '../utils/sfx';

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

const BiomeCanvas: React.FC<{ biome: BiomeKey }> = ({ biome }) => {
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
        // Stars + Park lantern + Trees + Fireflies
        ctx.fillStyle = '#140b10';
        ctx.fillRect(0, 0, w, h * 0.72);
        // Moon
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.8, h * 0.24, 18, 0, Math.PI * 2);
        ctx.fill();

        // Distant trees silhouette
        for (let i = 0; i < 7; i++) {
          const tx = 28 + i * 48;
          const sway = Math.sin(t * 0.0018 + i) * 3;
          ctx.fillStyle = i % 2 === 0 ? '#1c1216' : '#261318';
          ctx.beginPath();
          ctx.moveTo(tx + sway, h * 0.28 + (i % 3) * 10);
          ctx.lineTo(tx - 24, h * 0.72);
          ctx.lineTo(tx + 24, h * 0.72);
          ctx.closePath();
          ctx.fill();
        }

        // Ground path
        ctx.fillStyle = '#0d0d11';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = '#E62429';
        ctx.fillRect(0, h * 0.72, w, 2);

        // Lamp post & bench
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

        // Fireflies
        for (let f = 0; f < 14; f++) {
          const fx = ((f * 67 + t * 0.02) % (w - 20)) + 10;
          const fy = h * 0.36 + Math.sin(t * 0.003 + f * 1.9) * 28;
          const alpha = 0.35 + (Math.sin(t * 0.007 + f) * 0.5 + 0.5) * 0.65;
          ctx.fillStyle = `rgba(255, 208, 0, ${alpha.toFixed(2)})`;
          ctx.fillRect(fx, fy, 3, 3);
        }
      } else if (biome === 'praia') {
        // Sky gradient bands in strict palette
        ctx.fillStyle = '#0a080d';
        ctx.fillRect(0, 0, w, h * 0.55);
        ctx.fillStyle = '#240b11';
        ctx.fillRect(0, h * 0.38, w, h * 0.17);

        // Setting crimson/amber sun on horizon
        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.54, 34, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.54, 21, Math.PI, 0);
        ctx.fill();

        // Ocean & shimmering reflection bars
        ctx.fillStyle = '#0b0b10';
        ctx.fillRect(0, h * 0.54, w, h * 0.3);
        for (let row = 0; row < 9; row++) {
          const ry = h * 0.56 + row * 6;
          const rw = 52 - row * 4 + Math.sin(t * 0.004 + row) * 10;
          const rx = w * 0.5 - rw / 2 + Math.cos(t * 0.003 + row * 1.3) * 6;
          ctx.fillStyle = row % 2 === 0 ? '#FFD000' : '#E62429';
          ctx.fillRect(rx, ry, Math.max(8, rw), 2);
        }

        // Sand shore + palm silhouette
        ctx.fillStyle = '#151214';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.8);
        ctx.lineTo(w, h * 0.86);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();

        // Palm silhouette left
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(42, h);
        ctx.quadraticCurveTo(54, h * 0.55, 74, h * 0.32);
        ctx.stroke();
        for (let leaf = 0; leaf < 5; leaf++) {
          const ang = -0.6 + leaf * 0.55 + Math.sin(t * 0.002 + leaf) * 0.04;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(74, h * 0.32);
          ctx.lineTo(74 + Math.cos(ang) * 34, h * 0.32 + Math.sin(ang) * 20 + 8);
          ctx.stroke();
        }
      } else {
        // Fictional Desert: Twin suns, monoliths, sweeping red & amber dunes
        ctx.fillStyle = '#09070a';
        ctx.fillRect(0, 0, w, h);

        // Twin fictional suns
        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.arc(w * 0.34, h * 0.28, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFD000';
        ctx.beginPath();
        ctx.arc(w * 0.46, h * 0.22, 11, 0, Math.PI * 2);
        ctx.fill();

        // Floating sci-fi monolith
        const floatY = Math.sin(t * 0.0025) * 5;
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

        // Back dune
        ctx.fillStyle = '#4a1116';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.68);
        ctx.quadraticCurveTo(w * 0.35, h * 0.52, w * 0.7, h * 0.66);
        ctx.quadraticCurveTo(w * 0.88, h * 0.72, w, h * 0.61);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();

        // Front dune
        ctx.fillStyle = '#E62429';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.8);
        ctx.quadraticCurveTo(w * 0.48, h * 0.63, w, h * 0.78);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();

        // Blowing amber sand particles
        for (let p = 0; p < 18; p++) {
          const px = ((p * 43 + t * 0.09) % w);
          const py = h * 0.58 + (p % 6) * 11;
          ctx.fillStyle = '#FFD000';
          ctx.fillRect(px, py, 3, 1.5);
        }
      }

      anim = requestAnimationFrame(draw);
    };

    anim = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(anim);
  }, [biome]);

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
  { label: 'Borracha / Preto', hex: '#070709' },
];

export const GaleriaSection: React.FC<{
  onUnlockAchievement: (id: string) => void;
}> = ({ onUnlockAchievement }) => {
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
    <section aria-label="Galeria e Caderno de Desenho RZERO">
      <div className="arcade-header-banner">
        <div>
          <span className="kicker-tag">PAISAGENS FAVORITAS &amp; MESA DE TRAÇO</span>
          <h1 className="arcade-headline">
            GALERIA <span>RZERO</span>
          </h1>
        </div>
        <p style={{ maxWidth: '430px', color: 'var(--ash)', fontSize: '0.9rem' }}>
          Três janelas em tempo real para os cenários favoritos do Rzero — parques, praias e
          desertos na ficção — seguidas de um caderno de desenho livre na paleta oficial.
        </p>
      </div>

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
            <BiomeCanvas biome={b.key} />
            <h3 style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.15rem' }}>{b.title}</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--ash)' }}>{b.caption}</p>
          </div>
        ))}
      </div>

      <div className="sketch-studio">
        <div>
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
                    padding: '0.35rem 0.65rem',
                    border:
                      brushColor === c.hex ? '2px solid var(--yellow)' : '1px solid var(--line-strong)',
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

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
                  gridTemplateColumns: '1fr 1fr',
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
                        style={{ color: 'var(--red)' }}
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
