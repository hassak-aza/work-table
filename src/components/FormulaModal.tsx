import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import { AlertCircle, Check, Sparkles, Split, X } from 'lucide-react';
import {
  FORMULA_CATEGORIES,
  cleanLatexInput,
  translateKatexError,
} from '../utils/latexUtils';
import { splitLatexExpressions } from '../utils/splitExpressions';

interface FormulaModalProps {
  open: boolean;
  mode: 'formula' | 'latex';
  initialLatex?: string;
  initialFontSize?: number;
  initialColor?: string;
  initialBg?: string;
  isEditing?: boolean;
  onClose: () => void;
  onSwitchMode: (mode: 'formula' | 'latex') => void;
  onSubmit: (data: {
    latex: string;
    fontSize: number;
    color: string;
    backgroundColor: string;
    sourceTool: 'formula' | 'latex';
  }) => void;
  onSubmitSplit?: (data: {
    expressions: string[];
    fontSize: number;
    color: string;
    backgroundColor: string;
    sourceTool: 'formula' | 'latex';
  }) => void;
}

const TEXT_COLORS = ['#111827', '#1d4ed8', '#dc2626', '#15803d', '#7c3aed', '#ffffff'];
const BG_COLORS = [
  { id: 'transparent', label: 'Прозрачный' },
  { id: '#ffffff', label: 'Белый' },
  { id: '#fef9c3', label: 'Жёлтый' },
  { id: '#e0f2fe', label: 'Голубой' },
  { id: '#dcfce7', label: 'Зелёный' },
  { id: '#1e2128', label: 'Тёмный' },
];

const LATEX_QUICK_SNIPPETS = [
  { label: 'Дробь', code: '\\frac{a}{b}' },
  { label: 'Корень', code: '\\sqrt{x^2 + 1}' },
  { label: 'Система', code: '\\begin{cases}\n  x + y = 5 \\\\\n  2x - y = 1\n\\end{cases}' },
  { label: 'Многострочное', code: '\\begin{aligned}\n  (a+b)^2 &= a^2 + 2ab + b^2 \\\\\n  &= c^2\n\\end{aligned}' },
  { label: 'Матрица', code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}' },
  { label: 'Интеграл', code: '\\int_{a}^{b} f(x)\\,dx' },
];

export const FormulaModal: React.FC<FormulaModalProps> = ({
  open,
  mode,
  initialLatex = '',
  initialFontSize = 24,
  initialColor = '#111827',
  initialBg = 'transparent',
  isEditing = false,
  onClose,
  onSwitchMode,
  onSubmit,
  onSubmitSplit,
}) => {
  const [rawInput, setRawInput] = useState(initialLatex);
  const [fontSize, setFontSize] = useState(initialFontSize);
  const [color, setColor] = useState(initialColor);
  const [backgroundColor, setBackgroundColor] = useState(initialBg);
  const [activeCategory, setActiveCategory] = useState(FORMULA_CATEGORIES[0].id);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setRawInput(initialLatex);
      setFontSize(initialFontSize);
      setColor(initialColor);
      setBackgroundColor(initialBg);
      setTimeout(() => textareaRef.current?.focus(), 40);
    }
  }, [open, initialLatex, initialFontSize, initialColor, initialBg]);

  const cleaned = useMemo(() => cleanLatexInput(rawInput), [rawInput]);
  const splitParts = useMemo(() => splitLatexExpressions(cleaned), [cleaned]);
  const wrappersStripped = useMemo(
    () => rawInput.trim().length > 0 && cleaned !== rawInput.trim(),
    [rawInput, cleaned]
  );

  const previewResult = useMemo(() => {
    if (!cleaned) {
      return { html: '', error: null as string | null };
    }
    try {
      const html = katex.renderToString(cleaned, {
        displayMode: true,
        throwOnError: true,
        strict: false,
      });
      return { html, error: null };
    } catch (err) {
      return { html: '', error: translateKatexError(err) };
    }
  }, [cleaned]);

  const categoryButtons = useMemo(() => {
    const cat =
      FORMULA_CATEGORIES.find((c) => c.id === activeCategory) ?? FORMULA_CATEGORIES[0];
    return cat.items.map((item) => {
      let html = item.label;
      try {
        html = katex.renderToString(item.previewLatex, {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        // fallback label
      }
      return { ...item, html };
    });
  }, [activeCategory]);

  if (!open) return null;

  const insertSnippet = (snippet: string, cursorOffset?: number) => {
    const el = textareaRef.current;
    if (!el) {
      setRawInput((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? rawInput.length;
    const end = el.selectionEnd ?? rawInput.length;
    const next = rawInput.slice(0, start) + snippet + rawInput.slice(end);
    setRawInput(next);
    const nextPos =
      cursorOffset !== undefined ? start + cursorOffset : start + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleConfirm = () => {
    if (!cleaned || previewResult.error) return;
    onSubmit({
      latex: cleaned,
      fontSize,
      color,
      backgroundColor,
      sourceTool: mode,
    });
  };

  const isDarkPreview = backgroundColor === '#1e2128' || color === '#ffffff';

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
        aria-label={mode === 'formula' ? 'Визуальный редактор формул' : 'Вставка LaTeX-кода'}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl ${
          mode === 'formula' ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-white">
              {mode === 'formula'
                ? 'Визуальный редактор формул'
                : 'Редактор LaTeX-кода'}
            </h2>
            <div className="flex items-center rounded-md bg-black/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onSwitchMode('formula')}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  mode === 'formula'
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Конструктор fx
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('latex')}
                className={`rounded px-2.5 py-1 font-mono font-medium transition-colors ${
                  mode === 'latex'
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                LaTeX (TeX)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно формулы"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="dark-scroll flex-1 space-y-3 overflow-y-auto p-4">
          {/* Visual Formula Palette (fx mode) */}
          {mode === 'formula' && (
            <div className="rounded-lg border border-white/10 bg-[#15181e] p-2.5">
              <div className="mb-2 flex flex-wrap gap-1">
                {FORMULA_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      activeCategory === cat.id
                        ? 'bg-sky-500 text-white'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                {categoryButtons.map((btn) => (
                  <button
                    key={btn.title}
                    type="button"
                    title={btn.title}
                    aria-label={btn.title}
                    onClick={() => insertSnippet(btn.insert, btn.cursorOffset)}
                    className="flex min-h-[42px] items-center justify-center overflow-hidden rounded-md border border-white/10 bg-[#232732] px-2 py-1.5 text-sm text-slate-100 transition-colors hover:border-sky-400 hover:bg-sky-500/20"
                    dangerouslySetInnerHTML={{ __html: btn.html }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Compact LaTeX snippets (TeX mode) */}
          {mode === 'latex' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">Шаблоны:</span>
              {LATEX_QUICK_SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => insertSnippet(s.code)}
                  className="rounded border border-white/10 bg-white/6 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {/* Code / Expression Input */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="latex-input" className="truncate text-xs font-medium text-slate-300">
                {mode === 'formula'
                  ? 'Выражение формулы (можно дополнять с клавиатуры)'
                  : 'Код LaTeX (обёртки $, $$, \\(...\\), \\[...\\] очищаются сами)'}
              </label>
              {wrappersStripped && (
                <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  Обёртки очищены
                </span>
              )}
            </div>
            <textarea
              id="latex-input"
              ref={textareaRef}
              rows={mode === 'latex' ? 4 : 3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              placeholder={
                mode === 'latex'
                  ? 'Вставьте код, например: $$\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$'
                  : 'Нажмите на кнопки выше или введите, например: \\frac{x+1}{2} = 5'
              }
              className="w-full rounded-lg border border-white/15 bg-[#12151b] p-2.5 font-mono text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
            />
          </div>

          {/* Live KaTeX Preview */}
          <div>
            <div className="mb-1 text-xs font-medium text-slate-400">
              Предпросмотр в реальном времени
            </div>
            <div
              data-testid="formula-live-preview"
              className={`board-katex flex min-h-[88px] items-center justify-center overflow-x-auto rounded-lg border p-4 ${
                isDarkPreview
                  ? 'border-white/15 bg-[#181b22]'
                  : 'border-slate-300 bg-white'
              }`}
              style={{
                backgroundColor:
                  backgroundColor === 'transparent'
                    ? isDarkPreview
                      ? '#181b22'
                      : '#ffffff'
                    : backgroundColor,
              }}
            >
              {!cleaned ? (
                <span className="text-xs text-slate-400">
                  Здесь появится отрендеренная формула
                </span>
              ) : previewResult.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{previewResult.error}</span>
                </div>
              ) : (
                <div
                  style={{ fontSize: `${fontSize}px`, color }}
                  dangerouslySetInnerHTML={{ __html: previewResult.html }}
                />
              )}
            </div>
          </div>

          {/* Style options: Size, Color, Background */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/10 bg-[#15181e] p-3 sm:grid-cols-3">
            {/* Font size */}
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                <span>Размер шрифта</span>
                <span className="font-mono tabular-nums">{fontSize} пикс.</span>
              </div>
              <input
                type="range"
                aria-label="Размер шрифта формулы"
                min={14}
                max={54}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            {/* Text Color */}
            <div>
              <div className="mb-1 text-[11px] text-slate-300">Цвет формулы</div>
              <div className="flex items-center gap-1">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Цвет текста формулы ${c}`}
                    onClick={() => setColor(c)}
                    className={`h-5 w-5 shrink-0 rounded-full border ${
                      color === c ? 'border-sky-400 scale-110 ring-1 ring-sky-400' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Произвольный цвет формулы"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-5 w-5 shrink-0 cursor-pointer rounded bg-transparent"
                />
              </div>
            </div>

            {/* Background Color */}
            <div>
              <div className="mb-1 text-[11px] text-slate-300">Фон блока</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {BG_COLORS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={bg.label}
                    aria-label={`Фон формулы: ${bg.label}`}
                    onClick={() => setBackgroundColor(bg.id)}
                    className={`relative h-5 w-5 overflow-hidden rounded border ${
                      backgroundColor === bg.id
                        ? 'border-sky-400 scale-110 ring-1 ring-sky-400'
                        : 'border-white/25'
                    }`}
                    style={{
                      backgroundColor: bg.id === 'transparent' ? '#334155' : bg.id,
                    }}
                  >
                    {bg.id === 'transparent' && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="h-[1.5px] w-6 -rotate-45 bg-rose-400" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
          <span className="text-[11px] text-slate-400">
            Быстрая вставка: Ctrl + Enter
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/12 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              Отмена
            </button>
            {onSubmitSplit && splitParts.length >= 2 && (
              <button
                type="button"
                disabled={!cleaned || Boolean(previewResult.error)}
                onClick={() =>
                  onSubmitSplit({
                    expressions: splitParts,
                    fontSize,
                    color,
                    backgroundColor,
                    sourceTool: mode,
                  })
                }
                title="Вставить каждую часть как отдельный независимый блок на доске"
                className="flex items-center gap-1.5 rounded-md border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Split className="h-3.5 w-3.5" />
                <span>Разделить ({splitParts.length})</span>
              </button>
            )}
            <button
              type="button"
              disabled={!cleaned || Boolean(previewResult.error)}
              onClick={handleConfirm}
              className="flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isEditing ? 'Сохранить изменения' : 'Вставить на доску'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
