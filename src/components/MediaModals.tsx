import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, FileText, Link2, Loader2, Upload, Video, X } from 'lucide-react';
import { parseVideoEmbedUrl } from '../utils/videoUtils';
import type { LoadedPdfHandle } from '../utils/pdfUtils';

/* ---------------- VIDEO INSERT MODAL ---------------- */

interface VideoInsertModalProps {
  open: boolean;
  onClose: () => void;
  onInsertEmbed: (data: {
    embedUrl: string;
    originalUrl: string;
    provider: 'youtube' | 'rutube' | 'vk';
    title: string;
  }) => void;
  onInsertLocal: (data: { dataUrl: string; title: string }) => void;
}

export const VideoInsertModal: React.FC<VideoInsertModalProps> = ({
  open,
  onClose,
  onInsertEmbed,
  onInsertLocal,
}) => {
  const [tab, setTab] = useState<'link' | 'file'>('link');
  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const parsed = useMemo(() => {
    if (!urlInput.trim()) return { result: null, error: null };
    return parseVideoEmbedUrl(urlInput);
  }, [urlInput]);

  if (!open) return null;

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = parseVideoEmbedUrl(urlInput);
    if (!check.result) return;
    onInsertEmbed({
      embedUrl: check.result.embedUrl,
      originalUrl: urlInput.trim(),
      provider: check.result.provider,
      title: customTitle.trim() || check.result.title,
    });
    setUrlInput('');
    setCustomTitle('');
    onClose();
  };

  const handleLocalFile = (file: File) => {
    setFileError(null);
    if (!file.type.startsWith('video/')) {
      setFileError('Выберите видеофайл формата MP4 или WebM.');
      return;
    }
    if (file.size > 120 * 1024 * 1024) {
      setFileError('Файл слишком большой (максимум 120 МБ для хранения в браузере).');
      return;
    }
    setLoadingFile(true);
    const reader = new FileReader();
    reader.onload = () => {
      setLoadingFile(false);
      if (typeof reader.result === 'string') {
        onInsertLocal({ dataUrl: reader.result, title: file.name });
        onClose();
      }
    };
    reader.onerror = () => {
      setLoadingFile(false);
      setFileError('Не удалось прочитать видеофайл.');
    };
    reader.readAsDataURL(file);
  };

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
        aria-label="Вставить видео на доску"
        className="w-full max-w-lg overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-bold text-white">Вставить видео</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно вставки видео"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 px-4 pt-2">
          <button
            type="button"
            onClick={() => setTab('link')}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'link'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>По ссылке (YouTube, Rutube, VK)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('file')}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'file'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Файл с устройства (MP4, WebM)</span>
          </button>
        </div>

        {tab === 'link' ? (
          <form onSubmit={handleLinkSubmit} className="space-y-3 p-4">
            <div>
              <label htmlFor="video-url-input" className="mb-1 block text-xs font-medium text-slate-300">
                Ссылка на видеоролик
              </label>
              <input
                id="video-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... или rutube.ru/video/... или vk.com/video..."
                className="w-full rounded-lg border border-white/15 bg-[#12151b] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
              {parsed.error && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{parsed.error}</span>
                </div>
              )}
              {parsed.result && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-400">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>Распознано: {parsed.result.title}</span>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="video-title-input" className="mb-1 block text-xs font-medium text-slate-300">
                Заголовок окна (необязательно)
              </label>
              <input
                id="video-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Например: Разбор задачи №15"
                className="w-full rounded-lg border border-white/15 bg-[#12151b] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-white/12 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={!parsed.result}
                className="rounded-md bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Добавить на доску
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3 p-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-[#14171f] px-4 py-8 text-center transition-colors hover:border-sky-400">
              {loadingFile ? (
                <Loader2 className="mb-2 h-7 w-7 animate-spin text-sky-400" />
              ) : (
                <Upload className="mb-2 h-7 w-7 text-sky-400" />
              )}
              <span className="text-xs font-semibold text-white">
                {loadingFile ? 'Загрузка видеофайла...' : 'Нажмите, чтобы выбрать MP4 или WebM'}
              </span>
              <span className="mt-1 text-[11px] text-slate-400">
                Видео сохранится локально в браузере и будет воспроизводиться прямо на доске
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLocalFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            {fileError && (
              <div className="flex items-center gap-1.5 text-xs text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{fileError}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- PDF PAGE PICKER MODAL ---------------- */

interface PdfImportModalProps {
  pdfHandle: LoadedPdfHandle | null;
  importing: boolean;
  onClose: () => void;
  onInsertPages: (pageNumbers: number[]) => void;
}

export const PdfImportModal: React.FC<PdfImportModalProps> = ({
  pdfHandle,
  importing,
  onClose,
  onInsertPages,
}) => {
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [rangeText, setRangeText] = useState('');

  React.useEffect(() => {
    if (pdfHandle) {
      const all = pdfHandle.previews.map((p) => p.pageNumber);
      setSelectedPages(all);
      setRangeText(`1-${pdfHandle.numPages}`);
    }
  }, [pdfHandle]);

  if (!pdfHandle) return null;

  const togglePage = (num: number) => {
    setSelectedPages((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num].sort((a, b) => a - b)
    );
  };

  const applyRange = (text: string) => {
    setRangeText(text);
    const chosen = new Set<number>();
    const parts = text.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      const dash = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
      if (dash) {
        const a = Math.max(1, Number(dash[1]));
        const b = Math.min(pdfHandle.numPages, Number(dash[2]));
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) chosen.add(i);
      } else if (/^\d+$/.test(trimmed)) {
        const n = Number(trimmed);
        if (n >= 1 && n <= pdfHandle.numPages) chosen.add(n);
      }
    }
    if (chosen.size > 0) {
      setSelectedPages(Array.from(chosen).sort((a, b) => a - b));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !importing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Выбор страниц PDF"
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#1e2128] text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-bold text-white">
              Импорт PDF: {pdfHandle.fileName} ({pdfHandle.numPages} стр.)
            </h2>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            aria-label="Закрыть импорт PDF"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#171a21] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedPages(pdfHandle.previews.map((p) => p.pageNumber))
              }
              className="rounded bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-100 hover:bg-white/18"
            >
              Выбрать все
            </button>
            <button
              type="button"
              onClick={() => setSelectedPages([])}
              className="rounded bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/18"
            >
              Снять выбор
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="pdf-range" className="text-xs text-slate-400">
              Страницы:
            </label>
            <input
              id="pdf-range"
              type="text"
              value={rangeText}
              onChange={(e) => applyRange(e.target.value)}
              placeholder="1-3, 5"
              className="h-7 w-32 rounded border border-white/15 bg-[#12151b] px-2 font-mono text-xs text-white outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="dark-scroll grid flex-1 grid-cols-2 gap-3 overflow-y-auto p-4 sm:grid-cols-3 md:grid-cols-4">
          {pdfHandle.previews.map((page) => {
            const isSelected = selectedPages.includes(page.pageNumber);
            return (
              <button
                key={page.pageNumber}
                type="button"
                onClick={() => togglePage(page.pageNumber)}
                className={`group relative flex flex-col items-center rounded-lg border p-2 transition-all ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400'
                    : 'border-white/10 bg-[#15181e] hover:border-white/25'
                }`}
              >
                <img
                  src={page.thumbnailUrl}
                  alt={`Страница ${page.pageNumber}`}
                  className="mb-2 h-36 w-full rounded bg-white object-contain"
                />
                <span className="text-xs font-medium text-slate-200">
                  Страница {page.pageNumber}
                </span>
                {isSelected && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-sky-500 text-white shadow">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-3">
          <span className="text-xs text-slate-400">
            Выбрано страниц: <strong className="text-white">{selectedPages.length}</strong>. После вставки можно рисовать и писать формулы прямо поверх страниц.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={onClose}
              className="rounded-md border border-white/12 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={importing || selectedPages.length === 0}
              onClick={() => onInsertPages(selectedPages)}
              className="flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{importing ? 'Рендеринг страниц...' : 'Вставить на доску'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
