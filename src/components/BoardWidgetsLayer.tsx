import React, { useMemo } from 'react';
import katex from 'katex';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Download,
  Edit3,
  FileArchive,
  FileAudio,
  FileSpreadsheet,
  FileText,
  Italic,
  Lock,
  RotateCw,
  Split,
  Trash2,
  Unlock,
  Video as VideoIcon,
} from 'lucide-react';
import type {
  BoardElement,
  BoundingBox,
  Camera,
  FileElement,
  FormulaElement,
  GraphElement,
  TextElement,
  TextFontFamily,
  ToolType,
  VideoElement,
} from '../types/board';
import { formatFileSizeRu } from '../utils/storage';
import { getElementBounds, mergeBounds, worldToScreen } from '../utils/geometry';
import { splitLatexExpressions } from '../utils/splitExpressions';
import { GraphWidget } from './GraphWidget';

export type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface BoardWidgetsLayerProps {
  elements: BoardElement[];
  camera: Camera;
  activeTool: ToolType;
  selectedIds: string[];
  editingTextId: string | null;
  highlightedId: string | null;
  marqueeBox: BoundingBox | null;
  onSelectElement: (id: string, additive: boolean) => void;
  onStartMoveSelected: (e: React.PointerEvent, id: string) => void;
  onStartResize: (e: React.PointerEvent, dir: ResizeHandleDir) => void;
  onStartRotate: (e: React.PointerEvent) => void;
  onUpdateElement: (el: BoardElement) => void;
  onFinishTextEdit: () => void;
  onStartTextEdit: (id: string) => void;
  onEditFormula: (el: FormulaElement) => void;
  onSplitFormula: (el: FormulaElement) => void;
  onSplitGraph: (el: GraphElement) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onToggleLockSelected: () => void;
}

const STICKY_BG_COLORS = [
  { id: 'transparent', label: 'Без фона' },
  { id: '#fef9c3', label: 'Жёлтый стикер' },
  { id: '#dbeafe', label: 'Голубой стикер' },
  { id: '#dcfce7', label: 'Зелёный стикер' },
  { id: '#fce7f3', label: 'Розовый стикер' },
  { id: '#ffffff', label: 'Белый фон' },
];

const TEXT_COLORS = ['#111827', '#1d4ed8', '#dc2626', '#15803d', '#7c3aed', '#ffffff'];

const FormulaBlockContent: React.FC<{ el: FormulaElement }> = React.memo(({ el }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(el.latex, {
        displayMode: true,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return el.latex;
    }
  }, [el.latex]);

  return (
    <div
      className="board-katex flex h-full w-full items-center justify-center overflow-hidden rounded-lg px-3 py-2"
      style={{
        backgroundColor: el.backgroundColor,
        color: el.color,
        fontSize: `${el.fontSize}px`,
        boxShadow:
          el.backgroundColor !== 'transparent'
            ? '0 2px 10px rgba(15, 23, 42, 0.1)'
            : 'none',
        border:
          el.backgroundColor !== 'transparent'
            ? '1px solid rgba(148, 163, 184, 0.35)'
            : 'none',
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

const FileCardContent: React.FC<{ el: FileElement; interactive: boolean }> = React.memo(({
  el,
  interactive,
}) => {
  const icon = useMemo(() => {
    const ext = el.fileName.split('.').pop()?.toLowerCase() ?? '';
    if (['mp3', 'wav', 'ogg', 'm4a'].includes(ext) || el.mimeType.startsWith('audio/')) {
      return <FileAudio className="h-6 w-6 text-violet-600" />;
    }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return <FileArchive className="h-6 w-6 text-amber-600" />;
    }
    if (['xls', 'xlsx', 'csv'].includes(ext)) {
      return <FileSpreadsheet className="h-6 w-6 text-emerald-600" />;
    }
    return <FileText className="h-6 w-6 text-sky-600" />;
  }, [el.fileName, el.mimeType]);

  const isAudio =
    el.mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(el.fileName);

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = el.dataUrl;
    a.download = el.fileName;
    a.click();
  };

  return (
    <div className="flex h-full w-full flex-col justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 shadow-md">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold text-slate-900" title={el.fileName}>
            {el.fileName}
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            {formatFileSizeRu(el.fileSize)}
          </div>
        </div>
        <button
          type="button"
          onPointerDown={(e) => {
            if (interactive) e.stopPropagation();
          }}
          onClick={handleDownload}
          title="Скачать файл"
          aria-label={`Скачать файл ${el.fileName}`}
          className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-2.5 text-xs font-semibold text-white hover:bg-sky-500"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Скачать</span>
        </button>
      </div>
      {isAudio && (
        <audio
          controls
          src={el.dataUrl}
          onPointerDown={(e) => {
            if (interactive) e.stopPropagation();
          }}
          className="h-8 w-full"
        />
      )}
    </div>
  );
});

const VideoCardContent: React.FC<{ el: VideoElement; interactive: boolean }> = React.memo(({
  el,
  interactive,
}) => {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#14171d] shadow-xl">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/10 bg-[#1e2128] px-3 text-slate-200">
        <div className="flex min-w-0 items-center gap-1.5">
          <VideoIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="truncate text-xs font-semibold">{el.title}</span>
        </div>
        <span className="text-[10px] text-slate-400">Перетащите за шапку</span>
      </div>
      <div
        className="relative flex-1 bg-black"
        onPointerDown={(e) => {
          if (interactive) e.stopPropagation();
        }}
      >
        {el.sourceType === 'embed' ? (
          <iframe
            src={el.url}
            title={el.title}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <video
            src={el.url}
            controls
            className="h-full w-full object-contain"
          />
        )}
      </div>
    </div>
  );
});

export const BoardWidgetsLayer: React.FC<BoardWidgetsLayerProps> = React.memo(({
  elements,
  camera,
  activeTool,
  selectedIds,
  editingTextId,
  highlightedId,
  marqueeBox,
  onSelectElement,
  onStartMoveSelected,
  onStartResize,
  onStartRotate,
  onUpdateElement,
  onFinishTextEdit,
  onStartTextEdit,
  onEditFormula,
  onSplitFormula,
  onSplitGraph,
  onDeleteSelected,
  onDuplicateSelected,
  onBringToFront,
  onSendToBack,
  onToggleLockSelected,
}) => {
  const domElements = useMemo(
    () =>
      elements
        .filter(
          (el) =>
            el.type === 'text' ||
            el.type === 'formula' ||
            el.type === 'graph' ||
            el.type === 'video' ||
            el.type === 'file'
        )
        .sort((a, b) => a.zIndex - b.zIndex),
    [elements]
  );

  const selectedElements = useMemo(
    () => elements.filter((el) => selectedIds.includes(el.id)),
    [elements, selectedIds]
  );

  const selectionBounds = useMemo(() => {
    if (selectedElements.length === 0) return null;
    return mergeBounds(selectedElements.map(getElementBounds));
  }, [selectedElements]);

  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const anyLocked = selectedElements.some((el) => el.locked);

  const singleFormulaSplitCount = useMemo(() => {
    if (!singleSelected || singleSelected.type !== 'formula') return 0;
    return splitLatexExpressions(singleSelected.latex).length;
  }, [singleSelected]);

  // Only allow DOM pointer interactions when Select or Text tool is active (so pen/marker/shapes draw smoothly right over widgets!)
  const widgetsInteractive = activeTool === 'select' || activeTool === 'text';

  const getFontClass = (f: TextFontFamily) => {
    switch (f) {
      case 'serif':
        return 'font-serif';
      case 'mono':
        return 'font-mono';
      case 'hand':
        return 'font-hand';
      default:
        return 'font-sans';
    }
  };

  return (
    <>
      {/* World-space DOM Widgets Layer */}
      <div
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        aria-label="Слой интерактивных объектов доски"
      >
        <div
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute left-0 top-0"
        >
          {domElements.map((el) => {
            const isSelected = selectedIds.includes(el.id);
            const isHighlighted = highlightedId === el.id;
            const isEditingText = editingTextId === el.id && el.type === 'text';

            return (
              <div
                key={el.id}
                data-element-id={el.id}
                data-element-type={el.type}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  transformOrigin: 'center center',
                  opacity: el.opacity,
                  zIndex: el.zIndex,
                }}
                onPointerDown={(e) => {
                  if (!widgetsInteractive) return;
                  if (isEditingText) {
                    e.stopPropagation();
                    return;
                  }
                  if (activeTool === 'text' && el.type === 'text') {
                    e.stopPropagation();
                    onSelectElement(el.id, false);
                    onStartTextEdit(el.id);
                    return;
                  }
                  if (activeTool === 'select') {
                    e.stopPropagation();
                    onStartMoveSelected(e, el.id);
                  }
                }}
                onDoubleClick={(e) => {
                  if (!widgetsInteractive) return;
                  e.stopPropagation();
                  if (el.type === 'text' && !el.locked) {
                    onStartTextEdit(el.id);
                  } else if (el.type === 'formula' && !el.locked) {
                    onEditFormula(el);
                  }
                }}
                className={`${
                  widgetsInteractive ? 'pointer-events-auto' : 'pointer-events-none'
                } ${activeTool === 'select' && !isEditingText ? 'cursor-move' : ''} ${
                  isHighlighted ? 'ring-4 ring-amber-400/90 rounded-lg' : ''
                }`}
              >
                {el.type === 'text' && (
                  <div
                    className={`h-full w-full rounded-lg p-2.5 transition-shadow ${getFontClass(
                      el.fontFamily
                    )} ${
                      el.backgroundColor !== 'transparent'
                        ? 'border border-black/10 shadow-md'
                        : isSelected || isEditingText
                          ? 'border border-dashed border-sky-400/70'
                          : ''
                    }`}
                    style={{
                      backgroundColor: el.backgroundColor,
                      color: el.color,
                      fontSize: `${el.fontSize}px`,
                      fontWeight: el.bold ? 700 : 400,
                      fontStyle: el.italic ? 'italic' : 'normal',
                      lineHeight: 1.35,
                    }}
                  >
                    {isEditingText ? (
                      <textarea
                        autoFocus
                        aria-label="Редактирование текста на доске"
                        value={el.text}
                        onChange={(e) =>
                          onUpdateElement({ ...el, text: e.target.value })
                        }
                        onBlur={onFinishTextEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            onFinishTextEdit();
                          }
                        }}
                        className="h-full w-full resize-none bg-transparent outline-none"
                        style={{ color: el.color }}
                      />
                    ) : (
                      <div className="h-full w-full whitespace-pre-wrap break-words">
                        {el.text || (
                          <span className="opacity-45">Двойной клик для ввода текста</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {el.type === 'formula' && <FormulaBlockContent el={el} />}

                {el.type === 'graph' && (
                  <GraphWidget
                    element={el}
                    interactive={widgetsInteractive}
                    onUpdate={onUpdateElement}
                  />
                )}

                {el.type === 'video' && (
                  <VideoCardContent el={el} interactive={widgetsInteractive} />
                )}

                {el.type === 'file' && (
                  <FileCardContent el={el} interactive={widgetsInteractive} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Screen-space Selection Overlay, Handles, Marquee, and Floating Action Bar */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {/* Marquee Box */}
        {marqueeBox && (
          <div
            style={{
              left: marqueeBox.x * camera.zoom + camera.x,
              top: marqueeBox.y * camera.zoom + camera.y,
              width: marqueeBox.width * camera.zoom,
              height: marqueeBox.height * camera.zoom,
            }}
            className="absolute border border-sky-500 bg-sky-500/12"
          />
        )}

        {/* Selection Bounding Box & Handles */}
        {selectionBounds && activeTool === 'select' && (() => {
          const topLeft = worldToScreen(selectionBounds.x, selectionBounds.y, camera);
          const screenW = Math.max(16, selectionBounds.width * camera.zoom);
          const screenH = Math.max(16, selectionBounds.height * camera.zoom);
          const rotDeg = singleSelected?.rotation ?? 0;

          const handles: { dir: ResizeHandleDir; style: React.CSSProperties; cursor: string }[] = [
            { dir: 'nw', style: { left: -5, top: -5 }, cursor: 'nwse-resize' },
            { dir: 'n', style: { left: '50%', top: -5, marginLeft: -5 }, cursor: 'ns-resize' },
            { dir: 'ne', style: { right: -5, top: -5 }, cursor: 'nesw-resize' },
            { dir: 'e', style: { right: -5, top: '50%', marginTop: -5 }, cursor: 'ew-resize' },
            { dir: 'se', style: { right: -5, bottom: -5 }, cursor: 'nwse-resize' },
            { dir: 's', style: { left: '50%', bottom: -5, marginLeft: -5 }, cursor: 'ns-resize' },
            { dir: 'sw', style: { left: -5, bottom: -5 }, cursor: 'nesw-resize' },
            { dir: 'w', style: { left: -5, top: '50%', marginTop: -5 }, cursor: 'ew-resize' },
          ];

          const toolbarTop = Math.max(12, topLeft.y - 50);
          const toolbarLeft = Math.max(12, topLeft.x);

          return (
            <>
              <div
                style={{
                  left: topLeft.x,
                  top: topLeft.y,
                  width: screenW,
                  height: screenH,
                  transform: rotDeg ? `rotate(${rotDeg}deg)` : undefined,
                  transformOrigin: 'center center',
                }}
                className={`absolute border-[1.5px] ${
                  anyLocked ? 'border-amber-500 border-dashed' : 'border-sky-500'
                }`}
              >
                {/* Resize handles (when unlocked) */}
                {!anyLocked &&
                  handles.map((h) => (
                    <div
                      key={h.dir}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onStartResize(e, h.dir);
                      }}
                      style={{ ...h.style, cursor: h.cursor }}
                      className="pointer-events-auto absolute h-2.5 w-2.5 rounded-[2px] border border-sky-600 bg-white shadow"
                    />
                  ))}

                {/* Rotation handle */}
                {!anyLocked && singleSelected && (
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onStartRotate(e);
                    }}
                    title="Повернуть объект"
                    className="pointer-events-auto absolute -top-8 left-1/2 flex h-5 w-5 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border border-sky-600 bg-white text-sky-700 shadow hover:bg-sky-50"
                  >
                    <RotateCw className="h-3 w-3" />
                  </div>
                )}
              </div>

              {/* Floating Action Bar for selected element(s) */}
              <div
                style={{ left: toolbarLeft, top: toolbarTop }}
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute flex flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-[#1e2128]/95 px-1.5 py-1 text-slate-100 shadow-xl backdrop-blur"
              >
                {/* Text formatting inline controls when a single Text element is selected */}
                {singleSelected?.type === 'text' && (
                  <>
                    <select
                      aria-label="Шрифт текста"
                      value={singleSelected.fontFamily}
                      onChange={(e) =>
                        onUpdateElement({
                          ...singleSelected,
                          fontFamily: e.target.value as TextFontFamily,
                        })
                      }
                      className="h-6 rounded bg-white/10 px-1.5 text-[11px] text-white outline-none"
                    >
                      <option value="sans" className="bg-[#1e2128]">Обычный</option>
                      <option value="serif" className="bg-[#1e2128]">С засечками</option>
                      <option value="mono" className="bg-[#1e2128]">Моно</option>
                      <option value="hand" className="bg-[#1e2128]">Рукописный</option>
                    </select>
                    <select
                      aria-label="Размер шрифта текста"
                      value={singleSelected.fontSize}
                      onChange={(e) =>
                        onUpdateElement({
                          ...singleSelected,
                          fontSize: Number(e.target.value),
                        })
                      }
                      className="h-6 rounded bg-white/10 px-1 font-mono text-[11px] text-white outline-none"
                    >
                      {[14, 16, 18, 22, 26, 32, 40, 52].map((sz) => (
                        <option key={sz} value={sz} className="bg-[#1e2128]">
                          {sz}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement({
                          ...singleSelected,
                          bold: !singleSelected.bold,
                        })
                      }
                      title="Жирный"
                      aria-label="Жирный текст"
                      className={`flex h-6 w-6 items-center justify-center rounded ${
                        singleSelected.bold ? 'bg-sky-500 text-white' : 'hover:bg-white/12'
                      }`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateElement({
                          ...singleSelected,
                          italic: !singleSelected.italic,
                        })
                      }
                      title="Курсив"
                      aria-label="Курсив"
                      className={`flex h-6 w-6 items-center justify-center rounded ${
                        singleSelected.italic ? 'bg-sky-500 text-white' : 'hover:bg-white/12'
                      }`}
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <div className="flex items-center gap-0.5 px-0.5">
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          title="Цвет текста"
                          aria-label={`Цвет текста ${c}`}
                          onClick={() =>
                            onUpdateElement({ ...singleSelected, color: c })
                          }
                          className={`h-4 w-4 rounded-full border ${
                            singleSelected.color === c ? 'border-sky-400 scale-110' : 'border-white/25'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="h-4 w-px bg-white/15" />
                    <div className="flex items-center gap-0.5 px-0.5">
                      {STICKY_BG_COLORS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          title={bg.label}
                          aria-label={bg.label}
                          onClick={() =>
                            onUpdateElement({
                              ...singleSelected,
                              backgroundColor: bg.id,
                            })
                          }
                          className={`relative h-4 w-4 overflow-hidden rounded border ${
                            singleSelected.backgroundColor === bg.id
                              ? 'border-sky-400 scale-110'
                              : 'border-white/25'
                          }`}
                          style={{
                            backgroundColor: bg.id === 'transparent' ? '#334155' : bg.id,
                          }}
                        >
                          {bg.id === 'transparent' && (
                            <span className="absolute inset-0 flex items-center justify-center">
                              <span className="h-[1.5px] w-5 -rotate-45 bg-rose-400" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="h-4 w-px bg-white/15" />
                  </>
                )}

                {/* Formula edit & split buttons */}
                {singleSelected?.type === 'formula' && !singleSelected.locked && (
                  <>
                    <button
                      type="button"
                      onClick={() => onEditFormula(singleSelected)}
                      title="Редактировать формулу / LaTeX"
                      aria-label="Редактировать формулу"
                      className="flex h-6 items-center gap-1 rounded bg-sky-600 px-2 text-[11px] font-semibold text-white hover:bg-sky-500"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Изменить</span>
                    </button>
                    {singleFormulaSplitCount >= 2 && (
                      <button
                        type="button"
                        onClick={() => onSplitFormula(singleSelected)}
                        title={`Разделить уравнение на ${singleFormulaSplitCount} отдельных выражений`}
                        aria-label="Разделить уравнение на выражения"
                        className="flex h-6 items-center gap-1 rounded bg-white/10 px-2 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                      >
                        <Split className="h-3 w-3" />
                        <span>Разделить ({singleFormulaSplitCount})</span>
                      </button>
                    )}
                    <div className="h-4 w-px bg-white/15" />
                  </>
                )}

                {/* Graph split button when graph contains 2+ functions */}
                {singleSelected?.type === 'graph' &&
                  !singleSelected.locked &&
                  singleSelected.functions.length >= 2 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSplitGraph(singleSelected)}
                        title="Разделить функции на отдельные графики"
                        aria-label="Разделить график на отдельные функции"
                        className="flex h-6 items-center gap-1 rounded bg-white/10 px-2 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                      >
                        <Split className="h-3 w-3" />
                        <span>Разделить ({singleSelected.functions.length})</span>
                      </button>
                      <div className="h-4 w-px bg-white/15" />
                    </>
                  )}

                <button
                  type="button"
                  onClick={onBringToFront}
                  title="На передний план"
                  aria-label="На передний план"
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-200 hover:bg-white/12"
                >
                  <ArrowUpToLine className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onSendToBack}
                  title="На задний план"
                  aria-label="На задний план"
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-200 hover:bg-white/12"
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelected}
                  title="Дублировать (Ctrl+D)"
                  aria-label="Дублировать"
                  className="flex h-6 w-6 items-center justify-center rounded text-slate-200 hover:bg-white/12"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleLockSelected}
                  title={anyLocked ? 'Разблокировать объект' : 'Заблокировать объект'}
                  aria-label={anyLocked ? 'Разблокировать' : 'Заблокировать'}
                  className={`flex h-6 w-6 items-center justify-center rounded ${
                    anyLocked ? 'bg-amber-500/25 text-amber-300' : 'text-slate-200 hover:bg-white/12'
                  }`}
                >
                  {anyLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  title="Удалить (Delete)"
                  aria-label="Удалить выбранное"
                  className="flex h-6 w-6 items-center justify-center rounded text-rose-400 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          );
        })()}
      </div>
    </>
  );
});
