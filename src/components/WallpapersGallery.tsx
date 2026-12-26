import React, { useEffect, useRef, useState } from 'react';
import { sfx } from '../utils/sfx';

export type WallpaperTheme = 'all' | 'nature' | 'scifi' | 'arcade_music' | 'abstract';
export type WallpaperOrientation = 'desktop' | 'mobile';

export interface WallpaperSpec {
  id: string;
  title: string;
  theme: Exclude<WallpaperTheme, 'all'>;
  themeLabel: string;
  description: string;
}

export const WALLPAPERS_CATALOG: WallpaperSpec[] = [
  {
    id: 'parque-ambar',
    title: 'Parque Noturno: Luzes Âmbar',
    theme: 'nature',
    themeLabel: 'Parques Noturnos',
    description:
      'Silhueta de árvores sob céu estrelado, poste de luz carmesim e vaga-lumes dourados.',
  },
  {
    id: 'mare-carmesim',
    title: 'Praia da Maré Carmesim',
    theme: 'nature',
    themeLabel: 'Praias & Pôr do Sol',
    description:
      'Horizonte oceânico ao entardecer com reflexos vermelhos e amarelos em camadas serenas.',
  },
  {
    id: 'setor-zero-dunas',
    title: 'Setor Zero: Sóis Gêmeos',
    theme: 'scifi',
    themeLabel: 'Desertos de Ficção Científica',
    description:
      'Dunas escarlates cortando a noite de um planeta árido com dois sóis e monolito orbital.',
  },
  {
    id: 'horizonte-16bit',
    title: 'Bancada 16-Bit: Grade Retrô',
    theme: 'arcade_music',
    themeLabel: 'Videogames Retrô & Pixel Art',
    description:
      'Grade vetorial de fliperama clássico em perspectiva com blocos geométricos e estrelas em pixel.',
  },
  {
    id: 'ondas-synth',
    title: 'Frequência Subterrânea: Synth',
    theme: 'arcade_music',
    themeLabel: 'Música, Ondas & Sintetizadores',
    description:
      'Curvas harmônicas de osciloscópio e espectro modular calibrados na paleta RZERO.',
  },
  {
    id: 'pensamento-geometrico',
    title: 'Pensamento Otimizado #01',
    theme: 'abstract',
    themeLabel: 'Paisagens Abstratas',
    description:
      'Composição editorial brutalista em preto carbono, vermelho sinal, amarelo fósforo e marfim.',
  },
  {
    id: 'caderno-traco',
    title: 'Estudo de Traço & Hachura',
    theme: 'abstract',
    themeLabel: 'Desenho & Arte Experimental',
    description:
      'Linhas arquitetônicas, hachuras manuais e pontos de construção sobre papel escuro.',
  },
];

/**
 * Renders any RZERO wallpaper natively at any target resolution (e.g. 1920x1080 or 1080x1920)
 * without stretching or distorting proportions.
 */
export function renderWallpaperToCanvas(
  canvas: HTMLCanvasElement,
  id: string,
  width: number,
  height: number
): void {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const minDim = Math.min(width, height);
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, width, height);

  // Deterministic pseudo-random helper so previews and downloads match 100%
  let seed = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (id === 'parque-ambar') {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
    grad.addColorStop(0, '#060609');
    grad.addColorStop(0.65, '#130b10');
    grad.addColorStop(1, '#220e14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Stars
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = i % 5 === 0 ? '#FFD000' : 'rgba(243,239,230,0.55)';
      const sz = minDim * (0.0018 + rand() * 0.002);
      ctx.fillRect(rand() * width, rand() * height * 0.58, sz, sz);
    }

    // Crescent/Full warm moon
    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.arc(width * 0.76, height * 0.22, minDim * 0.075, 0, Math.PI * 2);
    ctx.fill();

    // Layered park trees
    const treeCount = width > height ? 14 : 9;
    for (let i = 0; i < treeCount; i++) {
      const tx = (width / (treeCount - 1)) * i;
      const th = minDim * (0.28 + (i % 3) * 0.07);
      const tw = minDim * 0.11;
      ctx.fillStyle = i % 2 === 0 ? '#120c10' : '#1b0f14';
      ctx.beginPath();
      ctx.moveTo(tx, height * 0.76 - th);
      ctx.lineTo(tx - tw, height * 0.76);
      ctx.lineTo(tx + tw, height * 0.76);
      ctx.closePath();
      ctx.fill();
    }

    // Park path & horizon line
    ctx.fillStyle = '#09090c';
    ctx.fillRect(0, height * 0.76, width, height * 0.24);
    ctx.fillStyle = '#E62429';
    ctx.fillRect(0, height * 0.76, width, Math.max(3, minDim * 0.004));

    // Park lantern & light cone
    const lx = width * 0.28;
    const topY = height * 0.44;
    const groundY = height * 0.76;
    const cone = ctx.createLinearGradient(lx, topY, lx, groundY);
    cone.addColorStop(0, 'rgba(255, 208, 0, 0.28)');
    cone.addColorStop(1, 'rgba(230, 36, 41, 0.03)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx, topY);
    ctx.lineTo(lx - minDim * 0.18, groundY);
    ctx.lineTo(lx + minDim * 0.18, groundY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(lx - minDim * 0.004, topY, minDim * 0.008, groundY - topY);
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(lx - minDim * 0.025, topY - minDim * 0.015, minDim * 0.05, minDim * 0.018);

    // Bench
    const bx = lx + minDim * 0.05;
    ctx.fillStyle = '#E62429';
    ctx.fillRect(bx, groundY - minDim * 0.055, minDim * 0.13, minDim * 0.014);
    ctx.fillRect(bx, groundY - minDim * 0.035, minDim * 0.13, minDim * 0.012);
    ctx.fillRect(bx + minDim * 0.015, groundY - minDim * 0.023, minDim * 0.012, minDim * 0.023);
    ctx.fillRect(bx + minDim * 0.103, groundY - minDim * 0.023, minDim * 0.012, minDim * 0.023);

    // Fireflies
    for (let f = 0; f < 36; f++) {
      const fx = rand() * width;
      const fy = height * 0.35 + rand() * height * 0.4;
      const fr = minDim * (0.003 + rand() * 0.003);
      ctx.fillStyle = f % 3 === 0 ? '#E62429' : '#FFD000';
      ctx.fillRect(fx, fy, fr, fr);
    }
  } else if (id === 'mare-carmesim') {
    const horizon = height * 0.56;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#07070b');
    sky.addColorStop(0.55, '#1d0b12');
    sky.addColorStop(1, '#4a1118');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon);

    // Sun with retro sliced bands
    const sunR = minDim * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, horizon);
    ctx.clip();
    const sunGrad = ctx.createLinearGradient(0, horizon - sunR, 0, horizon);
    sunGrad.addColorStop(0, '#FFD000');
    sunGrad.addColorStop(0.65, '#E62429');
    sunGrad.addColorStop(1, '#9e1116');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(width * 0.5, horizon, sunR, Math.PI, 0);
    ctx.fill();

    // Horizontal synth slices through sun
    ctx.fillStyle = '#2b0d13';
    for (let s = 1; s <= 5; s++) {
      const sy = horizon - s * (sunR * 0.14);
      ctx.fillRect(width * 0.5 - sunR, sy, sunR * 2, Math.max(2, s * 1.8));
    }
    ctx.restore();

    // Ocean
    ctx.fillStyle = '#09090e';
    ctx.fillRect(0, horizon, width, height - horizon);
    ctx.fillStyle = '#FFD000';
    ctx.fillRect(0, horizon, width, 2);

    // Shimmering water bars
    for (let r = 0; r < 24; r++) {
      const progress = r / 24;
      const ry = horizon + Math.pow(progress, 1.35) * (height - horizon) * 0.75 + 6;
      const rw = sunR * (1.7 - progress * 1.1) + (rand() - 0.5) * minDim * 0.08;
      const rx = width * 0.5 - rw / 2 + (rand() - 0.5) * minDim * 0.05;
      ctx.fillStyle = r % 2 === 0 ? '#FFD000' : '#E62429';
      ctx.fillRect(rx, ry, Math.max(12, rw), Math.max(2, minDim * 0.004));
    }

    // Foreground shore silhouette
    ctx.fillStyle = '#050507';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.84);
    ctx.quadraticCurveTo(width * 0.4, height * 0.9, width, height * 0.87);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'setor-zero-dunas') {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    sky.addColorStop(0, '#060608');
    sky.addColorStop(1, '#1e0b0f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Stars
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = 'rgba(243,239,230,0.5)';
      const sz = Math.max(1.5, minDim * 0.002);
      ctx.fillRect(rand() * width, rand() * height * 0.5, sz, sz);
    }

    // Twin fictional suns
    ctx.fillStyle = '#E62429';
    ctx.beginPath();
    ctx.arc(width * 0.34, height * 0.3, minDim * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.arc(width * 0.47, height * 0.22, minDim * 0.052, 0, Math.PI * 2);
    ctx.fill();

    // Floating sci-fi monolith
    const mx = width * 0.73;
    const my = height * 0.33;
    const mw = minDim * 0.065;
    const mh = minDim * 0.16;
    ctx.fillStyle = '#0d0d13';
    ctx.strokeStyle = '#FFD000';
    ctx.lineWidth = Math.max(2, minDim * 0.003);
    ctx.beginPath();
    ctx.moveTo(mx, my - mh);
    ctx.lineTo(mx + mw, my);
    ctx.lineTo(mx, my + mh);
    ctx.lineTo(mx - mw, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered dunes
    ctx.fillStyle = '#471015';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.66);
    ctx.quadraticCurveTo(width * 0.32, height * 0.5, width * 0.68, height * 0.65);
    ctx.quadraticCurveTo(width * 0.86, height * 0.72, width, height * 0.59);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E62429';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.78);
    ctx.quadraticCurveTo(width * 0.48, height * 0.61, width, height * 0.76);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0a080a';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.89);
    ctx.quadraticCurveTo(width * 0.6, height * 0.8, width, height * 0.92);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'horizonte-16bit') {
    const horizon = height * 0.52;
    ctx.fillStyle = '#07070A';
    ctx.fillRect(0, 0, width, height);

    // Pixel constellations
    const step = Math.round(minDim * 0.018);
    for (let i = 0; i < 65; i++) {
      const px = Math.floor((rand() * width) / step) * step;
      const py = Math.floor((rand() * (horizon - step * 2)) / step) * step;
      ctx.fillStyle = i % 4 === 0 ? '#FFD000' : i % 3 === 0 ? '#E62429' : '#F3EFE6';
      ctx.fillRect(px, py, step * 0.45, step * 0.45);
    }

    // Center Arcade Emblem Diamond
    const cx = width * 0.5;
    const cy = horizon * 0.58;
    const r = minDim * 0.14;
    ctx.strokeStyle = '#FFD000';
    ctx.lineWidth = Math.max(3, minDim * 0.005);
    ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#E62429';
    ctx.fillRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1);

    // Perspective vector floor grid
    ctx.strokeStyle = '#E62429';
    ctx.lineWidth = Math.max(1.5, minDim * 0.0022);
    for (let i = -14; i <= 14; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * (width * 0.02), horizon);
      ctx.lineTo(cx + i * (width * 0.14), height);
      ctx.stroke();
    }
    for (let row = 0; row <= 12; row++) {
      const t = Math.pow(row / 12, 1.8);
      const y = horizon + t * (height - horizon);
      ctx.strokeStyle = row === 0 ? '#FFD000' : 'rgba(230, 36, 41, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (id === 'ondas-synth') {
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, width, height);

    // Subtle technical grid
    const gStep = Math.round(minDim * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += gStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Layered harmonic synth waves
    const waves = [
      { color: '#E62429', amp: minDim * 0.16, freq: 0.006, phase: 0, width: 4 },
      { color: '#FFD000', amp: minDim * 0.11, freq: 0.0095, phase: 1.4, width: 3 },
      { color: '#F3EFE6', amp: minDim * 0.06, freq: 0.015, phase: 2.7, width: 2 },
    ];
    waves.forEach((wv) => {
      ctx.strokeStyle = wv.color;
      ctx.lineWidth = Math.max(2, (minDim / 900) * wv.width);
      ctx.beginPath();
      for (let x = 0; x <= width; x += 6) {
        const env = Math.sin((x / width) * Math.PI);
        const y =
          height * 0.5 +
          Math.sin(x * wv.freq + wv.phase) * wv.amp * env +
          Math.cos(x * wv.freq * 0.5) * (wv.amp * 0.25) * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // Spectrum equalizer bars along bottom
    const bars = 36;
    const bw = (width * 0.76) / bars;
    const startX = width * 0.12;
    for (let b = 0; b < bars; b++) {
      const bh = (0.15 + Math.abs(Math.sin(b * 0.42)) * 0.85) * (height * 0.12);
      ctx.fillStyle = b % 3 === 0 ? '#FFD000' : '#E62429';
      ctx.fillRect(startX + b * bw, height * 0.88 - bh, bw * 0.68, bh);
    }
  } else if (id === 'pensamento-geometrico') {
    ctx.fillStyle = '#08080B';
    ctx.fillRect(0, 0, width, height);

    // Bold asymmetric Bauhaus / brutalist blocks
    ctx.fillStyle = '#E62429';
    ctx.fillRect(width * 0.08, height * 0.12, width * 0.34, height * 0.52);

    ctx.fillStyle = '#070709';
    ctx.fillRect(width * 0.14, height * 0.2, width * 0.22, height * 0.36);

    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.arc(width * 0.66, height * 0.44, minDim * 0.21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#08080B';
    ctx.beginPath();
    ctx.arc(width * 0.66, height * 0.44, minDim * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal hazard stripe bar
    ctx.strokeStyle = '#F3EFE6';
    ctx.lineWidth = Math.max(3, minDim * 0.005);
    ctx.beginPath();
    ctx.moveTo(width * 0.08, height * 0.78);
    ctx.lineTo(width * 0.92, height * 0.78);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#FFD000' : '#E62429';
      ctx.fillRect(
        width * 0.08 + i * (width * 0.068),
        height * 0.82,
        width * 0.045,
        minDim * 0.025
      );
    }
  } else {
    // caderno-traco: Drafting & experimental ink hatching
    ctx.fillStyle = '#0A0A0E';
    ctx.fillRect(0, 0, width, height);

    // Drafting registration circles & crosshairs
    const cx = width * 0.5;
    const cy = height * 0.5;
    [0.14, 0.24, 0.34].forEach((mult, idx) => {
      ctx.strokeStyle =
        idx === 0 ? '#FFD000' : idx === 1 ? '#E62429' : 'rgba(243,239,230,0.32)';
      ctx.lineWidth = Math.max(2, minDim * 0.003);
      ctx.beginPath();
      ctx.arc(cx, cy, minDim * mult, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Expressive hatching strokes
    for (let h = 0; h < 90; h++) {
      const x1 = width * 0.15 + rand() * width * 0.7;
      const y1 = height * 0.15 + rand() * height * 0.7;
      const len = minDim * (0.04 + rand() * 0.09);
      const ang = -0.65 + (rand() - 0.5) * 0.25;
      ctx.strokeStyle =
        h % 5 === 0 ? '#FFD000' : h % 3 === 0 ? '#E62429' : 'rgba(243,239,230,0.45)';
      ctx.lineWidth = Math.max(1.5, minDim * 0.0022);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Corner crop marks
    const m = minDim * 0.06;
    const l = minDim * 0.04;
    ctx.strokeStyle = '#F3EFE6';
    ctx.lineWidth = Math.max(2, minDim * 0.003);
    [
      [m, m, 1, 1],
      [width - m, m, -1, 1],
      [m, height - m, 1, -1],
      [width - m, height - m, -1, -1],
    ].forEach(([px, py, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(px, py + dy * l);
      ctx.lineTo(px, py);
      ctx.lineTo(px + dx * l, py);
      ctx.stroke();
    });
  }

  // Subtle RZERO signature mark in bottom-right corner
  ctx.fillStyle = 'rgba(243, 239, 230, 0.55)';
  ctx.font = `700 ${Math.max(12, Math.round(minDim * 0.016))}px monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('RZERO // @RERONOZERO', width - minDim * 0.035, height - minDim * 0.03);
}

const WallpaperThumb: React.FC<{ id: string; orientation: WallpaperOrientation }> = ({
  id,
  orientation,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const w = orientation === 'desktop' ? 480 : 270;
  const h = orientation === 'desktop' ? 270 : 480;

  useEffect(() => {
    if (ref.current) {
      renderWallpaperToCanvas(ref.current, id, w, h);
    }
  }, [id, w, h]);

  return (
    <div
      style={{
        width: '100%',
        background: '#050507',
        border: '1px solid var(--line-strong)',
        display: 'flex',
        justifyContent: 'center',
        padding: orientation === 'mobile' ? '0.4rem' : 0,
      }}
    >
      <canvas
        ref={ref}
        width={w}
        height={h}
        style={{
          width: orientation === 'desktop' ? '100%' : '56%',
          height: 'auto',
          display: 'block',
        }}
      />
    </div>
  );
};

export const WallpapersGallery: React.FC<{
  onUnlockAchievement?: (id: string) => void;
}> = ({ onUnlockAchievement }) => {
  const [theme, setTheme] = useState<WallpaperTheme>('all');
  const [previewFormat, setPreviewFormat] = useState<WallpaperOrientation>('desktop');
  const [expanded, setExpanded] = useState<{
    spec: WallpaperSpec;
    orientation: WallpaperOrientation;
  } | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!expanded || !modalCanvasRef.current) return;
    const w = expanded.orientation === 'desktop' ? 1280 : 540;
    const h = expanded.orientation === 'desktop' ? 720 : 960;
    renderWallpaperToCanvas(modalCanvasRef.current, expanded.spec.id, w, h);
  }, [expanded]);

  const triggerDownload = (spec: WallpaperSpec, orientation: WallpaperOrientation) => {
    sfx.score();
    const offscreen = document.createElement('canvas');
    const w = orientation === 'desktop' ? 1920 : 1080;
    const h = orientation === 'desktop' ? 1080 : 1920;
    renderWallpaperToCanvas(offscreen, spec.id, w, h);
    const link = document.createElement('a');
    link.download = `rzero-wallpaper-${spec.id}-${w}x${h}.png`;
    link.href = offscreen.toDataURL('image/png');
    link.click();
    onUnlockAchievement?.('artist_sketch');
  };

  const filtered = WALLPAPERS_CATALOG.filter((item) =>
    theme === 'all' ? true : item.theme === theme
  );

  return (
    <div className="wallpapers-section" aria-label="Wallpapers RZERO">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: '1rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--line-strong)',
        }}
      >
        <div>
          <span className="kicker-tag">COLEÇÃO ORIGINAL // DESKTOP 1920×1080 &amp; CELULAR 1080×1920</span>
          <h2
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: 'clamp(1.35rem, 2.6vw, 2rem)',
              textTransform: 'uppercase',
            }}
          >
            WALLPAPERS <span style={{ color: 'var(--yellow)' }}>RZERO</span>
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--ash)', maxWidth: '58ch' }}>
            Composições autorais geradas em resolução nativa sem distorção (PNG 1920×1080 horizontal
            e 1080×1920 vertical). Visualize em tamanho ampliado antes de baixar.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-chip ${previewFormat === 'desktop' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setPreviewFormat('desktop');
            }}
          >
            PRÉVIA DESKTOP (16:9)
          </button>
          <button
            type="button"
            className={`filter-chip ${previewFormat === 'mobile' ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setPreviewFormat('mobile');
            }}
          >
            PRÉVIA CELULAR (9:16)
          </button>
        </div>
      </div>

      {/* Theme Filters */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        {(
          [
            { key: 'all', label: 'TODOS OS TEMAS (7)' },
            { key: 'nature', label: 'PARQUES & PRAIAS' },
            { key: 'scifi', label: 'DESERTOS SCI-FI' },
            { key: 'arcade_music', label: 'ARCADE & SYNTH' },
            { key: 'abstract', label: 'ABSTRATO & TRAÇO' },
          ] as { key: WallpaperTheme; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`filter-chip ${theme === tab.key ? 'active' : ''}`}
            onClick={() => {
              sfx.click();
              setTheme(tab.key);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="wallpapers-grid">
        {filtered.map((wp) => (
          <article key={wp.id} className="wallpaper-card">
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                  flexWrap: 'wrap',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  color: 'var(--yellow)',
                  marginBottom: '0.45rem',
                }}
              >
                <span>{wp.themeLabel.toUpperCase()}</span>
                <span>
                  {previewFormat === 'desktop' ? '1920×1080 • PNG' : '1080×1920 • PNG'}
                </span>
              </div>

              <WallpaperThumb id={wp.id} orientation={previewFormat} />

              <h3
                style={{
                  fontFamily: 'var(--font-arcade)',
                  fontSize: '1.1rem',
                  marginTop: '0.65rem',
                }}
              >
                {wp.title}
              </h3>
              <p style={{ fontSize: '0.83rem', color: 'var(--ash)', marginTop: '0.2rem' }}>
                {wp.description}
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn-brutal small"
                onClick={() => {
                  sfx.click();
                  setExpanded({ spec: wp, orientation: previewFormat });
                }}
              >
                🔍 AMPLIAR PRÉ-VISUALIZAÇÃO
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn-brutal primary small"
                  onClick={() => triggerDownload(wp, 'desktop')}
                  style={{ fontSize: '0.7rem', padding: '0.4rem 0.45rem' }}
                >
                  ↓ DESKTOP (1920×1080)
                </button>
                <button
                  type="button"
                  className="btn-brutal yellow small"
                  onClick={() => triggerDownload(wp, 'mobile')}
                  style={{ fontSize: '0.7rem', padding: '0.4rem 0.45rem' }}
                >
                  ↓ CELULAR (1080×1920)
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Enlarged Wallpaper Preview Modal */}
      {expanded && (
        <div
          className="wallpaper-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Pré-visualização ampliada: ${expanded.spec.title}`}
          onClick={() => setExpanded(null)}
        >
          <div className="wallpaper-modal" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '0.9rem',
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem',
                    color: 'var(--yellow)',
                  }}
                >
                  {expanded.spec.themeLabel.toUpperCase()} &bull; FORMATO PNG SEM PERDAS &bull;{' '}
                  {expanded.orientation === 'desktop'
                    ? '1920 × 1080 PX (HORIZONTAL 16:9)'
                    : '1080 × 1920 PX (VERTICAL 9:16)'}
                </div>
                <h3 style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.4rem' }}>
                  {expanded.spec.title}
                </h3>
              </div>

              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`filter-chip ${expanded.orientation === 'desktop' ? 'active' : ''}`}
                  onClick={() => setExpanded({ ...expanded, orientation: 'desktop' })}
                >
                  1920×1080 (DESKTOP)
                </button>
                <button
                  type="button"
                  className={`filter-chip ${expanded.orientation === 'mobile' ? 'active' : ''}`}
                  onClick={() => setExpanded({ ...expanded, orientation: 'mobile' })}
                >
                  1080×1920 (CELULAR)
                </button>
                <button
                  type="button"
                  className="btn-brutal small"
                  onClick={() => setExpanded(null)}
                >
                  ✕ FECHAR
                </button>
              </div>
            </div>

            <div
              style={{
                background: '#050507',
                border: '2px solid var(--line-strong)',
                padding: '0.5rem',
                display: 'flex',
                justifyContent: 'center',
                marginBottom: '1rem',
              }}
            >
              <canvas
                ref={modalCanvasRef}
                style={{
                  maxWidth: expanded.orientation === 'desktop' ? '100%' : '320px',
                  maxHeight: '62vh',
                  width: 'auto',
                  height: 'auto',
                  display: 'block',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-brutal primary small"
                onClick={() => triggerDownload(expanded.spec, 'desktop')}
              >
                ↓ BAIXAR DESKTOP (1920 × 1080 PNG)
              </button>
              <button
                type="button"
                className="btn-brutal yellow small"
                onClick={() => triggerDownload(expanded.spec, 'mobile')}
              >
                ↓ BAIXAR CELULAR (1080 × 1920 PNG)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
