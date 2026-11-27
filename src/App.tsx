import { useMemo, useState } from 'react';
import { SetupScreen } from './components/SetupScreen';
import { QuizScreen } from './components/QuizScreen';
import { SummaryScreen } from './components/SummaryScreen';
import {
  PRESET_TOPICS,
  type GradeResponse,
  type MathQuestion,
  type QuestionProgress,
  type QuizConfig,
} from './types/quiz';

type ScreenState = 'setup' | 'quiz' | 'summary';

function createInitialProgressMap(
  questions: MathQuestion[]
): Record<number, QuestionProgress> {
  const map: Record<number, QuestionProgress> = {};
  for (const q of questions) {
    map[q.id] = {
      questionId: q.id,
      status: 'unanswered',
      attemptsUsed: 0,
      hintOpened: false,
      submittedAnswers: [],
      disabledOptionIndices: [],
      selectedOptionIndex: null,
      score: 0,
      lastFeedback: null,
    };
  }
  return map;
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('setup');
  const [config, setConfig] = useState<QuizConfig>({
    topic: PRESET_TOPICS[2], // Calculus I (limits and derivatives)
    difficulty: 'Medium',
    count: 5,
    mode: 'Free Response',
  });

  const [questions, setQuestions] = useState<MathQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progressMap, setProgressMap] = useState<Record<number, QuestionProgress>>({});
  const [isRetrySubset, setIsRetrySubset] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalScore = useMemo(() => {
    return questions.reduce((sum, q) => sum + (progressMap[q.id]?.score ?? 0), 0);
  }, [questions, progressMap]);

  const startNewQuiz = async (nextConfig: QuizConfig) => {
    setConfig(nextConfig);
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextConfig),
      });

      const data = (await response.json()) as {
        questions?: MathQuestion[];
        error?: string;
      };

      if (!response.ok || !data.questions || data.questions.length === 0) {
        setError(data.error || 'We could not generate your quiz right now. Please try again.');
        setScreen('setup');
        return;
      }

      setQuestions(data.questions);
      setProgressMap(createInitialProgressMap(data.questions));
      setCurrentIndex(0);
      setIsRetrySubset(false);
      setScreen('quiz');
    } catch {
      setError('Unable to reach the quiz service. Please check your connection and try again.');
      setScreen('setup');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenHint = () => {
    const q = questions[currentIndex];
    if (!q) return;
    setProgressMap((prev) => ({
      ...prev,
      [q.id]: {
        ...prev[q.id],
        hintOpened: true,
      },
    }));
  };

  const handleRevealSolution = () => {
    const q = questions[currentIndex];
    if (!q) return;
    setProgressMap((prev) => ({
      ...prev,
      [q.id]: {
        ...prev[q.id],
        status: 'missed',
        score: 0,
        lastFeedback: null,
      },
    }));
  };

  const applyAttemptOutcome = (
    question: MathQuestion,
    submittedDisplay: string,
    isCorrect: boolean,
    feedback: string | null,
    wrongOptionIdx?: number
  ) => {
    setProgressMap((prev) => {
      const current = prev[question.id];
      const nextAttempts = current.attemptsUsed + 1;
      const nextSubmitted = [...current.submittedAnswers, submittedDisplay];

      if (isCorrect) {
        const earnedScore =
          nextAttempts === 1 && !current.hintOpened ? 1.0 : 0.5;
        return {
          ...prev,
          [question.id]: {
            ...current,
            status: 'correct',
            attemptsUsed: nextAttempts,
            submittedAnswers: nextSubmitted,
            score: earnedScore,
            lastFeedback: feedback,
          },
        };
      }

      const nextDisabledOptions =
        wrongOptionIdx !== undefined
          ? [...current.disabledOptionIndices, wrongOptionIdx]
          : current.disabledOptionIndices;

      if (nextAttempts >= 2) {
        return {
          ...prev,
          [question.id]: {
            ...current,
            status: 'missed',
            attemptsUsed: nextAttempts,
            submittedAnswers: nextSubmitted,
            disabledOptionIndices: nextDisabledOptions,
            score: 0,
            lastFeedback: feedback,
          },
        };
      }

      return {
        ...prev,
        [question.id]: {
          ...current,
          status: 'retry',
          attemptsUsed: nextAttempts,
          submittedAnswers: nextSubmitted,
          disabledOptionIndices: nextDisabledOptions,
          lastFeedback: feedback,
        },
      };
    });
  };

  const handleSubmitFreeResponse = async (answer: string) => {
    const q = questions[currentIndex];
    if (!q || isGrading) return;

    setIsGrading(true);
    try {
      const response = await fetch('/api/quiz/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: {
            question_latex: q.question_latex,
            answer_type: q.answer_type,
            requires_exact_value: q.requires_exact_value,
            canonical_answer: q.canonical_answer,
            canonical_answer_latex: q.canonical_answer_latex,
            equivalent_forms: q.equivalent_forms,
          },
          studentAnswer: answer,
        }),
      });

      const data = (await response.json()) as GradeResponse & { error?: string };
      if (!response.ok) {
        setProgressMap((prev) => ({
          ...prev,
          [q.id]: {
            ...prev[q.id],
            lastFeedback: data.error || 'Could not verify your answer right now. Please try again.',
          },
        }));
        return;
      }

      applyAttemptOutcome(q, answer.trim(), data.isCorrect, data.feedback);
    } catch {
      setProgressMap((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          lastFeedback: 'Could not verify your answer right now. Please try again.',
        },
      }));
    } finally {
      setIsGrading(false);
    }
  };

  const handleSubmitMultipleChoice = (optionIndex: number) => {
    const q = questions[currentIndex];
    if (!q) return;

    const chosenText = q.multiple_choice_options[optionIndex] ?? '';
    const isCorrect = optionIndex === q.correct_option_index;
    applyAttemptOutcome(
      q,
      chosenText,
      isCorrect,
      null,
      isCorrect ? undefined : optionIndex
    );
  };

  const handleNextQuestion = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      setScreen('summary');
    }
  };

  const handleRetryMissedAndPartial = () => {
    const subset = questions.filter((q) => (progressMap[q.id]?.score ?? 0) < 1);
    if (subset.length === 0) return;

    setQuestions(subset);
    setProgressMap(createInitialProgressMap(subset));
    setCurrentIndex(0);
    setIsRetrySubset(true);
    setScreen('quiz');
  };

  if (screen === 'setup') {
    return (
      <SetupScreen
        initialConfig={config}
        isLoading={isGenerating}
        error={error}
        onStartQuiz={startNewQuiz}
      />
    );
  }

  if (screen === 'quiz' && questions[currentIndex]) {
    return (
      <QuizScreen
        topic={config.topic}
        difficulty={config.difficulty}
        mode={config.mode}
        questions={questions}
        currentIndex={currentIndex}
        progressMap={progressMap}
        totalScore={totalScore}
        isGrading={isGrading}
        isRetrySubset={isRetrySubset}
        onSubmitFreeResponse={handleSubmitFreeResponse}
        onSubmitMultipleChoice={handleSubmitMultipleChoice}
        onOpenHint={handleOpenHint}
        onRevealSolution={handleRevealSolution}
        onNextQuestion={handleNextQuestion}
        onExitQuiz={() => setScreen('setup')}
      />
    );
  }

  return (
    <SummaryScreen
      topic={config.topic}
      difficulty={config.difficulty}
      mode={config.mode}
      questions={questions}
      progressMap={progressMap}
      totalScore={totalScore}
      isLoadingNewQuiz={isGenerating}
      onRetryMissedAndPartial={handleRetryMissedAndPartial}
      onNewQuizSameTopic={() => startNewQuiz(config)}
      onChangeTopic={() => setScreen('setup')}
    />
  );
}
