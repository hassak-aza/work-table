import type { BoardDocument, PenPreset } from '../types/board';

const DB_NAME = 'urokdoska_indexeddb_v1';
const DB_VERSION = 1;
const BOARDS_STORE = 'boards';
const META_STORE = 'meta';

export const DEFAULT_PEN_PRESETS: PenPreset[] = [
  { id: 'preset-black', name: 'Чёрная ручка', tool: 'pen', color: '#111827', width: 3, lineStyle: 'solid' },
  { id: 'preset-blue', name: 'Синяя ручка', tool: 'pen', color: '#1d4ed8', width: 3, lineStyle: 'solid' },
  { id: 'preset-red', name: 'Красная ручка', tool: 'pen', color: '#dc2626', width: 3, lineStyle: 'solid' },
  { id: 'preset-green', name: 'Зелёная ручка', tool: 'pen', color: '#15803d', width: 3, lineStyle: 'solid' },
  { id: 'preset-marker', name: 'Жёлтый маркер', tool: 'marker', color: '#facc15', width: 18, lineStyle: 'solid' },
];

export function createId(prefix = 'el'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createNewBoard(title = 'Доска без названия'): BoardDocument {
  const now = Date.now();
  return {
    id: createId('board'),
    title,
    createdAt: now,
    updatedAt: now,
    elements: [],
    messages: [],
    notes: '',
    settings: {
      gridType: 'grid',
      snapToGrid: false,
      gridSize: 28,
      uiTheme: 'dark-bar',
    },
    camera: { x: 0, y: 0, zoom: 1 },
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступен'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BOARDS_STORE)) {
        db.createObjectStore(BOARDS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllBoards(): Promise<BoardDocument[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readonly');
      const store = tx.objectStore(BOARDS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as BoardDocument[]) || [];
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveBoard(board: BoardDocument): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readwrite');
      tx.objectStore(BOARDS_STORE).put(board);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Silent fallback if browser blocks storage in private mode
  }
}

export async function deleteBoardFromDB(boardId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOARDS_STORE, 'readwrite');
      tx.objectStore(BOARDS_STORE).delete(boardId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadMeta<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveMeta<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function formatFileSizeRu(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export function serializeBoardToJson(board: BoardDocument): string {
  return JSON.stringify(
    {
      format: 'urokdoska-project',
      version: 1,
      exportedAt: Date.now(),
      board,
    },
    null,
    2
  );
}

export function parseBoardFromJson(raw: string): { board: BoardDocument | null; error: string | null } {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.board ?? parsed;
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      !Array.isArray(candidate.elements)
    ) {
      return { board: null, error: 'Файл не является корректным проектом доски.' };
    }
    const now = Date.now();
    const restored: BoardDocument = {
      id: createId('board'),
      title: typeof candidate.title === 'string' && candidate.title.trim() ? candidate.title : 'Импортированная доска',
      createdAt: now,
      updatedAt: now,
      elements: candidate.elements,
      messages: Array.isArray(candidate.messages) ? candidate.messages : [],
      notes: typeof candidate.notes === 'string' ? candidate.notes : '',
      settings: {
        gridType: candidate.settings?.gridType ?? 'grid',
        snapToGrid: Boolean(candidate.settings?.snapToGrid),
        gridSize: Number(candidate.settings?.gridSize) || 28,
        uiTheme: candidate.settings?.uiTheme ?? 'dark-bar',
      },
      camera: {
        x: Number(candidate.camera?.x) || 0,
        y: Number(candidate.camera?.y) || 0,
        zoom: Number(candidate.camera?.zoom) || 1,
      },
    };
    return { board: restored, error: null };
  } catch {
    return { board: null, error: 'Не удалось прочитать JSON-файл проекта.' };
  }
}
