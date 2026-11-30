/**
 * Strips common LaTeX math mode wrappers ($...$, $$...$$, \(...\), \[...\])
 * so formulas pasted from ChatGPT, Gemini, or textbooks render immediately.
 */
export function cleanLatexInput(raw: string): string {
  let s = raw.trim();

  // Repeatedly strip outer wrappers in case of nested whitespace/delimiters
  let changed = true;
  while (changed && s.length > 0) {
    changed = false;
    if (s.startsWith('$$') && s.endsWith('$$') && s.length >= 4) {
      s = s.slice(2, -2).trim();
      changed = true;
    } else if (s.startsWith('\\[') && s.endsWith('\\]') && s.length >= 4) {
      s = s.slice(2, -2).trim();
      changed = true;
    } else if (s.startsWith('\\(') && s.endsWith('\\)') && s.length >= 4) {
      s = s.slice(2, -2).trim();
      changed = true;
    } else if (
      s.startsWith('$') &&
      s.endsWith('$') &&
      s.length >= 2 &&
      !s.startsWith('$$')
    ) {
      // Only strip single $ wrapper if there isn't an unescaped inner $ separating expressions
      const inner = s.slice(1, -1);
      if (!/(?<!\\)\$/.test(inner)) {
        s = inner.trim();
        changed = true;
      }
    }
  }

  // Strip ```latex ... ``` fenced code blocks if pasted directly
  if (s.startsWith('```') && s.endsWith('```')) {
    s = s
      .replace(/^```(?:latex|tex|math)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }

  return s;
}

/**
 * Translates KaTeX ParseError messages into clear, tutor-friendly Russian explanations.
 */
export function translateKatexError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error ?? '');

  if (/Expected 'EOF'|Unexpected end of input/i.test(msg)) {
    return 'Незакрытая фигурная скобка «{» или неполное выражение. Проверьте парность скобок.';
  }
  if (/Expected '\}'|got 'EOF'/i.test(msg)) {
    return 'Пропущена закрывающая фигурная скобка «}».';
  }
  if (/Undefined control sequence:\s*([^\s]+)/i.test(msg)) {
    const match = msg.match(/Undefined control sequence:\s*([^\s]+)/i);
    return `Неизвестная команда LaTeX: ${match?.[1] ?? ''}. Проверьте написание команды.`;
  }
  if (/Extra \}/i.test(msg)) {
    return 'Лишняя закрывающая скобка «}».';
  }
  if (/Missing \\right/i.test(msg)) {
    return 'Для команды \\left не хватает парной команды \\right.';
  }
  if (/Extra \\right/i.test(msg)) {
    return 'Лишняя команда \\right без открывающей \\left.';
  }
  if (/Double superscript/i.test(msg)) {
    return 'Двойной верхний индекс (степень). Используйте фигурные скобки, например: x^{a^b}.';
  }
  if (/Double subscript/i.test(msg)) {
    return 'Двойной нижний индекс. Используйте фигурные скобки, например: a_{i_1}.';
  }
  if (/No such environment:\s*([^\s]+)/i.test(msg)) {
    const match = msg.match(/No such environment:\s*([^\s]+)/i);
    return `Неизвестное окружение «${match?.[1] ?? ''}». Поддерживаются: aligned, cases, pmatrix, bmatrix, vmatrix.`;
  }
  if (/Mismatched \\begin/i.test(msg) || /Expected \\end/i.test(msg)) {
    return 'Несоответствие блоков \\begin{...} и \\end{...}. Проверьте названия окружений.';
  }
  if (/Can't use function/i.test(msg)) {
    return 'Недопустимое расположение математического символа или команды.';
  }

  return 'Ошибка синтаксиса LaTeX. Проверьте скобки, аргументы дробей и названия команд.';
}

export interface FormulaButtonItem {
  label: string;
  previewLatex: string;
  insert: string;
  cursorOffset?: number;
  title: string;
}

export interface FormulaCategory {
  id: string;
  name: string;
  items: FormulaButtonItem[];
}

export const FORMULA_CATEGORIES: FormulaCategory[] = [
  {
    id: 'basic',
    name: 'Дроби и корни',
    items: [
      { label: 'Дробь', previewLatex: '\\frac{a}{b}', insert: '\\frac{}{}', cursorOffset: 6, title: 'Обыкновенная дробь' },
      { label: 'Корень', previewLatex: '\\sqrt{x}', insert: '\\sqrt{}', cursorOffset: 6, title: 'Квадратный корень' },
      { label: 'Корень n-й', previewLatex: '\\sqrt[n]{x}', insert: '\\sqrt[]{}', cursorOffset: 6, title: 'Корень n-й степени' },
      { label: 'Степень', previewLatex: 'x^{n}', insert: '^{}', cursorOffset: 2, title: 'Верхний индекс / степень' },
      { label: 'Индекс', previewLatex: 'x_{i}', insert: '_{}', cursorOffset: 2, title: 'Нижний индекс' },
      { label: 'Индекс+степень', previewLatex: 'x_{i}^{n}', insert: '_{}^{}', cursorOffset: 2, title: 'Нижний и верхний индекс' },
      { label: 'Вектор', previewLatex: '\\vec{a}', insert: '\\vec{}', cursorOffset: 5, title: 'Вектор' },
      { label: 'Модуль', previewLatex: '|x|', insert: '\\left| \\right|', cursorOffset: 7, title: 'Модуль числа' },
      { label: 'Скобки', previewLatex: '\\left(x\\right)', insert: '\\left(  \\right)', cursorOffset: 7, title: 'Автоматические скобки' },
      { label: 'Квадрат. ур.', previewLatex: '\\frac{-b \\pm \\sqrt{D}}{2a}', insert: 'x_{1,2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', title: 'Корни квадратного уравнения' },
    ],
  },
  {
    id: 'calculus',
    name: 'Анализ и суммы',
    items: [
      { label: 'Интеграл', previewLatex: '\\int f(x)\\,dx', insert: '\\int ', title: 'Неопределённый интеграл' },
      { label: 'Опр. интеграл', previewLatex: '\\int_{a}^{b}', insert: '\\int_{}^{} ', cursorOffset: 6, title: 'Определённый интеграл' },
      { label: 'Сумма', previewLatex: '\\sum_{i=1}^{n}', insert: '\\sum_{i=1}^{n} ', title: 'Знак суммы' },
      { label: 'Произведение', previewLatex: '\\prod_{i=1}^{n}', insert: '\\prod_{i=1}^{n} ', title: 'Знак произведения' },
      { label: 'Предел', previewLatex: '\\lim_{x \\to \\infty}', insert: '\\lim_{x \\to \\infty} ', title: 'Предел функции' },
      { label: 'Производная', previewLatex: '\\frac{dy}{dx}', insert: '\\frac{d}{dx}', title: 'Производная' },
      { label: 'Частная', previewLatex: '\\frac{\\partial f}{\\partial x}', insert: '\\frac{\\partial }{\\partial x}', cursorOffset: 15, title: 'Частная производная' },
      { label: 'Логарифм', previewLatex: '\\log_{a} b', insert: '\\log_{} ', cursorOffset: 6, title: 'Логарифм по основанию' },
      { label: 'sin / cos', previewLatex: '\\sin(x)', insert: '\\sin()', cursorOffset: 5, title: 'Синус' },
      { label: 'Бесконечность', previewLatex: '\\infty', insert: '\\infty', title: 'Бесконечность' },
    ],
  },
  {
    id: 'relations',
    name: 'Знаки и логика',
    items: [
      { label: '±', previewLatex: '\\pm', insert: '\\pm ', title: 'Плюс-минус' },
      { label: '≠', previewLatex: '\\neq', insert: '\\neq ', title: 'Не равно' },
      { label: '≈', previewLatex: '\\approx', insert: '\\approx ', title: 'Приблизительно равно' },
      { label: '≤', previewLatex: '\\le', insert: '\\le ', title: 'Меньше или равно' },
      { label: '≥', previewLatex: '\\ge', insert: '\\ge ', title: 'Больше или равно' },
      { label: '×', previewLatex: '\\cdot', insert: '\\cdot ', title: 'Умножение точкой' },
      { label: '⇒', previewLatex: '\\Rightarrow', insert: '\\Rightarrow ', title: 'Следует' },
      { label: '⇔', previewLatex: '\\Leftrightarrow', insert: '\\Leftrightarrow ', title: 'Равносильно' },
      { label: '∈', previewLatex: '\\in', insert: '\\in ', title: 'Принадлежит' },
      { label: '∀ / ∃', previewLatex: '\\forall', insert: '\\forall ', title: 'Для любого' },
      { label: '∪', previewLatex: '\\cup', insert: '\\cup ', title: 'Объединение множеств' },
      { label: '∩', previewLatex: '\\cap', insert: '\\cap ', title: 'Пересечение множеств' },
      { label: '∠', previewLatex: '\\angle', insert: '\\angle ', title: 'Угол' },
      { label: '°', previewLatex: '90^{\\circ}', insert: '^{\\circ}', title: 'Градусы' },
      { label: '⊥', previewLatex: '\\perp', insert: '\\perp ', title: 'Перпендикулярно' },
      { label: '∥', previewLatex: '\\parallel', insert: '\\parallel ', title: 'Параллельно' },
    ],
  },
  {
    id: 'greek',
    name: 'Греческие',
    items: [
      { label: 'α', previewLatex: '\\alpha', insert: '\\alpha', title: 'Альфа' },
      { label: 'β', previewLatex: '\\beta', insert: '\\beta', title: 'Бета' },
      { label: 'γ', previewLatex: '\\gamma', insert: '\\gamma', title: 'Гамма' },
      { label: 'δ', previewLatex: '\\delta', insert: '\\delta', title: 'Дельта' },
      { label: 'Δ', previewLatex: '\\Delta', insert: '\\Delta', title: 'Дельта заглавная' },
      { label: 'ε', previewLatex: '\\varepsilon', insert: '\\varepsilon', title: 'Эпсилон' },
      { label: 'θ', previewLatex: '\\theta', insert: '\\theta', title: 'Тета' },
      { label: 'λ', previewLatex: '\\lambda', insert: '\\lambda', title: 'Лямбда' },
      { label: 'μ', previewLatex: '\\mu', insert: '\\mu', title: 'Мю' },
      { label: 'π', previewLatex: '\\pi', insert: '\\pi', title: 'Пи' },
      { label: 'ρ', previewLatex: '\\rho', insert: '\\rho', title: 'Ро' },
      { label: 'σ', previewLatex: '\\sigma', insert: '\\sigma', title: 'Сигма' },
      { label: 'φ', previewLatex: '\\varphi', insert: '\\varphi', title: 'Фи' },
      { label: 'ω', previewLatex: '\\omega', insert: '\\omega', title: 'Омега' },
      { label: 'Ω', previewLatex: '\\Omega', insert: '\\Omega', title: 'Омега заглавная' },
    ],
  },
  {
    id: 'matrices',
    name: 'Системы и матрицы',
    items: [
      {
        label: 'Система (2)',
        previewLatex: '\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}',
        insert: '\\begin{cases}\n  x + y = 5 \\\\\n  x - y = 1\n\\end{cases}',
        title: 'Система из двух уравнений',
      },
      {
        label: 'Матрица 2×2',
        previewLatex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
        insert: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}',
        title: 'Матрица 2 на 2',
      },
      {
        label: 'Матрица 3×3',
        previewLatex: '\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}',
        insert: '\\begin{bmatrix}\n  1 & 0 & 0 \\\\\n  0 & 1 & 0 \\\\\n  0 & 0 & 1\n\\end{bmatrix}',
        title: 'Квадратная матрица 3 на 3',
      },
      {
        label: 'Определитель',
        previewLatex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
        insert: '\\begin{vmatrix}\n  a & b \\\\\n  c & d\n\\end{vmatrix}',
        title: 'Определитель матрицы',
      },
      {
        label: 'Выравнивание',
        previewLatex: '\\begin{aligned} a &= b + c \\\\ &= d \\end{aligned}',
        insert: '\\begin{aligned}\n  a &= b + c \\\\\n  &= d\n\\end{aligned}',
        title: 'Многострочное уравнение с выравниванием',
      },
    ],
  },
];
