import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopHeader } from './components/TopHeader';
import { ToolsToolbar } from './components/ToolsToolbar';
import { BottomZoomBar } from './components/BottomZoomBar';
import { GeometryOverlays } from './components/GeometryOverlays';
import {
  BoardWidgetsLayer,
  type ResizeHandleDir,
} from './components/BoardWidgetsLayer';
import { FormulaModal } from './components/FormulaModal';
import { PdfImportModal, VideoInsertModal } from './components/MediaModals';
import {
  BoardsDrawer,
  HotkeysModal,
  NotesChatPanel,
  SearchPopover,
  SettingsModal,
} from './components/SidePanelsAndModals';
import type {
  BoardDocument,
  BoardElement,
  BoundingBox,
  Camera,
  CurveElement,
  EraserMode,
  FileElement,
  FormulaElement,
  GeometryToolState,
  GraphElement,
  GridBackground,
  ImageElement,
  InputMode,
  LessonMessage,
  LineElement,
  LineStyle,
  PenPreset,
  Point,
  ShapeElement,
  ShapeKind,
  StrokeElement,
  TextElement,
  ToolType,
  VideoElement,
} from './types/board';
import {
  boxIntersects,
  computePointsBounds,
  eraseStrokeSegment,
  getElementBounds,
  hitTestElement,
  mergeBounds,
  resizeElementToBox,
  screenToWorld,
  snapAngle,
  snapValue,
  translateElement,
  zoomAtPoint,
} from './utils/geometry';
import {
  drawBackgroundGrid,
  drawCurveElement,
  drawImageElement,
  drawLineElement,
  drawShapeElement,
  drawStrokeElement,
} from './utils/canvasRenderer';
import {
  DEFAULT_PEN_PRESETS,
  createId,
  createNewBoard,
  deleteBoardFromDB,
  loadAllBoards,
  loadMeta,
  parseBoardFromJson,
  saveBoard,
  saveMeta,
  serializeBoardToJson,
} from './utils/storage';
import { exportBoardAsPdf, exportBoardAsPng } from './utils/exportUtils';
import {
  loadPdfDocument,
  renderPdfPageHighRes,
  type LoadedPdfHandle,
} from './utils/pdfUtils';
import { matchCtrlShortcut, matchSingleKeyShortcut } from './utils/shortcuts';
import { splitLatexExpressions } from './utils/splitExpressions';

function estimateFormulaSize(latex: string, fontSize: number): { width: number; height: number } {
  const isMultiline = /\\\\|\\begin\{/.test(latex);
  const width = Math.round(Math.min(640, Math.max(160, latex.length * (fontSize * 0.36) + 84)));
  const height = Math.max(
    isMultiline ? 120 : 64,
    Math.round(fontSize * (isMultiline ? 4.4 : 2.7))
  );
  return { width, height };
}

const MAX_HISTORY = 60;

type InteractionMode =
  | { type: 'none' }
  | { type: 'pan'; startX: number; startY: number; origCamX: number; origCamY: number }
  | { type: 'draw-stroke'; draft: StrokeElement }
  | { type: 'draw-line'; draft: LineElement }
  | { type: 'draw-shape'; draft: ShapeElement; origin: Point }
  | { type: 'erase'; erasedAny: boolean }
  | { type: 'marquee'; startWorld: Point; currentWorld: Point }
  | {
      type: 'move';
      startWorld: Point;
      origElements: Map<string, BoardElement>;
      moved: boolean;
      clickedId?: string;
      shiftKey?: boolean;
    }
  | {
      type: 'resize';
      dir: ResizeHandleDir;
      startWorld: Point;
      origSelectionBox: BoundingBox;
      origElements: Map<string, BoardElement>;
    }
  | {
      type: 'rotate';
      center: Point;
      startAngle: number;
      origRotation: number;
      elementId: string;
    };

export default function App() {
  // Boards state
  const [boards, setBoards] = useState<BoardDocument[]>(() => [createNewBoard()]);
  const [activeBoardId, setActiveBoardId] = useState<string>('');
  const [storageReady, setStorageReady] = useState(false);

  // History stacks (elements snapshots)
  const [past, setPast] = useState<BoardElement[][]>([]);
  const [future, setFuture] = useState<BoardElement[][]>([]);

  // Tool & style state
  const [activeTool, setActiveTool] = useState<ToolType>('pen');
  const [activeShape, setActiveShape] = useState<ShapeKind>('rect');
  const [eraserMode, setEraserMode] = useState<EraserMode>('object');
  const [curveSmooth, setCurveSmooth] = useState<boolean>(true);
  const [penPresets, setPenPresets] = useState<PenPreset[]>(DEFAULT_PEN_PRESETS);
  const [activePresetId, setActivePresetId] = useState<string | null>('preset-black');
  const [strokeColor, setStrokeColor] = useState('#111827');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [lineStyle, setLineStyle] = useState<LineStyle>('solid');
  const [fillColor, setFillColor] = useState('transparent');
  const [fillOpacity, setFillOpacity] = useState(0.25);
  const [inputMode, setInputMode] = useState<InputMode>('mouse');
  const [spacePressed, setSpacePressed] = useState(false);

  // Selection & editing
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [clipboardElements, setClipboardElements] = useState<BoardElement[]>([]);
  const [marqueeBox, setMarqueeBox] = useState<BoundingBox | null>(null);

  // Active in-progress curve points
  const [activeCurvePoints, setActiveCurvePoints] = useState<Point[]>([]);
  const [cursorWorld, setCursorWorld] = useState<Point | null>(null);

  // UI panels & modals
  const [boardsDrawerOpen, setBoardsDrawerOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hotkeysOpen, setHotkeysOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Formula / LaTeX modal state
  const [formulaModal, setFormulaModal] = useState<{
    open: boolean;
    mode: 'formula' | 'latex';
    editingElement: FormulaElement | null;
    insertPos: Point | null;
  }>({ open: false, mode: 'formula', editingElement: null, insertPos: null });

  // Media modals
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [pdfHandle, setPdfHandle] = useState<LoadedPdfHandle | null>(null);
  const [pdfImporting, setPdfImporting] = useState(false);
  const [dragOverCanvas, setDragOverCanvas] = useState(false);

  // Geometric instruments
  const [ruler, setRuler] = useState<GeometryToolState>({
    visible: false,
    x: 260,
    y: 220,
    rotation: 0,
    length: 440,
  });
  const [protractor, setProtractor] = useState<GeometryToolState>({
    visible: false,
    x: 420,
    y: 340,
    rotation: 0,
  });

  // Refs for canvases & stage
  const stageRef = useRef<HTMLDivElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const interactionRef = useRef<InteractionMode>({ type: 'none' });
  const draftRenderTickRef = useRef(0);
  const [renderTick, setRenderTick] = useState(0);
  const [stageSize, setStageSize] = useState({ width: 1280, height: 760 });

  // Active board lookup
  const activeBoard = useMemo(() => {
    return boards.find((b) => b.id === activeBoardId) ?? boards[0];
  }, [boards, activeBoardId]);

  const camera = activeBoard.camera;
  const elements = activeBoard.elements;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Load persisted boards and pen presets from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loadedBoards, lastBoardId, savedPresets] = await Promise.all([
        loadAllBoards(),
        loadMeta<string>('activeBoardId'),
        loadMeta<PenPreset[]>('penPresets'),
      ]);
      if (cancelled) return;

      if (savedPresets && savedPresets.length > 0) {
        setPenPresets(savedPresets);
      }

      if (loadedBoards.length > 0) {
        setBoards(loadedBoards);
        const match = loadedBoards.find((b) => b.id === lastBoardId);
        setActiveBoardId(match ? match.id : loadedBoards[0].id);
      } else {
        const fresh = createNewBoard('Доска без названия');
        setBoards([fresh]);
        setActiveBoardId(fresh.id);
        await saveBoard(fresh);
      }
      setStorageReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save active board to IndexedDB (debounced 250ms)
  useEffect(() => {
    if (!storageReady || !activeBoard) return;
    const timer = setTimeout(() => {
      void saveBoard(activeBoard);
      void saveMeta('activeBoardId', activeBoard.id);
    }, 250);
    return () => clearTimeout(timer);
  }, [activeBoard, storageReady]);

  // Save custom pen presets when changed
  useEffect(() => {
    if (!storageReady) return;
    void saveMeta('penPresets', penPresets);
  }, [penPresets, storageReady]);

  // Track stage size via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({
        width: Math.max(300, Math.round(rect.width)),
        height: Math.max(200, Math.round(rect.height)),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Helper to update active board cleanly
  const updateActiveBoard = useCallback(
    (updater: (board: BoardDocument) => BoardDocument) => {
      setBoards((prev) =>
        prev.map((b) => {
          if (b.id !== (activeBoardId || prev[0]?.id)) return b;
          const next = updater(b);
          return { ...next, updatedAt: Date.now() };
        })
      );
    },
    [activeBoardId]
  );

  // Helper to mutate elements with Undo history push
  const commitElements = useCallback(
    (
      nextElementsOrFn:
        | BoardElement[]
        | ((prev: BoardElement[]) => BoardElement[]),
      recordHistory = true
    ) => {
      updateActiveBoard((board) => {
        const nextElements =
          typeof nextElementsOrFn === 'function'
            ? nextElementsOrFn(board.elements)
            : nextElementsOrFn;
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), board.elements]);
          setFuture([]);
        }
        return { ...board, elements: nextElements };
      });
    },
    [updateActiveBoard]
  );

  const nextZIndex = useCallback(
    (baseFloor = 10) => {
      const maxZ = elements.reduce((m, el) => Math.max(m, el.zIndex), baseFloor);
      return maxZ + 1;
    },
    [elements]
  );

  const getViewportCenterWorld = useCallback((): Point => {
    return screenToWorld(stageSize.width / 2, stageSize.height / 2, camera);
  }, [stageSize, camera]);

  const findSmartInsertPosition = useCallback(
    (w: number, h: number): { x: number; y: number } => {
      const center = getViewportCenterWorld();
      let x = Math.round(center.x - w / 2);
      let y = Math.round(center.y - h / 2);

      // Avoid stacking newly inserted widgets directly on top of existing ones
      for (let attempt = 0; attempt < 8; attempt++) {
        const collides = elements.some((el) => {
          if (el.type === 'stroke' || el.type === 'line' || el.type === 'arrow') return false;
          const b = getElementBounds(el);
          return Math.abs(b.x - x) < 40 && Math.abs(b.y - y) < 40;
        });
        if (!collides) break;
        y += Math.max(125, h + 64);
      }
      return { x, y };
    },
    [elements, getViewportCenterWorld]
  );

  // Undo / Redo (clean non-nested state updates so rapid Ctrl+Z / Ctrl+Y always stay in sync)
  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previousElements = past[past.length - 1];
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [activeBoard.elements, ...prev.slice(0, MAX_HISTORY - 1)]);
    updateActiveBoard((b) => ({ ...b, elements: previousElements }));
    setSelectedIds([]);
    setEditingTextId(null);
  }, [past, activeBoard.elements, updateActiveBoard]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const nextElements = future[0];
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), activeBoard.elements]);
    updateActiveBoard((b) => ({ ...b, elements: nextElements }));
    setSelectedIds([]);
    setEditingTextId(null);
  }, [future, activeBoard.elements, updateActiveBoard]);

  // Camera controls
  const setCamera = useCallback(
    (nextCam: Camera | ((c: Camera) => Camera)) => {
      updateActiveBoard((b) => ({
        ...b,
        camera: typeof nextCam === 'function' ? nextCam(b.camera) : nextCam,
      }));
    },
    [updateActiveBoard]
  );

  const handleCenterView = useCallback(() => {
    if (elements.length === 0) {
      setCamera({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const union = mergeBounds(elements.map(getElementBounds));
    if (!union) {
      setCamera({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const pad = 80;
    const zoom = Math.min(
      1.2,
      Math.max(
        0.25,
        Math.min(
          (stageSize.width - pad * 2) / Math.max(100, union.width),
          (stageSize.height - pad * 2) / Math.max(100, union.height)
        )
      )
    );
    const centerX = union.x + union.width / 2;
    const centerY = union.y + union.height / 2;
    setCamera({
      zoom,
      x: stageSize.width / 2 - centerX * zoom,
      y: stageSize.height / 2 - centerY * zoom,
    });
  }, [elements, setCamera, stageSize]);

  const handleZoomIn = useCallback(() => {
    setCamera((c) => zoomAtPoint(c, c.zoom * 1.2, stageSize.width / 2, stageSize.height / 2));
  }, [setCamera, stageSize]);

  const handleZoomOut = useCallback(() => {
    setCamera((c) => zoomAtPoint(c, c.zoom / 1.2, stageSize.width / 2, stageSize.height / 2));
  }, [setCamera, stageSize]);

  const handleResetZoom = useCallback(() => {
    setCamera((c) => zoomAtPoint(c, 1, stageSize.width / 2, stageSize.height / 2));
  }, [setCamera, stageSize]);

  const handlePanToWorld = useCallback(
    (wx: number, wy: number) => {
      setCamera((c) => ({
        ...c,
        x: stageSize.width / 2 - wx * c.zoom,
        y: stageSize.height / 2 - wy * c.zoom,
      }));
    },
    [setCamera, stageSize]
  );

  // Selection operations
  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const toRemove = new Set(selectedIds);
    const unlockedRemove = elements.some((el) => toRemove.has(el.id) && !el.locked);
    if (!unlockedRemove) {
      showToast('Выбранные объекты заблокированы. Сначала снимите блокировку.');
      return;
    }
    commitElements((prev) => prev.filter((el) => !toRemove.has(el.id) || el.locked));
    setSelectedIds([]);
    setEditingTextId(null);
  }, [selectedIds, elements, commitElements, showToast]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const picked = elements.filter((el) => selectedIds.includes(el.id));
    if (picked.length === 0) return;
    let z = nextZIndex();
    const clones = picked.map((el) => {
      const shifted = translateElement(el, 26, 26);
      return { ...shifted, id: createId(el.type), locked: false, zIndex: z++ };
    });
    commitElements((prev) => [...prev, ...clones]);
    setSelectedIds(clones.map((c) => c.id));
  }, [selectedIds, elements, nextZIndex, commitElements]);

  const handleBringToFront = useCallback(() => {
    if (selectedIds.length === 0) return;
    let maxZ = elements.reduce((m, el) => Math.max(m, el.zIndex), 10);
    commitElements((prev) =>
      prev.map((el) => (selectedIds.includes(el.id) ? { ...el, zIndex: ++maxZ } : el))
    );
  }, [selectedIds, elements, commitElements]);

  const handleSendToBack = useCallback(() => {
    if (selectedIds.length === 0) return;
    let minZ = elements.reduce((m, el) => Math.min(m, el.zIndex), 10);
    commitElements((prev) =>
      prev.map((el) => (selectedIds.includes(el.id) ? { ...el, zIndex: --minZ } : el))
    );
  }, [selectedIds, elements, commitElements]);

  const handleToggleLockSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const anyUnlocked = elements.some(
      (el) => selectedIds.includes(el.id) && !el.locked
    );
    commitElements((prev) =>
      prev.map((el) =>
        selectedIds.includes(el.id) ? { ...el, locked: anyUnlocked } : el
      )
    );
  }, [selectedIds, elements, commitElements]);

  // Insert Image helper
  const insertImageFile = useCallback(
    (file: File, dropWorld?: Point) => {
      const reader = new FileReader();
      reader.onload = () => {
        const src = typeof reader.result === 'string' ? reader.result : '';
        if (!src) return;
        const img = new Image();
        img.onload = () => {
          const maxDim = 560;
          let w = img.naturalWidth || 400;
          let h = img.naturalHeight || 300;
          if (w > maxDim || h > maxDim) {
            const scale = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const center = dropWorld ?? getViewportCenterWorld();
          const newImg: ImageElement = {
            id: createId('img'),
            type: 'image',
            x: Math.round(center.x - w / 2),
            y: Math.round(center.y - h / 2),
            width: w,
            height: h,
            rotation: 0,
            zIndex: 2, // Below ink strokes by default so users can draw over images!
            locked: false,
            opacity: 1,
            src,
            name: file.name || 'Изображение',
          };
          imageCacheRef.current.set(src, img);
          commitElements((prev) => [...prev, newImg]);
          setSelectedIds([newImg.id]);
          setActiveTool('select');
          showToast(`Изображение «${newImg.name}» добавлено на доску`);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    },
    [commitElements, getViewportCenterWorld, showToast]
  );

  // Insert generic file or open PDF importer
  const handleFileOrPdf = useCallback(
    async (file: File, dropWorld?: Point) => {
      if (file.type.startsWith('image/')) {
        insertImageFile(file, dropWorld);
        return;
      }
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        try {
          showToast('Загрузка PDF-документа...');
          const handle = await loadPdfDocument(file);
          setPdfHandle(handle);
        } catch {
          showToast('Не удалось открыть PDF-файл. Проверьте целостность документа.');
        }
        return;
      }

      // Generic file card (DOCX, TXT, ZIP, audio, etc.)
      if (file.size > 60 * 1024 * 1024) {
        showToast('Файл превышает 60 МБ. Выберите файл меньшего размера.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const center = dropWorld ?? getViewportCenterWorld();
        const isAudio =
          file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(file.name);
        const cardW = 320;
        const cardH = isAudio ? 108 : 68;
        const newFile: FileElement = {
          id: createId('file'),
          type: 'file',
          x: Math.round(center.x - cardW / 2),
          y: Math.round(center.y - cardH / 2),
          width: cardW,
          height: cardH,
          rotation: 0,
          zIndex: nextZIndex(),
          locked: false,
          opacity: 1,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'application/octet-stream',
          dataUrl,
        };
        commitElements((prev) => [...prev, newFile]);
        setSelectedIds([newFile.id]);
        setActiveTool('select');
        showToast(`Файл «${file.name}» прикреплён к доске`);
      };
      reader.readAsDataURL(file);
    },
    [commitElements, getViewportCenterWorld, insertImageFile, nextZIndex, showToast]
  );

  // Insert chosen PDF pages onto board
  const handleInsertPdfPages = useCallback(
    async (pageNumbers: number[]) => {
      if (!pdfHandle || pageNumbers.length === 0) return;
      setPdfImporting(true);
      try {
        const center = getViewportCenterWorld();
        const created: ImageElement[] = [];
        let cursorY = Math.round(center.y - 320);

        for (const pageNum of pageNumbers) {
          const rendered = await renderPdfPageHighRes(pdfHandle.doc, pageNum, 740);
          const pageEl: ImageElement = {
            id: createId('pdf'),
            type: 'image',
            x: Math.round(center.x - rendered.width / 2),
            y: cursorY,
            width: rendered.width,
            height: rendered.height,
            rotation: 0,
            zIndex: 1, // Underneath pen/marker strokes!
            locked: false,
            opacity: 1,
            src: rendered.dataUrl,
            name: `${pdfHandle.fileName} — стр. ${pageNum}`,
            isPdfPage: true,
            pageNumber: pageNum,
          };
          created.push(pageEl);
          cursorY += rendered.height + 28;
        }

        commitElements((prev) => [...prev, ...created]);
        setPdfHandle(null);
        setActiveTool('pen');
        showToast(
          `Добавлено страниц PDF: ${created.length}. Можно рисовать прямо поверх документа.`
        );
      } catch {
        showToast('Ошибка при рендеринге страниц PDF.');
      } finally {
        setPdfImporting(false);
      }
    },
    [pdfHandle, getViewportCenterWorld, commitElements, showToast]
  );

  // Insert Function Graph widget
  const handleAddGraphWidget = useCallback(() => {
    const w = 460;
    const h = 420;
    const pos = findSmartInsertPosition(w, h);
    const graphEl: GraphElement = {
      id: createId('graph'),
      type: 'graph',
      x: pos.x,
      y: pos.y,
      width: w,
      height: h,
      rotation: 0,
      zIndex: nextZIndex(),
      locked: false,
      opacity: 1,
      xMin: -6,
      xMax: 6,
      yMin: -4,
      yMax: 4,
      showGrid: true,
      functions: [
        { id: createId('fn'), expression: 'x^2 - 4*x + 3', color: '#2563eb', visible: true },
        { id: createId('fn'), expression: 'sin(x)', color: '#dc2626', visible: true },
      ],
    };
    commitElements((prev) => [...prev, graphEl]);
    setSelectedIds([graphEl.id]);
    setActiveTool('select');
  }, [commitElements, findSmartInsertPosition, nextZIndex]);

  // Insert or update Formula / LaTeX block
  const handleSubmitFormula = useCallback(
    (data: {
      latex: string;
      fontSize: number;
      color: string;
      backgroundColor: string;
      sourceTool: 'formula' | 'latex';
    }) => {
      if (formulaModal.editingElement) {
        const targetId = formulaModal.editingElement.id;
        commitElements((prev) =>
          prev.map((el) =>
            el.id === targetId && el.type === 'formula'
              ? {
                  ...el,
                  latex: data.latex,
                  fontSize: data.fontSize,
                  color: data.color,
                  backgroundColor: data.backgroundColor,
                  sourceTool: data.sourceTool,
                }
              : el
          )
        );
      } else {
        const { width: estW, height: estH } = estimateFormulaSize(data.latex, data.fontSize);
        const pos = formulaModal.insertPos
          ? {
              x: Math.round(formulaModal.insertPos.x - estW / 2),
              y: Math.round(formulaModal.insertPos.y - estH / 2),
            }
          : findSmartInsertPosition(estW, estH);
        const formulaEl: FormulaElement = {
          id: createId('formula'),
          type: 'formula',
          x: pos.x,
          y: pos.y,
          width: estW,
          height: estH,
          rotation: 0,
          zIndex: nextZIndex(),
          locked: false,
          opacity: 1,
          latex: data.latex,
          sourceTool: data.sourceTool,
          fontSize: data.fontSize,
          color: data.color,
          backgroundColor: data.backgroundColor,
        };
        commitElements((prev) => [...prev, formulaEl]);
        setSelectedIds([formulaEl.id]);
        setActiveTool('select');
      }
      setFormulaModal({ open: false, mode: 'formula', editingElement: null, insertPos: null });
    },
    [formulaModal, commitElements, findSmartInsertPosition, nextZIndex]
  );

  // Insert or replace a compound equation directly as separate Formula blocks
  const handleSubmitSplitFormula = useCallback(
    (data: {
      expressions: string[];
      fontSize: number;
      color: string;
      backgroundColor: string;
      sourceTool: 'formula' | 'latex';
    }) => {
      const parts = data.expressions.filter((p) => p.trim().length > 0);
      if (parts.length === 0) return;

      const sizes = parts.map((expr) => estimateFormulaSize(expr, data.fontSize));
      const maxW = sizes.reduce((m, s) => Math.max(m, s.width), 180);
      const editingEl = formulaModal.editingElement;
      const startPos = editingEl
        ? { x: editingEl.x, y: editingEl.y }
        : formulaModal.insertPos
          ? {
              x: Math.round(formulaModal.insertPos.x - maxW / 2),
              y: Math.round(formulaModal.insertPos.y - sizes[0].height / 2),
            }
          : findSmartInsertPosition(maxW, sizes[0].height);

      let z = nextZIndex();
      let cursorY = startPos.y;
      const created: FormulaElement[] = parts.map((expr, idx) => {
        const sz = sizes[idx];
        const el: FormulaElement = {
          id: createId('formula'),
          type: 'formula',
          x: startPos.x,
          y: cursorY,
          width: sz.width,
          height: sz.height,
          rotation: 0,
          zIndex: z++,
          locked: false,
          opacity: 1,
          latex: expr,
          sourceTool: data.sourceTool,
          fontSize: data.fontSize,
          color: data.color,
          backgroundColor: data.backgroundColor,
        };
        cursorY += sz.height + 18;
        return el;
      });

      if (editingEl) {
        commitElements((prev) => [
          ...prev.filter((el) => el.id !== editingEl.id),
          ...created,
        ]);
      } else {
        commitElements((prev) => [...prev, ...created]);
      }
      setSelectedIds(created.map((c) => c.id));
      setActiveTool('select');
      setFormulaModal({ open: false, mode: 'formula', editingElement: null, insertPos: null });
      showToast(`Уравнение разделено на ${created.length} выражений`);
    },
    [formulaModal, commitElements, findSmartInsertPosition, nextZIndex, showToast]
  );

  // Split an existing Formula / LaTeX block on the board into separate independent blocks
  const handleSplitFormula = useCallback(
    (el: FormulaElement) => {
      if (el.locked) return;
      const parts = splitLatexExpressions(el.latex);
      if (parts.length < 2) return;

      // Multi-line systems/environments split vertically; single-line equations/terms split horizontally
      // so they preserve left-to-right reading order and never overlap lines directly below.
      const isMultilineSource = /\\\\|\n|\\begin\{/.test(el.latex);

      let z = nextZIndex();
      let cursorX = el.x;
      let cursorY = el.y;
      const created: FormulaElement[] = parts.map((expr) => {
        const sz = estimateFormulaSize(expr, el.fontSize);
        const item: FormulaElement = {
          id: createId('formula'),
          type: 'formula',
          x: isMultilineSource ? el.x : cursorX,
          y: isMultilineSource ? cursorY : el.y,
          width: sz.width,
          height: sz.height,
          rotation: 0,
          zIndex: z++,
          locked: false,
          opacity: el.opacity,
          latex: expr,
          sourceTool: el.sourceTool,
          fontSize: el.fontSize,
          color: el.color,
          backgroundColor: el.backgroundColor,
        };
        if (isMultilineSource) {
          cursorY += sz.height + 18;
        } else {
          cursorX += sz.width + 20;
        }
        return item;
      });

      commitElements((prev) => [...prev.filter((item) => item.id !== el.id), ...created]);
      setSelectedIds(created.map((c) => c.id));
      showToast(`Уравнение разделено на ${created.length} выражений`);
    },
    [commitElements, nextZIndex, showToast]
  );

  // Split a multi-function GraphWidget into separate single-function GraphWidgets
  const handleSplitGraph = useCallback(
    (el: GraphElement) => {
      if (el.locked || el.functions.length < 2) return;

      let z = nextZIndex();
      const gap = 24;
      const cols = 2;
      const created: GraphElement[] = el.functions.map((fn, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        return {
          ...el,
          id: createId('graph'),
          x: el.x + col * (el.width + gap),
          y: el.y + row * (el.height + gap),
          rotation: 0,
          zIndex: z++,
          locked: false,
          functions: [{ ...fn, id: createId('fn'), visible: true }],
        };
      });

      commitElements((prev) => [...prev.filter((item) => item.id !== el.id), ...created]);
      setSelectedIds(created.map((c) => c.id));
      showToast(`График разделён на ${created.length} функций`);
    },
    [commitElements, nextZIndex, showToast]
  );

  // Commit in-progress curve/polyline
  const commitActiveCurve = useCallback(() => {
    if (activeCurvePoints.length >= 2) {
      const bounds = computePointsBounds(activeCurvePoints, Math.max(6, strokeWidth));
      const curveEl: CurveElement = {
        id: createId('curve'),
        type: 'curve',
        ...bounds,
        rotation: 0,
        zIndex: nextZIndex(),
        locked: false,
        opacity: 1,
        points: activeCurvePoints,
        smooth: curveSmooth,
        strokeColor,
        strokeWidth,
        lineStyle,
      };
      commitElements((prev) => [...prev, curveEl]);
    }
    setActiveCurvePoints([]);
  }, [
    activeCurvePoints,
    strokeWidth,
    nextZIndex,
    curveSmooth,
    strokeColor,
    lineStyle,
    commitElements,
  ]);

  // Global keyboard shortcuts + clipboard paste
  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingInInput(e.target)) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const ctrlAction = matchCtrlShortcut(e);

      if (ctrlAction === 'search') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }

      if (isTypingInInput(e.target)) return;

      if (ctrlAction === 'undo') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (ctrlAction === 'redo') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (ctrlAction === 'copy') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          const copied = elements.filter((el) => selectedIds.includes(el.id));
          setClipboardElements(copied);
          showToast(`Скопировано объектов: ${copied.length}`);
        }
        return;
      }
      if (ctrlAction === 'duplicate') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (e.key === 'Enter' && activeTool === 'curve' && activeCurvePoints.length >= 2) {
        e.preventDefault();
        commitActiveCurve();
        return;
      }

      if (e.key === 'Escape') {
        setActiveCurvePoints([]);
        setSelectedIds([]);
        setEditingTextId(null);
        setSearchOpen(false);
        return;
      }

      // Single-key tool & preset shortcuts (supporting both Latin and Russian keyboard layouts!)
      const modalOpen =
        formulaModal.open || videoModalOpen || Boolean(pdfHandle) || settingsOpen || hotkeysOpen;
      if (!modalOpen) {
        const singleAction = matchSingleKeyShortcut(e);
        if (singleAction) {
          if (singleAction.type === 'tool') {
            setActiveTool(singleAction.tool);
            if (singleAction.tool !== 'select') setSelectedIds([]);
          } else if (singleAction.type === 'preset') {
            const preset = penPresets[singleAction.index];
            if (preset) {
              setActivePresetId(preset.id);
              setActiveTool(preset.tool);
              setStrokeColor(preset.color);
              setStrokeWidth(preset.width);
              setLineStyle(preset.lineStyle);
              setSelectedIds([]);
            }
          } else if (singleAction.type === 'formula') {
            e.preventDefault();
            setFormulaModal({ open: true, mode: 'formula', editingElement: null, insertPos: null });
          } else if (singleAction.type === 'latex') {
            e.preventDefault();
            setFormulaModal({ open: true, mode: 'latex', editingElement: null, insertPos: null });
          } else if (singleAction.type === 'graph') {
            handleAddGraphWidget();
          } else if (singleAction.type === 'zoom-in') {
            handleZoomIn();
          } else if (singleAction.type === 'zoom-out') {
            handleZoomOut();
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (isTypingInInput(e.target)) return;
      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              insertImageFile(file);
              return;
            }
          }
        }
      }
      if (clipboardElements.length > 0) {
        e.preventDefault();
        let z = nextZIndex();
        const pasted = clipboardElements.map((el) => {
          const shifted = translateElement(el, 28, 28);
          return { ...shifted, id: createId(el.type), locked: false, zIndex: z++ };
        });
        commitElements((prev) => [...prev, ...pasted]);
        setSelectedIds(pasted.map((p) => p.id));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    activeTool,
    activeCurvePoints.length,
    clipboardElements,
    commitActiveCurve,
    commitElements,
    elements,
    formulaModal.open,
    handleAddGraphWidget,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleRedo,
    handleUndo,
    handleZoomIn,
    handleZoomOut,
    hotkeysOpen,
    insertImageFile,
    nextZIndex,
    pdfHandle,
    penPresets,
    selectedIds,
    settingsOpen,
    showToast,
    videoModalOpen,
  ]);

  // Render high-DPI Canvas layers (Base: Grid + Images/PDF; Upper: Vector Ink + Shapes + Draft)
  useEffect(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = stageSize;

    // 1. Base Canvas (Grid + Images/PDF)
    const baseCanvas = baseCanvasRef.current;
    if (baseCanvas) {
      baseCanvas.width = Math.round(width * dpr);
      baseCanvas.height = Math.round(height * dpr);
      const ctx = baseCanvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBackgroundGrid(
          ctx,
          width,
          height,
          camera,
          activeBoard.settings.gridType,
          activeBoard.settings.gridSize
        );

        ctx.save();
        ctx.translate(camera.x, camera.y);
        ctx.scale(camera.zoom, camera.zoom);

        const images = elements
          .filter((el): el is ImageElement => el.type === 'image')
          .sort((a, b) => a.zIndex - b.zIndex);

        for (const imgEl of images) {
          drawImageElement(ctx, imgEl, imageCacheRef.current, () => {
            setRenderTick((t) => t + 1);
          });
        }
        ctx.restore();
      }
    }

    // 2. Upper Ink & Vector Canvas
    const inkCanvas = inkCanvasRef.current;
    if (inkCanvas) {
      inkCanvas.width = Math.round(width * dpr);
      inkCanvas.height = Math.round(height * dpr);
      const ctx = inkCanvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        ctx.save();
        ctx.translate(camera.x, camera.y);
        ctx.scale(camera.zoom, camera.zoom);

        const vectors = elements
          .filter(
            (el) =>
              el.type === 'stroke' ||
              el.type === 'line' ||
              el.type === 'arrow' ||
              el.type === 'curve' ||
              el.type === 'shape'
          )
          .sort((a, b) => a.zIndex - b.zIndex);

        for (const el of vectors) {
          if (el.type === 'stroke') drawStrokeElement(ctx, el);
          else if (el.type === 'line' || el.type === 'arrow') drawLineElement(ctx, el);
          else if (el.type === 'curve') drawCurveElement(ctx, el);
          else if (el.type === 'shape') drawShapeElement(ctx, el);
        }

        // Draw active in-progress element
        const mode = interactionRef.current;
        if (mode.type === 'draw-stroke') {
          drawStrokeElement(ctx, mode.draft);
        } else if (mode.type === 'draw-line') {
          drawLineElement(ctx, mode.draft);
        } else if (mode.type === 'draw-shape') {
          drawShapeElement(ctx, mode.draft);
        }

        // Active multi-point curve preview
        if (activeCurvePoints.length > 0) {
          const previewPoints = cursorWorld
            ? [...activeCurvePoints, cursorWorld]
            : activeCurvePoints;
          drawCurveElement(ctx, {
            id: 'draft-curve',
            type: 'curve',
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            rotation: 0,
            zIndex: 999,
            locked: false,
            opacity: 0.9,
            points: previewPoints,
            smooth: curveSmooth,
            strokeColor,
            strokeWidth,
            lineStyle,
          });
          // Vertex dots
          ctx.fillStyle = '#0284c7';
          for (const pt of activeCurvePoints) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4 / camera.zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }
    }
  }, [
    stageSize,
    camera,
    elements,
    activeBoard.settings.gridType,
    activeBoard.settings.gridSize,
    activeCurvePoints,
    cursorWorld,
    curveSmooth,
    strokeColor,
    strokeWidth,
    lineStyle,
    renderTick,
  ]);

  // Pointer helpers
  const getStageRelativePos = useCallback((clientX: number, clientY: number): Point => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const applySnap = (pt: Point): Point => {
    const { snapToGrid, gridSize } = activeBoard.settings;
    if (!snapToGrid) return pt;
    return {
      ...pt,
      x: snapValue(pt.x, gridSize, true),
      y: snapValue(pt.y, gridSize, true),
    };
  };

  // Erase at world point
  const performEraseAt = useCallback(
    (worldPt: Point): boolean => {
      const eraseRadius = Math.max(12, strokeWidth * 1.4) / camera.zoom;
      let changed = false;

      if (eraserMode === 'object') {
        const sortedTopDown = [...elements].sort((a, b) => b.zIndex - a.zIndex);
        const hit = sortedTopDown.find(
          (el) => !el.locked && hitTestElement(el, worldPt, eraseRadius)
        );
        if (hit) {
          changed = true;
          updateActiveBoard((b) => ({
            ...b,
            elements: b.elements.filter((el) => el.id !== hit.id),
          }));
        }
      } else {
        // Area eraser: split strokes along eraser circle, remove non-stroke vectors if touched
        const nextList: BoardElement[] = [];
        for (const el of elements) {
          if (el.locked) {
            nextList.push(el);
            continue;
          }
          if (el.type === 'stroke') {
            const parts = eraseStrokeSegment(el, worldPt, eraseRadius, () =>
              createId('stroke')
            );
            if (parts.length !== 1 || parts[0] !== el) {
              changed = true;
            }
            nextList.push(...parts);
          } else if (
            (el.type === 'line' ||
              el.type === 'arrow' ||
              el.type === 'curve' ||
              el.type === 'shape') &&
            hitTestElement(el, worldPt, eraseRadius)
          ) {
            changed = true;
          } else {
            nextList.push(el);
          }
        }
        if (changed) {
          updateActiveBoard((b) => ({ ...b, elements: nextList }));
        }
      }

      return changed;
    },
    [camera.zoom, elements, eraserMode, strokeWidth, updateActiveBoard]
  );

  // Stage pointer down
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    const rel = getStageRelativePos(e.clientX, e.clientY);
    const worldPt = screenToWorld(rel.x, rel.y, camera);
    const snappedPt = applySnap(worldPt);

    // Stylus mode palm rejection: touch pans the board instead of drawing
    const isTouchPan = inputMode === 'stylus' && e.pointerType === 'touch';

    // Pan with Hand tool, Spacebar, Middle mouse, or Touch in Stylus mode
    if (activeTool === 'hand' || spacePressed || e.button === 1 || isTouchPan) {
      e.currentTarget.setPointerCapture(e.pointerId);
      interactionRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origCamX: camera.x,
        origCamY: camera.y,
      };
      return;
    }

    // Finish text editing if clicking canvas
    if (editingTextId) {
      setEditingTextId(null);
    }

    // Curve tool: click to place vertices
    if (activeTool === 'curve') {
      setActiveCurvePoints((prev) => [...prev, snappedPt]);
      setCursorWorld(snappedPt);
      return;
    }

    // Text tool: click to create text block directly on board
    if (activeTool === 'text') {
      const isChalk = activeBoard.settings.gridType === 'chalkboard';
      const newText: TextElement = {
        id: createId('text'),
        type: 'text',
        x: Math.round(snappedPt.x),
        y: Math.round(snappedPt.y),
        width: 240,
        height: 84,
        rotation: 0,
        zIndex: nextZIndex(),
        locked: false,
        opacity: 1,
        text: '',
        fontSize: 20,
        fontFamily: 'sans',
        color: isChalk ? '#f8fafc' : strokeColor,
        bold: false,
        italic: false,
        backgroundColor: 'transparent',
      };
      commitElements((prev) => [...prev, newText]);
      setSelectedIds([newText.id]);
      setEditingTextId(newText.id);
      setActiveTool('select');
      return;
    }

    // Select tool on canvas (hit test vector/image elements or start marquee)
    if (activeTool === 'select') {
      const sortedTopDown = [...elements].sort((a, b) => b.zIndex - a.zIndex);
      const hit = sortedTopDown.find((el) =>
        hitTestElement(el, worldPt, 8 / camera.zoom)
      );
      if (hit) {
        const nextSelection = e.shiftKey
          ? selectedIds.includes(hit.id)
            ? selectedIds.filter((id) => id !== hit.id)
            : [...selectedIds, hit.id]
          : selectedIds.includes(hit.id)
            ? selectedIds
            : [hit.id];
        setSelectedIds(nextSelection);
        const origElements = new Map<string, BoardElement>();
        elements.forEach((el) => {
          if (nextSelection.includes(el.id)) origElements.set(el.id, el);
        });
        e.currentTarget.setPointerCapture(e.pointerId);
        interactionRef.current = {
          type: 'move',
          startWorld: worldPt,
          origElements,
          moved: false,
          clickedId: hit.id,
          shiftKey: e.shiftKey,
        };
      } else {
        setSelectedIds([]);
        e.currentTarget.setPointerCapture(e.pointerId);
        interactionRef.current = {
          type: 'marquee',
          startWorld: worldPt,
          currentWorld: worldPt,
        };
        setMarqueeBox({ x: worldPt.x, y: worldPt.y, width: 0, height: 0 });
      }
      return;
    }

    // Eraser
    if (activeTool === 'eraser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), elements]);
      setFuture([]);
      const erased = performEraseAt(worldPt);
      interactionRef.current = { type: 'erase', erasedAny: erased };
      return;
    }

    // Pen or Marker
    if (activeTool === 'pen' || activeTool === 'marker') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const firstPt: Point = {
        x: worldPt.x,
        y: worldPt.y,
        pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
      };
      const draft: StrokeElement = {
        id: createId('stroke'),
        type: 'stroke',
        tool: activeTool,
        x: firstPt.x,
        y: firstPt.y,
        width: strokeWidth,
        height: strokeWidth,
        rotation: 0,
        zIndex: nextZIndex(),
        locked: false,
        opacity: 1,
        points: [firstPt],
        strokeColor,
        strokeWidth: activeTool === 'marker' ? Math.max(12, strokeWidth) : strokeWidth,
        lineStyle,
      };
      interactionRef.current = { type: 'draw-stroke', draft };
      draftRenderTickRef.current++;
      setRenderTick(draftRenderTickRef.current);
      return;
    }

    // Line or Arrow
    if (activeTool === 'line' || activeTool === 'arrow') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const draft: LineElement = {
        id: createId(activeTool),
        type: activeTool,
        x: snappedPt.x,
        y: snappedPt.y,
        width: 4,
        height: 4,
        rotation: 0,
        zIndex: nextZIndex(),
        locked: false,
        opacity: 1,
        start: snappedPt,
        end: snappedPt,
        strokeColor,
        strokeWidth,
        lineStyle,
      };
      interactionRef.current = { type: 'draw-line', draft };
      setRenderTick((t) => t + 1);
      return;
    }

    // Geometric Shapes
    if (activeTool === 'shape') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const draft: ShapeElement = {
        id: createId('shape'),
        type: 'shape',
        shapeKind: activeShape,
        x: snappedPt.x,
        y: snappedPt.y,
        width: 2,
        height: 2,
        rotation: 0,
        zIndex: nextZIndex(),
        locked: false,
        opacity: 1,
        strokeColor,
        strokeWidth,
        lineStyle,
        fillColor,
        fillOpacity,
        sides: activeShape === 'polygon' ? 6 : undefined,
      };
      interactionRef.current = { type: 'draw-shape', draft, origin: snappedPt };
      setRenderTick((t) => t + 1);
    }
  };

  // Stage pointer move
  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rel = getStageRelativePos(e.clientX, e.clientY);
    const worldPt = screenToWorld(rel.x, rel.y, camera);
    const snappedPt = applySnap(worldPt);

    if (activeTool === 'curve' && activeCurvePoints.length > 0) {
      setCursorWorld(snappedPt);
    }

    const mode = interactionRef.current;
    if (mode.type === 'none') return;

    if (mode.type === 'pan') {
      setCamera((c) => ({
        ...c,
        x: mode.origCamX + (e.clientX - mode.startX),
        y: mode.origCamY + (e.clientY - mode.startY),
      }));
      return;
    }

    if (mode.type === 'draw-stroke') {
      const pts = mode.draft.points;
      const last = pts[pts.length - 1];
      if (Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 1.5 / camera.zoom) {
        pts.push({
          x: worldPt.x,
          y: worldPt.y,
          pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
        });
        setRenderTick((t) => t + 1);
      }
      return;
    }

    if (mode.type === 'draw-line') {
      const endPt = e.shiftKey ? snapAngle(mode.draft.start, snappedPt, 15) : snappedPt;
      mode.draft.end = endPt;
      setRenderTick((t) => t + 1);
      return;
    }

    if (mode.type === 'draw-shape') {
      let dx = snappedPt.x - mode.origin.x;
      let dy = snappedPt.y - mode.origin.y;
      if (e.shiftKey || mode.draft.shapeKind === 'square') {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * side;
        dy = Math.sign(dy || 1) * side;
      }
      mode.draft.x = dx < 0 ? mode.origin.x + dx : mode.origin.x;
      mode.draft.y = dy < 0 ? mode.origin.y + dy : mode.origin.y;
      mode.draft.width = Math.max(4, Math.abs(dx));
      mode.draft.height = Math.max(4, Math.abs(dy));
      setRenderTick((t) => t + 1);
      return;
    }

    if (mode.type === 'erase') {
      if (performEraseAt(worldPt)) {
        mode.erasedAny = true;
      }
      return;
    }

    if (mode.type === 'marquee') {
      mode.currentWorld = worldPt;
      const box: BoundingBox = {
        x: Math.min(mode.startWorld.x, worldPt.x),
        y: Math.min(mode.startWorld.y, worldPt.y),
        width: Math.abs(worldPt.x - mode.startWorld.x),
        height: Math.abs(worldPt.y - mode.startWorld.y),
      };
      setMarqueeBox(box);
      return;
    }

    if (mode.type === 'move') {
      const rawDx = worldPt.x - mode.startWorld.x;
      const rawDy = worldPt.y - mode.startWorld.y;
      const dx = activeBoard.settings.snapToGrid
        ? snapValue(rawDx, activeBoard.settings.gridSize, true)
        : rawDx;
      const dy = activeBoard.settings.snapToGrid
        ? snapValue(rawDy, activeBoard.settings.gridSize, true)
        : rawDy;
      if (mode.moved || Math.hypot(rawDx, rawDy) > 2.5) {
        if (!mode.moved) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), elements]);
          setFuture([]);
          mode.moved = true;
        }
        updateActiveBoard((b) => ({
          ...b,
          elements: b.elements.map((el) => {
            const orig = mode.origElements.get(el.id);
            if (!orig || orig.locked) return el;
            return translateElement(orig, dx, dy);
          }),
        }));
      }
      return;
    }

    if (mode.type === 'resize') {
      const dx = worldPt.x - mode.startWorld.x;
      const dy = worldPt.y - mode.startWorld.y;
      const ob = mode.origSelectionBox;
      let nx = ob.x;
      let ny = ob.y;
      let nw = ob.width;
      let nh = ob.height;

      if (mode.dir.includes('e')) nw = Math.max(24, ob.width + dx);
      if (mode.dir.includes('s')) nh = Math.max(24, ob.height + dy);
      if (mode.dir.includes('w')) {
        const nextW = Math.max(24, ob.width - dx);
        nx = ob.x + (ob.width - nextW);
        nw = nextW;
      }
      if (mode.dir.includes('n')) {
        const nextH = Math.max(24, ob.height - dy);
        ny = ob.y + (ob.height - nextH);
        nh = nextH;
      }

      const scaleX = ob.width > 1 ? nw / ob.width : 1;
      const scaleY = ob.height > 1 ? nh / ob.height : 1;

      updateActiveBoard((b) => ({
        ...b,
        elements: b.elements.map((el) => {
          const orig = mode.origElements.get(el.id);
          if (!orig || orig.locked) return el;
          const bOrig = getElementBounds(orig);
          const childBox: BoundingBox = {
            x: nx + (bOrig.x - ob.x) * scaleX,
            y: ny + (bOrig.y - ob.y) * scaleY,
            width: Math.max(24, bOrig.width * scaleX),
            height: Math.max(24, bOrig.height * scaleY),
          };
          return resizeElementToBox(orig, childBox);
        }),
      }));
      return;
    }

    if (mode.type === 'rotate') {
      const curAngle =
        (Math.atan2(worldPt.y - mode.center.y, worldPt.x - mode.center.x) * 180) /
        Math.PI;
      let nextRot = mode.origRotation + (curAngle - mode.startAngle);
      if (e.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
      updateActiveBoard((b) => ({
        ...b,
        elements: b.elements.map((el) =>
          el.id === mode.elementId && !el.locked
            ? { ...el, rotation: Math.round(nextRot) }
            : el
        ),
      }));
    }
  };

  // Stage pointer up
  const handleStagePointerUp = () => {
    const mode = interactionRef.current;
    interactionRef.current = { type: 'none' };

    if (mode.type === 'move') {
      if (!mode.moved && !mode.shiftKey && mode.clickedId) {
        setSelectedIds((prev) => (prev.length > 1 ? [mode.clickedId!] : prev));
      }
      return;
    }

    if (mode.type === 'draw-stroke') {
      const bounds = computePointsBounds(
        mode.draft.points,
        Math.max(4, mode.draft.strokeWidth / 2)
      );
      const finalized: StrokeElement = { ...mode.draft, ...bounds };
      commitElements((prev) => [...prev, finalized]);
      return;
    }

    if (mode.type === 'draw-line') {
      const dist = Math.hypot(
        mode.draft.end.x - mode.draft.start.x,
        mode.draft.end.y - mode.draft.start.y
      );
      if (dist > 3) {
        const bounds = computePointsBounds(
          [mode.draft.start, mode.draft.end],
          Math.max(6, mode.draft.strokeWidth)
        );
        commitElements((prev) => [...prev, { ...mode.draft, ...bounds }]);
      }
      setRenderTick((t) => t + 1);
      return;
    }

    if (mode.type === 'draw-shape') {
      if (mode.draft.width > 6 || mode.draft.height > 6) {
        commitElements((prev) => [...prev, mode.draft]);
      }
      setRenderTick((t) => t + 1);
      return;
    }

    if (mode.type === 'marquee') {
      const box: BoundingBox = {
        x: Math.min(mode.startWorld.x, mode.currentWorld.x),
        y: Math.min(mode.startWorld.y, mode.currentWorld.y),
        width: Math.abs(mode.currentWorld.x - mode.startWorld.x),
        height: Math.abs(mode.currentWorld.y - mode.startWorld.y),
      };
      if (box.width > 4 || box.height > 4) {
        const hitIds = elements
          .filter((el) => boxIntersects(box, getElementBounds(el)))
          .map((el) => el.id);
        setSelectedIds(hitIds);
      }
      setMarqueeBox(null);
      return;
    }
  };

  // Wheel zoom towards mouse cursor (or trackpad pan)
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rel = getStageRelativePos(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setCamera((c) => zoomAtPoint(c, c.zoom * factor, rel.x, rel.y));
  };

  // Widget layer callbacks for move/resize/rotate (memoized so ink drawing skips widget re-renders)
  const handleSelectElement = useCallback((id: string, additive: boolean) => {
    setSelectedIds((prev) =>
      additive
        ? prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [...prev, id]
        : [id]
    );
  }, []);

  const handleUpdateElement = useCallback(
    (updated: BoardElement) => {
      updateActiveBoard((b) => ({
        ...b,
        elements: b.elements.map((el) => (el.id === updated.id ? updated : el)),
      }));
    },
    [updateActiveBoard]
  );

  const handleFinishTextEdit = useCallback(() => setEditingTextId(null), []);
  const handleStartTextEdit = useCallback((id: string) => setEditingTextId(id), []);
  const handleEditFormula = useCallback((el: FormulaElement) => {
    setFormulaModal({
      open: true,
      mode: el.sourceTool,
      editingElement: el,
      insertPos: null,
    });
  }, []);

  const handleStartMoveFromWidget = useCallback(
    (e: React.PointerEvent, id: string) => {
      const rel = getStageRelativePos(e.clientX, e.clientY);
      const worldPt = screenToWorld(rel.x, rel.y, camera);
      const nextSel = e.shiftKey
        ? selectedIds.includes(id)
          ? selectedIds.filter((s) => s !== id)
          : [...selectedIds, id]
        : selectedIds.includes(id)
          ? selectedIds
          : [id];
      setSelectedIds(nextSel);
      const origElements = new Map<string, BoardElement>();
      elements.forEach((el) => {
        if (nextSel.includes(el.id)) origElements.set(el.id, el);
      });
      // Do not call setPointerCapture here so native dblclick reaches formula & text widgets cleanly
      interactionRef.current = {
        type: 'move',
        startWorld: worldPt,
        origElements,
        moved: false,
        clickedId: id,
        shiftKey: e.shiftKey,
      };
    },
    [camera, elements, getStageRelativePos, selectedIds]
  );

  const handleStartResize = useCallback(
    (e: React.PointerEvent, dir: ResizeHandleDir) => {
      const selected = elements.filter((el) => selectedIds.includes(el.id));
      const selBox = mergeBounds(selected.map(getElementBounds));
      if (!selBox) return;
      const rel = getStageRelativePos(e.clientX, e.clientY);
      const worldPt = screenToWorld(rel.x, rel.y, camera);
      const origElements = new Map<string, BoardElement>();
      selected.forEach((el) => origElements.set(el.id, el));
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), elements]);
      setFuture([]);
      stageRef.current?.setPointerCapture(e.pointerId);
      interactionRef.current = {
        type: 'resize',
        dir,
        startWorld: worldPt,
        origSelectionBox: selBox,
        origElements,
      };
    },
    [camera, elements, getStageRelativePos, selectedIds]
  );

  const handleStartRotate = useCallback(
    (e: React.PointerEvent) => {
      if (selectedIds.length !== 1) return;
      const target = elements.find((el) => el.id === selectedIds[0]);
      if (!target || target.locked) return;
      const box = getElementBounds(target);
      const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const rel = getStageRelativePos(e.clientX, e.clientY);
      const worldPt = screenToWorld(rel.x, rel.y, camera);
      const startAngle =
        (Math.atan2(worldPt.y - center.y, worldPt.x - center.x) * 180) / Math.PI;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), elements]);
      setFuture([]);
      stageRef.current?.setPointerCapture(e.pointerId);
      interactionRef.current = {
        type: 'rotate',
        center,
        startAngle,
        origRotation: target.rotation,
        elementId: target.id,
      };
    },
    [camera, elements, getStageRelativePos, selectedIds]
  );

  // Board management handlers
  const handleCreateBoard = () => {
    const fresh = createNewBoard(`Доска ${boards.length + 1}`);
    setBoards((prev) => [fresh, ...prev]);
    setActiveBoardId(fresh.id);
    setPast([]);
    setFuture([]);
    setSelectedIds([]);
    void saveBoard(fresh);
  };

  const handleDuplicateBoard = (id: string) => {
    const src = boards.find((b) => b.id === id);
    if (!src) return;
    const copy: BoardDocument = {
      ...src,
      id: createId('board'),
      title: `${src.title} (копия)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setBoards((prev) => [copy, ...prev]);
    setActiveBoardId(copy.id);
    void saveBoard(copy);
  };

  const handleDeleteBoard = (id: string) => {
    if (boards.length <= 1) return;
    const remaining = boards.filter((b) => b.id !== id);
    setBoards(remaining);
    if (activeBoardId === id) {
      setActiveBoardId(remaining[0].id);
      setPast([]);
      setFuture([]);
      setSelectedIds([]);
    }
    void deleteBoardFromDB(id);
  };

  // Grid switcher with smart chalkboard ink adjustment
  const handleChangeGridType = (grid: GridBackground) => {
    updateActiveBoard((b) => ({
      ...b,
      settings: { ...b.settings, gridType: grid },
    }));
    if (grid === 'chalkboard' && strokeColor === '#111827') {
      setStrokeColor('#f8fafc');
    } else if (grid !== 'chalkboard' && strokeColor === '#f8fafc') {
      setStrokeColor('#111827');
    }
  };

  // Export / Import handlers
  const handleExportJson = () => {
    const json = serializeBoardToJson(activeBoard);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBoard.title.replace(/[^\wа-яА-ЯёЁ\s-]/g, '').trim() || 'doska'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Проект сохранён в файл JSON');
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const { board, error } = parseBoardFromJson(text);
      if (error || !board) {
        showToast(error ?? 'Ошибка импорта файла');
        return;
      }
      setBoards((prev) => [board, ...prev]);
      setActiveBoardId(board.id);
      setPast([]);
      setFuture([]);
      setSelectedIds([]);
      void saveBoard(board);
      showToast(`Доска «${board.title}» загружена`);
    };
    reader.readAsText(file);
  };

  // Cursor style based on active tool
  const stageCursorClass = useMemo(() => {
    if (spacePressed || activeTool === 'hand') return 'cursor-grab active:cursor-grabbing';
    if (activeTool === 'select') return 'cursor-default';
    if (activeTool === 'text') return 'cursor-text';
    if (activeTool === 'eraser') return 'cursor-cell';
    return 'cursor-crosshair';
  }, [activeTool, spacePressed]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#f8fafd]">
      {/* Row 1: Dark Top Utility Header */}
      <TopHeader
        boardTitle={activeBoard.title}
        onChangeTitle={(title) => updateActiveBoard((b) => ({ ...b, title }))}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onCenterView={handleCenterView}
        gridType={activeBoard.settings.gridType}
        onChangeGridType={handleChangeGridType}
        onOpenBoardsDrawer={() => setBoardsDrawerOpen(true)}
        onToggleSearch={() => setSearchOpen((v) => !v)}
        searchOpen={searchOpen}
        onToggleNotesPanel={() => setNotesOpen((v) => !v)}
        notesOpen={notesOpen}
        notesCount={activeBoard.messages.length}
        onExportPng={async () => {
          showToast('Экспорт PNG...');
          await exportBoardAsPng(activeBoard);
        }}
        onExportPdf={async () => {
          showToast('Экспорт PDF...');
          await exportBoardAsPdf(activeBoard);
        }}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHotkeys={() => setHotkeysOpen(true)}
        uiTheme={activeBoard.settings.uiTheme}
      />

      {/* Row 2: Dark Tools & Properties Toolbar */}
      <ToolsToolbar
        activeTool={activeTool}
        onSelectTool={(t) => {
          if (activeTool === 'curve' && activeCurvePoints.length >= 2) {
            commitActiveCurve();
          }
          setActiveTool(t);
          if (t !== 'select') setSelectedIds([]);
        }}
        activeShape={activeShape}
        onSelectShape={setActiveShape}
        eraserMode={eraserMode}
        onChangeEraserMode={setEraserMode}
        curveSmooth={curveSmooth}
        onChangeCurveSmooth={setCurveSmooth}
        rulerVisible={ruler.visible}
        onToggleRuler={() => setRuler((r) => ({ ...r, visible: !r.visible }))}
        protractorVisible={protractor.visible}
        onToggleProtractor={() =>
          setProtractor((p) => ({ ...p, visible: !p.visible }))
        }
        onOpenFormulaModal={() =>
          setFormulaModal({
            open: true,
            mode: 'formula',
            editingElement: null,
            insertPos: null,
          })
        }
        onOpenLatexModal={() =>
          setFormulaModal({
            open: true,
            mode: 'latex',
            editingElement: null,
            insertPos: null,
          })
        }
        onAddGraphWidget={handleAddGraphWidget}
        onTriggerImageUpload={() => imageInputRef.current?.click()}
        onOpenVideoModal={() => setVideoModalOpen(true)}
        onTriggerFileOrPdfUpload={() => fileInputRef.current?.click()}
        penPresets={penPresets}
        activePresetId={activePresetId}
        onSelectPreset={(preset) => {
          setActivePresetId(preset.id);
          setActiveTool(preset.tool);
          setStrokeColor(preset.color);
          setStrokeWidth(preset.width);
          setLineStyle(preset.lineStyle);
        }}
        onUpdatePreset={(updated) => {
          setPenPresets((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          if (activePresetId === updated.id) {
            setStrokeColor(updated.color);
            setStrokeWidth(updated.width);
            setLineStyle(updated.lineStyle);
          }
        }}
        strokeColor={strokeColor}
        onChangeStrokeColor={(c) => {
          setStrokeColor(c);
          setActivePresetId(null);
        }}
        strokeWidth={strokeWidth}
        onChangeStrokeWidth={(w) => {
          setStrokeWidth(w);
          setActivePresetId(null);
        }}
        lineStyle={lineStyle}
        onChangeLineStyle={setLineStyle}
        fillColor={fillColor}
        onChangeFillColor={setFillColor}
        fillOpacity={fillOpacity}
        onChangeFillOpacity={setFillOpacity}
        uiTheme={activeBoard.settings.uiTheme}
      />

      {/* Hidden file inputs for Image and PDF/Files */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) insertImageFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf,*/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileOrPdf(f);
          e.target.value = '';
        }}
      />

      {/* Infinite Canvas Stage */}
      <main
        ref={stageRef}
        data-testid="whiteboard-stage"
        data-element-count={elements.length}
        data-active-tool={activeTool}
        data-zoom={Math.round(camera.zoom * 100)}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onDoubleClick={() => {
          if (activeTool === 'curve' && activeCurvePoints.length >= 2) {
            commitActiveCurve();
          }
        }}
        onWheel={handleStageWheel}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverCanvas(true);
        }}
        onDragLeave={() => setDragOverCanvas(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverCanvas(false);
          const file = e.dataTransfer.files?.[0];
          if (!file) return;
          const rel = getStageRelativePos(e.clientX, e.clientY);
          const worldDrop = screenToWorld(rel.x, rel.y, camera);
          void handleFileOrPdf(file, worldDrop);
        }}
        className={`relative flex-1 touch-none overflow-hidden ${stageCursorClass}`}
      >
        {/* Layer 1: Background Grid + Images / PDF pages Canvas */}
        <canvas
          ref={baseCanvasRef}
          data-testid="base-canvas"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />

        {/* Layer 2 & 4: Interactive DOM Widgets + Selection Handles */}
        <BoardWidgetsLayer
          elements={elements}
          camera={camera}
          activeTool={activeTool}
          selectedIds={selectedIds}
          editingTextId={editingTextId}
          highlightedId={highlightedId}
          marqueeBox={marqueeBox}
          onSelectElement={handleSelectElement}
          onStartMoveSelected={handleStartMoveFromWidget}
          onStartResize={handleStartResize}
          onStartRotate={handleStartRotate}
          onUpdateElement={handleUpdateElement}
          onFinishTextEdit={handleFinishTextEdit}
          onStartTextEdit={handleStartTextEdit}
          onEditFormula={handleEditFormula}
          onSplitFormula={handleSplitFormula}
          onSplitGraph={handleSplitGraph}
          onDeleteSelected={handleDeleteSelected}
          onDuplicateSelected={handleDuplicateSelected}
          onBringToFront={handleBringToFront}
          onSendToBack={handleSendToBack}
          onToggleLockSelected={handleToggleLockSelected}
        />

        {/* Layer 3: Vector Ink & Shapes Canvas (sits cleanly over PDF pages & widgets so drawing works anywhere!) */}
        <canvas
          ref={inkCanvasRef}
          data-testid="ink-canvas"
          className="pointer-events-none absolute inset-0 z-25 h-full w-full"
        />

        {/* Drag & Drop File Overlay */}
        {dragOverCanvas && (
          <div className="pointer-events-none absolute inset-4 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-sky-500 bg-sky-500/12 backdrop-blur-[1px]">
            <div className="rounded-xl bg-[#1e2128] px-5 py-3 text-sm font-semibold text-white shadow-xl">
              Отпустите файл, изображение или PDF, чтобы разместить на доске
            </div>
          </div>
        )}

        {/* Active Curve tool contextual hint */}
        {activeTool === 'curve' && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-30 flex items-center gap-2 rounded-lg border border-white/15 bg-[#1e2128]/90 px-3 py-1.5 text-xs text-slate-200 shadow-lg">
            <span>
              Кликайте по холсту для добавления точек ({activeCurvePoints.length}) · Двойной клик или Enter — завершить
            </span>
          </div>
        )}

        {/* Toast notification */}
        {toastMessage && (
          <div
            role="status"
            className="pointer-events-none fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-white/15 bg-[#1e2128]/95 px-4 py-2 text-xs font-medium text-white shadow-xl"
          >
            {toastMessage}
          </div>
        )}
      </main>

      {/* Interactive Ruler & Protractor */}
      <GeometryOverlays
        ruler={ruler}
        protractor={protractor}
        onChangeRuler={setRuler}
        onChangeProtractor={setProtractor}
      />

      {/* Bottom-Right Floating Zoom Capsule & Minimap */}
      <BottomZoomBar
        camera={camera}
        viewportWidth={stageSize.width}
        viewportHeight={stageSize.height}
        elements={elements}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => {
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen?.();
          } else {
            void document.exitFullscreen?.();
          }
        }}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        inputMode={inputMode}
        onToggleInputMode={() =>
          setInputMode((m) => (m === 'mouse' ? 'stylus' : 'mouse'))
        }
        showMinimap={showMinimap}
        onToggleMinimap={() => setShowMinimap((v) => !v)}
        onPanToWorld={handlePanToWorld}
        shiftLeft={notesOpen}
      />

      {/* Modals & Side Panels */}
      <FormulaModal
        open={formulaModal.open}
        mode={formulaModal.mode}
        initialLatex={formulaModal.editingElement?.latex ?? ''}
        initialFontSize={formulaModal.editingElement?.fontSize ?? 24}
        initialColor={
          formulaModal.editingElement?.color ??
          (activeBoard.settings.gridType === 'chalkboard' ? '#ffffff' : '#111827')
        }
        initialBg={formulaModal.editingElement?.backgroundColor ?? 'transparent'}
        isEditing={Boolean(formulaModal.editingElement)}
        onClose={() =>
          setFormulaModal({
            open: false,
            mode: 'formula',
            editingElement: null,
            insertPos: null,
          })
        }
        onSwitchMode={(m) => setFormulaModal((prev) => ({ ...prev, mode: m }))}
        onSubmit={handleSubmitFormula}
        onSubmitSplit={handleSubmitSplitFormula}
      />

      <VideoInsertModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        onInsertEmbed={({ embedUrl, originalUrl, provider, title }) => {
          const w = 480;
          const h = 304;
          const pos = findSmartInsertPosition(w, h);
          const videoEl: VideoElement = {
            id: createId('video'),
            type: 'video',
            x: pos.x,
            y: pos.y,
            width: w,
            height: h,
            rotation: 0,
            zIndex: nextZIndex(),
            locked: false,
            opacity: 1,
            sourceType: 'embed',
            provider,
            url: embedUrl,
            originalUrl,
            title,
          };
          commitElements((prev) => [...prev, videoEl]);
          setSelectedIds([videoEl.id]);
          setActiveTool('select');
          showToast(`Видео «${title}» добавлено на доску`);
        }}
        onInsertLocal={({ dataUrl, title }) => {
          const w = 480;
          const h = 304;
          const pos = findSmartInsertPosition(w, h);
          const videoEl: VideoElement = {
            id: createId('video'),
            type: 'video',
            x: pos.x,
            y: pos.y,
            width: w,
            height: h,
            rotation: 0,
            zIndex: nextZIndex(),
            locked: false,
            opacity: 1,
            sourceType: 'local',
            url: dataUrl,
            title,
          };
          commitElements((prev) => [...prev, videoEl]);
          setSelectedIds([videoEl.id]);
          setActiveTool('select');
          showToast(`Видеофайл «${title}» добавлен на доску`);
        }}
      />

      <PdfImportModal
        pdfHandle={pdfHandle}
        importing={pdfImporting}
        onClose={() => setPdfHandle(null)}
        onInsertPages={handleInsertPdfPages}
      />

      <BoardsDrawer
        open={boardsDrawerOpen}
        boards={boards}
        activeBoardId={activeBoard.id}
        onClose={() => setBoardsDrawerOpen(false)}
        onSelectBoard={(id) => {
          setActiveBoardId(id);
          setPast([]);
          setFuture([]);
          setSelectedIds([]);
          setEditingTextId(null);
        }}
        onCreateBoard={handleCreateBoard}
        onDuplicateBoard={handleDuplicateBoard}
        onDeleteBoard={handleDeleteBoard}
      />

      <NotesChatPanel
        open={notesOpen}
        notes={activeBoard.notes}
        messages={activeBoard.messages}
        onClose={() => setNotesOpen(false)}
        onChangeNotes={(notes) => updateActiveBoard((b) => ({ ...b, notes }))}
        onSendMessage={(author: LessonMessage['author'], text: string) => {
          const msg: LessonMessage = {
            id: createId('msg'),
            author,
            text,
            createdAt: Date.now(),
          };
          updateActiveBoard((b) => ({ ...b, messages: [...b.messages, msg] }));
        }}
        onDeleteMessage={(id) => {
          updateActiveBoard((b) => ({
            ...b,
            messages: b.messages.filter((m) => m.id !== id),
          }));
        }}
      />

      <SearchPopover
        open={searchOpen}
        elements={elements}
        onClose={() => setSearchOpen(false)}
        onFocusElement={(el) => {
          const box = getElementBounds(el);
          handlePanToWorld(box.x + box.width / 2, box.y + box.height / 2);
          setSelectedIds([el.id]);
          setActiveTool('select');
          setHighlightedId(el.id);
          setTimeout(() => setHighlightedId(null), 1800);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        settings={activeBoard.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={(nextSettings) => {
          handleChangeGridType(nextSettings.gridType);
          updateActiveBoard((b) => ({ ...b, settings: nextSettings }));
        }}
        onClearBoard={() => {
          commitElements([]);
          setSelectedIds([]);
          setEditingTextId(null);
          showToast('Доска очищена');
        }}
      />

      <HotkeysModal open={hotkeysOpen} onClose={() => setHotkeysOpen(false)} />
    </div>
  );
}
