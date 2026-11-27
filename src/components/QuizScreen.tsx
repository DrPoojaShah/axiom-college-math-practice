import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Loader2,
  XCircle,
} from 'lucide-react';
import { MathText } from './MathText';
import { plainMathToLatex } from '../utils/mathPreview';
import type {
  Difficulty,
  MathQuestion,
  PracticeMode,
  QuestionProgress,
} from '../types/quiz';

interface QuizScreenProps {
  topic: string;
  difficulty: Difficulty;
  mode: PracticeMode;
  questions: MathQuestion[];
  currentIndex: number;
  progressMap: Record<number, QuestionProgress>;
  totalScore: number;
  isGrading: boolean;
  isRetrySubset: boolean;
  onSubmitFreeResponse: (answer: string) => void;
  onSubmitMultipleChoice: (optionIndex: number) => void;
  onOpenHint: () => void;
  onRevealSolution: () => void;
  onNextQuestion: () => void;
  onExitQuiz: () => void;
}

interface QuickInsertButton {
  label: string;
  title: string;
  snippet: string;
  cursorOffset: number;
}

const QUICK_INSERTS: QuickInsertButton[] = [
  { label: 'x²', title: 'Square (^2)', snippet: '^2', cursorOffset: 2 },
  { label: '√', title: 'Square root sqrt()', snippet: 'sqrt()', cursorOffset: 5 },
  { label: 'π', title: 'Pi (pi)', snippet: 'pi', cursorOffset: 2 },
  { label: '∞', title: 'Infinity', snippet: 'infinity', cursorOffset: 8 },
  { label: '≤', title: 'Less than or equal (<=)', snippet: '<=', cursorOffset: 2 },
  { label: '≥', title: 'Greater than or equal (>=)', snippet: '>=', cursorOffset: 2 },
  { label: 'a/b', title: 'Fraction ()/()', snippet: '()/()', cursorOffset: 1 },
  { label: '( )', title: 'Parentheses ()', snippet: '()', cursorOffset: 1 },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function getPlaceholder(answerType: MathQuestion['answer_type']): string {
  switch (answerType) {
    case 'number':
      return 'Enter a number, fraction, or exact value';
    case 'expression':
      return 'Enter an algebraic expression';
    case 'ordered_pair':
      return 'Enter an ordered pair in parentheses';
    case 'interval':
      return 'Enter an interval using brackets or parentheses';
  }
}

function getAnswerFormatHint(question: MathQuestion): string {
  const base =
    question.answer_type === 'ordered_pair'
      ? 'Ordered pair or tuple'
      : question.answer_type === 'interval'
      ? 'Interval notation'
      : question.answer_type === 'expression'
      ? 'Algebraic expression'
      : 'Numeric value';

  return question.requires_exact_value
    ? `${base} · Exact form required`
    : `${base} · Decimals within ±0.01 accepted`;
}

function formatScoreValue(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export const QuizScreen: React.FC<QuizScreenProps> = ({
  topic,
  difficulty,
  mode,
  questions,
  currentIndex,
  progressMap,
  totalScore,
  isGrading,
  isRetrySubset,
  onSubmitFreeResponse,
  onSubmitMultipleChoice,
  onOpenHint,
  onRevealSolution,
  onNextQuestion,
  onExitQuiz,
}) => {
  const question = questions[currentIndex];
  const progress = progressMap[question.id];
  const [inputValue, setInputValue] = useState('');
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showSolutionSteps, setShowSolutionSteps] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isResolved = progress.status === 'correct' || progress.status === 'missed';
  const isLastQuestion = currentIndex === questions.length - 1;

  useEffect(() => {
    setInputValue('');
    setSelectedOption(null);
    setShowSolutionSteps(progress.status === 'missed');
  }, [question.id]);

  useEffect(() => {
    if (progress.status === 'missed') {
      setShowSolutionSteps(true);
    }
  }, [progress.status]);

  const previewLatex = useMemo(() => {
    const converted = plainMathToLatex(inputValue);
    return converted ? `$${converted}$` : '';
  }, [inputValue]);

  const handleQuickInsert = (btn: QuickInsertButton) => {
    const el = inputRef.current;
    if (!el || isResolved || isGrading) return;

    const start = el.selectionStart ?? inputValue.length;
    const end = el.selectionEnd ?? inputValue.length;
    const nextValue =
      inputValue.slice(0, start) + btn.snippet + inputValue.slice(end);
    setInputValue(nextValue);

    const nextCaret = start + btn.cursorOffset;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isResolved || isGrading) return;

    if (mode === 'Free Response') {
      if (!inputValue.trim()) return;
      onSubmitFreeResponse(inputValue);
    } else {
      if (selectedOption === null) return;
      if (progress.disabledOptionIndices.includes(selectedOption)) return;
      onSubmitMultipleChoice(selectedOption);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 text-sm">
            <span className="font-semibold text-slate-900 truncate max-w-[160px] sm:max-w-[260px]">
              {topic}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-600 whitespace-nowrap shrink-0">
              {difficulty}
            </span>
            {isRetrySubset && (
              <>
                <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline text-blue-700 font-medium whitespace-nowrap shrink-0">
                  Retry Review
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-sm">
            <span className="font-mono-math tabular-nums text-slate-700 whitespace-nowrap shrink-0">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              |
            </span>
            <span className="font-mono-math tabular-nums font-semibold text-slate-900 whitespace-nowrap shrink-0">
              Score: {formatScoreValue(totalScore)} / {questions.length}
            </span>
            <button
              type="button"
              onClick={onExitQuiz}
              className="text-xs sm:text-sm text-slate-500 hover:text-slate-900 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Exit
            </button>
          </div>
        </div>
      </header>

      {/* Main Quiz Workspace */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Problem Metadata Row (Zero-Pill Unboxed Text) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-100 pb-4">
            <span>
              Problem {currentIndex + 1}
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              {getAnswerFormatHint(question)}
            </span>
            <span className="font-mono-math tabular-nums">
              Attempt {Math.min(progress.attemptsUsed + (isResolved ? 0 : 1), 2)} of 2
            </span>
          </div>

          {/* Problem Statement */}
          <div className="text-base sm:text-lg text-slate-900 leading-relaxed">
            <MathText text={question.question_latex} />
          </div>

          {/* Hint Box (if opened) */}
          {progress.hintOpened && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Hint</span>
              </div>
              <div className="text-sm text-slate-700 leading-relaxed">
                <MathText text={question.hint_latex} />
              </div>
            </div>
          )}

          {/* Answer Form */}
          <form onSubmit={handleFormSubmit} className="space-y-4">
            {mode === 'Free Response' ? (
              <div className="space-y-3">
                <label
                  htmlFor="free-response-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  Your Answer
                </label>

                <input
                  ref={inputRef}
                  id="free-response-input"
                  type="text"
                  value={inputValue}
                  disabled={isResolved || isGrading}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={getPlaceholder(question.answer_type)}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full h-12 px-4 rounded-lg border border-slate-300 bg-white font-mono-math text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-600"
                />

                {/* Quick-Insert Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-500 mr-1.5">Quick insert:</span>
                  {QUICK_INSERTS.map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      title={btn.title}
                      disabled={isResolved || isGrading}
                      onClick={() => handleQuickInsert(btn)}
                      className="h-9 min-w-[40px] px-2.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-sm font-mono-math text-slate-800 transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* Live KaTeX Preview */}
                {inputValue.trim() && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3 text-sm">
                    <span className="text-xs text-slate-500 shrink-0">Preview:</span>
                    <div className="text-slate-900 overflow-x-auto">
                      <MathText text={previewLatex} />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5" role="radiogroup" aria-label="Answer choices">
                {question.multiple_choice_options.map((optionText, idx) => {
                  const isDisabledOption =
                    isResolved ||
                    isGrading ||
                    progress.disabledOptionIndices.includes(idx);
                  const isWrongAttempted = progress.disabledOptionIndices.includes(idx);
                  const isSelected = selectedOption === idx;
                  const isCorrectOption =
                    isResolved && idx === question.correct_option_index;

                  let borderStyle =
                    'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50';
                  if (isCorrectOption) {
                    borderStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                  } else if (isWrongAttempted) {
                    borderStyle = 'border-red-200 bg-red-50/50 text-slate-400 opacity-70';
                  } else if (isSelected) {
                    borderStyle = 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isDisabledOption}
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${borderStyle}`}
                    >
                      <span
                        className={`w-7 h-7 rounded-md border text-xs font-mono-math font-semibold flex items-center justify-center shrink-0 ${
                          isCorrectOption
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : isWrongAttempted
                            ? 'border-red-300 bg-red-100 text-red-700'
                            : isSelected
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-slate-300 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="flex-1 text-base overflow-x-auto">
                        <MathText text={optionText} />
                      </span>
                      {isWrongAttempted && (
                        <span className="text-xs font-medium text-red-700 shrink-0">
                          Incorrect
                        </span>
                      )}
                      {isCorrectOption && (
                        <span className="text-xs font-medium text-emerald-700 shrink-0">
                          Verified Answer
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Semantic Feedback Banner */}
            {progress.status === 'unanswered' && progress.lastFeedback && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 text-red-700 shrink-0" />
                <span>{progress.lastFeedback}</span>
              </div>
            )}

            {progress.status === 'retry' && (
              <div
                role="status"
                className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 text-amber-700 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Not quite, try again or open a hint
                  </p>
                  {progress.lastFeedback &&
                    progress.lastFeedback !== 'Not mathematically equivalent to the verified answer.' && (
                      <p className="text-amber-800">{progress.lastFeedback}</p>
                    )}
                </div>
              </div>
            )}

            {progress.status === 'correct' && (
              <div
                role="status"
                className="flex items-start gap-3 p-4 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Correct — {progress.score === 1 ? '1 pt' : '0.5 pts'}
                  </p>
                  <p className="text-emerald-900">
                    Verified answer:{' '}
                    <MathText text={question.canonical_answer_latex} />
                  </p>
                </div>
              </div>
            )}

            {progress.status === 'missed' && (
              <div
                role="status"
                className="flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-300 text-red-950 text-sm"
              >
                <XCircle className="w-4 h-4 mt-0.5 text-red-700 shrink-0" />
                <div className="space-y-1">
                  <p className="font-semibold">Missed — 0 pts</p>
                  <p className="text-red-900">
                    Verified answer:{' '}
                    <MathText text={question.canonical_answer_latex} />
                  </p>
                </div>
              </div>
            )}

            {/* Action Controls */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              {!isResolved ? (
                <>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={
                        isGrading ||
                        (mode === 'Free Response'
                          ? !inputValue.trim()
                          : selectedOption === null ||
                            progress.disabledOptionIndices.includes(selectedOption))
                      }
                      className="h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      {isGrading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <span>
                          {progress.attemptsUsed === 1 ? 'Submit Retry' : 'Submit Answer'}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={progress.hintOpened || isGrading}
                      onClick={onOpenHint}
                      className="h-11 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none text-slate-700 text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{progress.hintOpened ? 'Hint Shown' : 'Show Hint'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isGrading}
                    onClick={onRevealSolution}
                    className="h-11 px-4 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>Show Solution</span>
                  </button>
                </>
              ) : (
                <div className="w-full flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowSolutionSteps((prev) => !prev)}
                    className="h-11 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    {showSolutionSteps ? (
                      <>
                        <ChevronUp className="w-4 h-4 shrink-0" />
                        <span>Hide Worked Steps</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4 shrink-0" />
                        <span>View Worked Steps</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onNextQuestion}
                    className="h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    <span>{isLastQuestion ? 'View Summary' : 'Next Question'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Step-by-Step Worked Solution */}
          {isResolved && showSolutionSteps && (
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Step-by-Step Solution
              </h3>
              <ol className="space-y-3 list-decimal list-inside text-sm sm:text-base text-slate-700 leading-relaxed">
                {question.solution_steps_latex.map((step, i) => (
                  <li key={i} className="pl-1">
                    <MathText text={step} />
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
