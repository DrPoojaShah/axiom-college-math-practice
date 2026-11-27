/**
 * Converts plain-text math notation typed by a student into clean LaTeX
 * for real-time KaTeX preview below the free-response input box.
 */
export function plainMathToLatex(raw: string): string {
  const input = raw.trim();
  if (!input) return '';

  let s = input;

  // Normalize unicode symbols to clean LaTeX
  s = s
    .replace(/π/g, '\\pi ')
    .replace(/∞/g, '\\infty ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/×/g, '\\cdot ')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');

  // Text keywords -> LaTeX
  s = s
    .replace(/\binfinity\b/gi, '\\infty ')
    .replace(/\binf\b/gi, '\\infty ')
    .replace(/\bpi\b/gi, '\\pi ')
    .replace(/\btheta\b/gi, '\\theta ')
    .replace(/\balpha\b/gi, '\\alpha ')
    .replace(/\bbeta\b/gi, '\\beta ')
    .replace(/\bgamma\b/gi, '\\gamma ')
    .replace(/\blambda\b/gi, '\\lambda ')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(/!=/g, '\\ne ')
    .replace(/\bU\b/g, '\\cup ');

  // Convert sqrt(...) recursively for balanced parens
  s = replaceFunctionCall(s, 'sqrt', (inner) => `\\sqrt{${inner}}`);
  // Convert unicode √(...) or √x
  s = s.replace(/√\(([^()]+)\)/g, '\\sqrt{$1}');
  s = s.replace(/√([a-zA-Z0-9]+)/g, '\\sqrt{$1}');

  // Common trig / log functions
  s = s.replace(
    /\b(arcsin|arccos|arctan|sin|cos|tan|csc|sec|cot|ln|log|exp|lim|det)\b/g,
    '\\$1'
  );

  // Convert parenthesized fractions (a)/(b) -> \frac{a}{b}
  s = replaceParenFractions(s);

  // Convert simple token fractions like 3/4, pi/4, sqrt(3)/2, \pi / 2
  s = s.replace(
    /(\\(?:sqrt\{[^{}]+\}|pi|infty)|[a-zA-Z0-9]+(?:\^[a-zA-Z0-9]+)?)\s*\/\s*(\\(?:sqrt\{[^{}]+\}|pi)|[a-zA-Z0-9]+(?:\^[a-zA-Z0-9]+)?)/g,
    '\\frac{$1}{$2}'
  );

  // Convert ^(expr) -> ^{expr}
  s = replaceCaretParens(s);

  // Convert * -> \cdot
  s = s.replace(/\*/g, '\\cdot ');

  return s;
}

function replaceFunctionCall(
  str: string,
  fnName: string,
  formatter: (inner: string) => string
): string {
  let result = str;
  const regex = new RegExp(`\\b${fnName}\\(`, 'gi');
  let match: RegExpExecArray | null;
  let guard = 0;

  while ((match = regex.exec(result)) !== null && guard < 20) {
    guard++;
    const startIdx = match.index;
    const openParenIdx = startIdx + fnName.length;
    let depth = 1;
    let i = openParenIdx + 1;
    while (i < result.length && depth > 0) {
      if (result[i] === '(') depth++;
      else if (result[i] === ')') depth--;
      i++;
    }
    if (depth === 0) {
      const inner = result.slice(openParenIdx + 1, i - 1);
      const formatted = formatter(inner);
      result = result.slice(0, startIdx) + formatted + result.slice(i);
      regex.lastIndex = 0;
    } else {
      break;
    }
  }
  return result;
}

function replaceParenFractions(str: string): string {
  let s = str;
  let guard = 0;
  while (guard < 15) {
    guard++;
    const slashMatch = /\)\s*\/\s*\(/.exec(s);
    if (!slashMatch) break;

    const closeLeftIdx = slashMatch.index;
    const openRightIdx = slashMatch.index + slashMatch[0].length - 1;

    // Find matching '(' for closeLeftIdx
    let depth = 1;
    let leftStart = closeLeftIdx - 1;
    while (leftStart >= 0 && depth > 0) {
      if (s[leftStart] === ')') depth++;
      else if (s[leftStart] === '(') depth--;
      if (depth > 0) leftStart--;
    }
    if (depth !== 0) break;

    // Find matching ')' for openRightIdx
    depth = 1;
    let rightEnd = openRightIdx + 1;
    while (rightEnd < s.length && depth > 0) {
      if (s[rightEnd] === '(') depth++;
      else if (s[rightEnd] === ')') depth--;
      rightEnd++;
    }
    if (depth !== 0) break;

    const numerator = s.slice(leftStart + 1, closeLeftIdx);
    const denominator = s.slice(openRightIdx + 1, rightEnd - 1);
    const replacement = `\\frac{${numerator}}{${denominator}}`;
    s = s.slice(0, leftStart) + replacement + s.slice(rightEnd);
  }
  return s;
}

function replaceCaretParens(str: string): string {
  let s = str;
  let guard = 0;
  while (guard < 15) {
    guard++;
    const idx = s.indexOf('^(');
    if (idx === -1) break;
    let depth = 1;
    let i = idx + 2;
    while (i < s.length && depth > 0) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') depth--;
      i++;
    }
    if (depth === 0) {
      const inner = s.slice(idx + 2, i - 1);
      s = s.slice(0, idx) + `^{${inner}}` + s.slice(i);
    } else {
      break;
    }
  }
  return s;
}
