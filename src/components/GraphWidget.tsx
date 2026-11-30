import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Settings2,
  Split,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphElement, GraphFunction } from '../types/board';
import { compileMathExpression } from '../utils/mathEval';
import { splitMathFunctionExpression } from '../utils/splitExpressions';
import { createId } from '../utils/storage';

interface GraphWidgetProps {
  element: GraphElement;
  interactive: boolean;
  onUpdate: (updated: GraphElement) => void;
}

const PLOT_COLORS = ['#2563eb', '#dc2626', '#059669', '#9333ea', '#ea580c', '#0891b2'];

export const GraphWidget: React.FC<GraphWidgetProps> = React.memo(({
  element,
  interactive,
  onUpdate,
}) => {
  const [showEditor, setShowEditor] = useState(true);
  const { width, height, xMin, xMax, yMin, yMax, functions, showGrid } = element;

  const plotW = Math.max(180, width);
  const editorH = showEditor ? Math.min(180, 56 + functions.length * 34) : 0;
  const headerH = 34;
  const plotH = Math.max(140, height - headerH - editorH);

  const compiled = useMemo(() => {
    return functions.map((f) => {
      const splitParts = splitMathFunctionExpression(f.expression);
      const { fn, error } = compileMathExpression(f.expression);
      return { ...f, fn, error, splitParts };
    });
  }, [functions]);

  const toSvgX = (wx: number) => ((wx - xMin) / (xMax - xMin)) * plotW;
  const toSvgY = (wy: number) => ((yMax - wy) / (yMax - yMin)) * plotH;

  const gridTicks = useMemo(() => {
    const calcStep = (span: number) => {
      const raw = span / 8;
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-6))));
      const norm = raw / mag;
      if (norm < 1.5) return mag;
      if (norm < 3.5) return 2 * mag;
      if (norm < 7.5) return 5 * mag;
      return 10 * mag;
    };
    const sx = calcStep(xMax - xMin);
    const sy = calcStep(yMax - yMin);

    const xs: number[] = [];
    for (let x = Math.ceil(xMin / sx) * sx; x <= xMax + 1e-9; x += sx) {
      xs.push(Number(x.toFixed(4)));
    }
    const ys: number[] = [];
    for (let y = Math.ceil(yMin / sy) * sy; y <= yMax + 1e-9; y += sy) {
      ys.push(Number(y.toFixed(4)));
    }
    return { xs, ys };
  }, [xMin, xMax, yMin, yMax]);

  const paths = useMemo(() => {
    const samples = Math.min(480, Math.max(200, Math.round(plotW * 1.1)));
    return compiled.map((item) => {
      if (!item.visible || !item.fn) return { id: item.id, color: item.color, d: '' };
      const segments: string[] = [];
      let current = '';
      let prevPy = 0;

      for (let i = 0; i <= samples; i++) {
        const wx = xMin + (i / samples) * (xMax - xMin);
        const wy = item.fn(wx);
        if (!Number.isFinite(wy) || Math.abs(wy) > (yMax - yMin) * 20) {
          if (current) {
            segments.push(current);
            current = '';
          }
          continue;
        }
        const px = toSvgX(wx);
        const py = toSvgY(wy);
        if (current && Math.abs(py - prevPy) > plotH * 1.3) {
          segments.push(current);
          current = '';
        }
        if (!current) {
          current = `M ${px.toFixed(2)} ${py.toFixed(2)}`;
        } else {
          current += ` L ${px.toFixed(2)} ${py.toFixed(2)}`;
        }
        prevPy = py;
      }
      if (current) segments.push(current);
      return { id: item.id, color: item.color, d: segments.join(' ') };
    });
  }, [compiled, xMin, xMax, yMin, yMax, plotW, plotH]);

  const zoomAxes = (factor: number) => {
    const cx = (xMin + xMax) / 2;
    const cy = (yMin + yMax) / 2;
    const halfX = Math.max(0.5, ((xMax - xMin) / 2) * factor);
    const halfY = Math.max(0.5, ((yMax - yMin) / 2) * factor);
    onUpdate({
      ...element,
      xMin: Number((cx - halfX).toFixed(2)),
      xMax: Number((cx + halfX).toFixed(2)),
      yMin: Number((cy - halfY).toFixed(2)),
      yMax: Number((cy + halfY).toFixed(2)),
    });
  };

  const resetAxes = () => {
    onUpdate({ ...element, xMin: -6, xMax: 6, yMin: -4, yMax: 4 });
  };

  const updateFn = (id: string, patch: Partial<GraphFunction>) => {
    onUpdate({
      ...element,
      functions: functions.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const addFn = () => {
    const nextColor = PLOT_COLORS[functions.length % PLOT_COLORS.length];
    onUpdate({
      ...element,
      height: Math.max(element.height, 390 + functions.length * 24),
      functions: [
        ...functions,
        { id: createId('fn'), expression: 'cos(x)', color: nextColor, visible: true },
      ],
    });
  };

  const removeFn = (id: string) => {
    if (functions.length <= 1) return;
    onUpdate({
      ...element,
      functions: functions.filter((f) => f.id !== id),
    });
  };

  const zeroX = toSvgX(0);
  const zeroY = toSvgY(0);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md">
      {/* Header */}
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-2.5">
        <span className="text-xs font-semibold text-slate-700">
          График функций
        </span>
        <div
          className="flex items-center gap-1"
          onPointerDown={(e) => {
            if (interactive) e.stopPropagation();
          }}
        >
          <button
            type="button"
            onClick={() => zoomAxes(0.75)}
            title="Приблизить оси"
            aria-label="Приблизить график"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomAxes(1.35)}
            title="Отдалить оси"
            aria-label="Отдалить график"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetAxes}
            title="Сбросить масштаб осей"
            aria-label="Сбросить масштаб графика"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            title={showEditor ? 'Свернуть панель функций' : 'Настроить функции'}
            aria-label="Настроить функции графика"
            className={`flex h-6 w-6 items-center justify-center rounded ${
              showEditor ? 'bg-sky-100 text-sky-700' : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* SVG Plot Area */}
      <div className="relative flex-1 overflow-hidden bg-white">
        <svg width={plotW} height={plotH} className="block h-full w-full">
          {/* Grid */}
          {showGrid && (
            <g stroke="#e2e8f0" strokeWidth="1">
              {gridTicks.xs.map((gx) => {
                const px = toSvgX(gx);
                return <line key={`gx-${gx}`} x1={px} y1={0} x2={px} y2={plotH} />;
              })}
              {gridTicks.ys.map((gy) => {
                const py = toSvgY(gy);
                return <line key={`gy-${gy}`} x1={0} y1={py} x2={plotW} y2={py} />;
              })}
            </g>
          )}

          {/* X Axis */}
          {zeroY >= 0 && zeroY <= plotH && (
            <g>
              <line x1={0} y1={zeroY} x2={plotW} y2={zeroY} stroke="#334155" strokeWidth="1.6" />
              <polygon
                points={`${plotW},${zeroY} ${plotW - 8},${zeroY - 4} ${plotW - 8},${zeroY + 4}`}
                fill="#334155"
              />
              <text
                x={plotW - 14}
                y={Math.min(plotH - 6, zeroY + 15)}
                fontSize="11"
                fontWeight="700"
                fontStyle="italic"
                fill="#334155"
              >
                x
              </text>
            </g>
          )}

          {/* Y Axis */}
          {zeroX >= 0 && zeroX <= plotW && (
            <g>
              <line x1={zeroX} y1={0} x2={zeroX} y2={plotH} stroke="#334155" strokeWidth="1.6" />
              <polygon
                points={`${zeroX},0 ${zeroX - 4},8 ${zeroX + 4},8`}
                fill="#334155"
              />
              <text
                x={Math.min(plotW - 14, zeroX + 9)}
                y={13}
                fontSize="11"
                fontWeight="700"
                fontStyle="italic"
                fill="#334155"
              >
                y
              </text>
            </g>
          )}

          {/* Tick Labels */}
          <g fontSize="9.5" fontFamily="JetBrains Mono, monospace" fill="#64748b">
            {gridTicks.xs.map((gx) => {
              if (Math.abs(gx) < 1e-6) return null;
              const px = toSvgX(gx);
              const ly = Math.max(12, Math.min(plotH - 4, zeroY + 12));
              return (
                <text key={`tx-${gx}`} x={px} y={ly} textAnchor="middle">
                  {gx}
                </text>
              );
            })}
            {gridTicks.ys.map((gy) => {
              if (Math.abs(gy) < 1e-6) return null;
              const py = toSvgY(gy);
              const lx = Math.max(18, Math.min(plotW - 8, zeroX - 6));
              return (
                <text key={`ty-${gy}`} x={lx} y={py + 3} textAnchor="end">
                  {gy}
                </text>
              );
            })}
          </g>

          {/* Plotted Curves */}
          {paths.map(
            (p) =>
              p.d && (
                <path
                  key={p.id}
                  d={p.d}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )
          )}
        </svg>
      </div>

      {/* Function Editor Footer */}
      {showEditor && (
        <div
          onPointerDown={(e) => {
            if (interactive) e.stopPropagation();
          }}
          className="max-h-[185px] shrink-0 overflow-y-auto border-t border-slate-200 bg-slate-50/95 p-2"
        >
          <div className="space-y-1.5">
            {compiled.map((fnItem, idx) => (
              <div key={fnItem.id} className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    aria-label={`Цвет функции ${idx + 1}`}
                    value={fnItem.color}
                    onChange={(e) => updateFn(fnItem.id, { color: e.target.value })}
                    className="h-6 w-6 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                  />
                  <span className="font-mono text-[11px] font-semibold text-slate-500">
                    f{idx + 1}(x)=
                  </span>
                  <input
                    type="text"
                    aria-label={`Выражение функции ${idx + 1}`}
                    value={fnItem.expression}
                    onChange={(e) => updateFn(fnItem.id, { expression: e.target.value })}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        fnItem.splitParts.length >= 2 &&
                        (fnItem.expression.includes(';') || fnItem.expression.includes('='))
                      ) {
                        e.preventDefault();
                        const newRows: GraphFunction[] = fnItem.splitParts.map((part, pIdx) => ({
                          id: pIdx === 0 ? fnItem.id : createId('fn'),
                          expression: part,
                          color:
                            pIdx === 0
                              ? fnItem.color
                              : PLOT_COLORS[(functions.length + pIdx - 1) % PLOT_COLORS.length],
                          visible: true,
                        }));
                        const nextFns = functions.flatMap((f) => (f.id === fnItem.id ? newRows : [f]));
                        onUpdate({
                          ...element,
                          height: Math.max(element.height, 360 + nextFns.length * 28),
                          functions: nextFns,
                        });
                      }
                    }}
                    placeholder="x^2 - 4*x + 3 или x^2 = 2*x + 3"
                    className={`h-7 min-w-0 flex-1 rounded border bg-white px-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-500 ${
                      fnItem.error && fnItem.splitParts.length < 2
                        ? 'border-rose-400'
                        : 'border-slate-300'
                    }`}
                  />
                  {fnItem.splitParts.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newRows: GraphFunction[] = fnItem.splitParts.map((part, pIdx) => ({
                          id: pIdx === 0 ? fnItem.id : createId('fn'),
                          expression: part,
                          color:
                            pIdx === 0
                              ? fnItem.color
                              : PLOT_COLORS[(functions.length + pIdx - 1) % PLOT_COLORS.length],
                          visible: true,
                        }));
                        const nextFns = functions.flatMap((f) => (f.id === fnItem.id ? newRows : [f]));
                        onUpdate({
                          ...element,
                          height: Math.max(element.height, 360 + nextFns.length * 28),
                          functions: nextFns,
                        });
                      }}
                      title={`Разделить на ${fnItem.splitParts.length} выражений`}
                      aria-label={`Разделить функцию ${idx + 1} на выражения`}
                      className="flex h-6 w-6 items-center justify-center rounded text-sky-600 hover:bg-sky-100"
                    >
                      <Split className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateFn(fnItem.id, { visible: !fnItem.visible })}
                    title={fnItem.visible ? 'Скрыть график' : 'Показать график'}
                    aria-label={fnItem.visible ? 'Скрыть функцию' : 'Показать функцию'}
                    className="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-200"
                  >
                    {fnItem.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  {functions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeFn(fnItem.id)}
                      title="Удалить функцию"
                      aria-label="Удалить функцию"
                      className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {fnItem.error && (
                  <div className="pl-8 text-[10px] font-medium text-rose-600">
                    {fnItem.splitParts.length >= 2 &&
                    (fnItem.expression.includes('=') || fnItem.expression.includes(';'))
                      ? 'Нажмите значок разделения справа (или Enter), чтобы разделить на отдельные графики'
                      : fnItem.error}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-1.5">
            <button
              type="button"
              onClick={addFn}
              className="flex items-center gap-1 rounded bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-3 w-3" />
              <span>Добавить функцию</span>
            </button>
            <div className="flex items-center gap-1 font-mono text-[10px] text-slate-500 tabular-nums">
              <span>X:[{xMin}; {xMax}]</span>
              <span>·</span>
              <span>Y:[{yMin}; {yMax}]</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
