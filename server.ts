import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { gradeAnswer } from './server/mathGrader.ts';
import type { GradableQuestion } from './server/mathGrader.ts';
import type { Difficulty, MathQuestion, PracticeMode } from './src/types/quiz.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface RawGeneratedProblem {
  id: number;
  verification_scratchpad: string;
  question_latex: string;
  answer_type: 'number' | 'expression' | 'ordered_pair' | 'interval';
  requires_exact_value: boolean;
  canonical_answer: string;
  canonical_answer_latex: string;
  equivalent_forms: string[];
  multiple_choice_options: string[];
  hint_latex: string;
  solution_steps_latex: string[];
}

function shuffleWithCorrectIndex(options: string[]): {
  shuffled: string[];
  correctIndex: number;
} {
  // Option at index 0 from model output is the exact verified answer
  const tagged = options.slice(0, 4).map((text, idx) => ({
    text,
    isCorrect: idx === 0,
  }));

  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = tagged[i];
    tagged[i] = tagged[j];
    tagged[j] = tmp;
  }

  return {
    shuffled: tagged.map((t) => t.text),
    correctIndex: tagged.findIndex((t) => t.isCorrect),
  };
}

function normalizeLatexField(text: string): string {
  // Ensure \[ \] and \( \) become $$ $$ and $ $ if ever emitted
  return text
    .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$$1$$$$')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');
}

function getDifficultySpec(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'Easy':
      return 'Easy: 1–2 step problems testing a single basic rule or formula, using small whole numbers (e.g., derivative of $3x^2 + 2x$, basic factoring, or a simple 2x2 determinant).';
    case 'Medium':
      return 'Medium: 3–4 step problems combining two concepts, with fractions or standard transcendental functions (e.g., chain rule, integration by u-substitution, solving logarithmic equations, eigenvalues of a 2x2 matrix).';
    case 'Hard':
      return 'Hard: Multi-step problems combining multiple concepts or requiring a strategic choice (e.g., integration by parts on a definite integral, second-order linear ODE with initial conditions, constrained optimization, or conditional probability with Bayes theorem).';
  }
}

async function generateVerifiedProblems(
  topic: string,
  difficulty: Difficulty,
  count: number,
  mode: PracticeMode
): Promise<MathQuestion[]> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const systemInstruction = `You are a rigorous college mathematics professor authoring self-study practice problems.

STRICT RULES:
1. SINGLE CHECKABLE FINAL ANSWER: Every problem MUST have a single, unambiguous, checkable final answer (a number, algebraic expression, ordered pair/tuple, or interval). NEVER generate proofs, open-ended questions, or "explain why" questions.
2. CLEAN NUMBERS: Use clean, manageable numbers unless the topic inherently requires otherwise.
3. NO DUPLICATES: All ${count} problems must be completely distinct in structure, technique, and numbers. Cover varied sub-concepts within the topic.
4. SOLVE-AND-VERIFY REQUIREMENT (STANDING RULE):
   - In "verification_scratchpad", solve the problem step by step from scratch, substitute your final answer back into the original equation/integral/condition to verify 100% mathematical accuracy, and verify all domain restrictions (no division by zero, valid log arguments, no extraneous solutions, exact endpoint inclusivity).
   - If you cannot verify a problem cleanly or discover any ambiguity, discard it and invent a different problem that you verify completely.
5. KATEX FORMATTING:
   - Wrap ALL mathematical expressions, symbols, variables, and numbers in equations with KaTeX inline $...$ or display $$...$$ delimiters in question_latex, canonical_answer_latex, multiple_choice_options, hint_latex, and solution_steps_latex.
   - NEVER use unescaped $ for currency; write "dollars" instead of "$".
   - Never leave bare LaTeX commands (like \\frac or \\sqrt or x^2) outside $...$ delimiters.
6. EXACT VALUE VS DECIMAL RULE:
   - Set "requires_exact_value" to true whenever the problem asks for an "exact value", "exact form", or naturally expects symbolic constants (like $\\frac{\\sqrt{3}}{2}$, $\\frac{\\pi}{4}$, $\\ln 2$, or $\\frac{2}{3}$). Set it to false only when a decimal answer or numeric approximation is acceptable.
7. MULTIPLE CHOICE OPTIONS:
   - Always generate exactly 4 distinct options in "multiple_choice_options", each formatted cleanly with KaTeX $...$.
   - Index 0 MUST be the exact verified correct answer (matching canonical_answer_latex).
   - Indices 1, 2, and 3 MUST be realistic student misconception distractors (e.g., sign error, missing chain rule factor, wrong boundary bracket, forgotten +C or swapped coordinates) and distinct from index 0 and each other.`;

  const userPrompt = `Generate exactly ${count} distinct college-level practice problems.
Topic: ${topic}
Difficulty: ${getDifficultySpec(difficulty)}
Practice Mode Context: ${mode}

For canonical_answer: use clean standard math plain-text notation (e.g., "sqrt(3)/2", "pi/4", "3*x^2 + 2", "(1, -2)", "[0, 5)", "(-inf, 3]").
For equivalent_forms: list 2 to 4 common mathematically equivalent plain-text or LaTeX forms (do NOT include rounded decimals if requires_exact_value is true).
Ensure every single problem is 100% verified in verification_scratchpad.`;

  const thinkingLevel = difficulty === 'Hard' ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            verification_scratchpad: {
              type: Type.STRING,
              description: 'Full internal derivation, back-substitution check, and domain validity check.',
            },
            question_latex: {
              type: Type.STRING,
              description: 'Clear problem prompt using KaTeX $...$ and $$...$$ delimiters.',
            },
            answer_type: {
              type: Type.STRING,
              enum: ['number', 'expression', 'ordered_pair', 'interval'],
            },
            requires_exact_value: {
              type: Type.BOOLEAN,
              description: 'True if the problem asks for an exact value/form and rounded decimals must not be accepted.',
            },
            canonical_answer: {
              type: Type.STRING,
              description: 'Exact verified answer in clean standard math notation.',
            },
            canonical_answer_latex: {
              type: Type.STRING,
              description: 'Exact verified answer formatted cleanly in KaTeX $...$.',
            },
            equivalent_forms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            multiple_choice_options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exactly 4 KaTeX-formatted options. Index 0 MUST be the exact correct answer; 1-3 are realistic distractors.',
            },
            hint_latex: {
              type: Type.STRING,
              description: 'Conceptual or first-step nudge in KaTeX without giving away the final answer.',
            },
            solution_steps_latex: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Clear pedagogical step-by-step worked solution with KaTeX.',
            },
          },
          required: [
            'id',
            'verification_scratchpad',
            'question_latex',
            'answer_type',
            'requires_exact_value',
            'canonical_answer',
            'canonical_answer_latex',
            'equivalent_forms',
            'multiple_choice_options',
            'hint_latex',
            'solution_steps_latex',
          ],
        },
      },
    },
  });

  const text = (response.text ?? '[]').trim();
  const rawProblems = JSON.parse(text) as RawGeneratedProblem[];

  if (!Array.isArray(rawProblems) || rawProblems.length === 0) {
    throw new Error('Model returned an empty problem set.');
  }

  return rawProblems.slice(0, count).map((p, idx) => {
    const rawOptions = Array.isArray(p.multiple_choice_options) ? p.multiple_choice_options : [];
    const safeOptions =
      rawOptions.length >= 4
        ? rawOptions.slice(0, 4).map(normalizeLatexField)
        : [
            normalizeLatexField(p.canonical_answer_latex || `$${p.canonical_answer}$`),
            '$0$',
            '$1$',
            '$-1$',
          ];

    const { shuffled, correctIndex } = shuffleWithCorrectIndex(safeOptions);

    return {
      id: idx + 1,
      question_latex: normalizeLatexField(p.question_latex),
      answer_type: p.answer_type,
      requires_exact_value: Boolean(p.requires_exact_value),
      canonical_answer: p.canonical_answer,
      canonical_answer_latex: normalizeLatexField(
        p.canonical_answer_latex || `$${p.canonical_answer}$`
      ),
      equivalent_forms: Array.isArray(p.equivalent_forms) ? p.equivalent_forms : [],
      multiple_choice_options: shuffled,
      correct_option_index: correctIndex >= 0 ? correctIndex : 0,
      hint_latex: normalizeLatexField(p.hint_latex),
      solution_steps_latex: Array.isArray(p.solution_steps_latex)
        ? p.solution_steps_latex.map(normalizeLatexField)
        : [],
    };
  });
}

function toUserFacingError(
  err: unknown,
  fallback: string,
  rateLimitMessage = 'Too many requests right now. Please wait a moment and try again.'
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const statusCode =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /API_KEY|GEMINI_API_KEY|PERMISSION_DENIED|401|403/i.test(raw)
  ) {
    return {
      status: 500,
      message:
        'The quiz service is unavailable right now. Please check your API key configuration in Settings > Secrets.',
    };
  }
  if (
    statusCode === 429 ||
    /RESOURCE_EXHAUSTED|rate[\s_-]*limit|too many requests|429|quota/i.test(raw)
  ) {
    return {
      status: 429,
      message: rateLimitMessage,
    };
  }
  return {
    status: 500,
    message: fallback,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/quiz/generate', async (req, res) => {
    try {
      const { topic, difficulty, count, mode } = req.body as {
        topic?: string;
        difficulty?: Difficulty;
        count?: number;
        mode?: PracticeMode;
      };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: 'Please select or enter a math topic.' });
        return;
      }

      const validDifficulty: Difficulty =
        difficulty === 'Easy' || difficulty === 'Hard' ? difficulty : 'Medium';
      const validCount = count === 3 || count === 10 ? count : 5;
      const validMode: PracticeMode =
        mode === 'Multiple Choice' ? 'Multiple Choice' : 'Free Response';

      const questions = await generateVerifiedProblems(
        topic.trim(),
        validDifficulty,
        validCount,
        validMode
      );

      res.json({ questions });
    } catch (err) {
      const mapped = toUserFacingError(
        err,
        'We could not generate your quiz right now. Please try again.',
        'Lots of people are practicing right now! Please wait a minute and try again.'
      );
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/quiz/grade', async (req, res) => {
    try {
      const { question, studentAnswer } = req.body as {
        question?: GradableQuestion;
        studentAnswer?: string;
      };

      if (!question || typeof studentAnswer !== 'string') {
        res.status(400).json({ error: 'Please provide an answer to check.' });
        return;
      }

      const result = await gradeAnswer(ai, question, studentAnswer);
      res.json(result);
    } catch (err) {
      const mapped = toUserFacingError(
        err,
        'We could not verify your answer right now. Please try again.'
      );
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0');
}

startServer().catch(() => {
  process.exit(1);
});
