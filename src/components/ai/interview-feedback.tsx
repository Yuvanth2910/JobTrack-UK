import {
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  BookOpen,
  Target,
} from "lucide-react";

import type { ReactNode } from "react";

import type {
  InterviewAnswerRecord,
} from "@/lib/ai/interview-coach/schema";

export function getScoreLabel(score: number) {
  if (score >= 9) return "Excellent answer";
  if (score >= 7) return "Good answer";
  if (score >= 5) return "Adequate answer";
  if (score >= 3) return "Needs improvement";

  return "More practice recommended";
}

function FeedbackList({
  title,
  items,
  icon,
}: {
  title: string;
  items: string[];
  icon: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-background p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {icon}
        {title}
      </h3>

      {items.length ? (
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          No additional points identified.
        </p>
      )}
    </section>
  );
}

export function InterviewFeedback({
  record,
}: {
  record: InterviewAnswerRecord;
}) {
  const { question, answer, feedback } = record;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">
            Answer feedback
          </h2>

          <p className="text-sm text-muted">
            {getScoreLabel(feedback.score)}
          </p>
        </div>

        <div className="text-right">
          <p className="text-4xl font-bold text-primary">
            {feedback.score}/10
          </p>

          <p className="text-xs text-muted">
            Practice score
          </p>
        </div>
      </div>

      <progress
        value={feedback.score}
        max={10}
        aria-label="Answer practice score"
        className="h-2 w-full accent-primary"
      />

      <section className="space-y-2 rounded-xl border border-border bg-background p-4">
        <h3 className="text-sm font-semibold text-foreground">
          Question
        </h3>

        <p className="text-sm leading-relaxed text-foreground">
          {question.question}
        </p>
      </section>

      <details className="rounded-xl border border-border bg-background p-4">
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Review your submitted answer
        </summary>

        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
          {answer}
        </p>
      </details>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">
          Overall assessment
        </h3>

        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
          {feedback.assessment}
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <FeedbackList
          title="Strengths"
          items={feedback.strengths}
          icon={<CheckCircle2 className="h-5 w-5 text-success" />}
        />

        <FeedbackList
          title="Improvement areas"
          items={feedback.improvementAreas}
          icon={<AlertCircle className="h-5 w-5 text-warning" />}
        />

        <FeedbackList
          title="Missing points"
          items={feedback.missingPoints}
          icon={<Target className="h-5 w-5 text-primary" />}
        />

        <FeedbackList
          title="Practice recommendations"
          items={feedback.practiceTips}
          icon={<Lightbulb className="h-5 w-5 text-primary" />}
        />
      </div>

      <section className="space-y-3 rounded-xl border border-primary/20 bg-surface-secondary p-5">
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <BookOpen className="h-5 w-5 text-primary" />
          Suggested answer
        </h3>

        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
          {feedback.suggestedAnswer}
        </p>

        <p className="text-xs text-muted">
          Use this as a learning example. Adapt it to
          your own knowledge and genuine experience.
        </p>
      </section>

      <p className="text-xs text-muted">
        AI-generated feedback may contain inaccuracies.
        This score is for practice, not a hiring prediction.
      </p>
    </div>
  );
}
