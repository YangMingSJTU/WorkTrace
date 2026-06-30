import { nanoid } from 'nanoid';
import type { WorkflowEvaluation, StepEvaluation, WorkflowStep } from '@worktrace/shared';
import { storage } from '../app.js';
import { getDefaultProvider } from './llm/factory.js';
import { buildEvaluationPrompt } from '../prompts/evaluation.js';

export class WorkflowEvaluator {
  async evaluate(projectId: string, executionId: string): Promise<WorkflowEvaluation> {
    const workflow = await storage.getWorkflow(projectId);
    if (!workflow) throw new Error('Workflow not found');

    const execution = await storage.getExecution(projectId, executionId);
    if (!execution) throw new Error('Execution record not found');

    const steps = workflow.steps.map(s => ({
      index: s.index,
      description: s.description,
      expectedResult: s.expectedResult,
    }));

    const stepReports = execution.actions
      .filter(a => a.stepStatus)
      .map(a => ({
        stepIndex: a.stepIndex!,
        status: a.stepStatus!,
        actualResult: a.actualResult,
        matchesExpected: a.matchesExpected,
      }));

    const prompt = buildEvaluationPrompt(
      workflow.title,
      workflow.goal,
      steps,
      stepReports,
      execution.status,
      execution.error,
    );

    const provider = await getDefaultProvider();
    const response = await provider.generateText(prompt);

    const parsed = response.parsed as {
      overallScore?: number;
      summary?: string;
      stepEvaluations?: StepEvaluation[];
    } | null;

    if (!parsed || !parsed.stepEvaluations) {
      throw new Error('Failed to parse evaluation from LLM response');
    }

    const evaluation: WorkflowEvaluation = {
      id: nanoid(),
      projectId,
      executionId,
      overallScore: parsed.overallScore ?? 0,
      stepEvaluations: parsed.stepEvaluations,
      summary: parsed.summary ?? '',
      evaluatedAt: new Date().toISOString(),
    };

    return evaluation;
  }

  async applyImprovements(
    projectId: string,
    evaluation: WorkflowEvaluation,
    stepIndices: number[],
  ): Promise<void> {
    const workflow = await storage.getWorkflow(projectId);
    if (!workflow) throw new Error('Workflow not found');

    for (const idx of stepIndices) {
      const stepEval = evaluation.stepEvaluations.find(e => e.stepIndex === idx);
      if (!stepEval?.suggestedChanges) continue;

      const step = workflow.steps.find(s => s.index === idx);
      if (!step) continue;

      const changes = stepEval.suggestedChanges;
      if (changes.description) step.description = changes.description;
      if (changes.expectedResult) step.expectedResult = changes.expectedResult;
      if (changes.action) step.action = changes.action;
      if (changes.target) step.target = { ...step.target, ...changes.target };
      if (changes.value !== undefined) step.value = changes.value;
      if (changes.notes) step.notes = changes.notes;
    }

    workflow.version += 1;
    workflow.editedAt = new Date().toISOString();
    await storage.saveWorkflow(projectId, workflow);
  }
}
