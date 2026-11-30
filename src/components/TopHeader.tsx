import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Download,
  FileDown,
  FileImage,
  FileJson,
  FolderOpen,
  Grid3X3,
  Keyboard,
  Menu,
  MessageSquareText,
  Redo2,
  Search,
  Settings,
  Undo2,
  Upload,
} from 'lucide-react';
import type { GridBackground } from '../types/board';

interface TopHeaderProps {
  boardTitle: string;
  onChangeTitle: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCenterView: () => void;
  gridType: GridBackground;
  onChangeGridType: (grid: GridBackground) => void;
  onOpenBoardsDrawer: () => void;
  onToggleSearch: () => void;
  searchOpen: boolean;
  onToggleNotesPanel: () => void;
  notesOpen: boolean;
  notesCount: number;
  onExportPng: () => void;
  onExportPdf: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenSettings: () => void;
  onOpenHotkeys: () => void;
  uiTheme: 'dark-bar' | 'slate-bar';
}

const GRID_OPTIONS: { id: GridBackground; label: string; desc: string }[] = [
  { id: 'grid', label: 'Клетка (тетрадь)', desc: 'Стандартная школьная клетка' },
  { id: 'small-grid', label: 'Мелкая клетка', desc: 'Миллиметровая сетка' },
  { id: 'lined', label: 'Линейка', desc: 'Горизонтальные линии' },
  { id: 'dots', label: 'Точки', desc: 'Минималистичная точечная сетка' },
  { id: 'blank', label: 'Чистый лист', desc: 'Белый фон без разметки' },
  { id: 'chalkboard', label: 'Грифельная доска', desc: 'Тёмный школьный фон' },
];

export const TopHeader: React.FC<TopHeaderProps> = ({
  boardTitle,
  onChangeTitle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCenterView,
  gridType,
  onChangeGridType,
  onOpenBoardsDrawer,
  onToggleSearch,
  searchOpen,
  onToggleNotesPanel,
  notesOpen,
  notesCount,
  onExportPng,
  onExportPdf,
  onExportJson,
  onImportJson,
  onOpenSettings,
  onOpenHotkeys,
  uiTheme,
}) => {
  const [gridMenuOpen, setGridMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(boardTitle);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setDraftTitle(boardTitle);
  }, [boardTitle]);

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setGridMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', closeMenus);
    return () => window.removeEventListener('mousedown', closeMenus);
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const cleaned = draftTitle.trim() || 'Доска без названия';
    setDraftTitle(cleaned);
    if (cleaned !== boardTitle) {
      onChangeTitle(cleaned);
    }
  };

  const bgClass = uiTheme === 'slate-bar' ? 'bg-[#171c26]' : 'bg-[#1e2128]';

  return (
    <header
      ref={headerRef}
      className={`relative z-50 flex h-11 w-full items-center justify-between gap-2 border-b border-white/10 px-3 text-slate-100 ${bgClass}`}
    >
      {/* Left group */}
      <div className="flex min-w-0 items-center gap-1.5">
        {/* Brand mark */}
        <div className="mr-1 flex shrink-0 items-center gap-2 pr-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500 text-white shadow-sm">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="2.2" />
              <path d="M7 13L10.5 9.5L13.5 12L17 8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M9 21H15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
          <span className="hidden text-sm font-bold tracking-tight text-white whitespace-nowrap sm:inline">
            WORK-TABLE
          </span>
        </div>

        <div className="h-5 w-px bg-white/12" aria-hidden="true" />

        {/* Undo / Redo / Center */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Отменить (Ctrl+Z)"
          aria-label="Отменить"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Повторить (Ctrl+Y)"
          aria-label="Повторить"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onCenterView}
          title="Центрировать вид"
          aria-label="Центрировать вид"
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Центрировать</span>
        </button>

        {/* Grid / Background selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setGridMenuOpen((v) => !v);
              setExportMenuOpen(false);
            }}
            aria-label="Фон и сетка"
            aria-expanded={gridMenuOpen}
            title="Тип сетки и фона холста"
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
              gridMenuOpen ? 'bg-sky-500/20 text-sky-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Фон</span>
          </button>

          {gridMenuOpen && (
            <div className="absolute left-0 top-10 z-50 w-60 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                Фон и сетка холста
              </div>
              {GRID_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChangeGridType(opt.id);
                    setGridMenuOpen(false);
                  }}
                  className={`flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-colors ${
                    gridType === opt.id
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-200 hover:bg-white/8'
                  }`}
                >
                  <span className="text-xs font-medium">{opt.label}</span>
                  <span className="text-[11px] text-slate-400">{opt.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-white/12" aria-hidden="true" />

        {/* Boards menu button */}
        <button
          type="button"
          onClick={onOpenBoardsDrawer}
          title="Список досок"
          aria-label="Список досок"
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
        >
          <Menu className="h-4 w-4" />
          <span className="hidden md:inline">Мои доски</span>
        </button>

        {/* Editable Board Title */}
        {editingTitle ? (
          <input
            type="text"
            aria-label="Название доски"
            value={draftTitle}
            autoFocus
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(boardTitle);
                setEditingTitle(false);
              }
            }}
            className="h-7 w-44 rounded border border-sky-400 bg-[#14171d] px-2 text-xs font-semibold text-white outline-none sm:w-56"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Нажмите, чтобы переименовать доску"
            aria-label="Переименовать доску"
            className="max-w-[180px] truncate rounded px-2 py-1 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/10 sm:max-w-[240px]"
          >
            {boardTitle}
          </button>
        )}
      </div>

      {/* Right group */}
      <div className="flex shrink-0 items-center gap-1">
        {/* Search */}
        <button
          type="button"
          onClick={onToggleSearch}
          title="Поиск по тексту и формулам (Ctrl+F)"
          aria-label="Поиск по доске"
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
            searchOpen ? 'bg-sky-500 text-white' : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Поиск</span>
        </button>

        {/* Notes / Lesson chat */}
        <button
          type="button"
          onClick={onToggleNotesPanel}
          title="Заметки и чат урока"
          aria-label="Заметки и чат урока"
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
            notesOpen ? 'bg-sky-500 text-white' : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Заметки / Чат</span>
          {notesCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums opacity-85">({notesCount})</span>
          )}
        </button>

        {/* Export / Save */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setExportMenuOpen((v) => !v);
              setGridMenuOpen(false);
            }}
            aria-label="Экспорт и сохранение"
            aria-expanded={exportMenuOpen}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-500 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Экспорт</span>
          </button>

          {exportMenuOpen && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-lg border border-white/12 bg-[#1e2128] p-1.5 shadow-2xl">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                Сохранить доску
              </div>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportPng();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-slate-100 hover:bg-white/10"
              >
                <FileImage className="h-4 w-4 text-sky-400" />
                <div>
                  <div className="font-medium">Экспорт в PNG</div>
                  <div className="text-[11px] text-slate-400">Изображение высокого качества</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportPdf();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-slate-100 hover:bg-white/10"
              >
                <FileDown className="h-4 w-4 text-rose-400" />
                <div>
                  <div className="font-medium">Экспорт в PDF</div>
                  <div className="text-[11px] text-slate-400">Удобно для печати и отправки</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportJson();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-slate-100 hover:bg-white/10"
              >
                <FileJson className="h-4 w-4 text-amber-400" />
                <div>
                  <div className="font-medium">Сохранить проект (.json)</div>
                  <div className="text-[11px] text-slate-400">Для повторного открытия и правки</div>
                </div>
              </button>
              <div className="my-1 h-px bg-white/10" />
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  jsonInputRef.current?.click();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-slate-100 hover:bg-white/10"
              >
                <Upload className="h-4 w-4 text-emerald-400" />
                <div>
                  <div className="font-medium">Открыть проект (.json)</div>
                  <div className="text-[11px] text-slate-400">Загрузить сохранённую доску</div>
                </div>
              </button>
            </div>
          )}
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = '';
            }}
          />
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Настройки"
          aria-label="Настройки"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenHotkeys}
          title="Горячие клавиши"
          aria-label="Горячие клавиши"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10"
        >
          <Keyboard className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
