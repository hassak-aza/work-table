import { jsPDF } from 'jspdf';
import type { BoardDocument, GraphElement } from '../types/board';
import {
  drawBackgroundGrid,
  drawCurveElement,
  drawImageElement,
  drawLineElement,
  drawShapeElement,
  drawStrokeElement,
} from './canvasRenderer';
import { getElementBounds, mergeBounds } from './geometry';
import { compileMathExpression } from './mathEval';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawGraphOnExportCanvas(ctx: CanvasRenderingContext2D, el: GraphElement): void {
  const { x, y, width, height, xMin, xMax, yMin, yMax } = el;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, width, height);
  ctx.strokeRect(x, y, width, height);

  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  const toPx = (wx: number) => x + ((wx - xMin) / (xMax - xMin)) * width;
  const toPy = (wy: number) => y + ((yMax - wy) / (yMax - yMin)) * height;

  // Grid lines
  if (el.showGrid) {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    const stepX = Math.max(1, Math.round((xMax - xMin) / 10));
    const stepY = Math.max(1, Math.round((yMax - yMin) / 8));
    for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax; gx += stepX) {
      const px = toPx(gx);
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + height);
      ctx.stroke();
    }
    for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax; gy += stepY) {
      const py = toPy(gy);
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + width, py);
      ctx.stroke();
    }
  }

  // Axes
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  if (yMin <= 0 && yMax >= 0) {
    const ay = toPy(0);
    ctx.beginPath();
    ctx.moveTo(x, ay);
    ctx.lineTo(x + width, ay);
    ctx.stroke();
  }
  if (xMin <= 0 && xMax >= 0) {
    const ax = toPx(0);
    ctx.beginPath();
    ctx.moveTo(ax, y);
    ctx.lineTo(ax, y + height);
    ctx.stroke();
  }

  // Functions
  for (const f of el.functions) {
    if (!f.visible || !f.expression.trim()) continue;
    const { fn } = compileMathExpression(f.expression);
    if (!fn) continue;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    let started = false;
    let prevY = 0;
    const samples = Math.max(240, Math.round(width));
    for (let i = 0; i <= samples; i++) {
      const wx = xMin + (i / samples) * (xMax - xMin);
      const wy = fn(wx);
      if (!Number.isFinite(wy) || Math.abs(wy) > (yMax - yMin) * 20) {
        started = false;
        continue;
      }
      const px = toPx(wx);
      const py = toPy(wy);
      if (started && Math.abs(py - prevY) > height * 1.5) {
        started = false;
      }
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
      prevY = py;
    }
    ctx.stroke();
  }

  ctx.restore();
}

export async function renderBoardToCanvas(board: BoardDocument): Promise<HTMLCanvasElement> {
  const boxes = board.elements.map(getElementBounds);
  const union = mergeBounds(boxes) ?? { x: -400, y: -300, width: 1200, height: 800 };
  const pad = 64;
  const exportW = Math.min(4096, Math.max(960, Math.round(union.width + pad * 2)));
  const exportH = Math.min(4096, Math.max(640, Math.round(union.height + pad * 2)));

  const canvas = document.createElement('canvas');
  canvas.width = exportW;
  canvas.height = exportH;
  const ctx = canvas.getContext('2d')!;

  const cam = {
    x: -union.x + pad,
    y: -union.y + pad,
    zoom: 1,
  };

  drawBackgroundGrid(ctx, exportW, exportH, cam, board.settings.gridType, board.settings.gridSize);

  // Preload images
  const imageCache = new Map<string, HTMLImageElement>();
  for (const el of board.elements) {
    if (el.type === 'image') {
      try {
        const loaded = await loadImage(el.src);
        imageCache.set(el.src, loaded);
      } catch {
        // ignore broken image
      }
    }
  }

  ctx.save();
  ctx.translate(cam.x, cam.y);

  const sorted = [...board.elements].sort((a, b) => a.zIndex - b.zIndex);

  for (const el of sorted) {
    if (el.type === 'image') {
      drawImageElement(ctx, el, imageCache);
    } else if (el.type === 'graph') {
      drawGraphOnExportCanvas(ctx, el);
    } else if (el.type === 'text') {
      ctx.save();
      if (el.backgroundColor !== 'transparent') {
        ctx.fillStyle = el.backgroundColor;
        ctx.fillRect(el.x, el.y, el.width, el.height);
      }
      ctx.fillStyle = el.color;
      const weight = el.bold ? '700' : '400';
      const style = el.italic ? 'italic' : 'normal';
      const family =
        el.fontFamily === 'mono'
          ? '"JetBrains Mono", monospace'
          : el.fontFamily === 'serif'
            ? 'Georgia, serif'
            : el.fontFamily === 'hand'
              ? '"Caveat", cursive'
              : '"Manrope", sans-serif';
      ctx.font = `${style} ${weight} ${el.fontSize}px ${family}`;
      const lines = (el.text || '').split('\n');
      lines.forEach((line, idx) => {
        ctx.fillText(line, el.x + 10, el.y + el.fontSize + 8 + idx * (el.fontSize * 1.35));
      });
      ctx.restore();
    } else if (el.type === 'formula') {
      ctx.save();
      if (el.backgroundColor !== 'transparent') {
        ctx.fillStyle = el.backgroundColor;
        ctx.fillRect(el.x, el.y, el.width, el.height);
      }
      ctx.fillStyle = el.color;
      ctx.font = `italic 600 ${Math.round(el.fontSize * 0.9)}px Georgia, serif`;
      ctx.fillText(el.latex, el.x + 12, el.y + el.height / 2 + 6);
      ctx.restore();
    } else if (el.type === 'file') {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.fillRect(el.x, el.y, el.width, el.height);
      ctx.strokeRect(el.x, el.y, el.width, el.height);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 14px "Manrope", sans-serif';
      ctx.fillText(el.fileName, el.x + 14, el.y + 30);
      ctx.restore();
    } else if (el.type === 'video') {
      ctx.save();
      ctx.fillStyle = '#1e2128';
      ctx.fillRect(el.x, el.y, el.width, el.height);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 15px "Manrope", sans-serif';
      ctx.fillText(`Видео: ${el.title}`, el.x + 16, el.y + 32);
      ctx.restore();
    } else if (el.type === 'stroke') {
      drawStrokeElement(ctx, el);
    } else if (el.type === 'line' || el.type === 'arrow') {
      drawLineElement(ctx, el);
    } else if (el.type === 'curve') {
      drawCurveElement(ctx, el);
    } else if (el.type === 'shape') {
      drawShapeElement(ctx, el);
    }
  }

  ctx.restore();
  return canvas;
}

export async function exportBoardAsPng(board: BoardDocument): Promise<void> {
  const canvas = await renderBoardToCanvas(board);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${board.title.replace(/[^\wа-яА-ЯёЁ\s-]/g, '').trim() || 'doska'}.png`;
  a.click();
}

export async function exportBoardAsPdf(board: BoardDocument): Promise<void> {
  const canvas = await renderBoardToCanvas(board);
  const imgData = canvas.toDataURL('image/png');
  const landscape = canvas.width >= canvas.height;
  const pdf = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'px',
    format: [canvas.width, canvas.height],
  });
  pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`${board.title.replace(/[^\wа-яА-ЯёЁ\s-]/g, '').trim() || 'doska'}.pdf`);
}
