import React, { useMemo, useState } from 'react';
import {
  Copy,
  FileText,
  Keyboard,
  MessageSquareText,
  Plus,
  Search,
  Send,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BoardDocument,
  BoardElement,
  BoardSettings,
  GridBackground,
  LessonMessage,
} from '../types/board';

/* ---------------- BOARDS DRAWER ---------------- */

interface BoardsDrawerProps {
  open: boolean;
  boards: BoardDocument[];
  activeBoardId: string;
  onClose: () => void;
  onSelectBoard: (id: string) => void;
  onCreateBoard: () => void;
  onDuplicateBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
}

export const BoardsDrawer: React.FC<BoardsDrawerProps> = ({
  open,
  boards,
  activeBoardId,
  onClose,
  onSelectBoard,
  onCreateBoard,
  onDuplicateBoard,
  onDeleteBoard,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Список досок"
        className="flex h-full w-80 max-w-[85vw] flex-col border-r border-white/12 bg-[#1e2128] text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-white">Мои доски</h2>
            <p className="text-[11px] text-slate-400">
              Всего досок: {boards.length} · без ограничений
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть список досок"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onCreateBoard();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
          >
            <Plus className="h-4 w-4" />
            <span>Создать новую доску</span>
          </button>
        </div>

        <div className="dark-scroll flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
          {boards.map((b) => {
            const isActive = b.id === activeBoardId;
            const dateStr = new Date(b.updatedAt).toLocaleString('ru-RU', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={b.id}
                className={`group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                  isActive
                    ? 'border-sky-500/70 bg-sky-500/15'
                    : 'border-white/8 bg-white/4 hover:bg-white/8'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectBoard(b.id);
                    onClose();
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold text-white">
                    {b.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Объектов: {b.elements.length} · {dateStr}
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onDuplicateBoard(b.id)}
                    title="Создать копию доски"
                    aria-label={`Дублировать доску ${b.title}`}
                    className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {boards.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteBoard(b.id)}
                      title="Удалить доску"
                      aria-label={`Удалить доску ${b.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};

/* ---------------- NOTES & LESSON CHAT SIDE PANEL ---------------- */

interface NotesChatPanelProps {
  open: boolean;
  notes: string;
  messages: LessonMessage[];
  onClose: () => void;
  onChangeNotes: (text: string) => void;
  onSendMessage: (author: LessonMessage['author'], text: string) => void;
  onDeleteMessage: (id: string) => void;
}

export const NotesChatPanel: React.FC<NotesChatPanelProps> = ({
  open,
  notes,
  messages,
  onClose,
  onChangeNotes,
  onSendMessage,
  onDeleteMessage,
}) => {
  const [tab, setTab] = useState<'chat' | 'notes'>('chat');
  const [author, setAuthor] = useState<LessonMessage['author']>('Преподаватель');
  const [draft, setDraft] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(author, text);
    setDraft('');
  };

  return (
    <aside
      aria-label="Заметки и чат урока"
      className="fixed bottom-0 right-0 top-[94px] z-40 flex w-80 max-w-[90vw] flex-col border-l border-white/12 bg-[#1e2128] text-slate-100 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <MessageSquareText className="h-4 w-4 text-sky-400" />
          <h2 className="text-xs font-bold text-white">Заметки и чат урока</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть панель заметок"
          className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 border-b border-white/10 p-1">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
            tab === 'chat' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Чат урока ({messages.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('notes')}
          className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
            tab === 'notes' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Конспект
        </button>
      </div>

      {tab === 'chat' ? (
        <>
          <div className="dark-scroll flex-1 space-y-2 overflow-y-auto p-3">
            {messages.length === 0 ? (
              <div className="rounded-lg border border-white/8 bg-white/4 p-4 text-center text-xs text-slate-400">
                Здесь можно вести переписку урока, оставлять домашние задания и ссылки.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className="group rounded-lg border border-white/8 bg-[#252932] p-2.5"
                >
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-sky-300">{m.author}</span>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <span className="font-mono tabular-nums">
                        {new Date(m.createdAt).toLocaleTimeString('ru-RU', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(m.id)}
                        aria-label="Удалить сообщение"
                        className="opacity-0 transition-opacity hover:text-rose-400 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-100">
                    {m.text}
                  </p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-white/10 p-3">
            <div className="mb-2 flex items-center gap-1">
              {(['Преподаватель', 'Ученик', 'Заметка'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAuthor(role)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    author === role
                      ? 'bg-sky-500/25 text-sky-200'
                      : 'text-slate-400 hover:bg-white/8'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                aria-label="Текст сообщения урока"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Написать сообщение или ДЗ..."
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#12151b] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                aria-label="Отправить сообщение"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-500"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="flex flex-1 flex-col p-3">
          <label htmlFor="lesson-notes-area" className="mb-1.5 text-[11px] text-slate-400">
            План урока, заметки и домашнее задание (сохраняется автоматически)
          </label>
          <textarea
            id="lesson-notes-area"
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Тема урока, ключевые формулы, задания на дом..."
            className="dark-scroll flex-1 resize-none rounded-lg border border-white/15 bg-[#12151b] p-3 text-xs leading-relaxed text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400"
          />
        </div>
      )}
    </aside>
  );
};

/* ---------------- SEARCH POPOVER ---------------- */

interface SearchPopoverProps {
  open: boolean;
  elements: BoardElement[];
  onClose: () => void;
  onFocusElement: (el: BoardElement) => void;
}

export const SearchPopover: React.FC<SearchPopoverProps> = ({
  open,
  elements,
  onClose,
  onFocusElement,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const searchable = elements.filter(
      (el) =>
        el.type === 'text' ||
        el.type === 'formula' ||
        el.type === 'graph' ||
        el.type === 'file' ||
        el.type === 'video'
    );
    if (!q) return searchable.slice(0, 12);
    return searchable.filter((el) => {
      if (el.type === 'text') return el.text.toLowerCase().includes(q);
      if (el.type === 'formula') return el.latex.toLowerCase().includes(q);
      if (el.type === 'file') return el.fileName.toLowerCase().includes(q);
      if (el.type === 'video') return el.title.toLowerCase().includes(q);
      if (el.type === 'graph') {
        return el.functions.some((f) => f.expression.toLowerCase().includes(q));
      }
      return false;
    });
  }, [elements, query]);

  if (!open) return null;

  const getLabel = (el: BoardElement): { kind: string; preview: string } => {
    if (el.type === 'text') return { kind: 'Текст', preview: el.text || '(пустой текст)' };
    if (el.type === 'formula') return { kind: 'Формула', preview: el.latex };
    if (el.type === 'graph') {
      return {
        kind: 'График',
        preview: el.functions.map((f) => f.expression).join(', '),
      };
    }
    if (el.type === 'file') return { kind: 'Файл', preview: el.fileName };
    if (el.type === 'video') return { kind: 'Видео', preview: el.title };
    return { kind: 'Объект', preview: el.id };
  };

  return (
    <div
      role="dialog"
      aria-label="Поиск по тексту и формулам"
      className="fixed right-4 top-[102px] z-50 w-80 overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl"
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          autoFocus
          aria-label="Поисковый запрос по доске"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Найти текст, формулу или график..."
          className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-slate-400 outline-none"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть поиск"
          className="text-slate-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="dark-scroll max-h-64 overflow-y-auto p-1.5">
        {results.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-slate-400">
            Ничего не найдено на текущей доске
          </div>
        ) : (
          results.map((el) => {
            const info = getLabel(el);
            return (
              <button
                key={el.id}
                type="button"
                onClick={() => onFocusElement(el)}
                className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-white/10"
              >
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold text-slate-400">{info.kind}</div>
                  <div className="truncate font-mono text-xs text-slate-100">
                    {info.preview}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ---------------- SETTINGS MODAL ---------------- */

interface SettingsModalProps {
  open: boolean;
  settings: BoardSettings;
  onClose: () => void;
  onUpdateSettings: (next: BoardSettings) => void;
  onClearBoard: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onClearBoard,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройки доски"
        className="w-full max-w-md overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white">Настройки доски</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {/* Grid background */}
          <div>
            <label htmlFor="settings-grid" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Фон холста
            </label>
            <select
              id="settings-grid"
              value={settings.gridType}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  gridType: e.target.value as GridBackground,
                })
              }
              className="w-full rounded-lg border border-white/15 bg-[#12151b] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
            >
              <option value="grid">Клетка (тетрадь)</option>
              <option value="small-grid">Мелкая клетка</option>
              <option value="lined">Линейка</option>
              <option value="dots">Точки</option>
              <option value="blank">Чистый белый лист</option>
              <option value="chalkboard">Тёмная грифельная доска</option>
            </select>
          </div>

          {/* Grid size */}
          <div>
            <div className="mb-1 flex justify-between text-xs text-slate-300">
              <span>Размер шага сетки</span>
              <span className="font-mono tabular-nums">{settings.gridSize} пикс.</span>
            </div>
            <input
              type="range"
              aria-label="Размер шага сетки"
              min={16}
              max={60}
              step={2}
              value={settings.gridSize}
              onChange={(e) =>
                onUpdateSettings({ ...settings, gridSize: Number(e.target.value) })
              }
              className="w-full accent-sky-500"
            />
          </div>

          {/* Snap to grid */}
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#15181e] px-3 py-2.5">
            <div>
              <div className="text-xs font-semibold text-white">Привязка к сетке</div>
              <div className="text-[11px] text-slate-400">
                Выравнивание фигур, линий и блоков по узлам сетки
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.snapToGrid}
              onChange={(e) =>
                onUpdateSettings({ ...settings, snapToGrid: e.target.checked })
              }
              className="h-4 w-4 accent-sky-500"
            />
          </label>

          {/* Top panel theme */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">Оттенок панелей</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, uiTheme: 'dark-bar' })}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  settings.uiTheme === 'dark-bar'
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-white/10 bg-[#15181e] text-slate-300'
                }`}
              >
                Графитовый (классика)
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, uiTheme: 'slate-bar' })}
                className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                  settings.uiTheme === 'slate-bar'
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-white/10 bg-[#15181e] text-slate-300'
                }`}
              >
                Глубокий синий
              </button>
            </div>
          </div>

          {/* Clear board */}
          <div className="border-t border-white/10 pt-3">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Очистить текущую доску</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/50 bg-rose-500/15 p-2.5">
                <span className="text-xs text-rose-200">Удалить все объекты?</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded bg-white/10 px-2.5 py-1 text-xs text-white"
                  >
                    Нет
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearBoard();
                      setConfirmClear(false);
                      onClose();
                    }}
                    className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Очистить
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- HOTKEYS MODAL ---------------- */

interface HotkeysModalProps {
  open: boolean;
  onClose: () => void;
}

const HOTKEY_LIST: { keys: string; desc: string }[] = [
  { keys: 'V', desc: 'Выбор и выделение объектов' },
  { keys: 'H / Пробел + мышь', desc: 'Рука (перемещение по холсту)' },
  { keys: 'F', desc: 'Ручка (свободное рисование)' },
  { keys: '1 – 5', desc: 'Быстрый выбор готовых ручек и маркера' },
  { keys: 'M', desc: 'Маркер-выделитель' },
  { keys: 'E', desc: 'Ластик' },
  { keys: 'L / A / C', desc: 'Прямая линия / Стрелка / Кривая' },
  { keys: 'S', desc: 'Геометрические фигуры' },
  { keys: 'T', desc: 'Текстовый блок / стикер' },
  { keys: 'J / X', desc: 'Редактор формул (fx) / LaTeX-код (TeX)' },
  { keys: 'G', desc: 'Добавить график функций' },
  { keys: 'Shift (при рисовании)', desc: 'Привязка углов линий и ровные фигуры' },
  { keys: 'Ctrl + Z / Ctrl + Y', desc: 'Отменить / Повторить действие' },
  { keys: 'Ctrl + C / Ctrl + V', desc: 'Копировать / Вставить объекты или картинки' },
  { keys: 'Ctrl + D', desc: 'Дублировать выбранные объекты' },
  { keys: 'Ctrl + F', desc: 'Поиск по тексту и формулам' },
  { keys: 'Delete / Backspace', desc: 'Удалить выделенные объекты' },
  { keys: 'Колесо мыши / + / -', desc: 'Масштабирование к курсору' },
];

export const HotkeysModal: React.FC<HotkeysModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Справка по горячим клавишам"
        className="w-full max-w-lg overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white">Горячие клавиши</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть справку"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="dark-scroll max-h-[70vh] divide-y divide-white/6 overflow-y-auto px-4 py-2">
          {HOTKEY_LIST.map((item) => (
            <div key={item.keys} className="flex items-center justify-between gap-4 py-2 text-xs">
              <span className="text-slate-300">{item.desc}</span>
              <kbd className="shrink-0 rounded border border-white/15 bg-[#12151b] px-2 py-0.5 font-mono text-[11px] text-sky-300">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
