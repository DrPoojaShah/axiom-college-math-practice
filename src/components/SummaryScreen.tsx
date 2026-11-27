import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { MathText } from './MathText';
import type {
  Difficulty,
  MathQuestion,
  PracticeMode,
  QuestionProgress,
} from '../types/quiz';

interface SummaryScreenProps {
  topic: string;
  difficulty: Difficulty;
  mode: PracticeMode;
  questions: MathQuestion[];
  progressMap: Record<number, QuestionProgress>;
  totalScore: number;
  isLoadingNewQuiz: boolean;
  onRetryMissedAndPartial: () => void;
  onNewQuizSameTopic: () => void;
  onChangeTopic: () => void;
}

function formatScoreValue(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function getEncouragingMessage(percentage: number): string {
  if (percentage >= 80) {
    return 'Great job! You have a solid grasp of this topic.';
  }
  if (percentage >= 50) {
    return 'Good effort! Review the worked steps to lock in the trickier concepts.';
  }
  return 'Keep practicing, try the hints!';
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  topic,
  difficulty,
  mode,
  questions,
  progressMap,
  totalScore,
  isLoadingNewQuiz,
  onRetryMissedAndPartial,
  onNewQuizSameTopic,
  onChangeTopic,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  const maxScore = questions.length;
  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  const hasMissedOrPartial = questions.some(
    (q) => (progressMap[q.id]?.score ?? 0) < 1
  );

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Axiom
          </span>
          <div className="flex items-center gap-2 text-sm text-slate-600 truncate">
            <span className="truncate">{topic}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">{difficulty}</span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline whitespace-nowrap shrink-0">{mode}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Final Score Summary Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-wide text-blue-700">
                Session Complete
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
                Quiz Summary
              </h1>
              <p className="text-base text-slate-600">
                {getEncouragingMessage(percentage)}
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="font-mono-math tabular-nums text-3xl sm:text-4xl font-semibold text-slate-900">
                {formatScoreValue(totalScore)} / {maxScore}{' '}
                <span className="text-slate-500 text-2xl">({percentage}%)</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {hasMissedOrPartial && (
              <button
                type="button"
                disabled={isLoadingNewQuiz}
                onClick={onRetryMissedAndPartial}
                className="h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Retry missed &amp; partial questions</span>
              </button>
            )}

            <button
              type="button"
              disabled={isLoadingNewQuiz}
              onClick={onNewQuizSameTopic}
              className={`h-11 px-5 rounded-lg text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                !hasMissedOrPartial
                  ? 'bg-blue-700 hover:bg-blue-800 text-white'
                  : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {isLoadingNewQuiz ? 'Generating...' : 'New quiz on the same topic'}
              </span>
            </button>

            <button
              type="button"
              disabled={isLoadingNewQuiz}
              onClick={onChangeTopic}
              className="h-11 px-5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Change topic</span>
            </button>
          </div>
        </section>

        {/* Question Breakdown List */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900 px-1">
            Question Breakdown
          </h2>

          <div className="space-y-4">
            {questions.map((q, index) => {
              const prog = progressMap[q.id];
              const score = prog?.score ?? 0;
              const isExpanded = Boolean(expandedIds[q.id]);
              const lastAnswer =
                prog && prog.submittedAnswers.length > 0
                  ? prog.submittedAnswers[prog.submittedAnswers.length - 1]
                  : null;

              let statusLabel = 'Missed — 0 pts';
              let statusClass = 'text-red-800 bg-red-50 border-red-200';
              let StatusIcon = XCircle;

              if (score === 1) {
                statusLabel = 'Correct — 1 pt';
                statusClass = 'text-emerald-800 bg-emerald-50 border-emerald-200';
                StatusIcon = CheckCircle2;
              } else if (score === 0.5) {
                statusLabel = 'Partial — 0.5 pts';
                statusClass = 'text-amber-800 bg-amber-50 border-amber-200';
                StatusIcon = AlertCircle;
              }

              return (
                <article
                  key={q.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900">
                      Question {index + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${statusClass}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  <div className="text-base text-slate-900 leading-relaxed">
                    <MathText text={q.question_latex} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                    <div>
                      <span className="block text-xs text-slate-500 mb-1">
                        Your Submitted Answer
                      </span>
                      {lastAnswer ? (
                        <div className="text-slate-800 font-medium overflow-x-auto">
                          {mode === 'Multiple Choice' ? (
                            <MathText text={lastAnswer} />
                          ) : (
                            <span className="font-mono-math">{lastAnswer}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">
                          Solution revealed directly
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs text-slate-500 mb-1">
                        Verified Answer
                      </span>
                      <div className="text-slate-900 font-medium overflow-x-auto">
                        <MathText text={q.canonical_answer_latex} />
                      </div>
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => toggleExpand(q.id)}
                      className="text-sm font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-4 h-4 shrink-0" />
                          <span>Hide Solution</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4 shrink-0" />
                          <span>Review Solution</span>
                        </>
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
                        <h3 className="text-xs font-semibold text-slate-700">
                          Worked Steps
                        </h3>
                        <ol className="space-y-2.5 list-decimal list-inside text-sm text-slate-700 leading-relaxed">
                          {q.solution_steps_latex.map((step, sIdx) => (
                            <li key={sIdx} className="pl-1">
                              <MathText text={step} />
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
