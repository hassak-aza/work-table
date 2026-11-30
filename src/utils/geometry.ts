import type {
  BoardElement,
  BoundingBox,
  Camera,
  Point,
  StrokeElement,
} from '../types/board';

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 4.0;

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: Camera
): Point {
  return {
    x: (screenX - camera.x) / camera.zoom,
    y: (screenY - camera.y) / camera.zoom,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  camera: Camera
): Point {
  return {
    x: worldX * camera.zoom + camera.x,
    y: worldY * camera.zoom + camera.y,
  };
}

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

export function zoomAtPoint(
  camera: Camera,
  nextZoomRaw: number,
  screenAnchorX: number,
  screenAnchorY: number
): Camera {
  const nextZoom = clampZoom(nextZoomRaw);
  const worldBefore = screenToWorld(screenAnchorX, screenAnchorY, camera);
  return {
    zoom: nextZoom,
    x: screenAnchorX - worldBefore.x * nextZoom,
    y: screenAnchorY - worldBefore.y * nextZoom,
  };
}

export function snapValue(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Snaps the end point relative to start point to nearest 15-degree increment when shift is held.
 */
export function snapAngle(start: Point, end: Point, stepDeg = 15): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return end;
  const angleRad = Math.atan2(dy, dx);
  const stepRad = (stepDeg * Math.PI) / 180;
  const snapped = Math.round(angleRad / stepRad) * stepRad;
  return {
    x: start.x + Math.cos(snapped) * dist,
    y: start.y + Math.sin(snapped) * dist,
  };
}

export function computePointsBounds(points: Point[], padding = 4): BoundingBox {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.max(8, maxX - minX + padding * 2),
    height: Math.max(8, maxY - minY + padding * 2),
  };
}

export function getElementBounds(el: BoardElement): BoundingBox {
  if (el.type === 'stroke') {
    return computePointsBounds(el.points, Math.max(4, el.strokeWidth / 2));
  }
  if (el.type === 'line' || el.type === 'arrow') {
    return computePointsBounds([el.start, el.end], Math.max(6, el.strokeWidth));
  }
  if (el.type === 'curve') {
    return computePointsBounds(el.points, Math.max(6, el.strokeWidth));
  }
  return {
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };
}

export function mergeBounds(boxes: BoundingBox[]): BoundingBox | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function boxIntersects(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = p.x - a.x;
  const wy = p.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const projX = a.x + t * vx;
  const projY = a.y + t * vy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function rotatePointAround(p: Point, center: Point, angleDeg: number): Point {
  if (!angleDeg) return p;
  const rad = (-angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function hitTestElement(
  el: BoardElement,
  worldPoint: Point,
  tolerance = 8
): boolean {
  if (el.type === 'stroke') {
    const tol = Math.max(tolerance, el.strokeWidth / 2 + 4);
    if (el.points.length === 1) {
      return Math.hypot(worldPoint.x - el.points[0].x, worldPoint.y - el.points[0].y) <= tol;
    }
    for (let i = 1; i < el.points.length; i++) {
      if (distToSegment(worldPoint, el.points[i - 1], el.points[i]) <= tol) {
        return true;
      }
    }
    return false;
  }

  if (el.type === 'line' || el.type === 'arrow') {
    const tol = Math.max(tolerance, el.strokeWidth / 2 + 5);
    return distToSegment(worldPoint, el.start, el.end) <= tol;
  }

  if (el.type === 'curve') {
    const tol = Math.max(tolerance, el.strokeWidth / 2 + 5);
    for (let i = 1; i < el.points.length; i++) {
      if (distToSegment(worldPoint, el.points[i - 1], el.points[i]) <= tol) {
        return true;
      }
    }
    return false;
  }

  const center = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
  const local = rotatePointAround(worldPoint, center, el.rotation);

  return (
    local.x >= el.x - tolerance &&
    local.x <= el.x + el.width + tolerance &&
    local.y >= el.y - tolerance &&
    local.y <= el.y + el.height + tolerance
  );
}

/**
 * Splits a stroke into zero, one, or multiple remaining strokes after erasing points within radius of center.
 */
export function eraseStrokeSegment(
  stroke: StrokeElement,
  eraserPoint: Point,
  radius: number,
  createId: () => string
): StrokeElement[] {
  const segments: Point[][] = [];
  let current: Point[] = [];
  let changed = false;

  for (const pt of stroke.points) {
    const d = Math.hypot(pt.x - eraserPoint.x, pt.y - eraserPoint.y);
    if (d <= radius) {
      changed = true;
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) {
    segments.push(current);
  }

  if (!changed) return [stroke];

  return segments.map((pts, idx) => {
    const bounds = computePointsBounds(pts, Math.max(4, stroke.strokeWidth / 2));
    return {
      ...stroke,
      id: idx === 0 ? stroke.id : createId(),
      points: pts,
      ...bounds,
    };
  });
}

export function translateElement(el: BoardElement, dx: number, dy: number): BoardElement {
  if (el.type === 'stroke') {
    const points = el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    return { ...el, x: el.x + dx, y: el.y + dy, points };
  }
  if (el.type === 'line' || el.type === 'arrow') {
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      start: { ...el.start, x: el.start.x + dx, y: el.start.y + dy },
      end: { ...el.end, x: el.end.x + dx, y: el.end.y + dy },
    };
  }
  if (el.type === 'curve') {
    const points = el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
    return { ...el, x: el.x + dx, y: el.y + dy, points };
  }
  return { ...el, x: el.x + dx, y: el.y + dy };
}

export function resizeElementToBox(
  el: BoardElement,
  newBox: BoundingBox
): BoardElement {
  const minW = 24;
  const minH = 24;
  const targetW = Math.max(minW, newBox.width);
  const targetH = Math.max(minH, newBox.height);

  if (el.type === 'stroke' || el.type === 'curve') {
    const oldBox = getElementBounds(el);
    const sx = oldBox.width > 1 ? targetW / oldBox.width : 1;
    const sy = oldBox.height > 1 ? targetH / oldBox.height : 1;
    const points = el.points.map((p) => ({
      ...p,
      x: newBox.x + (p.x - oldBox.x) * sx,
      y: newBox.y + (p.y - oldBox.y) * sy,
    }));
    const bounds = computePointsBounds(points, Math.max(4, el.strokeWidth / 2));
    return { ...el, points, ...bounds };
  }

  if (el.type === 'line' || el.type === 'arrow') {
    const oldBox = getElementBounds(el);
    const sx = oldBox.width > 1 ? targetW / oldBox.width : 1;
    const sy = oldBox.height > 1 ? targetH / oldBox.height : 1;
    const start = {
      x: newBox.x + (el.start.x - oldBox.x) * sx,
      y: newBox.y + (el.start.y - oldBox.y) * sy,
    };
    const end = {
      x: newBox.x + (el.end.x - oldBox.x) * sx,
      y: newBox.y + (el.end.y - oldBox.y) * sy,
    };
    const bounds = computePointsBounds([start, end], Math.max(6, el.strokeWidth));
    return { ...el, start, end, ...bounds };
  }

  return {
    ...el,
    x: newBox.x,
    y: newBox.y,
    width: targetW,
    height: targetH,
  };
}
