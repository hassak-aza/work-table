import type {
  BoardElement,
  Camera,
  CurveElement,
  GridBackground,
  ImageElement,
  LineElement,
  LineStyle,
  Point,
  ShapeElement,
  StrokeElement,
} from '../types/board';

export function getBackgroundColors(gridType: GridBackground): {
  bg: string;
  line: string;
  subLine: string;
  isDark: boolean;
} {
  switch (gridType) {
    case 'chalkboard':
      return {
        bg: '#1c2b24',
        line: 'rgba(255, 255, 255, 0.08)',
        subLine: 'rgba(255, 255, 255, 0.04)',
        isDark: true,
      };
    case 'blank':
      return {
        bg: '#ffffff',
        line: 'transparent',
        subLine: 'transparent',
        isDark: false,
      };
    case 'lined':
      return {
        bg: '#fcfcfd',
        line: '#d6e3f0',
        subLine: 'transparent',
        isDark: false,
      };
    case 'dots':
      return {
        bg: '#f9fafc',
        line: '#cbd5e1',
        subLine: 'transparent',
        isDark: false,
      };
    case 'small-grid':
      return {
        bg: '#fbfcfe',
        line: '#dce6f2',
        subLine: '#eef3f9',
        isDark: false,
      };
    case 'grid':
    default:
      return {
        bg: '#f8fafd',
        line: '#dbe5f1',
        subLine: '#edf2f8',
        isDark: false,
      };
  }
}

export function drawBackgroundGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
  gridType: GridBackground,
  baseGridSize = 28
): void {
  const palette = getBackgroundColors(gridType);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  if (gridType === 'blank') return;

  const stepWorld = gridType === 'small-grid' ? Math.max(12, baseGridSize / 2) : baseGridSize;
  const stepScreen = stepWorld * camera.zoom;

  // Avoid overly dense grids when zoomed far out
  let effectiveStep = stepScreen;
  while (effectiveStep < 10) {
    effectiveStep *= 2;
  }

  const offsetX = ((camera.x % effectiveStep) + effectiveStep) % effectiveStep;
  const offsetY = ((camera.y % effectiveStep) + effectiveStep) % effectiveStep;

  ctx.save();

  if (gridType === 'dots') {
    ctx.fillStyle = palette.line;
    const radius = Math.max(1, Math.min(2.2, 1.4 * camera.zoom));
    for (let x = offsetX; x < width; x += effectiveStep) {
      for (let y = offsetY; y < height; y += effectiveStep) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (gridType === 'lined') {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = offsetY; y < height; y += effectiveStep) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Grid, small-grid, chalkboard
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offsetX; x < width; x += effectiveStep) {
    const px = Math.round(x) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);
  }
  for (let y = offsetY; y < height; y += effectiveStep) {
    const py = Math.round(y) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
  }
  ctx.stroke();

  // Subtle major lines every 5 cells for notebook feel
  const majorStep = effectiveStep * 5;
  if (majorStep >= 48 && gridType !== 'chalkboard') {
    const majorOffX = ((camera.x % majorStep) + majorStep) % majorStep;
    const majorOffY = ((camera.y % majorStep) + majorStep) % majorStep;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = majorOffX; x < width; x += majorStep) {
      const px = Math.round(x) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let y = majorOffY; y < height; y += majorStep) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function applyLineDash(
  ctx: CanvasRenderingContext2D,
  style: LineStyle,
  strokeWidth: number
): void {
  if (style === 'dashed') {
    ctx.setLineDash([strokeWidth * 3.5 + 4, strokeWidth * 2 + 3]);
  } else if (style === 'dotted') {
    ctx.setLineDash([1, strokeWidth * 2.2 + 2]);
  } else {
    ctx.setLineDash([]);
  }
}

export function drawSmoothPoints(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  smooth = true
): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, Math.max(0.5, ctx.lineWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  if (!smooth || points.length === 2) {
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
    return;
  }

  // Quadratic midpoint smoothing for natural ink curves
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function drawStrokeElement(
  ctx: CanvasRenderingContext2D,
  el: StrokeElement
): void {
  if (el.points.length === 0) return;
  ctx.save();
  ctx.globalAlpha = el.tool === 'marker' ? 0.36 * el.opacity : el.opacity;
  ctx.strokeStyle = el.strokeColor;
  ctx.fillStyle = el.strokeColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyLineDash(ctx, el.lineStyle, el.strokeWidth);

  if (el.rotation) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  // Support stylus pressure sensitivity if variable pressure exists
  const hasPressure =
    el.tool === 'pen' &&
    el.lineStyle === 'solid' &&
    el.points.some((p) => p.pressure !== undefined && Math.abs(p.pressure - 0.5) > 0.08);

  if (hasPressure && el.points.length > 2) {
    for (let i = 1; i < el.points.length; i++) {
      const p0 = el.points[i - 1];
      const p1 = el.points[i];
      const pr = ((p0.pressure ?? 0.5) + (p1.pressure ?? 0.5)) / 2;
      ctx.lineWidth = Math.max(1, el.strokeWidth * (0.55 + pr * 0.9));
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  } else {
    ctx.lineWidth = el.strokeWidth;
    drawSmoothPoints(ctx, el.points, true);
  }

  ctx.restore();
}

export function drawLineElement(
  ctx: CanvasRenderingContext2D,
  el: LineElement
): void {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.strokeColor;
  ctx.fillStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyLineDash(ctx, el.lineStyle, el.strokeWidth);

  if (el.rotation) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  ctx.beginPath();
  ctx.moveTo(el.start.x, el.start.y);
  ctx.lineTo(el.end.x, el.end.y);
  ctx.stroke();

  if (el.type === 'arrow') {
    ctx.setLineDash([]);
    const angle = Math.atan2(el.end.y - el.start.y, el.end.x - el.start.x);
    const headLen = Math.max(12, el.strokeWidth * 3.8);
    const spread = Math.PI / 6.5;
    ctx.beginPath();
    ctx.moveTo(el.end.x, el.end.y);
    ctx.lineTo(
      el.end.x - headLen * Math.cos(angle - spread),
      el.end.y - headLen * Math.sin(angle - spread)
    );
    ctx.lineTo(
      el.end.x - headLen * Math.cos(angle + spread),
      el.end.y - headLen * Math.sin(angle + spread)
    );
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawCurveElement(
  ctx: CanvasRenderingContext2D,
  el: CurveElement
): void {
  if (el.points.length === 0) return;
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.strokeColor;
  ctx.fillStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyLineDash(ctx, el.lineStyle, el.strokeWidth);

  if (el.rotation) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  drawSmoothPoints(ctx, el.points, el.smooth);
  ctx.restore();
}

function drawAxesShape(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement
): void {
  const { x, y, width, height } = el;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const arrow = Math.max(9, el.strokeWidth * 3);

  ctx.setLineDash([]);
  // X axis
  ctx.beginPath();
  ctx.moveTo(x, cy);
  ctx.lineTo(x + width, cy);
  // Y axis
  ctx.moveTo(cx, y + height);
  ctx.lineTo(cx, y);
  ctx.stroke();

  // Ticks
  const tickStep = Math.max(20, Math.min(width, height) / 8);
  const tickHalf = 4;
  ctx.beginPath();
  for (let tx = cx + tickStep; tx < x + width - arrow; tx += tickStep) {
    ctx.moveTo(tx, cy - tickHalf);
    ctx.lineTo(tx, cy + tickHalf);
  }
  for (let tx = cx - tickStep; tx > x + 6; tx -= tickStep) {
    ctx.moveTo(tx, cy - tickHalf);
    ctx.lineTo(tx, cy + tickHalf);
  }
  for (let ty = cy + tickStep; ty < y + height - 6; ty += tickStep) {
    ctx.moveTo(cx - tickHalf, ty);
    ctx.lineTo(cx + tickHalf, ty);
  }
  for (let ty = cy - tickStep; ty > y + arrow; ty -= tickStep) {
    ctx.moveTo(cx - tickHalf, ty);
    ctx.lineTo(cx + tickHalf, ty);
  }
  ctx.stroke();

  // Arrowheads
  ctx.fillStyle = el.strokeColor;
  ctx.beginPath();
  ctx.moveTo(x + width, cy);
  ctx.lineTo(x + width - arrow, cy - arrow * 0.45);
  ctx.lineTo(x + width - arrow, cy + arrow * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx - arrow * 0.45, y + arrow);
  ctx.lineTo(cx + arrow * 0.45, y + arrow);
  ctx.closePath();
  ctx.fill();

  // Axis labels x, y, 0
  ctx.font = 'italic 600 14px "Manrope", sans-serif';
  ctx.fillText('x', x + width - 12, cy + 18);
  ctx.fillText('y', cx + 10, y + 14);
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('0', cx - 14, cy + 16);
}

export function drawShapeElement(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement
): void {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyLineDash(ctx, el.lineStyle, el.strokeWidth);

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (el.shapeKind === 'axes') {
    drawAxesShape(ctx, el);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  switch (el.shapeKind) {
    case 'rect':
    case 'square': {
      ctx.rect(el.x, el.y, el.width, el.height);
      break;
    }
    case 'ellipse': {
      ctx.ellipse(
        cx,
        cy,
        Math.max(1, el.width / 2),
        Math.max(1, el.height / 2),
        0,
        0,
        Math.PI * 2
      );
      break;
    }
    case 'triangle': {
      ctx.moveTo(cx, el.y);
      ctx.lineTo(el.x + el.width, el.y + el.height);
      ctx.lineTo(el.x, el.y + el.height);
      ctx.closePath();
      break;
    }
    case 'diamond': {
      ctx.moveTo(cx, el.y);
      ctx.lineTo(el.x + el.width, cy);
      ctx.lineTo(cx, el.y + el.height);
      ctx.lineTo(el.x, cy);
      ctx.closePath();
      break;
    }
    case 'polygon': {
      const sides = Math.max(5, el.sides ?? 6);
      const rx = el.width / 2;
      const ry = el.height / 2;
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
        const px = cx + rx * Math.cos(angle);
        const py = cy + ry * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
  }

  if (el.fillColor !== 'transparent' && el.fillOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = el.opacity * el.fillOpacity;
    ctx.fillStyle = el.fillColor;
    ctx.fill();
    ctx.restore();
  }

  ctx.stroke();
  ctx.restore();
}

export function drawImageElement(
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  imageCache: Map<string, HTMLImageElement>,
  onLoaded?: () => void
): void {
  let img = imageCache.get(el.src);
  if (!img) {
    img = new Image();
    img.src = el.src;
    img.onload = () => onLoaded?.();
    imageCache.set(el.src, img);
  }
  ctx.save();
  ctx.globalAlpha = el.opacity;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate((el.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }
  if (img.complete && img.naturalWidth > 0) {
    if (el.isPdfPage) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(el.x, el.y, el.width, el.height);
      ctx.shadowColor = 'transparent';
    }
    ctx.drawImage(img, el.x, el.y, el.width, el.height);
    if (el.isPdfPage) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(el.x, el.y, el.width, el.height);
    }
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(el.x, el.y, el.width, el.height);
  }
  ctx.restore();
}

export function isCanvasVectorElement(el: BoardElement): boolean {
  return (
    el.type === 'stroke' ||
    el.type === 'line' ||
    el.type === 'arrow' ||
    el.type === 'curve' ||
    el.type === 'shape'
  );
}
