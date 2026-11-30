/**
 * Ultra-fast O(n) linear parsers for splitting LaTeX equations and mathematical
 * function expressions into independent sub-expressions with zero regex backtracking.
 */

function stripOuterEnvironment(latex: string): { inner: string; wasEnv: boolean } {
  const trimmed = latex.trim();
  const match = trimmed.match(
    /^\\begin\{(aligned|align\*?|cases|gather\*?|gathered|split|eqnarray\*?)\}([\s\S]*)\\end\{\1\}$/
  );
  if (match) {
    return { inner: match[2].trim(), wasEnv: true };
  }
  return { inner: trimmed, wasEnv: false };
}

/**
 * Splits a string at top-level (depth 0 outside {}, (), [], \begin...\end) occurrences
 * of any delimiter token in `delimiters`.
 */
function splitTopLevelByDelimiters(
  input: string,
  delimiters: string[]
): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let envDepth = 0;
  let start = 0;
  const len = input.length;

  let i = 0;
  while (i < len) {
    const ch = input[i];

    // Handle escaped characters and \begin / \end environment nesting
    if (ch === '\\') {
      if (input.startsWith('\\begin{', i)) {
        envDepth++;
        i += 7;
        continue;
      }
      if (input.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
    }

    if (ch === '{') {
      braceDepth++;
      i++;
      continue;
    }
    if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      i++;
      continue;
    }
    if (ch === '(') {
      parenDepth++;
      i++;
      continue;
    }
    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      i++;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      i++;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      i++;
      continue;
    }

    if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0 && envDepth === 0) {
      let matchedDelim: string | null = null;
      for (const d of delimiters) {
        if (input.startsWith(d, i)) {
          // Avoid matching prefix of a longer LaTeX command (e.g. \to inside \top)
          if (d.startsWith('\\') && /[a-zA-Z]$/.test(d)) {
            const nextCh = input[i + d.length];
            if (nextCh && /[a-zA-Z]/.test(nextCh)) continue;
          }
          matchedDelim = d;
          break;
        }
      }
      if (matchedDelim) {
        const piece = input.slice(start, i).trim();
        if (piece) parts.push(piece);
        i += matchedDelim.length;
        start = i;
        continue;
      }
    }

    i++;
  }

  const tail = input.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Splits a single-line expression into top-level additive terms (+ / -),
 * keeping each term's sign cleanly (e.g. "x^2 - 4x + 3" -> ["x^2", "-4x", "3"]).
 */
export function splitTopLevelAdditiveTerms(
  input: string,
  keepLeadingPlus = false
): string[] {
  const s = input.trim();
  if (!s) return [];

  const terms: string[] = [];
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let envDepth = 0;
  let start = 0;
  const len = s.length;

  let i = 0;
  while (i < len) {
    const ch = s[i];
    if (ch === '\\') {
      if (s.startsWith('\\begin{', i)) {
        envDepth++;
        i += 7;
        continue;
      }
      if (s.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
      // Skip LaTeX command name so \pm doesn't confuse anything
      let j = i + 1;
      while (j < len && /[a-zA-Z]/.test(s[j])) j++;
      i = Math.max(i + 2, j);
      continue;
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (
      braceDepth === 0 &&
      parenDepth === 0 &&
      bracketDepth === 0 &&
      envDepth === 0 &&
      (ch === '+' || ch === '-') &&
      i > start
    ) {
      // Ensure this +/- is binary, not unary after an operator like * / ^ =
      let k = i - 1;
      while (k >= start && s[k] === ' ') k--;
      const prevCh = k >= start ? s[k] : '';
      if (prevCh && !'*/^=<>:;,('.includes(prevCh)) {
        const piece = s.slice(start, i).trim().replace(/^-\s+/, '-');
        if (piece) terms.push(piece);
        start = ch === '+' && !keepLeadingPlus ? i + 1 : i;
      }
    }

    i++;
  }

  const tail = s.slice(start).trim().replace(/^-\s+/, '-');
  if (tail) terms.push(tail);
  return terms.length >= 2 ? terms : [s];
}

function cleanAlignedPart(part: string): string {
  // Remove alignment tabs '&' used inside aligned/cases/eqnarray
  return part
    .replace(/(?<!\\)&/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Splits a LaTeX formula / equation block into separate independent LaTeX expressions.
 * Priority:
 *  1. Multi-line blocks (\begin{aligned/cases/gather...}, explicit \\, or multiple non-empty lines)
 *  2. Semicolon-separated expressions (;)
 *  3. Logical implication / equivalence chains (\Rightarrow, \Leftrightarrow, \implies, \iff)
 *  4. Equation sides separated by top-level '=' (e.g. a + b = c -> ["a + b", "c"])
 *  5. Top-level additive terms (+ / -)
 */
export function splitLatexExpressions(rawLatex: string): string[] {
  const trimmed = rawLatex.trim();
  if (!trimmed) return [];

  const { inner, wasEnv } = stripOuterEnvironment(trimmed);

  // 1a. Split by LaTeX newline \\
  const byDoubleSlash = splitTopLevelByDelimiters(inner, ['\\\\'])
    .map(cleanAlignedPart)
    .filter(Boolean);
  if (byDoubleSlash.length >= 2) return byDoubleSlash;

  // 1b. Split by plain line breaks if not inside a single environment
  if (!wasEnv && inner.includes('\n')) {
    const byNewline = splitTopLevelByDelimiters(inner, ['\n'])
      .map(cleanAlignedPart)
      .filter(Boolean);
    if (byNewline.length >= 2) return byNewline;
  }

  // 2. Split by top-level semicolon ';'
  const bySemi = splitTopLevelByDelimiters(inner, [';'])
    .map(cleanAlignedPart)
    .filter(Boolean);
  if (bySemi.length >= 2) return bySemi;

  // 3. Split by logical arrows
  const byLogic = splitTopLevelByDelimiters(inner, [
    '\\Leftrightarrow',
    '\\Rightarrow',
    '\\implies',
    '\\iff',
  ])
    .map(cleanAlignedPart)
    .filter(Boolean);
  if (byLogic.length >= 2) return byLogic;

  // 4. Split by top-level '=' (e.g., (a+b)^2 = a^2 + 2ab + b^2 or x + 2 = 5)
  const byEquals = splitTopLevelByDelimiters(inner, ['='])
    .map(cleanAlignedPart)
    .filter(Boolean);
  if (byEquals.length >= 2) return byEquals;

  // 5. Split single expression into additive terms (e.g., x^2 - 4x + 3)
  const byTerms = splitTopLevelAdditiveTerms(inner, false);
  if (byTerms.length >= 2) return byTerms;

  return [trimmed];
}

/**
 * Splits a function/equation string inside the Function Graph Plotter into separate plottable expressions:
 *  1. Semicolon-separated list: "x^2; sin(x); 2*x + 1" -> ["x^2", "sin(x)", "2*x + 1"]
 *  2. Equation "LHS = RHS" (ignoring leading "y =" or "f(x) ="): "x^2 - 4 = 2*x - 1" -> ["x^2 - 4", "2*x - 1"]
 *  3. Top-level additive terms: "x^2 - 4*x + 3" -> ["x^2", "-4*x", "3"]
 */
export function splitMathFunctionExpression(rawExpr: string): string[] {
  const trimmed = rawExpr.trim();
  if (!trimmed) return [];

  // Strip optional "y =" or "f(x) =" prefix first so we don't split "y" as a function!
  const cleaned = trimmed.replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '').trim();
  if (!cleaned) return [];

  // 1. Semicolons
  const bySemi = splitTopLevelByDelimiters(cleaned, [';'])
    .map((s) => s.replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '').trim())
    .filter(Boolean);
  if (bySemi.length >= 2) return bySemi;

  // 2. Equation (LHS = RHS) -> graphical method of solving equations!
  const byEq = splitTopLevelByDelimiters(cleaned, ['=']).filter(Boolean);
  if (byEq.length >= 2) return byEq;

  // 3. Additive terms (x^2 - 4*x + 3 -> x^2, -4*x, 3)
  const byTerms = splitTopLevelAdditiveTerms(cleaned, false);
  if (byTerms.length >= 2) return byTerms;

  return [cleaned];
}
