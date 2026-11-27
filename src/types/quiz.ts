export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type PracticeMode = 'Free Response' | 'Multiple Choice';

export type AnswerType = 'number' | 'expression' | 'ordered_pair' | 'interval';

export const PRESET_TOPICS = [
  'College Algebra',
  'Precalculus',
  'Calculus I (limits and derivatives)',
  'Calculus II (integrals and series)',
  'Linear Algebra',
  'Probability and Statistics',
  'Differential Equations',
] as const;

export interface QuizConfig {
  topic: string;
  difficulty: Difficulty;
  count: 3 | 5 | 10;
  mode: PracticeMode;
}

export interface MathQuestion {
  id: number;
  question_latex: string;
  answer_type: AnswerType;
  requires_exact_value: boolean;
  canonical_answer: string;
  canonical_answer_latex: string;
  equivalent_forms: string[];
  multiple_choice_options: string[];
  correct_option_index: number;
  hint_latex: string;
  solution_steps_latex: string[];
}

export type QuestionStatus = 'unanswered' | 'retry' | 'correct' | 'missed';

export interface QuestionProgress {
  questionId: number;
  status: QuestionStatus;
  attemptsUsed: number;
  hintOpened: boolean;
  submittedAnswers: string[];
  disabledOptionIndices: number[];
  selectedOptionIndex: number | null;
  score: number; // 1.0, 0.5, or 0.0
  lastFeedback: string | null;
}

export interface GradeResponse {
  isCorrect: boolean;
  feedback: string;
}
