/**
 * Safe recursive-descent mathematical expression evaluator for function plotting.
 * Supports: +, -, *, /, ^, parentheses, unary minus, implicit multiplication (2x, 3sin(x)),
 * constants (pi, e), and standard math functions.
 */

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

const FUNCTIONS: Record<string, (x: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tg: Math.tan,
  cot: (x) => 1 / Math.tan(x),
  ctg: (x) => 1 / Math.tan(x),
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  arctg: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  const s = expr.replace(/,/g, '.').replace(/\s+/g, '');
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let num = '';
      let dots = 0;
      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        if (s[i] === '.') dots++;
        if (dots > 1) throw new Error('Некорректное число');
        num += s[i++];
      }
      tokens.push({ type: 'number', value: num });
    } else if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
    } else if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
    } else if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
    } else if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
    } else if (ch === '|') {
      // Allow simple |x| via abs()
      throw new Error('Для модуля используйте abs(x)');
    } else {
      throw new Error(`Недопустимый символ «${ch}»`);
    }
  }

  // Insert implicit multiplication tokens (e.g., 2x -> 2*x, 2sin(x) -> 2*sin(x), (x+1)(x-1) -> (x+1)*(x-1))
  const expanded: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const cur = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !(prev.value in FUNCTIONS));
      const curStartsValue =
        cur.type === 'ident' || cur.type === 'lparen' || cur.type === 'number';

      if (prevIsValue && curStartsValue) {
        expanded.push({ type: 'op', value: '*' });
      }
    }
    expanded.push(cur);
  }

  return expanded;
}

export type CompiledMathFn = (x: number) => number;

export function compileMathExpression(
  rawExpression: string
): { fn: CompiledMathFn | null; error: string | null } {
  const trimmed = rawExpression.trim();
  if (!trimmed) {
    return { fn: null, error: 'Введите выражение функции' };
  }

  // Allow optional "y =" or "f(x) =" prefix
  const cleaned = trimmed.replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');

  let tokens: Token[];
  try {
    tokens = tokenize(cleaned);
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Ошибка разбора выражения',
    };
  }

  if (tokens.length === 0) {
    return { fn: null, error: 'Пустое выражение' };
  }

  // Validate syntax immediately by parsing AST once
  type Node = (x: number) => number;

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  function parseExpression(): Node {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      const l = left;
      left = op === '+' ? (x) => l(x) + right(x) : (x) => l(x) - right(x);
    }
    return left;
  }

  function parseTerm(): Node {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      const op = consume().value;
      const right = parsePower();
      const l = left;
      left = op === '*' ? (x) => l(x) * right(x) : (x) => l(x) / right(x);
    }
    return left;
  }

  function parsePower(): Node {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exp = parsePower(); // right-associative
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  }

  function parseUnary(): Node {
    if (peek()?.type === 'op' && peek()!.value === '+') {
      consume();
      return parseUnary();
    }
    if (peek()?.type === 'op' && peek()!.value === '-') {
      consume();
      const inner = parseUnary();
      return (x) => -inner(x);
    }
    return parsePrimary();
  }

  function parsePrimary(): Node {
    const tok = peek();
    if (!tok) {
      throw new Error('Неожиданный конец выражения');
    }

    if (tok.type === 'number') {
      consume();
      const val = Number(tok.value);
      return () => val;
    }

    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'x') {
        return (x) => x;
      }
      if (tok.value in CONSTANTS) {
        const c = CONSTANTS[tok.value];
        return () => c;
      }
      if (tok.value in FUNCTIONS) {
        const mathFn = FUNCTIONS[tok.value];
        if (peek()?.type === 'lparen') {
          consume();
          const arg = parseExpression();
          if (peek()?.type !== 'rparen') {
            throw new Error(`Не закрыта скобка в функции ${tok.value}(...)`);
          }
          consume();
          return (x) => mathFn(arg(x));
        }
        // Allow sin x without parentheses
        const arg = parseUnary();
        return (x) => mathFn(arg(x));
      }
      throw new Error(`Неизвестная переменная или функция «${tok.value}»`);
    }

    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpression();
      if (peek()?.type !== 'rparen') {
        throw new Error('Пропущена закрывающая скобка «)»');
      }
      consume();
      return inner;
    }

    throw new Error(`Неожиданный токен «${tok.value}»`);
  }

  try {
    const ast = parseExpression();
    if (pos < tokens.length) {
      return {
        fn: null,
        error: `Лишний символ «${tokens[pos].value}» в выражении`,
      };
    }
    return { fn: ast, error: null };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Синтаксическая ошибка',
    };
  }
}

export function evaluateExpression(expr: string, x: number): number {
  const { fn } = compileMathExpression(expr);
  if (!fn) return NaN;
  return fn(x);
}
