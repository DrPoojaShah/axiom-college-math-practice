import React, { useEffect, useState } from 'react';
import { Loader2, ArrowRight, AlertCircle, X, BookOpen } from 'lucide-react';
import {
  PRESET_TOPICS,
  type Difficulty,
  type PracticeMode,
  type QuizConfig,
} from '../types/quiz';

interface SetupScreenProps {
  initialConfig: QuizConfig;
  isLoading: boolean;
  error: string | null;
  onStartQuiz: (config: QuizConfig) => void;
}

const WELCOME_STORAGE_KEY = 'axiom_welcome_dismissed';

const DIFFICULTIES: { value: Difficulty; label: string; summary: string }[] = [
  {
    value: 'Easy',
    label: 'Easy',
    summary: '1–2 step problems testing a single core rule with small whole numbers.',
  },
  {
    value: 'Medium',
    label: 'Medium',
    summary: '3–4 step problems combining two concepts with fractions or standard functions.',
  },
  {
    value: 'Hard',
    label: 'Hard',
    summary: 'Multi-step synthesis problems requiring strategic choices or applied setups.',
  },
];

const PROBLEM_COUNTS: (3 | 5 | 10)[] = [3, 5, 10];
const PRACTICE_MODES: PracticeMode[] = ['Free Response', 'Multiple Choice'];
const OTHER_OPTION = '__OTHER__';

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialConfig,
  isLoading,
  error,
  onStartQuiz,
}) => {
  const isInitialPreset = (PRESET_TOPICS as readonly string[]).includes(initialConfig.topic);
  const [selectedTopic, setSelectedTopic] = useState<string>(
    isInitialPreset ? initialConfig.topic : OTHER_OPTION
  );
  const [customTopic, setCustomTopic] = useState<string>(
    isInitialPreset ? '' : initialConfig.topic
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(initialConfig.difficulty);
  const [count, setCount] = useState<3 | 5 | 10>(initialConfig.count);
  const [mode, setMode] = useState<PracticeMode>(initialConfig.mode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState<boolean>(false);

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem(WELCOME_STORAGE_KEY);
      if (dismissed !== 'true') {
        setShowWelcome(true);
      }
    } catch {
      setShowWelcome(true);
    }
  }, []);

  const handleDismissWelcome = () => {
    setShowWelcome(false);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage failures
    }
  };

  const handleReopenWelcome = () => {
    setShowWelcome(true);
    try {
      window.localStorage.removeItem(WELCOME_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  const activeDifficultyInfo = DIFFICULTIES.find((d) => d.value === difficulty)!;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTopic =
      selectedTopic === OTHER_OPTION ? customTopic.trim() : selectedTopic;

    if (!resolvedTopic) {
      setValidationError('Please enter a custom math topic before starting.');
      return;
    }

    setValidationError(null);
    onStartQuiz({
      topic: resolvedTopic,
      difficulty,
      count,
      mode,
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Axiom
          </span>
          <div className="flex items-center gap-6 shrink-0">
            {!showWelcome && (
              <button
                type="button"
                onClick={handleReopenWelcome}
                className="text-sm font-medium text-blue-700 hover:text-blue-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
              >
                Welcome Guide
              </button>
            )}
            <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
              College Math Self-Study
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 lg:py-12 space-y-8">
        {/* First-Time User Welcome Banner */}
        {showWelcome && (
          <section
            aria-label="Welcome guide"
            className="bg-white border border-blue-200 rounded-xl p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0 mt-0.5">
                  <BookOpen className="w-4 h-4 text-blue-700" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                    Welcome to Axiom
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Axiom is a self-study practice studio for college-level mathematics. Choose any topic and difficulty to work through freshly generated, verified problems at your own pace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissWelcome}
                aria-label="Dismiss welcome message"
                className="p-2 -m-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 text-sm">
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900">
                  Clean Math Input &amp; Preview
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  Read crisp formatted equations, use the quick-insert math toolbar in Free Response mode, and check a live preview before submitting.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900">
                  Smart Equivalence Checking
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  Equivalent fractions, algebraic forms, ordered pairs, intervals, and decimal approximations (when exact values are not specified) are graded fairly.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900">
                  Hints, Solutions &amp; Retries
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  You get two tries per question, optional hints, full step-by-step solutions, and a targeted retry option at the end for missed or partial items.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 text-sm">
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Where to start:</span>{' '}
                Pick a <span className="font-medium">Math Topic</span>, <span className="font-medium">Difficulty Level</span>, <span className="font-medium">Number of Problems</span>, and <span className="font-medium">Practice Mode</span> below, then click <span className="font-medium text-blue-700">Start Quiz</span>.
              </p>
              <button
                type="button"
                onClick={handleDismissWelcome}
                className="text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-2 py-1"
              >
                Got it
              </button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Editorial Overview */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wide text-blue-700">
                Self-Study Practice Session
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance leading-tight">
                Focused problem sets with step-by-step verification.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Practice college mathematics with clean mathematical typesetting, symbolic equivalence checking, and worked solutions when you need them.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Session Scoring Rubric
              </h2>
              <dl className="space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Correct on first try without hint</dt>
                  <dd className="font-mono-math tabular-nums font-medium text-emerald-700 whitespace-nowrap shrink-0">
                    1.0 pt
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Correct on retry or after opening hint</dt>
                  <dd className="font-mono-math tabular-nums font-medium text-amber-700 whitespace-nowrap shrink-0">
                    0.5 pts
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Missed after 2 tries or solution revealed</dt>
                  <dd className="font-mono-math tabular-nums font-medium text-slate-500 whitespace-nowrap shrink-0">
                    0.0 pts
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Right Setup Form Card */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Configure Your Practice Quiz
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Every problem is solved and checked before your session begins.
                </p>
              </div>

              {(error || validationError) && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                  <span>{validationError || error}</span>
                </div>
              )}

              {/* Topic Dropdown */}
              <div className="space-y-2">
                <label
                  htmlFor="math-topic"
                  className="block text-sm font-medium text-slate-800"
                >
                  Math Topic
                </label>
                <select
                  id="math-topic"
                  value={selectedTopic}
                  disabled={isLoading}
                  onChange={(e) => {
                    setSelectedTopic(e.target.value);
                    setValidationError(null);
                  }}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 disabled:opacity-60"
                >
                  {PRESET_TOPICS.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                  <option value={OTHER_OPTION}>Other (type your own)</option>
                </select>

                {selectedTopic === OTHER_OPTION && (
                  <div className="pt-2">
                    <label htmlFor="custom-topic" className="sr-only">
                      Custom Math Topic
                    </label>
                    <input
                      id="custom-topic"
                      type="text"
                      required
                      disabled={isLoading}
                      value={customTopic}
                      onChange={(e) => {
                        setCustomTopic(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder="Enter your math topic"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 disabled:opacity-60"
                    />
                  </div>
                )}
              </div>

              {/* Difficulty Segmented Buttons */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-800">
                  Difficulty Level
                </span>
                <div
                  role="group"
                  aria-label="Difficulty Level"
                  className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200"
                >
                  {DIFFICULTIES.map((item) => {
                    const active = difficulty === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={isLoading}
                        onClick={() => setDifficulty(item.value)}
                        className={`h-10 px-3 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {activeDifficultyInfo.summary}
                </p>
              </div>

              {/* Number of Problems & Practice Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-slate-800">
                    Number of Problems
                  </span>
                  <div
                    role="group"
                    aria-label="Number of Problems"
                    className="grid grid-cols-3 gap-2"
                  >
                    {PROBLEM_COUNTS.map((n) => {
                      const active = count === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          disabled={isLoading}
                          onClick={() => setCount(n)}
                          className={`h-11 rounded-lg border text-sm font-mono-math tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            active
                              ? 'border-blue-700 bg-blue-50 text-blue-800'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:text-slate-900'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium text-slate-800">
                    Practice Mode
                  </span>
                  <div
                    role="group"
                    aria-label="Practice Mode"
                    className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200"
                  >
                    {PRACTICE_MODES.map((m) => {
                      const active = mode === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={isLoading}
                          onClick={() => setMode(m)}
                          className={`h-9 px-2.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 px-6 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Generating &amp; verifying {count} problems...</span>
                    </>
                  ) : (
                    <>
                      <span>Start Quiz</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
