import { drawCelebratingGymnast, drawShareBackdrop, DEFAULT_LOOK, type GymnastLook } from './art.ts';
import {
  APPARATUS_ORDER,
  ageBandLabel,
  apparatusName,
  questionModeLabel,
} from './data.ts';
import { formatDuration, formatPoints, formatScore } from './scoring.ts';
import type { MeetResult } from './types.ts';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, filled: boolean): void {
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
    const r = point % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (point === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#ffd36a';
    ctx.fill();
  }
  ctx.strokeStyle = filled ? '#fff2bd' : 'rgba(43,35,64,0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export async function buildShareCard(result: MeetResult, name: string, look: GymnastLook = DEFAULT_LOOK): Promise<string> {
  try {
    await document.fonts.ready;
  } catch {
    // Fall back to system fonts.
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  drawShareBackdrop(ctx, canvas.width, canvas.height, 1.4);
  drawCelebratingGymnast(ctx, 862, 1150, 1.72, look, 1.2);

  const shade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  shade.addColorStop(0, 'rgba(8,12,24,0.1)');
  shade.addColorStop(0.55, 'rgba(8,12,24,0.38)');
  shade.addColorStop(1, 'rgba(8,12,24,0.84)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,250,240,0.95)';
  roundRect(ctx, 70, 80, 610, 1130, 42);
  ctx.fill();

  ctx.fillStyle = '#2b2340';
  ctx.font = '800 34px "Baloo 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('GYMNASTIC-TASTIC', 120, 132);

  ctx.fillStyle = '#d94461';
  ctx.font = '800 70px "Baloo 2", sans-serif';
  ctx.fillText((name || 'Gymnast').slice(0, 22), 120, 190);

  ctx.fillStyle = '#6d5c85';
  ctx.font = '700 26px "Nunito", sans-serif';
  ctx.fillText(`${ageBandLabel(result.ageBand)} · ${questionModeLabel(result.questionMode)}`, 120, 276);

  ctx.fillStyle = '#2b2340';
  ctx.font = '800 28px "Nunito", sans-serif';
  ctx.fillText('JUDGES TOTAL', 120, 356);
  ctx.font = '800 112px "Baloo 2", sans-serif';
  ctx.fillText(formatScore(result.totalScore), 120, 394);

  for (let i = 0; i < 3; i += 1) {
    drawStar(ctx, 560 + i * 42, 444, 17, i < result.stars);
  }

  ctx.fillStyle = '#2b2340';
  ctx.font = '800 28px "Nunito", sans-serif';
  ctx.fillText('POINTS', 120, 544);
  ctx.font = '800 60px "Baloo 2", sans-serif';
  ctx.fillText(formatPoints(result.points), 120, 580);

  ctx.fillStyle = '#2b2340';
  ctx.font = '800 26px "Nunito", sans-serif';
  ctx.fillText('APPARATUS', 120, 690);

  let y = 736;
  for (const id of APPARATUS_ORDER) {
    const entry = result.apparatus.find((item) => item.apparatus === id);
    const score = entry?.best?.judgesScore ?? 0;
    ctx.fillStyle = '#6d5c85';
    ctx.font = '700 26px "Nunito", sans-serif';
    ctx.fillText(apparatusName(id), 120, y);
    ctx.fillStyle = '#2b2340';
    ctx.font = '800 30px "Baloo 2", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(formatScore(score), 600, y - 2);
    ctx.textAlign = 'left';
    y += 50;
  }

  ctx.fillStyle = '#6d5c85';
  ctx.font = '700 24px "Nunito", sans-serif';
  ctx.fillText(`Meet time ${formatDuration(result.durationMs)} · ${new Date().toLocaleDateString('en-AU')}`, 120, 1010);

  ctx.fillStyle = '#d94461';
  ctx.font = '800 28px "Baloo 2", sans-serif';
  ctx.fillText('Answer. Swipe. Stick it.', 120, 1080);

  ctx.fillStyle = '#6d5c85';
  ctx.font = '800 22px "Nunito", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('gymnastic-tastic · five apparatus meet', 120, 1168);

  return canvas.toDataURL('image/png');
}

export function downloadShareCard(url: string): void {
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gymnastic-tastic-score.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch {
    // ignore
  }
}

export async function shareCard(url: string, text: string): Promise<void> {
  if (!url) return;
  const fileName = 'gymnastic-tastic-score.png';
  let file: File | null = null;
  try {
    const base64 = url.split(',')[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    file = new File([bytes], fileName, { type: 'image/png' });
  } catch {
    file = null;
  }
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data?: ShareData) => Promise<void>;
  };
  if (file && nav.share && nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Gymnastic-tastic score', text });
      return;
    } catch {
      // fall through to download
    }
  }
  downloadShareCard(url);
}
