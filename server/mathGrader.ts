import { GoogleGenAI, Type } from '@google/genai';
import { all, create } from 'mathjs';
import type { AnswerType } from '../src/types/quiz.ts';

const math = create(all, {});

export interface GradableQuestion {
  question_latex: string;
  answer_type: AnswerType;
  requires_exact_value: boolean;
  canonical_answer: string;
  canonical_answer_latex: string;
  equivalent_forms: string[];
}

export interface GradeResult {
  isCorrect: boolean;
  feedback: string;
}

function normalizeMathString(raw: string): string {
  let s = raw.trim();

  // Strip surrounding $...$ if student pasted LaTeX
  s = s.replace(/^\$+|\$+$/g, '').trim();

  // Common LaTeX -> plain math conversions
  s = s
    .replace(/\\left/g, '')
    .replace(/\\right/g, '')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\pi/g, 'pi')
    .replace(/\\infty/g, 'infinity')
    .replace(/\\cdot/g, '*')
    .replace(/\\times/g, '*')
    .replace(/\\le/g, '<=')
    .replace(/\\ge/g, '>=')
    .replace(/\\cup/g, 'U')
    .replace(/\\ln/g, 'ln')
    .replace(/\\log/g, 'log')
    .replace(/\\sin/g, 'sin')
    .replace(/\\cos/g, 'cos')
    .replace(/\\tan/g, 'tan')
    .replace(/\\sec/g, 'sec')
    .replace(/\\csc/g, 'csc')
    .replace(/\\cot/g, 'cot')
    .replace(/\\arcsin/g, 'asin')
    .replace(/\\arccos/g, 'acos')
    .replace(/\\arctan/g, 'atan')
    .replace(/\{|\}/g, (m) => (m === '{' ? '(' : ')'));

  // Unicode -> plain math
  s = s
    .replace(/π/g, 'pi')
    .replace(/∞/g, 'infinity')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√([a-zA-Z0-9]+)/g, 'sqrt($1)')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  // Standard text aliases
  s = s
    .replace(/\binfinity\b/gi, 'Infinity')
    .replace(/\binf\b/gi, 'Infinity')
    .replace(/\bln\(/gi, 'log(')
    .replace(/\barcsin\(/gi, 'asin(')
    .replace(/\barccos\(/gi, 'acos(')
    .replace(/\barctan\(/gi, 'atan(');

  // Strip commas inside thousands? Avoid breaking ordered pairs or intervals!
  return s;
}

function stripAssignmentPrefix(raw: string): string {
  // Strips "x = ", "y = ", "f'(x) = ", "dy/dx = " only if it's a single assignment (no extra commas)
  if (raw.includes(',')) return raw;
  const m = raw.match(/^(?:[a-zA-Z]+(?:'*\([a-zA-Z0-9,\s]*\))?|d[a-zA-Z]\/d[a-zA-Z])\s*=\s*(.+)$/);
  return m ? m[1].trim() : raw;
}

function prepareForMathJs(expr: string): string {
  let s = normalizeMathString(expr);
  s = stripAssignmentPrefix(s);
  // Insert explicit multiplication where implicit multiplication might confuse older parsers,
  // though mathjs handles most implicit multiplication. Still clean up e.g. `2pi` -> `2*pi`, `)(` -> `)*(`
  s = s.replace(/\)\s*\(/g, ')*(');
  s = s.replace(/(\d)(pi|Infinity|sqrt|sin|cos|tan|asin|acos|atan|log|exp|abs)\b/gi, '$1*$2');
  s = s.replace(/([a-zA-Z])(\()/g, (match, letter, paren, offset, full) => {
    const before = full.slice(Math.max(0, offset - 6), offset + 1);
    if (/(?:sqrt|sin|cos|tan|asin|acos|atan|csc|sec|cot|log|exp|abs)$/i.test(before)) {
      return match;
    }
    return `${letter}*${paren}`;
  });
  return s;
}

function containsDecimalLiteral(raw: string): boolean {
  return /\d+\.\d+|\.\d+/.test(raw);
}

function isTerminatingDecimalValue(canonicalExpr: string): boolean {
  try {
    const val = math.evaluate(prepareForMathJs(canonicalExpr));
    if (typeof val !== 'number' || !Number.isFinite(val)) return false;
    // Check if val * 10^6 is an exact integer (covers standard terminating decimals like 0.5, 0.25, 0.125, 0.2, 0.4, etc.)
    const scaled = val * 1e6;
    if (Math.abs(scaled - Math.round(scaled)) > 1e-9) return false;
    // Ensure canonical doesn't obviously contain irrational symbols
    if (/\b(pi|sqrt|sin|cos|tan|log|ln|e)\b/i.test(canonicalExpr)) {
      // e.g. sin(pi/6) = 0.5 IS exact terminating!
      // Verify by checking denominator of rational approximation
      const frac = math.fraction(val);
      let d = Number(frac.d);
      while (d % 2 === 0) d /= 2;
      while (d % 5 === 0) d /= 5;
      return d === 1;
    }
    return true;
  } catch {
    return false;
  }
}

function extractVariables(expr: string): string[] {
  try {
    const node = math.parse(expr);
    const vars = new Set<string>();
    const reserved = new Set([
      'pi',
      'e',
      'i',
      'Infinity',
      'sqrt',
      'sin',
      'cos',
      'tan',
      'asin',
      'acos',
      'atan',
      'csc',
      'sec',
      'cot',
      'log',
      'exp',
      'abs',
      'C',
      'c',
    ]);
    node.traverse((n) => {
      if (n.type === 'SymbolNode' && 'name' in n && typeof n.name === 'string') {
        if (!reserved.has(n.name)) {
          vars.add(n.name);
        }
      }
    });
    return Array.from(vars);
  } catch {
    return [];
  }
}

function tryCompareNumericOrSymbolic(
  studentRaw: string,
  canonicalRaw: string,
  exactRequired: boolean
): 'match' | 'mismatch' | 'uncertain' {
  const sClean = prepareForMathJs(studentRaw);
  const cClean = prepareForMathJs(canonicalRaw);

  if (!sClean || !cClean) return 'uncertain';

  if (sClean.toLowerCase() === cClean.toLowerCase()) {
    return 'match';
  }

  // Enforce exact-value rule: reject decimal approximations when exact form is required
  if (exactRequired && containsDecimalLiteral(studentRaw) && !isTerminatingDecimalValue(canonicalRaw)) {
    return 'mismatch';
  }

  try {
    const sVars = extractVariables(sClean);
    const cVars = extractVariables(cClean);

    // Pure numeric expressions (no free variables)
    if (sVars.length === 0 && cVars.length === 0) {
      const sVal = math.evaluate(sClean);
      const cVal = math.evaluate(cClean);

      if (typeof sVal === 'number' && typeof cVal === 'number') {
        if (!Number.isFinite(sVal) && !Number.isFinite(cVal) && sVal === cVal) {
          return 'match';
        }
        if (Number.isFinite(sVal) && Number.isFinite(cVal)) {
          const tol = exactRequired ? 1e-12 : 0.01 + 1e-9;
          return Math.abs(sVal - cVal) <= tol ? 'match' : 'mismatch';
        }
      }
    }

    // Symbolic expression comparison
    const allVars = Array.from(new Set([...sVars, ...cVars]));
    if (allVars.length > 0 && allVars.length <= 3) {
      // Check symbolic difference first
      try {
        const diff = math.simplify(`(${sClean}) - (${cClean})`).toString();
        if (diff === '0') return 'match';
      } catch {
        // Fall through to multi-point numeric sampling
      }

      // Multi-point domain evaluation
      const sampleSeeds = [0.37, 0.83, 1.29, 1.73, 2.41, -0.61, -1.37, 3.11];
      let validChecks = 0;
      let allMatched = true;

      for (let i = 0; i < sampleSeeds.length; i++) {
        const scope: Record<string, number> = {};
        allVars.forEach((v, vIdx) => {
          scope[v] = sampleSeeds[(i + vIdx * 3) % sampleSeeds.length];
        });

        try {
          const sEval = math.evaluate(sClean, scope);
          const cEval = math.evaluate(cClean, scope);
          if (
            typeof sEval === 'number' &&
            typeof cEval === 'number' &&
            Number.isFinite(sEval) &&
            Number.isFinite(cEval)
          ) {
            validChecks++;
            const tol = exactRequired ? 1e-7 : Math.max(1e-5, 0.01 * Math.max(1, Math.abs(cEval)));
            // For algebraic expressions, exactness is checked tightly unless constants are decimalized
            if (Math.abs(sEval - cEval) > (exactRequired ? 1e-7 : 0.01 + 1e-6)) {
              allMatched = false;
              break;
            }
          }
        } catch {
          // Point outside domain (e.g. sqrt of negative or log of negative); skip
        }
      }

      if (validChecks >= 4 && allMatched) {
        return 'match';
      }
      if (validChecks >= 4 && !allMatched) {
        // Could still be an indefinite integral (+ C) or equivalent identity in a restricted domain
        return 'uncertain';
      }
    }
  } catch {
    return 'uncertain';
  }

  return 'uncertain';
}

function parseOrderedComponents(raw: string): string[] | null {
  const s = normalizeMathString(raw).trim();
  // Format 1: (a, b) or [a, b] or <a, b>
  const bracketed = s.match(/^[\(\[<]\s*(.+)\s*[\)\]>]$/);
  if (bracketed) {
    return splitTopLevelCommas(bracketed[1]);
  }
  // Format 2: x = a, y = b (or x = a; y = b)
  if (/[a-zA-Z]\s*=/.test(s)) {
    const parts = s.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return parts.map((p) => stripAssignmentPrefix(p));
    }
  }
  // Format 3: plain a, b
  if (s.includes(',')) {
    const parts = splitTopLevelCommas(s);
    if (parts.length >= 2) return parts;
  }
  return null;
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(str.slice(start).trim());
  return parts;
}

interface ParsedInterval {
  leftBracket: '(' | '[';
  leftVal: string;
  rightVal: string;
  rightBracket: ')' | ']';
}

function parseIntervalUnion(raw: string): ParsedInterval[] | null {
  const s = normalizeMathString(raw)
    .replace(/\bunion\b/gi, 'U')
    .replace(/∪/g, 'U');
  const pieces = s.split(/\s*U\s*/).map((p) => p.trim()).filter(Boolean);
  if (pieces.length === 0) return null;

  const parsed: ParsedInterval[] = [];
  for (const piece of pieces) {
    const m = piece.match(/^([\(\[])\s*(.+)\s*([\)\]])$/);
    if (!m) return null;
    const leftBracket = m[1] as '(' | '[';
    const rightBracket = m[3] as ')' | ']';
    const innerParts = splitTopLevelCommas(m[2]);
    if (innerParts.length !== 2) return null;
    parsed.push({
      leftBracket,
      leftVal: innerParts[0],
      rightVal: innerParts[1],
      rightBracket,
    });
  }
  return parsed;
}

function compareEndpoint(a: string, b: string, exactRequired: boolean): boolean {
  const na = prepareForMathJs(a).toLowerCase();
  const nb = prepareForMathJs(b).toLowerCase();
  if (na === nb) return true;
  if ((na === '-infinity' || na === '-inf') && (nb === '-infinity' || nb === '-inf')) return true;
  if ((na === 'infinity' || na === '+infinity' || na === 'inf') && (nb === 'infinity' || nb === '+infinity' || nb === 'inf')) return true;
  return tryCompareNumericOrSymbolic(a, b, exactRequired) === 'match';
}

function tryTier1Grade(question: GradableQuestion, studentAnswer: string): 'match' | 'mismatch' | 'uncertain' {
  const exactRequired =
    Boolean(question.requires_exact_value) ||
    /\bexact(\s+value|\s+form|\s+answer)?\b/i.test(question.question_latex);

  const candidates = [question.canonical_answer, ...(question.equivalent_forms || [])].filter(Boolean);

  // Quick exact-value decimal rejection check
  if (exactRequired && containsDecimalLiteral(studentAnswer) && !isTerminatingDecimalValue(question.canonical_answer)) {
    return 'mismatch';
  }

  for (const cand of candidates) {
    if (question.answer_type === 'interval') {
      const sIntervals = parseIntervalUnion(studentAnswer);
      const cIntervals = parseIntervalUnion(cand);
      if (sIntervals && cIntervals && sIntervals.length === cIntervals.length) {
        const allIntervalsMatch = sIntervals.every((si, idx) => {
          const ci = cIntervals[idx];
          return (
            si.leftBracket === ci.leftBracket &&
            si.rightBracket === ci.rightBracket &&
            compareEndpoint(si.leftVal, ci.leftVal, exactRequired) &&
            compareEndpoint(si.rightVal, ci.rightVal, exactRequired)
          );
        });
        if (allIntervalsMatch) return 'match';
      }
    } else if (question.answer_type === 'ordered_pair') {
      const sComps = parseOrderedComponents(studentAnswer);
      const cComps = parseOrderedComponents(cand);
      if (sComps && cComps && sComps.length === cComps.length) {
        const allCompsMatch = sComps.every(
          (sc, idx) => tryCompareNumericOrSymbolic(sc, cComps[idx], exactRequired) === 'match'
        );
        if (allCompsMatch) return 'match';
      }
    } else {
      const res = tryCompareNumericOrSymbolic(studentAnswer, cand, exactRequired);
      if (res === 'match') return 'match';
    }
  }

  // If pure numeric mismatch for answer_type === 'number', immediately return mismatch
  if (question.answer_type === 'number') {
    const sVars = extractVariables(prepareForMathJs(studentAnswer));
    const cVars = extractVariables(prepareForMathJs(question.canonical_answer));
    if (sVars.length === 0 && cVars.length === 0) {
      const res = tryCompareNumericOrSymbolic(studentAnswer, question.canonical_answer, exactRequired);
      if (res === 'mismatch') return 'mismatch';
    }
  }

  return 'uncertain';
}

export async function gradeAnswer(
  ai: GoogleGenAI,
  question: GradableQuestion,
  studentAnswer: string
): Promise<GradeResult> {
  const trimmed = studentAnswer.trim();
  if (!trimmed) {
    return {
      isCorrect: false,
      feedback: 'Please enter an answer before submitting.',
    };
  }

  const exactRequired =
    Boolean(question.requires_exact_value) ||
    /\bexact(\s+value|\s+form|\s+answer)?\b/i.test(question.question_latex);

  const tier1 = tryTier1Grade(question, trimmed);
  if (tier1 === 'match') {
    return { isCorrect: true, feedback: 'Equivalent mathematical answer verified.' };
  }
  if (tier1 === 'mismatch') {
    if (exactRequired && containsDecimalLiteral(trimmed) && !isTerminatingDecimalValue(question.canonical_answer)) {
      return {
        isCorrect: false,
        feedback: 'This problem asks for an exact value (e.g., fractions, radicals, or π) rather than a decimal approximation.',
      };
    }
    return { isCorrect: false, feedback: 'Not mathematically equivalent to the verified answer.' };
  }

  // Tier 2: Strict Gemini Structured Equivalence Verification
  const prompt = `You are a strict college mathematics equivalence grader.
Determine whether the student's submitted answer is mathematically equivalent to the canonical answer for the given problem.

Problem: ${question.question_latex}
Answer Type: ${question.answer_type}
Requires Exact Value Only: ${exactRequired ? 'YES (do NOT accept rounded decimal approximations like 0.866 or 0.7854; only accept exact symbolic/rational forms)' : 'NO (accept decimal approximations within ±0.01 of the exact numerical value)'}
Canonical Answer: ${question.canonical_answer}
Canonical LaTeX: ${question.canonical_answer_latex}
Known Equivalent Forms: ${JSON.stringify(question.equivalent_forms || [])}
Student Submitted Answer: ${trimmed}

Grading Rules:
1. Algebraic & numeric equivalence: e.g., 1/2, 0.5, x = 0.5, (x+1)^2 vs x^2+2x+1, 1-cos^2(x) vs sin^2(x) are equivalent (unless exact-value rule forbids a non-terminating decimal approximation).
2. Decimal tolerance: Only when "Requires Exact Value Only" is NO, accept decimals within ±0.01 of the exact value. When YES, reject rounded decimals.
3. Ordered pairs / tuples / multiple values: Accept (1, -2) and x = 1, y = -2. If the problem asks for a coordinate point or ordered vector, order matters; if the problem asks for multiple roots/solutions of an equation, order does not matter.
4. Intervals: Accept standard interval notation like [0, 5), (-inf, 3], or U for union. Bracket inclusivity must match.
5. Indefinite integrals: Accept with or without "+ C" only if mathematically valid, wait—if the problem is an indefinite integral and canonical includes "+ C", accept "+ C" / "+ c" or equivalent constant, and also accept if student omits "+ C" unless specifically warned, OR judge fairly as a college instructor. Actually, if the answer is clearly wrong by sign, coefficient, or missing term, mark is_equivalent: false.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          is_equivalent: {
            type: Type.BOOLEAN,
            description: 'True if and only if the student answer is mathematically equivalent under the grading rules.',
          },
          feedback: {
            type: Type.STRING,
            description: 'Brief 1-sentence explanation without revealing the full answer if incorrect.',
          },
        },
        required: ['is_equivalent', 'feedback'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    is_equivalent?: boolean;
    feedback?: string;
  };

  return {
    isCorrect: Boolean(parsed.is_equivalent),
    feedback: parsed.feedback || (parsed.is_equivalent ? 'Verified equivalent.' : 'Not equivalent.'),
  };
}
