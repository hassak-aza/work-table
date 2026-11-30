export type ShortcutAction = 'undo' | 'redo' | 'copy' | 'duplicate' | 'search' | null;

export interface ShortcutKeyEventLike {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey?: boolean;
  key: string;
  code: string;
}

/**
 * Matches Ctrl/Cmd keyboard shortcuts across both Latin (EN) and Cyrillic (RU) keyboard layouts.
 */
export function matchCtrlShortcut(e: ShortcutKeyEventLike): ShortcutAction {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod || e.altKey) return null;

  const key = (e.key || '').toLowerCase();
  const code = e.code || '';

  const isZ = code === 'KeyZ' || key === 'z' || key === 'я';
  const isY = code === 'KeyY' || key === 'y' || key === 'н';
  const isC = code === 'KeyC' || key === 'c' || key === 'с';
  const isD = code === 'KeyD' || key === 'd' || key === 'в';
  const isF = code === 'KeyF' || key === 'f' || key === 'а';

  if (isZ && !e.shiftKey) return 'undo';
  if (isY || (isZ && e.shiftKey)) return 'redo';
  if (isC) return 'copy';
  if (isD) return 'duplicate';
  if (isF) return 'search';

  return null;
}
