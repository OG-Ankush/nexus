'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';

export const NEXUS_CERTIFICATE_XP = 960;

export function isCertificateUnlocked(allObjectivesComplete: boolean, totalXP: number) {
  return allObjectivesComplete && Number.isFinite(totalXP) && totalXP >= NEXUS_CERTIFICATE_XP;
}

const W = 1600;
const H = 1000;

const MONO = '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const SANS = '"Space Grotesk", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
const SCRIPT = '"Great Vibes", "Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive';
const ID_STORAGE_KEY = 'nexus-certificate-id';

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const LABEL_CLASS =
  'flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/80';
const INPUT_CLASS =
  'mt-2 w-full rounded-lg border bg-[#030806] px-3.5 py-2.5 text-sm text-emerald-50 outline-none transition placeholder:text-emerald-100/25 focus:ring-2';
const BTN_PRIMARY =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#040c09]';
const BTN_SECONDARY =
  'inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/25 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200/85 transition hover:border-emerald-300/60 hover:bg-emerald-400/10 hover:text-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70';

/* ---------------------------------- helpers --------------------------------- */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCertificateId() {
  let hex = '';
  try {
    const bytes = new Uint8Array(3);
    crypto.getRandomValues(bytes);
    hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    hex = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
  }
  return `NX-960-${hex.toUpperCase()}`;
}

function getCertificateId() {
  try {
    const existing = window.localStorage.getItem(ID_STORAGE_KEY);
    if (existing && /^NX-960-[0-9A-F]{6}$/.test(existing)) return existing;
    const next = createCertificateId();
    window.localStorage.setItem(ID_STORAGE_KEY, next);
    return next;
  } catch {
    return createCertificateId();
  }
}

function formatIST(date: Date) {
  try {
    const day = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
    return `${day} · ${time} IST`;
  } catch {
    const day = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
    const time = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
    return `${day} · ${time} LOCAL`;
  }
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'center' | 'left' | 'right' = 'center',
) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const previousAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((ch, index) => {
    ctx.fillText(ch, cursor, y);
    cursor += widths[index] + tracking;
  });
  ctx.textAlign = previousAlign;
  return total;
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  family: string,
  maxWidth: number,
  start: number,
  min: number,
) {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
    ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

interface InlinePart {
  text: string;
  font: string;
  fill: string;
  glow?: boolean;
}

function drawInline(ctx: CanvasRenderingContext2D, parts: InlinePart[], centerX: number, y: number) {
  const widths = parts.map((part) => {
    ctx.font = part.font;
    return ctx.measureText(part.text).width;
  });
  let cursor = centerX - widths.reduce((sum, width) => sum + width, 0) / 2;
  ctx.textAlign = 'left';
  parts.forEach((part, index) => {
    ctx.font = part.font;
    ctx.fillStyle = part.fill;
    if (part.glow) {
      ctx.shadowColor = 'rgba(57,255,136,0.55)';
      ctx.shadowBlur = 14;
    }
    ctx.fillText(part.text, cursor, y);
    ctx.shadowBlur = 0;
    cursor += widths[index];
  });
  ctx.textAlign = 'center';
}

/* ------------------------------ canvas painting ----------------------------- */

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.save();

  const base = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, W * 0.72);
  base.addColorStop(0, '#071b13');
  base.addColorStop(0.42, '#05120d');
  base.addColorStop(1, '#030806');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // Falling binary rain — deterministic so preview and PNG export are identical.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `500 16px ${MONO}`;
  const columnWidth = 24;
  for (let x = columnWidth / 2; x < W; x += columnWidth) {
    const rng = mulberry32(Math.floor(x * 7919) ^ 0x9e3779b9);
    const streams = 3 + Math.floor(rng() * 2);
    for (let stream = 0; stream < streams; stream++) {
      const length = 6 + Math.floor(rng() * 15);
      const top = rng() * (H + 200) - 200;
      for (let i = 0; i < length; i++) {
        const progress = (i + 1) / length;
        const y = top + i * 19;
        if (y < -20 || y > H + 20) continue;
        const bright = i === length - 1;
        const alpha = bright ? 0.22 + rng() * 0.12 : 0.035 + progress * 0.11;
        ctx.fillStyle = bright
          ? `rgba(57, 255, 136, ${alpha.toFixed(3)})`
          : `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
        ctx.fillText(rng() > 0.5 ? '1' : '0', x, y);
      }
    }
  }

  // Faint grid.
  ctx.strokeStyle = 'rgba(57, 255, 136, 0.035)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 64) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y <= H; y += 64) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();

  // Faint hexagonal overlay.
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.055)';
  const hexRadius = 46;
  const hexWidth = Math.sqrt(3) * hexRadius;
  const rowHeight = hexRadius * 1.5;
  ctx.beginPath();
  for (let row = -1; row * rowHeight < H + hexRadius; row++) {
    for (let col = -1; col * hexWidth < W + hexWidth; col++) {
      const centerX = col * hexWidth + (row & 1 ? hexWidth / 2 : 0);
      const centerY = row * rowHeight;
      for (let k = 0; k < 6; k++) {
        const angle = Math.PI / 6 + (k * Math.PI) / 3;
        const px = centerX + Math.cos(angle) * hexRadius;
        const py = centerY + Math.sin(angle) * hexRadius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }
  ctx.stroke();

  // Vignette for readability.
  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.18)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal scanlines.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D) {
  ctx.save();

  ctx.shadowColor = 'rgba(57, 255, 136, 0.7)';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = '#39ff88';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  ctx.strokeStyle = '#39ff88';
  ctx.lineWidth = 5;
  ctx.lineCap = 'square';
  ctx.shadowColor = '#39ff88';
  ctx.shadowBlur = 14;
  const corners: Array<[number, number, number, number]> = [
    [22, 22, 1, 1],
    [W - 22, 22, -1, 1],
    [22, H - 22, 1, -1],
    [W - 22, H - 22, -1, -1],
  ];
  const arm = 80;
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSeal(ctx: CanvasRenderingContext2D, centerX: number, centerY: number) {
  ctx.save();

  ctx.shadowColor = 'rgba(57, 255, 136, 0.65)';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#39ff88';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 98, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 81, 0, Math.PI * 2);
  ctx.stroke();

  // Circular micro-text.
  const ringText = 'NEXUS · PROJECT NOVUS · VERIFIED · ';
  const chars = [...ringText];
  const textRadius = 90;
  ctx.font = `700 10.5px ${MONO}`;
  ctx.fillStyle = '#8fffc4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = (Math.PI * 2) / chars.length;
  const start = -Math.PI / 2 - (step * (chars.length - 1)) / 2;
  chars.forEach((ch, index) => {
    const angle = start + index * step;
    ctx.save();
    ctx.translate(centerX + Math.cos(angle) * textRadius, centerY + Math.sin(angle) * textRadius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });

  // Center content.
  ctx.fillStyle = '#ecfff4';
  ctx.font = `700 23px ${SANS}`;
  drawTracked(ctx, 'NEXUS', centerX, centerY - 24, 4, 'center');

  ctx.fillStyle = '#39ff88';
  ctx.font = `700 34px ${SANS}`;
  ctx.shadowColor = 'rgba(57, 255, 136, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText('960 XP', centerX, centerY + 12);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(143, 255, 196, 0.8)';
  ctx.font = `600 9px ${MONO}`;
  drawTracked(ctx, 'OFFICIAL SEAL', centerX, centerY + 40, 1.2, 'center');

  ctx.fillStyle = '#39ff88';
  for (const dx of [-58, 58]) {
    ctx.beginPath();
    ctx.arc(centerX + dx, centerY - 36, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBadge(ctx: CanvasRenderingContext2D, centerX: number, centerY: number) {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(-0.06);

  const width = 198;
  const height = 78;
  const left = -width / 2;
  const top = -height / 2;
  const cut = 13;

  const badgePath = (inset = 0) => {
    const l = left + inset;
    const t = top + inset;
    const r = left + width - inset;
    const b = top + height - inset;
    const c = Math.max(cut - inset, 2);
    ctx.beginPath();
    ctx.moveTo(l + c, t);
    ctx.lineTo(r, t);
    ctx.lineTo(r - c, b);
    ctx.lineTo(l, b);
    ctx.closePath();
  };

  ctx.fillStyle = 'rgba(3, 10, 8, 0.82)';
  badgePath(0);
  ctx.fill();

  const gradient = ctx.createLinearGradient(left, top, left + width, top + height);
  gradient.addColorStop(0, '#39ff88');
  gradient.addColorStop(1, '#22d3ee');
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 2.25;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.55)';
  ctx.shadowBlur = 14;
  badgePath(0);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1;
  badgePath(5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a7f3d0';
  ctx.font = `600 11px ${MONO}`;
  drawTracked(ctx, 'BUILT WITH', 0, -14, 2.6, 'center');

  ctx.fillStyle = '#39ff88';
  ctx.shadowColor = 'rgba(57, 255, 136, 0.6)';
  ctx.shadowBlur = 10;
  ctx.font = `700 32px ${SANS}`;
  drawTracked(ctx, 'v0', 0, 14, 1, 'center');
  ctx.shadowBlur = 0;

  ctx.restore();
}

export interface CertificateData {
  name: string;
  age?: string;
  certificateId: string;
  date: Date;
}

export function drawCertificate(canvas: HTMLCanvasElement, data: CertificateData) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { name, age, certificateId, date } = data;
  const cleanName = name.trim();
  const displayName = cleanName || 'Your Name';
  const isPlaceholder = cleanName.length === 0;
  const cleanAge = (age ?? '').trim();
  const centerX = W / 2;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';

  drawBackground(ctx);
  drawFrame(ctx);

  // ----- Header -----
  ctx.fillStyle = '#7ff0b3';
  ctx.font = `600 21px ${MONO}`;
  ctx.shadowColor = 'rgba(57, 255, 136, 0.35)';
  ctx.shadowBlur = 10;
  drawTracked(ctx, 'PROJECT NOVUS · EDUCATIONAL SANDBOX', centerX, 138, 5);
  ctx.shadowBlur = 0;

  const titleGradient = ctx.createLinearGradient(0, 160, 0, 238);
  titleGradient.addColorStop(0, '#f4fff9');
  titleGradient.addColorStop(0.55, '#b9ffd7');
  titleGradient.addColorStop(1, '#39ff88');
  ctx.font = `700 74px ${SANS}`;
  ctx.fillStyle = titleGradient;
  ctx.shadowColor = 'rgba(57, 255, 136, 0.5)';
  ctx.shadowBlur = 26;
  const titleWidth = drawTracked(ctx, 'CERTIFICATE OF COMPLETION', centerX, 228, 3.5);
  ctx.shadowBlur = 0;

  // Divider with center diamond.
  const half = Math.min(450, titleWidth / 2 + 10);
  const dividerGradient = ctx.createLinearGradient(centerX - half, 0, centerX + half, 0);
  dividerGradient.addColorStop(0, 'rgba(57, 255, 136, 0)');
  dividerGradient.addColorStop(0.2, 'rgba(57, 255, 136, 0.75)');
  dividerGradient.addColorStop(0.8, 'rgba(57, 255, 136, 0.75)');
  dividerGradient.addColorStop(1, 'rgba(57, 255, 136, 0)');
  ctx.strokeStyle = dividerGradient;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(centerX - half, 266);
  ctx.lineTo(centerX - 16, 266);
  ctx.moveTo(centerX + 16, 266);
  ctx.lineTo(centerX + half, 266);
  ctx.stroke();

  ctx.save();
  ctx.translate(centerX, 266);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#39ff88';
  ctx.shadowColor = '#39ff88';
  ctx.shadowBlur = 10;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // ----- Recipient -----
  ctx.fillStyle = 'rgba(143, 255, 196, 0.72)';
  ctx.font = `500 17px ${MONO}`;
  drawTracked(ctx, 'THIS CERTIFIES THAT', centerX, 314, 4.5);

  const nameSize = fitFont(ctx, displayName, 700, SANS, 1180, 104, 44);
  ctx.font = `700 ${nameSize}px ${SANS}`;
  ctx.fillStyle = isPlaceholder ? 'rgba(236, 255, 244, 0.42)' : '#ecfff4';
  if (!isPlaceholder) {
    ctx.shadowColor = 'rgba(57, 255, 136, 0.5)';
    ctx.shadowBlur = 24;
  }
  ctx.fillText(displayName, centerX, 406);
  ctx.shadowBlur = 0;

  if (cleanAge) {
    const ageLabel = `Age: ${cleanAge}`;
    ctx.font = `600 15px ${MONO}`;
    const chipWidth = Math.max(84, ctx.measureText(ageLabel).width + 34);
    const chipHeight = 30;
    const chipTop = 436;
    roundRectPath(ctx, centerX - chipWidth / 2, chipTop, chipWidth, chipHeight, chipHeight / 2);
    ctx.fillStyle = 'rgba(57, 255, 136, 0.09)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(57, 255, 136, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = '#a7ffd0';
    ctx.textBaseline = 'middle';
    ctx.fillText(ageLabel, centerX, chipTop + chipHeight / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  // ----- Achievement summary -----
  ctx.textAlign = 'center';
  ctx.font = `500 28px ${SANS}`;
  ctx.fillStyle = '#d7efe2';
  ctx.fillText('For successfully completing all fictional cybersecurity simulation missions', centerX, 532);

  drawInline(
    ctx,
    [
      { text: 'and earning ', font: `500 28px ${SANS}`, fill: '#d7efe2' },
      { text: '960 XP', font: `700 29px ${SANS}`, fill: '#39ff88', glow: true },
      { text: ' inside NEXUS.', font: `500 28px ${SANS}`, fill: '#d7efe2' },
    ],
    centerX,
    578,
  );

  // ----- Metadata row -----
  const drawMeta = (x: number, label: string, value: string, mono = false) => {
    ctx.font = `600 13px ${MONO}`;
    ctx.fillStyle = 'rgba(143, 255, 196, 0.62)';
    drawTracked(ctx, label, x, 644, 3.2);
    ctx.font = mono ? `700 25px ${MONO}` : `600 24px ${SANS}`;
    ctx.fillStyle = mono ? '#8fffc4' : '#ecfff4';
    ctx.fillText(value, x, 678);
  };
  drawMeta(590, 'COMPLETION DATE · IST', formatIST(date));
  drawMeta(1040, 'CERTIFICATE ID', certificateId, true);

  ctx.strokeStyle = 'rgba(57, 255, 136, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(839, 628);
  ctx.lineTo(839, 686);
  ctx.stroke();

  // ----- Signature block -----
  ctx.save();
  ctx.translate(150, 808);
  ctx.rotate(-0.04);
  const sigSize = fitFont(ctx, 'Ankush Pal', 400, SCRIPT, 360, 78, 52);
  ctx.font = `400 ${sigSize}px ${SCRIPT}`;
  ctx.fillStyle = '#dcffea';
  ctx.shadowColor = 'rgba(57, 255, 136, 0.65)';
  ctx.shadowBlur = 16;
  ctx.textAlign = 'left';
  ctx.fillText('Ankush Pal', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(57, 255, 136, 0.7)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(57, 255, 136, 0.6)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(158, 818);
  ctx.bezierCurveTo(240, 838, 380, 834, 508, 802);
  ctx.stroke();
  ctx.restore();

  const sigRule = ctx.createLinearGradient(150, 0, 520, 0);
  sigRule.addColorStop(0, '#39ff88');
  sigRule.addColorStop(1, 'rgba(57, 255, 136, 0.18)');
  ctx.strokeStyle = sigRule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(150, 852);
  ctx.lineTo(520, 852);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ecfff4';
  ctx.font = `700 26px ${SANS}`;
  ctx.fillText('Ankush Pal', 150, 892);

  ctx.fillStyle = 'rgba(160, 205, 184, 0.85)';
  ctx.font = `600 17px ${SANS}`;
  ctx.fillText('Creator & Lead Engineer, Project NOVUS', 150, 918);

  // ----- Stamps -----
  drawSeal(ctx, 1218, 790);
  drawBadge(ctx, 1420, 800);

  // ----- Disclaimer -----
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(158, 200, 180, 0.78)';
  ctx.font = `500 14px ${MONO}`;
  ctx.fillText(
    '100% fictional browser-based educational simulation. Not an accredited real-world cybersecurity license.',
    centerX,
    940,
  );

  ctx.restore();
}

export const downloadCertificate = (canvas: HTMLCanvasElement, userName: string) => {
  const safeName = userName.trim().replace(/[^a-zA-Z0-9-_]/g, '_') || 'Operative';
  const link = document.createElement('a');
  link.download = `NEXUS-Certificate-${safeName}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
};
/* ----------------------------------- icons ---------------------------------- */

function CertificateIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M6 3h12a1 1 0 0 1 1 1v11.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8.5 8h7M8.5 11.5h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="m9.5 16.5-1 4 3.5-1.8 3.5 1.8-1-4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4.5 19.5h15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CopyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="8" y="8" width="11" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/* --------------------------------- component -------------------------------- */

export interface CertificateModalProps {
  allObjectivesComplete: boolean;
  totalXP: number;
  className?: string;
}

export default function CertificateModal({
  allObjectivesComplete,
  totalXP,
  className,
}: CertificateModalProps) {
  const unlocked = isCertificateUnlocked(allObjectivesComplete, totalXP);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [touched, setTouched] = useState(false);
  const [certificateId, setCertificateId] = useState('');
  const [completedAt, setCompletedAt] = useState<Date | null>(null);
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const fieldId = useId();
  const titleId = `${fieldId}-title`;
  const nameId = `${fieldId}-name`;
  const ageId = `${fieldId}-age`;

  const trimmedName = name.trim();
  const ageValue = age === '' ? null : Number(age);
  const nameError = touched && !trimmedName ? 'Full name is required to personalize the certificate.' : '';
  const ageError =
    ageValue !== null && (!Number.isInteger(ageValue) || ageValue < 1 || ageValue > 120)
      ? 'Enter an age from 1 to 120, or leave this field blank.'
      : '';
  const canDownload = trimmedName.length > 0 && !ageError && Boolean(certificateId && completedAt);

  const closeModal = useCallback(() => {
    setOpen(false);
    setCopied(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  const openModal = () => {
    setCertificateId(getCertificateId());
    setCompletedAt(new Date());
    setTouched(false);
    setCopied(false);
    setAnnouncement('');
    setOpen(true);
  };

  // Redraw the live preview whenever the form or certificate metadata changes.
  useEffect(() => {
    if (!open || !completedAt || !certificateId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    const render = () => {
      if (cancelled) return;
      drawCertificate(canvas, {
        name,
        age: ageError ? '' : age,
        certificateId,
        date: completedAt,
      });
    };
    render();

    // Best-effort webfont warm-up; system fallbacks are already painted above.
    try {
      const fonts = document.fonts;
      if (fonts?.load) {
        const requests = [
          fonts.load('700 74px "Space Grotesk"'),
          fonts.load('500 28px "Space Grotesk"'),
          fonts.load('700 26px "Space Grotesk"'),
          fonts.load('500 16px "JetBrains Mono"'),
          fonts.load('400 78px "Great Vibes"'),
        ].map((request) => request.catch(() => [] as FontFace[]));

        Promise.all(requests)
          .then(() => fonts.ready)
          .then(() => render())
          .catch(() => {});
      }
    } catch {
      /* Ignore font loading failures — fallbacks remain crisp. */
    }

    return () => {
      cancelled = true;
    };
  }, [open, name, age, ageError, certificateId, completedAt]);

  // Scroll lock, initial focus, Escape to close, and a simple focus trap.
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, closeModal]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const copyCertificateId = async () => {
    if (!certificateId) return;
    let ok = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(certificateId);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const helper = document.createElement('textarea');
        helper.value = certificateId;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        ok = document.execCommand('copy');
        helper.remove();
      } catch {
        ok = false;
      }
    }

    setCopied(ok);
    setAnnouncement(
      ok
        ? `Certificate ID ${certificateId} copied to clipboard.`
        : `Certificate ID is ${certificateId}. Copy it manually if needed.`,
    );

    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);

    const canvas = canvasRef.current;
    if (!canvas || !completedAt || !trimmedName || ageError) {
      if (!trimmedName) inputRef.current?.focus();
      return;
    }

    try {
      drawCertificate(canvas, {
        name: trimmedName,
        age: ageError ? '' : age,
        certificateId,
        date: completedAt,
      });
      downloadCertificate(canvas, trimmedName);
      setAnnouncement('Certificate downloaded as a PNG file.');
    } catch {
      setAnnouncement('Could not export the PNG in this browser. Please try again.');
    }
  };

  const handleBackdropMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) closeModal();
  };

  if (!unlocked && !open) return null;

  return (
    <>
      {unlocked && (
        <button
          ref={triggerRef}
          type="button"
          onClick={openModal}
          className={cx(
            'group inline-flex items-center justify-center gap-2.5 rounded-xl border border-emerald-400/50 bg-emerald-400/10 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-200 shadow-[0_0_26px_-8px_rgba(57,255,136,0.65)] transition duration-200 hover:border-emerald-300/80 hover:bg-emerald-400/15 hover:text-emerald-50 hover:shadow-[0_0_34px_-6px_rgba(57,255,136,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#030806] active:scale-[0.98]',
            className,
          )}
        >
          <CertificateIcon className="h-4 w-4" />
          Claim Optional Certificate
        </button>
      )}

      {open && completedAt && (
        <div
          className="fixed inset-0 z-[999] flex items-start justify-center overflow-y-auto overflow-x-hidden overscroll-contain bg-black/80 px-3 py-4 backdrop-blur-md sm:items-center sm:px-6 sm:py-8"
          onMouseDown={handleBackdropMouseDown}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative my-auto w-full min-w-0 max-w-[1180px] overflow-hidden rounded-2xl border border-emerald-400/30 bg-[#040c09] shadow-[0_0_70px_-18px_rgba(57,255,136,0.55)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/80 to-transparent"
            />

            <div className="flex items-start justify-between gap-4 border-b border-emerald-400/15 px-4 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-300/80">
                  Nexus · 960 XP Unlocked
                </p>
                <h2 id={titleId} className="mt-1 text-lg font-bold tracking-tight text-emerald-50 sm:text-xl">
                  Claim Optional Certificate
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close certificate dialog"
                className="shrink-0 rounded-lg border border-emerald-400/20 p-2 text-emerald-200/70 transition hover:border-emerald-300/60 hover:bg-emerald-400/10 hover:text-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6 lg:p-7">
              {/* Live preview */}
              <div className="min-w-0 space-y-3">
                <div className="min-w-0 overflow-hidden rounded-xl border border-emerald-400/20 bg-[#030806] p-1.5 shadow-[inset_0_0_40px_rgba(0,0,0,0.6)] sm:p-2">
                  <canvas
                    ref={canvasRef}
                    width={W}
                    height={H}
                    role="img"
                    aria-label={`Live preview of the NEXUS completion certificate for ${trimmedName || 'the recipient'}`}
                    className="block h-auto w-full max-w-full rounded-lg"
                  />
                </div>
                <p className="font-mono text-[10px] leading-relaxed text-emerald-100/40">
                  1600 × 1000 px · rendered locally in your browser · PNG export matches this preview 1:1
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="flex min-w-0 flex-col gap-4">
                <div>
                  <label htmlFor={nameId} className={LABEL_CLASS}>
                    <span>
                      Full Name <span className="text-emerald-300">*</span>
                    </span>
                    <span className="font-sans text-[10px] font-normal normal-case tracking-normal text-emerald-100/35">
                      Required
                    </span>
                  </label>
                  <input
                    ref={inputRef}
                    id={nameId}
                    name="fullName"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    onBlur={() => setTouched(true)}
                    maxLength={48}
                    autoComplete="name"
                    spellCheck={false}
                    placeholder="e.g. Ananya Sharma"
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? `${nameId}-error` : undefined}
                    className={cx(
                      INPUT_CLASS,
                      nameError
                        ? 'border-rose-400/60 focus:border-rose-300 focus:ring-rose-400/20'
                        : 'border-emerald-400/25 focus:border-emerald-300/80 focus:ring-emerald-400/20',
                    )}
                  />
                  {nameError && (
                    <p id={`${nameId}-error`} role="alert" className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-rose-300">
                      {nameError}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor={ageId} className={LABEL_CLASS}>
                    <span>Age</span>
                    <span className="font-sans text-[10px] font-normal normal-case tracking-normal text-emerald-100/35">
                      Optional
                    </span>
                  </label>
                  <input
                    id={ageId}
                    name="age"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={age}
                    onChange={(event) => setAge(event.target.value.replace(/\D/g, '').slice(0, 3))}
                    placeholder="e.g. 19"
                    aria-invalid={Boolean(ageError)}
                    aria-describedby={`${ageId}-note`}
                    className={cx(
                      INPUT_CLASS,
                      ageError
                        ? 'border-rose-400/60 focus:border-rose-300 focus:ring-rose-400/20'
                        : 'border-emerald-400/25 focus:border-emerald-300/80 focus:ring-emerald-400/20',
                    )}
                  />
                  <p
                    id={`${ageId}-note`}
                    role={ageError ? 'alert' : undefined}
                    className={cx(
                      'mt-1.5 text-[11px] leading-relaxed',
                      ageError ? 'font-mono text-rose-300' : 'text-emerald-100/45',
                    )}
                  >
                    {ageError || 'Used only in your browser to render the certificate. Never uploaded anywhere.'}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={!canDownload}
                    className={cx(
                      BTN_PRIMARY,
                      canDownload
                        ? 'border-emerald-300/80 bg-emerald-400/15 text-emerald-50 shadow-[0_0_28px_-8px_rgba(57,255,136,0.8)] hover:bg-emerald-400/25 hover:shadow-[0_0_36px_-6px_rgba(57,255,136,0.9)] active:scale-[0.99]'
                        : 'cursor-not-allowed border-emerald-400/15 bg-emerald-400/5 text-emerald-100/30',
                    )}
                  >
                    <DownloadIcon className="h-4 w-4" />
                    Download Certificate (PNG)
                  </button>

                  <button type="button" onClick={copyCertificateId} className={BTN_SECONDARY}>
                    <CopyIcon className="h-4 w-4" />
                    {copied ? 'Certificate ID Copied' : 'Copy Certificate ID'}
                  </button>

                  <button
                    type="button"
                    onClick={closeModal}
                    className="mt-0.5 w-full py-1.5 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-100/45 transition hover:text-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70"
                  >
                    Close
                  </button>
                </div>

                <p className="break-all font-mono text-[10px] leading-relaxed text-emerald-100/40">
                  Certificate ID <span className="text-emerald-300/80">{certificateId}</span>
                </p>

                <p
                  role="status"
                  aria-live="polite"
                  className={cx(
                    'font-mono text-[10px] leading-relaxed',
                    announcement ? 'text-emerald-300/80' : 'sr-only',
                  )}
                >
                  {announcement}
                </p>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}