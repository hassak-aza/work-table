import React, { useRef } from 'react';
import { RotateCw, X } from 'lucide-react';
import type { GeometryToolState } from '../types/board';

interface GeometryOverlaysProps {
  ruler: GeometryToolState;
  protractor: GeometryToolState;
  onChangeRuler: (next: GeometryToolState) => void;
  onChangeProtractor: (next: GeometryToolState) => void;
}

export const GeometryOverlays: React.FC<GeometryOverlaysProps> = ({
  ruler,
  protractor,
  onChangeRuler,
  onChangeProtractor,
}) => {
  const dragRef = useRef<{
    target: 'ruler' | 'protractor';
    mode: 'move' | 'rotate';
    startMouseX: number;
    startMouseY: number;
    origX: number;
    origY: number;
    centerX: number;
    centerY: number;
    startAngle: number;
    origRotation: number;
  } | null>(null);

  const startDrag = (
    e: React.PointerEvent,
    target: 'ruler' | 'protractor',
    mode: 'move' | 'rotate'
  ) => {
    e.stopPropagation();
    const state = target === 'ruler' ? ruler : protractor;
    const width = target === 'ruler' ? (state.length ?? 440) : 280;
    const height = target === 'ruler' ? 68 : 155;
    const centerX = state.x + width / 2;
    const centerY = state.y + (target === 'protractor' ? height - 18 : height / 2);

    const startAngle =
      (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;

    dragRef.current = {
      target,
      mode,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      origX: state.x,
      origY: state.y,
      centerX,
      centerY,
      startAngle,
      origRotation: state.rotation,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();

    const state = d.target === 'ruler' ? ruler : protractor;
    const update = d.target === 'ruler' ? onChangeRuler : onChangeProtractor;

    if (d.mode === 'move') {
      update({
        ...state,
        x: d.origX + (e.clientX - d.startMouseX),
        y: d.origY + (e.clientY - d.startMouseY),
      });
    } else {
      const curAngle =
        (Math.atan2(e.clientY - d.centerY, e.clientX - d.centerX) * 180) / Math.PI;
      let nextRot = d.origRotation + (curAngle - d.startAngle);
      if (e.shiftKey) {
        nextRot = Math.round(nextRot / 15) * 15;
      } else {
        nextRot = Math.round(nextRot * 2) / 2;
      }
      // Normalize to -180..180
      nextRot = ((nextRot + 540) % 360) - 180;
      update({ ...state, rotation: nextRot });
    }
  };

  const onUp = (e: React.PointerEvent) => {
    if (dragRef.current) {
      e.stopPropagation();
      dragRef.current = null;
    }
  };

  const rulerLength = ruler.length ?? 440;
  const cmPx = 40; // 40px = 1 см on ruler
  const totalMm = Math.floor((rulerLength - 24) / (cmPx / 10));

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {/* Interactive Ruler */}
      {ruler.visible && (
        <div
          data-testid="geometry-ruler"
          style={{
            left: ruler.x,
            top: ruler.y,
            width: rulerLength,
            height: 68,
            transform: `rotate(${ruler.rotation}deg)`,
            transformOrigin: 'center center',
          }}
          onPointerDown={(e) => startDrag(e, 'ruler', 'move')}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className="pointer-events-auto absolute cursor-move select-none rounded-md border border-amber-700/50 bg-amber-100/85 shadow-lg backdrop-blur-[2px]"
        >
          {/* Ruler Ticks */}
          <svg
            width={rulerLength}
            height={68}
            className="pointer-events-none block"
          >
            {Array.from({ length: totalMm + 1 }).map((_, mm) => {
              const x = 12 + mm * (cmPx / 10);
              const isCm = mm % 10 === 0;
              const isHalf = mm % 5 === 0 && !isCm;
              const tickH = isCm ? 18 : isHalf ? 12 : 7;
              return (
                <g key={mm}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={tickH}
                    stroke="#78350f"
                    strokeWidth={isCm ? 1.4 : 0.8}
                  />
                  {isCm && (
                    <text
                      x={x}
                      y={31}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#78350f"
                      fontWeight={600}
                    >
                      {mm / 10}
                    </text>
                  )}
                </g>
              );
            })}
            <text
              x={16}
              y={56}
              fontSize="10"
              fontFamily="Manrope, sans-serif"
              fill="#92400e"
              fontWeight={600}
            >
              см · угол: {Math.round(ruler.rotation)}°
            </text>
          </svg>

          {/* Rotate & Close Controls */}
          <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => startDrag(e, 'ruler', 'rotate')}
              onPointerMove={onMove}
              onPointerUp={onUp}
              title="Повернуть линейку (Shift — шаг 15°)"
              aria-label="Повернуть линейку"
              className="flex h-6 w-6 cursor-grab items-center justify-center rounded bg-amber-800/15 text-amber-900 hover:bg-amber-800/25"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChangeRuler({ ...ruler, visible: false })}
              title="Скрыть линейку"
              aria-label="Скрыть линейку"
              className="flex h-6 w-6 items-center justify-center rounded bg-amber-800/15 text-amber-900 hover:bg-rose-600 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Protractor */}
      {protractor.visible && (
        <div
          data-testid="geometry-protractor"
          style={{
            left: protractor.x,
            top: protractor.y,
            width: 280,
            height: 156,
            transform: `rotate(${protractor.rotation}deg)`,
            transformOrigin: '140px 138px',
          }}
          onPointerDown={(e) => startDrag(e, 'protractor', 'move')}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className="pointer-events-auto absolute cursor-move select-none"
        >
          <svg width={280} height={156} className="block drop-shadow-md">
            {/* Semi-circle body */}
            <path
              d="M 10 138 A 130 130 0 0 1 270 138 L 270 152 L 10 152 Z"
              fill="rgba(224, 242, 254, 0.78)"
              stroke="#0369a1"
              strokeWidth="1.5"
            />
            {/* Inner cutout */}
            <path
              d="M 65 138 A 75 75 0 0 1 215 138 Z"
              fill="rgba(255,255,255,0.28)"
              stroke="#0369a1"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {/* Center crosshair */}
            <circle cx={140} cy={138} r={4} fill="#0284c7" />
            <line x1={126} y1={138} x2={154} y2={138} stroke="#0369a1" strokeWidth="1" />
            <line x1={140} y1={124} x2={140} y2={148} stroke="#0369a1" strokeWidth="1" />

            {/* Degree ticks from 0 to 180 */}
            {Array.from({ length: 37 }).map((_, idx) => {
              const deg = idx * 5;
              const rad = (deg * Math.PI) / 180;
              const rOuter = 130;
              const isMajor = deg % 10 === 0;
              const rInner = isMajor ? 114 : 121;
              const x1 = 140 + rOuter * Math.cos(Math.PI - rad);
              const y1 = 138 - rOuter * Math.sin(Math.PI - rad);
              const x2 = 140 + rInner * Math.cos(Math.PI - rad);
              const y2 = 138 - rInner * Math.sin(Math.PI - rad);
              const tx = 140 + 100 * Math.cos(Math.PI - rad);
              const ty = 138 - 100 * Math.sin(Math.PI - rad);
              return (
                <g key={deg}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0c4a6e"
                    strokeWidth={isMajor ? 1.2 : 0.7}
                  />
                  {deg % 20 === 0 && (
                    <text
                      x={tx}
                      y={ty + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0c4a6e"
                      fontWeight={600}
                    >
                      {deg}°
                    </text>
                  )}
                </g>
              );
            })}

            <text
              x={140}
              y={114}
              textAnchor="middle"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fill="#0369a1"
              fontWeight={700}
            >
              Поворот: {Math.round(protractor.rotation)}°
            </text>
          </svg>

          {/* Controls */}
          <div className="absolute bottom-1 right-4 flex items-center gap-1">
            <button
              type="button"
              onPointerDown={(e) => startDrag(e, 'protractor', 'rotate')}
              onPointerMove={onMove}
              onPointerUp={onUp}
              title="Повернуть транспортир (Shift — шаг 15°)"
              aria-label="Повернуть транспортир"
              className="flex h-6 w-6 cursor-grab items-center justify-center rounded bg-sky-700/15 text-sky-900 hover:bg-sky-700/25"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onChangeProtractor({ ...protractor, visible: false })}
              title="Скрыть транспортир"
              aria-label="Скрыть транспортир"
              className="flex h-6 w-6 items-center justify-center rounded bg-sky-700/15 text-sky-900 hover:bg-rose-600 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
