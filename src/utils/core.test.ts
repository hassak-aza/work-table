import test from 'node:test';
import assert from 'node:assert/strict';
import {
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
  snapAngle,
  eraseStrokeSegment,
  hitTestElement,
} from './geometry';
import { cleanLatexInput, translateKatexError } from './latexUtils';
import { compileMathExpression, evaluateExpression } from './mathEval';
import { parseVideoEmbedUrl } from './videoUtils';
import { formatFileSizeRu, parseBoardFromJson, serializeBoardToJson, createNewBoard } from './storage';
import { matchCtrlShortcut, matchSingleKeyShortcut } from './shortcuts';
import { splitLatexExpressions, splitMathFunctionExpression } from './splitExpressions';
import type { StrokeElement } from '../types/board';

test('world <-> screen coordinates roundtrip accurately under pan and zoom', () => {
  const cam = { x: 240, y: -120, zoom: 1.75 };
  const world = screenToWorld(590, 230, cam);
  const back = worldToScreen(world.x, world.y, cam);
  assert.ok(Math.abs(back.x - 590) < 1e-6);
  assert.ok(Math.abs(back.y - 230) < 1e-6);
});

test('zoomAtPoint preserves world point under cursor', () => {
  const cam = { x: 100, y: 50, zoom: 1.0 };
  const anchorX = 420;
  const anchorY = 310;
  const worldBefore = screenToWorld(anchorX, anchorY, cam);
  const nextCam = zoomAtPoint(cam, 2.0, anchorX, anchorY);
  const worldAfter = screenToWorld(anchorX, anchorY, nextCam);
  assert.ok(Math.abs(worldBefore.x - worldAfter.x) < 1e-6);
  assert.ok(Math.abs(worldBefore.y - worldAfter.y) < 1e-6);
});

test('snapAngle snaps near-diagonal lines to 45 degrees', () => {
  const snapped = snapAngle({ x: 0, y: 0 }, { x: 100, y: 94 }, 15);
  const angleDeg = (Math.atan2(snapped.y, snapped.x) * 180) / Math.PI;
  assert.ok(Math.abs(angleDeg - 45) < 1e-6);
});

test('eraseStrokeSegment splits a stroke into two segments', () => {
  const stroke: StrokeElement = {
    id: 's1',
    type: 'stroke',
    tool: 'pen',
    x: 0,
    y: 0,
    width: 100,
    height: 10,
    rotation: 0,
    zIndex: 10,
    locked: false,
    opacity: 1,
    strokeColor: '#000',
    strokeWidth: 3,
    lineStyle: 'solid',
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 50, y: 0 },
      { x: 80, y: 0 },
      { x: 100, y: 0 },
    ],
  };
  let seq = 2;
  const parts = eraseStrokeSegment(stroke, { x: 50, y: 0 }, 12, () => `s${seq++}`);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].points.length, 2);
  assert.equal(parts[1].points.length, 2);
  assert.equal(hitTestElement(parts[0], { x: 10, y: 0 }), true);
  assert.equal(hitTestElement(parts[0], { x: 90, y: 0 }), false);
});

test('cleanLatexInput strips $, $$, \\(...\\), \\[...\\], and fenced blocks', () => {
  assert.equal(cleanLatexInput('$$\\frac{a}{b}$$'), '\\frac{a}{b}');
  assert.equal(cleanLatexInput('$x^2 + y^2 = r^2$'), 'x^2 + y^2 = r^2');
  assert.equal(cleanLatexInput('\\( \\alpha + \\beta \\)'), '\\alpha + \\beta');
  assert.equal(cleanLatexInput('\\[\n  \\int_0^1 x^2\\,dx\n\\]'), '\\int_0^1 x^2\\,dx');
  assert.equal(cleanLatexInput('```latex\n\\sum_{n=1}^{\\infty} \\frac{1}{n^2}\n```'), '\\sum_{n=1}^{\\infty} \\frac{1}{n^2}');
});

test('translateKatexError returns Russian messages for common typos', () => {
  const err1 = translateKatexError(new Error("KaTeX parse error: Undefined control sequence: \\frca"));
  assert.match(err1, /Неизвестная команда LaTeX.*\\frca/);
  const err2 = translateKatexError(new Error("KaTeX parse error: Expected '}', got 'EOF'"));
  assert.match(err2, /закрывающая фигурная скобка/);
});

test('mathEval safely evaluates polynomials, trig, sqrt, and implicit multiplication', () => {
  assert.equal(evaluateExpression('x^2 - 4*x + 3', 3), 0);
  assert.equal(evaluateExpression('2x + 1', 5), 11);
  assert.ok(Math.abs(evaluateExpression('sin(pi/2)', 0) - 1) < 1e-9);
  assert.equal(evaluateExpression('sqrt(x)', 16), 4);
  const bad = compileMathExpression('x + * 2');
  assert.equal(bad.fn, null);
  assert.ok(bad.error && bad.error.length > 0);
});

test('parseVideoEmbedUrl converts YouTube, Rutube, and VK links', () => {
  const yt = parseVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.error, null);
  assert.equal(yt.result?.embedUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const rt = parseVideoEmbedUrl('https://rutube.ru/video/abc123def456/');
  assert.equal(rt.error, null);
  assert.equal(rt.result?.embedUrl, 'https://rutube.ru/play/embed/abc123def456');

  const vk = parseVideoEmbedUrl('https://vk.com/video-123456_789012');
  assert.equal(vk.error, null);
  assert.equal(vk.result?.embedUrl, 'https://vk.com/video_ext.php?oid=-123456&id=789012&hd=2');

  const invalid = parseVideoEmbedUrl('https://example.com/foo');
  assert.equal(invalid.result, null);
  assert.match(invalid.error ?? '', /YouTube, Rutube и VK/);
});

test('storage JSON export/import roundtrip and Russian file sizes', () => {
  const b = createNewBoard('Алгебра 9 класс');
  const json = serializeBoardToJson(b);
  const parsed = parseBoardFromJson(json);
  assert.equal(parsed.error, null);
  assert.equal(parsed.board?.title, 'Алгебра 9 класс');
  assert.equal(formatFileSizeRu(512), '512 Б');
  assert.equal(formatFileSizeRu(2048), '2.0 КБ');
});

test('matchCtrlShortcut handles Ctrl+Z and Ctrl+Y on both English and Russian layouts', () => {
  assert.equal(
    matchCtrlShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'z', code: 'KeyZ' }),
    'undo'
  );
  assert.equal(
    matchCtrlShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'я', code: 'KeyZ' }),
    'undo'
  );
  assert.equal(
    matchCtrlShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'y', code: 'KeyY' }),
    'redo'
  );
  assert.equal(
    matchCtrlShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'н', code: 'KeyY' }),
    'redo'
  );
  assert.equal(
    matchCtrlShortcut({ ctrlKey: true, metaKey: false, shiftKey: true, key: 'Я', code: 'KeyZ' }),
    'redo'
  );
});

test('splitLatexExpressions splits systems, aligned blocks, equations, and additive terms safely', () => {
  assert.deepEqual(
    splitLatexExpressions('\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}'),
    ['x + y = 5', '2x - y = 1']
  );
  assert.deepEqual(
    splitLatexExpressions('\\begin{aligned} (a+b)^2 &= a^2 + 2ab + b^2 \\\\ &= c^2 \\end{aligned}'),
    ['(a+b)^2 = a^2 + 2ab + b^2', '= c^2']
  );
  assert.deepEqual(splitLatexExpressions('x + y = 5; x - y = 1'), ['x + y = 5', 'x - y = 1']);
  assert.deepEqual(splitLatexExpressions('a = b = c'), ['a', 'b', 'c']);
  assert.deepEqual(splitLatexExpressions('\\frac{a+b}{c} = d'), ['\\frac{a+b}{c}', 'd']);
  assert.deepEqual(splitLatexExpressions('x^2 - 4x + 3'), ['x^2', '-4x', '3']);
  assert.deepEqual(splitLatexExpressions('\\frac{a+b}{c}'), ['\\frac{a+b}{c}']);
});

test('splitMathFunctionExpression splits semicolons, equations (LHS=RHS), and additive terms', () => {
  assert.deepEqual(splitMathFunctionExpression('sin(x); cos(x); 2*x'), ['sin(x)', 'cos(x)', '2*x']);
  assert.deepEqual(splitMathFunctionExpression('x^2 - 4 = 2*x - 1'), ['x^2 - 4', '2*x - 1']);
  assert.deepEqual(splitMathFunctionExpression('y = 2*x + 1'), ['2*x', '1']);
  const terms = splitMathFunctionExpression('x^2 - 4*x + 3');
  assert.deepEqual(terms, ['x^2', '-4*x', '3']);
  // Verify split terms sum back to original function value at x = 2
  const sumAt2 = terms.reduce((acc, expr) => acc + evaluateExpression(expr, 2), 0);
  assert.equal(sumAt2, evaluateExpression('x^2 - 4*x + 3', 2));
  assert.deepEqual(splitMathFunctionExpression('sin(x + 1)'), ['sin(x + 1)']);
});

test('matchSingleKeyShortcut binds F to pen, J to formulas, and 1-5 to pen presets on EN and RU layouts', () => {
  assert.deepEqual(
    matchSingleKeyShortcut({ ctrlKey: false, metaKey: false, shiftKey: false, key: 'f', code: 'KeyF' }),
    { type: 'tool', tool: 'pen' }
  );
  assert.deepEqual(
    matchSingleKeyShortcut({ ctrlKey: false, metaKey: false, shiftKey: false, key: 'а', code: 'KeyF' }),
    { type: 'tool', tool: 'pen' }
  );
  assert.deepEqual(
    matchSingleKeyShortcut({ ctrlKey: false, metaKey: false, shiftKey: false, key: 'j', code: 'KeyJ' }),
    { type: 'formula' }
  );
  assert.deepEqual(
    matchSingleKeyShortcut({ ctrlKey: false, metaKey: false, shiftKey: false, key: 'о', code: 'KeyJ' }),
    { type: 'formula' }
  );
  for (let i = 1; i <= 5; i++) {
    assert.deepEqual(
      matchSingleKeyShortcut({ ctrlKey: false, metaKey: false, shiftKey: false, key: String(i), code: `Digit${i}` }),
      { type: 'preset', index: i - 1 }
    );
  }
  assert.equal(
    matchSingleKeyShortcut({ ctrlKey: true, metaKey: false, shiftKey: false, key: 'f', code: 'KeyF' }),
    null
  );
});



