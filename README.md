# Axiom — College Math Practice

**Live app:** https://axiom-college-math-practice.ai.studio

Axiom is an AI-powered self-study app for college mathematics. Students choose a topic and difficulty, solve freshly generated problems, get instant feedback, and review step-by-step solutions.

## Why I built it
As a math instructor (Ph.D., Applied Mathematics), I spent hours writing practice problems and checking every answer. Axiom gives students unlimited, verified practice at the right level, without manual problem writing and grading.

## Features
- **7 topics:** College Algebra, Precalculus, Calculus I & II, Linear Algebra, Probability & Statistics, Differential Equations, plus custom topics
- **3 difficulty levels** with clear definitions (Easy, Medium, Hard)
- **Free response or multiple choice** modes
- **Smart answer checking:** accepts equivalent forms (1/2, 0.5, x = 0.5), ordered pairs, intervals, and decimals within ±0.01
- **Hints, two attempts, and partial credit** (1 / 0.5 / 0 points)
- **Step-by-step worked solutions** with clean math formatting (KaTeX)
- **End-of-quiz summary** with per-question review and "retry missed & partial questions"

## How it works
1. Gemini generates problems in a structured JSON format.
2. Each problem is solved and verified before it is shown.
3. Student answers are graded for mathematical equivalence, not exact text matching.

## Built with
Google AI Studio · Gemini API · React · TypeScript · KaTeX · Node.js

## What I learned
- Planning an app with AI before building ("fix the plan, not the build")
- Testing AI output against real math, and turning each fix into a standing rule
- Publishing and sharing a working prototype

## Author
**Dr. Pooja Shah** · [LinkedIn](https://www.linkedin.com/in/drpoojashah)
