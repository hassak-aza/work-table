import React, { useMemo, useRef } from 'react';
import {
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Mouse,
  PenTool,
  Plus,
} from 'lucide-react';
import type { BoardElement, Camera, InputMode } from '../types/board';
import { getElementBounds, mergeBounds } from '../utils/geometry';

interface BottomZoomBarProps {
  camera: Camera;
  viewportWidth: number;
  viewportHeight: number;
  elements: BoardElement[];
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  inputMode: InputMode;
  onToggleInputMode: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  onPanToWorld: (worldX: number, worldY: number) => void;
  shiftLeft?: boolean;
}

export const BottomZoomBar: React.FC<BottomZoomBarProps> = ({
  camera,
  viewportWidth,
  viewportHeight,
  elements,
  isFullscreen,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  inputMode,
  onToggleInputMode,
  showMinimap,
  onToggleMinimap,
  onPanToWorld,
  shiftLeft = false,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);

  const mapData = useMemo(() => {
    const viewLeft = -camera.x / camera.zoom;
    const viewTop = -camera.y / camera.zoom;
    const viewW = viewportWidth / camera.zoom;
    const viewH = viewportHeight / camera.zoom;

    const elBoxes = elements.map((el) => ({ id: el.id, type: el.type, box: getElementBounds(el) }));
    const allBounds = mergeBounds([
      ...elBoxes.map((b) => b.box),
      { x: viewLeft, y: viewTop, width: viewW, height: viewH },
    ]) ?? { x: -500, y: -350, width: 1000, height: 700 };

    const pad = 160;
    const worldMinX = allBounds.x - pad;
    const worldMinY = allBounds.y - pad;
    const worldW = Math.max(400, allBounds.width + pad * 2);
    const worldH = Math.max(300, allBounds.height + pad * 2);

    const mapW = 196;
    const mapH = 124;
    const scale = Math.min(mapW / worldW, mapH / worldH);

    const toMapX = (wx: number) => (wx - worldMinX) * scale + (mapW - worldW * scale) / 2;
    const toMapY = (wy: number) => (wy - worldMinY) * scale + (mapH - worldH * scale) / 2;

    return {
      mapW,
      mapH,
      worldMinX,
      worldMinY,
      worldW,
      worldH,
      scale,
      elBoxes,
      viewRect: {
        x: toMapX(viewLeft),
        y: toMapY(viewTop),
        w: Math.max(12, viewW * scale),
        h: Math.max(8, viewH * scale),
      },
      toMapX,
      toMapY,
    };
  }, [camera, viewportWidth, viewportHeight, elements]);

  const handleMinimapPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mapRef.current) return;
    const rect = mapRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const offsetX = (mapData.mapW - mapData.worldW * mapData.scale) / 2;
    const offsetY = (mapData.mapH - mapData.worldH * mapData.scale) / 2;
    const wx = (mx - offsetX) / mapData.scale + mapData.worldMinX;
    const wy = (my - offsetY) / mapData.scale + mapData.worldMinY;
    onPanToWorld(wx, wy);
  };

  return (
    <div
      className={`pointer-events-none fixed bottom-4 z-40 flex flex-col items-end gap-2 transition-all duration-200 ${
        shiftLeft ? 'right-[336px]' : 'right-4'
      }`}
    >
      {/* Collapsible Minimap */}
      {showMinimap && (
        <div
          ref={mapRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handleMinimapPointer(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1) handleMinimapPointer(e);
          }}
          aria-label="Мини-карта холста"
          className="pointer-events-auto relative overflow-hidden rounded-xl border border-white/15 bg-[#1e2128]/95 shadow-2xl backdrop-blur"
          style={{ width: mapData.mapW, height: mapData.mapH }}
        >
          <svg width={mapData.mapW} height={mapData.mapH} className="block">
            {mapData.elBoxes.map(({ id, type, box }) => (
              <rect
                key={id}
                x={mapData.toMapX(box.x)}
                y={mapData.toMapY(box.y)}
                width={Math.max(3, box.width * mapData.scale)}
                height={Math.max(3, box.height * mapData.scale)}
                rx={1}
                fill={
                  type === 'image'
                    ? '#94a3b8'
                    : type === 'formula' || type === 'graph'
                      ? '#38bdf8'
                      : '#cbd5e1'
                }
                opacity={0.75}
              />
            ))}
            <rect
              x={mapData.viewRect.x}
              y={mapData.viewRect.y}
              width={mapData.viewRect.w}
              height={mapData.viewRect.h}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth="1.5"
              rx={2}
            />
          </svg>
          <div className="pointer-events-none absolute bottom-1 left-2 text-[10px] font-medium text-slate-400">
            Объектов: {elements.length}
          </div>
        </div>
      )}

      {/* Floating dark capsule */}
      <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/12 bg-[#1e2128]/95 px-2 py-1 text-slate-100 shadow-2xl backdrop-blur">
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
          aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/12"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          onClick={onZoomOut}
          title="Уменьшить масштаб (-)"
          aria-label="Уменьшить масштаб"
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/12"
        >
          <Minus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onResetZoom}
          title="Сбросить масштаб до 100%"
          aria-label="Текущий масштаб"
          className="min-w-[52px] rounded-full px-1.5 py-1 text-center font-mono text-xs font-semibold tabular-nums text-white transition-colors hover:bg-white/12"
        >
          {Math.round(camera.zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          title="Увеличить масштаб (+)"
          aria-label="Увеличить масштаб"
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/12"
        >
          <Plus className="h-4 w-4" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleInputMode}
          title={
            inputMode === 'mouse'
              ? 'Режим ввода: Мышь (нажмите для Стилуса)'
              : 'Режим ввода: Стилус / Планшет (защита от касания ладонью)'
          }
          aria-label={`Режим ввода: ${inputMode === 'mouse' ? 'Мышь' : 'Стилус'}`}
          className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
            inputMode === 'stylus'
              ? 'bg-sky-500 text-white'
              : 'text-slate-200 hover:bg-white/12'
          }`}
        >
          {inputMode === 'mouse' ? (
            <>
              <Mouse className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Мышь</span>
            </>
          ) : (
            <>
              <PenTool className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Стилус</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleMinimap}
          title={showMinimap ? 'Скрыть мини-карту' : 'Показать мини-карту'}
          aria-label="Мини-карта"
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            showMinimap
              ? 'bg-sky-500/25 text-sky-300'
              : 'text-slate-200 hover:bg-white/12'
          }`}
        >
          <MapIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
