import type { IExporter, Workflow, WorkflowStep } from '@worktrace/shared';

export class DslExporter implements IExporter {
  readonly format = 'dsl';
  readonly mimeType = 'text/plain';
  readonly fileExtension = '.txt';

  export(workflow: Workflow): string {
    const lines: string[] = [];

    lines.push(`WORKFLOW: ${workflow.title}`);
    lines.push(`GOAL: ${workflow.goal}`);
    lines.push('');

    // Preconditions
    if (workflow.preconditions.length > 0) {
      lines.push('PRECONDITIONS:');
      for (const pre of workflow.preconditions) {
        lines.push(`  - ${pre}`);
      }
      lines.push('');
    }

    // Steps
    lines.push('STEPS:');
    for (const step of workflow.steps) {
      lines.push(this.formatStep(step));
    }

    // Postconditions
    if (workflow.postconditions.length > 0) {
      lines.push('POSTCONDITIONS:');
      for (const post of workflow.postconditions) {
        lines.push(`  - ${post}`);
      }
      lines.push('');
    }

    // Metadata
    lines.push('METADATA:');
    lines.push(`  Application: ${workflow.metadata.application}`);
    lines.push(`  Total Steps: ${workflow.metadata.totalSteps}`);
    lines.push(`  Average Confidence: ${workflow.metadata.averageConfidence}`);
    lines.push(`  Generated: ${workflow.generatedAt}`);

    return lines.join('\n');
  }

  private formatStep(step: WorkflowStep): string {
    const parts: string[] = [];
    const num = step.index + 1;
    const location = step.target.location ? ` in ${step.target.location}` : '';

    parts.push(
      `  ${num}. [${step.action.toUpperCase()}] "${step.target.label}" ${step.target.elementType}${location}`,
    );

    if (step.value) {
      parts.push(`     → Value: ${step.value}`);
    }

    if (step.expectedResult) {
      parts.push(`     → Expected: ${step.expectedResult}`);
    }

    const reviewFlag = step.needsReview ? ' ⚠ NEEDS REVIEW' : '';
    parts.push(`     # Confidence: ${step.confidence}${reviewFlag}`);

    parts.push('');
    return parts.join('\n');
  }
}
