import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Circle,
  Compass,
  Diamond,
  Eraser,
  FileUp,
  Hand,
  Hexagon,
  Highlighter,
  ImagePlus,
  LineChart,
  Minus,
  MousePointer2,
  Pen,
  Ruler,
  SlidersHorizontal,
  Spline,
  Square,
  Triangle,
  Type,
  Video,
  X,
} from 'lucide-react';
import type {
  EraserMode,
  LineStyle,
  PenPreset,
  ShapeKind,
  ToolType,
} from '../types/board';

interface ToolsToolbarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeShape: ShapeKind;
  onSelectShape: (shape: ShapeKind) => void;
  eraserMode: EraserMode;
  onChangeEraserMode: (mode: EraserMode) => void;
  curveSmooth: boolean;
  onChangeCurveSmooth: (smooth: boolean) => void;
  rulerVisible: boolean;
  onToggleRuler: () => void;
  protractorVisible: boolean;
  onToggleProtractor: () => void;
  onOpenFormulaModal: () => void;
  onOpenLatexModal: () => void;
  onAddGraphWidget: () => void;
  onTriggerImageUpload: () => void;
  onOpenVideoModal: () => void;
  onTriggerFileOrPdfUpload: () => void;
  penPresets: PenPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: PenPreset) => void;
  onUpdatePreset: (preset: PenPreset) => void;
  strokeColor: string;
  onChangeStrokeColor: (color: string) => void;
  strokeWidth: number;
  onChangeStrokeWidth: (width: number) => void;
  lineStyle: LineStyle;
  onChangeLineStyle: (style: LineStyle) => void;
  fillColor: string;
  onChangeFillColor: (color: string) => void;
  fillOpacity: number;
  onChangeFillOpacity: (opacity: number) => void;
  uiTheme: 'dark-bar' | 'slate-bar';
}

const SWATCH_COLORS = [
  '#111827',
  '#ffffff',
  '#1d4ed8',
  '#0284c7',
  '#059669',
  '#15803d',
  '#dc2626',
  '#ea580c',
  '#eab308',
  '#7c3aed',
  '#db2777',
  '#64748b',
];

const SHAPE_OPTIONS: { id: ShapeKind; label: string; icon: React.ReactNode }[] = [
  { id: 'rect', label: 'Прямоугольник', icon: <Square className="h-4 w-4" /> },
  { id: 'square', label: 'Квадрат', icon: <Square className="h-3.5 w-3.5" /> },
  { id: 'ellipse', label: 'Круг / Эллипс', icon: <Circle className="h-4 w-4" /> },
  { id: 'triangle', label: 'Треугольник', icon: <Triangle className="h-4 w-4" /> },
  { id: 'diamond', label: 'Ромб', icon: <Diamond className="h-4 w-4" /> },
  { id: 'polygon', label: 'Многоугольник', icon: <Hexagon className="h-4 w-4" /> },
  {
    id: 'axes',
    label: 'Координатные оси',
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M8 2V14M2 8H14M8 2L6.5 4M8 2L9.5 4M14 8L12 6.5M14 8L12 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export const ToolsToolbar: React.FC<ToolsToolbarProps> = ({
  activeTool,
  onSelectTool,
  activeShape,
  onSelectShape,
  eraserMode,
  onChangeEraserMode,
  curveSmooth,
  onChangeCurveSmooth,
  rulerVisible,
  onToggleRuler,
  protractorVisible,
  onToggleProtractor,
  onOpenFormulaModal,
  onOpenLatexModal,
  onAddGraphWidget,
  onTriggerImageUpload,
  onOpenVideoModal,
  onTriggerFileOrPdfUpload,
  penPresets,
  activePresetId,
  onSelectPreset,
  onUpdatePreset,
  strokeColor,
  onChangeStrokeColor,
  strokeWidth,
  onChangeStrokeWidth,
  lineStyle,
  onChangeLineStyle,
  fillColor,
  onChangeFillColor,
  fillOpacity,
  onChangeFillOpacity,
  uiTheme,
}) => {
  const [openPopover, setOpenPopover] = useState<
    null | 'eraser' | 'curve' | 'shapes' | 'geo' | 'stroke' | 'fill' | 'preset'
  >(null);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
        setEditingPresetId(null);
      }
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const toolBtnClass = (isActive: boolean) =>
    `flex h-8 items-center justify-center rounded-md px-1.5 transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'bg-sky-500 text-white shadow-sm'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  const editingPreset = penPresets.find((p) => p.id === editingPresetId) ?? null;
  const bgClass = uiTheme === 'slate-bar' ? 'bg-[#1e2533]' : 'bg-[#252932]';

  return (
    <div
      ref={barRef}
      className={`relative z-40 flex min-h-[50px] w-full flex-wrap items-center justify-between gap-2 border-b border-white/10 px-2.5 py-1.5 text-slate-100 ${bgClass}`}
    >
      {/* Left/Center: Drawing, Math & Media Tools */}
      <div className="flex flex-wrap items-center gap-0.5">
        {/* Select */}
        <button
          type="button"
          onClick={() => onSelectTool('select')}
          title="Выбор и перемещение (V)"
          aria-label="Выбор"
          className={toolBtnClass(activeTool === 'select')}
        >
          <MousePointer2 className="h-4 w-4" />
        </button>

        {/* Hand */}
        <button
          type="button"
          onClick={() => onSelectTool('hand')}
          title="Рука — перемещение холста (H или Пробел)"
          aria-label="Рука"
          className={toolBtnClass(activeTool === 'hand')}
        >
          <Hand className="h-4 w-4" />
        </button>

        {/* Eraser with mode popover */}
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => {
              onSelectTool('eraser');
              setOpenPopover((p) => (p === 'eraser' ? null : 'eraser'));
            }}
            title="Ластик (E)"
            aria-label="Ластик"
            className={`${toolBtnClass(activeTool === 'eraser')} gap-0.5`}
          >
            <Eraser className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {openPopover === 'eraser' && (
            <div className="absolute left-0 top-10 z-50 w-52 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                Режим ластика
              </div>
              <button
                type="button"
                onClick={() => {
                  onChangeEraserMode('object');
                  onSelectTool('eraser');
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs ${
                  eraserMode === 'object'
                    ? 'bg-sky-500/25 text-sky-200 font-medium'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>Стирать объект целиком</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeEraserMode('area');
                  onSelectTool('eraser');
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs ${
                  eraserMode === 'area'
                    ? 'bg-sky-500/25 text-sky-200 font-medium'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>Стирать область линии</span>
              </button>
            </div>
          )}
        </div>

        <div className="mx-1 h-5 w-px bg-white/12" aria-hidden="true" />

        {/* Pen */}
        <button
          type="button"
          onClick={() => onSelectTool('pen')}
          title="Ручка — свободное рисование (F)"
          aria-label="Ручка"
          className={toolBtnClass(activeTool === 'pen')}
        >
          <Pen className="h-4 w-4" />
        </button>

        {/* Marker */}
        <button
          type="button"
          onClick={() => onSelectTool('marker')}
          title="Маркер-выделитель (M)"
          aria-label="Маркер"
          className={toolBtnClass(activeTool === 'marker')}
        >
          <Highlighter className="h-4 w-4" />
        </button>

        {/* Line */}
        <button
          type="button"
          onClick={() => onSelectTool('line')}
          title="Прямая линия (L, Shift — привязка углов)"
          aria-label="Прямая линия"
          className={toolBtnClass(activeTool === 'line')}
        >
          <Minus className="h-4 w-4 -rotate-45" />
        </button>

        {/* Arrow */}
        <button
          type="button"
          onClick={() => onSelectTool('arrow')}
          title="Стрелка (A, Shift — привязка углов)"
          aria-label="Стрелка"
          className={toolBtnClass(activeTool === 'arrow')}
        >
          <ArrowUpRight className="h-4 w-4" />
        </button>

        {/* Curve / Polyline */}
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => {
              onSelectTool('curve');
              setOpenPopover((p) => (p === 'curve' ? null : 'curve'));
            }}
            title="Кривая / Ломаная (C — двойной клик для завершения)"
            aria-label="Кривая или ломаная"
            className={`${toolBtnClass(activeTool === 'curve')} gap-0.5`}
          >
            <Spline className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {openPopover === 'curve' && (
            <div className="absolute left-0 top-10 z-50 w-48 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                Тип линии по точкам
              </div>
              <button
                type="button"
                onClick={() => {
                  onChangeCurveSmooth(true);
                  onSelectTool('curve');
                  setOpenPopover(null);
                }}
                className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs ${
                  curveSmooth ? 'bg-sky-500/25 text-sky-200 font-medium' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Плавная кривая
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeCurveSmooth(false);
                  onSelectTool('curve');
                  setOpenPopover(null);
                }}
                className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs ${
                  !curveSmooth ? 'bg-sky-500/25 text-sky-200 font-medium' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Ломаная линия
              </button>
            </div>
          )}
        </div>

        {/* Geometric Shapes Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              onSelectTool('shape');
              setOpenPopover((p) => (p === 'shapes' ? null : 'shapes'));
            }}
            title="Геометрические фигуры (S)"
            aria-label="Геометрические фигуры"
            aria-expanded={openPopover === 'shapes'}
            className={`${toolBtnClass(activeTool === 'shape')} gap-0.5`}
          >
            {SHAPE_OPTIONS.find((s) => s.id === activeShape)?.icon ?? <Square className="h-4 w-4" />}
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {openPopover === 'shapes' && (
            <div className="absolute left-0 top-10 z-50 w-52 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                Геометрические фигуры
              </div>
              {SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectShape(opt.id);
                    onSelectTool('shape');
                    setOpenPopover(null);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs ${
                    activeShape === opt.id && activeTool === 'shape'
                      ? 'bg-sky-500/25 text-sky-200 font-medium'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Geometric Instruments (Ruler & Protractor) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'geo' ? null : 'geo'))}
            title="Линейка и транспортир"
            aria-label="Геометрические инструменты"
            aria-expanded={openPopover === 'geo'}
            className={`${toolBtnClass(rulerVisible || protractorVisible)} gap-0.5`}
          >
            <Ruler className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {openPopover === 'geo' && (
            <div className="absolute left-0 top-10 z-50 w-52 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                Измерительные инструменты
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleRuler();
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs ${
                  rulerVisible ? 'bg-sky-500/25 text-sky-200 font-medium' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Ruler className="h-4 w-4" />
                  Линейка
                </span>
                <span className="text-[11px] opacity-80">{rulerVisible ? 'Вкл' : 'Выкл'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleProtractor();
                  setOpenPopover(null);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs ${
                  protractorVisible ? 'bg-sky-500/25 text-sky-200 font-medium' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-4 w-4" />
                  Транспортир
                </span>
                <span className="text-[11px] opacity-80">{protractorVisible ? 'Вкл' : 'Выкл'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="mx-1 h-5 w-px bg-white/12" aria-hidden="true" />

        {/* Text tool */}
        <button
          type="button"
          onClick={() => onSelectTool('text')}
          title="Текст / Стикер (T)"
          aria-label="Текст"
          className={`${toolBtnClass(activeTool === 'text')} gap-1 px-2`}
        >
          <Type className="h-4 w-4" />
        </button>

        {/* Visual Formula Editor (fx) */}
        <button
          type="button"
          onClick={onOpenFormulaModal}
          title="Визуальный редактор формул (J)"
          aria-label="Редактор формул"
          className={`${toolBtnClass(activeTool === 'formula')} px-2 font-serif text-sm italic font-bold`}
        >
          fx
        </button>

        {/* Dedicated LaTeX Code Tool (TeX) */}
        <button
          type="button"
          onClick={onOpenLatexModal}
          title="Вставить формулу кодом LaTeX (X)"
          aria-label="LaTeX-код"
          className={`${toolBtnClass(activeTool === 'latex')} px-2 font-mono text-xs font-semibold`}
        >
          TeX
        </button>

        {/* Function Graph Plotter */}
        <button
          type="button"
          onClick={onAddGraphWidget}
          title="Построитель графиков функций (G)"
          aria-label="Построитель графиков"
          className={`${toolBtnClass(activeTool === 'graph')} gap-1 px-2`}
        >
          <LineChart className="h-4 w-4" />
          <span className="hidden 2xl:inline text-xs">График</span>
        </button>

        <div className="mx-1 h-5 w-px bg-white/12" aria-hidden="true" />

        {/* Media: Image, Video, File/PDF */}
        <button
          type="button"
          onClick={onTriggerImageUpload}
          title="Вставить изображение (PNG, JPG, WebP, SVG или Ctrl+V)"
          aria-label="Вставить изображение"
          className={toolBtnClass(false)}
        >
          <ImagePlus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenVideoModal}
          title="Вставить видео (YouTube, Rutube, VK Видео или MP4)"
          aria-label="Вставить видео"
          className={toolBtnClass(false)}
        >
          <Video className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onTriggerFileOrPdfUpload}
          title="Прикрепить файл или PDF-документ"
          aria-label="Прикрепить файл или PDF"
          className={`${toolBtnClass(false)} gap-1 px-2`}
        >
          <FileUp className="h-4 w-4" />
          <span className="hidden xl:inline text-xs">PDF / Файл</span>
        </button>
      </div>

      {/* Right Properties Section: Presets, Stroke, Fill */}
      <div className="flex flex-wrap items-center gap-3">
        {/* ГОТОВЫЕ РУЧКИ */}
        <div className="relative flex items-center gap-1.5">
          <span className="hidden text-[10px] font-semibold tracking-wider text-slate-400 lg:inline">
            РУЧКИ
          </span>
          <div className="flex items-center gap-1 rounded-md bg-black/25 p-1">
            {penPresets.map((preset, idx) => {
              const isSelected = activePresetId === preset.id;
              const hotkeyNum = idx < 5 ? idx + 1 : null;
              return (
                <div key={preset.id} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectPreset(preset)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setEditingPresetId(preset.id);
                      setOpenPopover('preset');
                    }}
                    title={`${preset.name}${hotkeyNum ? ` (${hotkeyNum})` : ''} — ${preset.width} пикс. · ПКМ для настройки`}
                    aria-label={preset.name}
                    aria-pressed={isSelected}
                    data-preset-index={hotkeyNum ?? undefined}
                    className={`group relative flex h-7 w-7 items-center justify-center rounded transition-transform ${
                      isSelected
                        ? 'bg-white/18 ring-2 ring-sky-400'
                        : 'hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="rounded-full border border-white/30"
                      style={{
                        backgroundColor: preset.color,
                        width: `${Math.min(18, Math.max(8, preset.width * 0.8 + 6))}px`,
                        height: `${Math.min(18, Math.max(8, preset.width * 0.8 + 6))}px`,
                        opacity: preset.tool === 'marker' ? 0.65 : 1,
                      }}
                    />
                    {hotkeyNum && (
                      <span className="pointer-events-none absolute -bottom-0.5 right-0.5 font-mono text-[8px] font-bold leading-none text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                        {hotkeyNum}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                const target =
                  penPresets.find((p) => p.id === activePresetId) ?? penPresets[0];
                setEditingPresetId(target.id);
                setOpenPopover((p) => (p === 'preset' ? null : 'preset'));
              }}
              title="Настроить готовые ручки"
              aria-label="Настроить ручки"
              className="flex h-7 w-6 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          {openPopover === 'preset' && editingPreset && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-white/12 bg-[#1e2128] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Настройка пресетов</span>
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  aria-label="Закрыть настройку пресетов"
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mb-2.5 flex gap-1">
                {penPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setEditingPresetId(p.id)}
                    className={`flex h-7 flex-1 items-center justify-center rounded border ${
                      p.id === editingPreset.id
                        ? 'border-sky-400 bg-sky-500/20'
                        : 'border-white/10 bg-black/20'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                  </button>
                ))}
              </div>
              <div className="mb-2">
                <label className="mb-1 block text-[11px] text-slate-400">Цвет пресета</label>
                <div className="flex flex-wrap gap-1.5">
                  {SWATCH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdatePreset({ ...editingPreset, color: c })}
                      className={`h-5 w-5 rounded-full border ${
                        editingPreset.color === c ? 'border-sky-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Свой цвет пресета"
                    value={editingPreset.color}
                    onChange={(e) =>
                      onUpdatePreset({ ...editingPreset, color: e.target.value })
                    }
                    className="h-5 w-6 cursor-pointer rounded bg-transparent"
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                  <span>Толщина</span>
                  <span className="font-mono tabular-nums">{editingPreset.width} пикс.</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={editingPreset.width}
                  onChange={(e) =>
                    onUpdatePreset({ ...editingPreset, width: Number(e.target.value) })
                  }
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-white/12" aria-hidden="true" />

        {/* КОНТУР */}
        <div className="relative flex items-center gap-1.5">
          <span className="hidden text-[10px] font-semibold tracking-wider text-slate-400 sm:inline">
            КОНТУР
          </span>
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'stroke' ? null : 'stroke'))}
            aria-label="Свойства контура"
            aria-expanded={openPopover === 'stroke'}
            className="flex h-8 items-center gap-2 rounded-md border border-white/12 bg-black/25 px-2 text-xs hover:bg-white/10"
          >
            <span
              className="h-4 w-4 rounded-sm border border-white/30"
              style={{ backgroundColor: strokeColor }}
            />
            <span className="font-mono text-[11px] tabular-nums text-slate-200">
              {strokeWidth} пикс.
            </span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          {openPopover === 'stroke' && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-white/12 bg-[#1e2128] p-3 shadow-2xl">
              <div className="mb-2 text-xs font-semibold text-white">Цвет и толщина контура</div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {SWATCH_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Цвет контура ${c}`}
                    onClick={() => onChangeStrokeColor(c)}
                    className={`h-6 w-6 rounded-md border transition-transform ${
                      strokeColor === c ? 'border-sky-400 scale-110 ring-1 ring-sky-400' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Выбрать произвольный цвет контура"
                  value={strokeColor}
                  onChange={(e) => onChangeStrokeColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded bg-transparent"
                />
              </div>

              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                  <span>Толщина линии</span>
                  <span className="font-mono tabular-nums">{strokeWidth} пикс.</span>
                </div>
                <input
                  type="range"
                  aria-label="Толщина линии"
                  min={1}
                  max={30}
                  value={strokeWidth}
                  onChange={(e) => onChangeStrokeWidth(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] text-slate-400">Стиль линии</div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'solid', label: 'Сплошная' },
                      { id: 'dashed', label: 'Пунктир' },
                      { id: 'dotted', label: 'Точки' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onChangeLineStyle(st.id)}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-medium ${
                        lineStyle === st.id
                          ? 'bg-sky-500 text-white'
                          : 'bg-white/8 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ЗАЛИВКА */}
        <div className="relative flex items-center gap-1.5">
          <span className="hidden text-[10px] font-semibold tracking-wider text-slate-400 sm:inline">
            ЗАЛИВКА
          </span>
          <button
            type="button"
            onClick={() => setOpenPopover((p) => (p === 'fill' ? null : 'fill'))}
            aria-label="Свойства заливки"
            aria-expanded={openPopover === 'fill'}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-black/25 px-2 text-xs hover:bg-white/10"
          >
            {fillColor === 'transparent' ? (
              <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden rounded-sm border border-white/30 bg-slate-800">
                <span className="h-[1.5px] w-5 -rotate-45 bg-rose-400" />
              </span>
            ) : (
              <span
                className="h-4 w-4 rounded-sm border border-white/30"
                style={{ backgroundColor: fillColor, opacity: Math.max(0.2, fillOpacity) }}
              />
            )}
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>

          {openPopover === 'fill' && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-white/12 bg-[#1e2128] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Заливка фигур</span>
                <button
                  type="button"
                  onClick={() => onChangeFillColor('transparent')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    fillColor === 'transparent'
                      ? 'bg-sky-500 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  Без заливки
                </button>
              </div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {SWATCH_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Цвет заливки ${c}`}
                    onClick={() => {
                      onChangeFillColor(c);
                      if (fillOpacity === 0) onChangeFillOpacity(0.25);
                    }}
                    className={`h-6 w-6 rounded-md border transition-transform ${
                      fillColor === c ? 'border-sky-400 scale-110 ring-1 ring-sky-400' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Свой цвет заливки"
                  value={fillColor === 'transparent' ? '#38bdf8' : fillColor}
                  onChange={(e) => {
                    onChangeFillColor(e.target.value);
                    if (fillOpacity === 0) onChangeFillOpacity(0.25);
                  }}
                  className="h-6 w-7 cursor-pointer rounded bg-transparent"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                  <span>Прозрачность заливки</span>
                  <span className="font-mono tabular-nums">{Math.round(fillOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Прозрачность заливки"
                  min={5}
                  max={100}
                  value={Math.round(fillOpacity * 100)}
                  onChange={(e) => onChangeFillOpacity(Number(e.target.value) / 100)}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
