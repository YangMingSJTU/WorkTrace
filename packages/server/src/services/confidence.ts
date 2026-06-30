import type { WorkflowStep } from '@worktrace/shared';

/**
 * Calculate the arithmetic mean confidence across all workflow steps.
 * Returns 0 if the steps array is empty.
 */
export function calculateAverageConfidence(steps: WorkflowStep[]): number {
  if (steps.length === 0) return 0;
  const sum = steps.reduce((acc, step) => acc + step.confidence, 0);
  return sum / steps.length;
}

/**
 * Count how many steps have confidence below the given threshold.
 */
export function countLowConfidenceSteps(
  steps: WorkflowStep[],
  threshold: number,
): number {
  return steps.filter((step) => step.confidence < threshold).length;
}

/**
 * Return a new array of steps with `needsReview` set to true for any step
 * whose confidence is below the threshold.
 */
export function flagReviewSteps(
  steps: WorkflowStep[],
  threshold: number,
): WorkflowStep[] {
  return steps.map((step) => ({
    ...step,
    needsReview: step.confidence < threshold,
  }));
}
