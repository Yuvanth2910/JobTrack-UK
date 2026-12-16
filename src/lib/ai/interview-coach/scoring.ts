import type {
  InterviewAnswerRecord,
} from "./schema";

export function calculateInterviewScore(
  records: readonly InterviewAnswerRecord[]
) {
  const totalQuestions = records.length;

  const totalScore = records.reduce(
    (sum, record) => sum + record.feedback.score,
    0
  );

  const maximumScore = totalQuestions * 10;

  const averageScore = totalQuestions
    ? Math.round(
        (totalScore / totalQuestions) * 10
      ) / 10
    : null;

  const percentage = maximumScore
    ? Math.round((totalScore / maximumScore) * 100)
    : null;

  const strongAnswers = records.filter(
    (record) => record.feedback.score >= 7
  ).length;

  const adequateAnswers = records.filter(
    (record) =>
      record.feedback.score >= 5 &&
      record.feedback.score < 7
  ).length;

  const improvementAnswers = records.filter(
    (record) => record.feedback.score < 5
  ).length;

  const performance =
    percentage === null
      ? "Not assessed"
      : percentage >= 90
        ? "Excellent"
        : percentage >= 70
          ? "Good"
          : percentage >= 50
            ? "Developing"
            : "Needs practice";

  return {
    totalQuestions,
    totalScore,
    maximumScore,
    averageScore,
    percentage,
    strongAnswers,
    adequateAnswers,
    improvementAnswers,
    performance,
  };
}

export function collectInterviewRecommendations(
  records: readonly InterviewAnswerRecord[]
) {
  function unique(items: string[]) {
    const seen = new Set<string>();

    return items.filter((item) => {
      const key = item
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

      if (!key || seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
  }

  return {
    strengths: unique(
      records.flatMap(
        (record) => record.feedback.strengths
      )
    ),

    improvementAreas: unique(
      records.flatMap(
        (record) => record.feedback.improvementAreas
      )
    ),

    practiceTips: unique(
      records.flatMap(
        (record) => record.feedback.practiceTips
      )
    ),
  };
}
