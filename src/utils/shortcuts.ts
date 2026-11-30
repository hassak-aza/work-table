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

export type SingleKeyShortcut =
  | { type: 'tool'; tool: 'select' | 'hand' | 'eraser' | 'pen' | 'marker' | 'line' | 'arrow' | 'curve' | 'shape' | 'text' }
  | { type: 'preset'; index: number }
  | { type: 'formula' }
  | { type: 'latex' }
  | { type: 'graph' }
  | { type: 'zoom-in' }
  | { type: 'zoom-out' }
  | null;

/**
 * Matches single-key whiteboard shortcuts across EN and RU keyboard layouts:
 *  - F (RU: А) -> Pen drawing
 *  - 1..5 -> Quick pen/marker presets (index 0..4)
 *  - J (RU: О) -> Formula editor (fx)
 */
export function matchSingleKeyShortcut(e: ShortcutKeyEventLike): SingleKeyShortcut {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;

  const key = (e.key || '').toLowerCase();
  const code = e.code || '';

  // Digits 1..5 for pen presets (no Shift so Shift+1 '!' doesn't trigger)
  if (!e.shiftKey) {
    if (code === 'Digit1' || code === 'Numpad1' || key === '1') return { type: 'preset', index: 0 };
    if (code === 'Digit2' || code === 'Numpad2' || key === '2') return { type: 'preset', index: 1 };
    if (code === 'Digit3' || code === 'Numpad3' || key === '3') return { type: 'preset', index: 2 };
    if (code === 'Digit4' || code === 'Numpad4' || key === '4') return { type: 'preset', index: 3 };
    if (code === 'Digit5' || code === 'Numpad5' || key === '5') return { type: 'preset', index: 4 };
  }

  if (code === 'KeyF' || key === 'f' || key === 'а') return { type: 'tool', tool: 'pen' };
  if (code === 'KeyJ' || key === 'j' || key === 'о') return { type: 'formula' };

  if (code === 'KeyV' || key === 'v' || key === 'м') return { type: 'tool', tool: 'select' };
  if (code === 'KeyH' || key === 'h' || key === 'р') return { type: 'tool', tool: 'hand' };
  if (code === 'KeyE' || key === 'e' || key === 'у') return { type: 'tool', tool: 'eraser' };
  if (code === 'KeyM' || key === 'm' || key === 'ь') return { type: 'tool', tool: 'marker' };
  if (code === 'KeyL' || key === 'l' || key === 'д') return { type: 'tool', tool: 'line' };
  if (code === 'KeyA' || key === 'a' || key === 'ф') return { type: 'tool', tool: 'arrow' };
  if (code === 'KeyC' || key === 'c' || key === 'с') return { type: 'tool', tool: 'curve' };
  if (code === 'KeyS' || key === 's' || key === 'ы') return { type: 'tool', tool: 'shape' };
  if (code === 'KeyT' || key === 't' || key === 'е') return { type: 'tool', tool: 'text' };
  if (code === 'KeyX' || key === 'x' || key === 'ч') return { type: 'latex' };
  if (code === 'KeyG' || key === 'g' || key === 'п') return { type: 'graph' };
  if (key === '=' || key === '+') return { type: 'zoom-in' };
  if (key === '-') return { type: 'zoom-out' };

  return null;
}

