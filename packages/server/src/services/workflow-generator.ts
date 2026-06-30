import { nanoid } from 'nanoid';
import type { Workflow, WorkflowStep, WorkflowGenerationProgress, WorkflowQuestion } from '@worktrace/shared';
import { DEFAULT_CONFIDENCE_THRESHOLD } from '@worktrace/shared';
import { storage } from '../app.js';
import { getDefaultProvider } from './llm/factory.js';
import { buildFramePairPrompt, buildWorkflowSynthesisPrompt } from '../prompts/workflow-gen.js';
import {
  calculateAverageConfidence,
  countLowConfidenceSteps,
  flagReviewSteps,
} from './confidence.js';

// ── In-memory progress tracking ─────────────────────────────────────

const progressMap = new Map<string, WorkflowGenerationProgress>();
const answerResolvers = new Map<string, (answer: string) => void>();

export function getGenerationProgress(projectId: string): WorkflowGenerationProgress {
  return progressMap.get(projectId) ?? { status: 'idle', currentFrame: 0, totalFrames: 0 };
}

export function submitAnswer(projectId: string, answer: string): boolean {
  const resolver = answerResolvers.get(projectId);
  if (!resolver) return false;
  resolver(answer);
  answerResolvers.delete(projectId);
  return true;
}

// ── Wait for user answer ────────────────────────────────────────────

function waitForAnswer(projectId: string): Promise<string> {
  return new Promise((resolve) => {
    answerResolvers.set(projectId, resolve);
  });
}

// ── Main generator ──────────────────────────────────────────────────

export class WorkflowGenerator {
  async generateWorkflow(projectId: string): Promise<Workflow> {
    const project = await storage.getProject(projectId);
    if (!project) throw new Error(`Project not found: ${projectId}`);

    const frames = await storage.listFrames(projectId);
    if (frames.length < 2) throw new Error('At least 2 frames are required to generate a workflow');

    const progress: WorkflowGenerationProgress = {
      status: 'generating',
      currentFrame: 0,
      totalFrames: frames.length,
    };
    progressMap.set(projectId, progress);

    try {
      const provider = await getDefaultProvider();
      const startTime = Date.now();

      // Load all frame images
      const frameImages: Buffer[] = [];
      for (const frame of frames) {
        const img = await storage.getFrameImage(projectId, frame.id);
        if (!img) throw new Error(`Frame image not found: ${frame.id}`);
        frameImages.push(img);
      }

      // Process frame pairs sequentially
      const pairResults: { frameIndex: number; action: Record<string, unknown>; userAnswer?: string }[] = [];

      for (let i = 0; i < frames.length - 1; i++) {
        progress.currentFrame = i;
        progress.status = 'generating';
        progress.question = undefined;

        const prompt = buildFramePairPrompt(
          project.globalGoal,
          i,
          frames.length,
          frames[i].description,
          frames[i + 1].description,
        );

        const response = await provider.compareFrames(frameImages[i], frameImages[i + 1], prompt);
        const parsed = response.parsed as Record<string, unknown> | null;

        if (!parsed) {
          pairResults.push({
            frameIndex: i,
            action: { action: 'unknown', target: { elementType: 'other', label: 'unknown', location: '' }, description: 'Could not analyze this transition', value: null },
          });
          continue;
        }

        // Check if LLM is confident
        if (parsed.confident === false && parsed.question) {
          const question: WorkflowQuestion = {
            id: nanoid(),
            frameIndex: i,
            question: parsed.question as string,
            options: parsed.options as string[] | undefined,
            context: parsed.context as string | undefined,
          };

          progress.status = 'waiting_for_input';
          progress.question = question;

          // Wait for user answer
          const answer = await waitForAnswer(projectId);

          pairResults.push({
            frameIndex: i,
            action: parsed.action as Record<string, unknown> ?? { action: 'unknown', target: { elementType: 'other', label: 'unknown' }, description: answer },
            userAnswer: answer,
          });
        } else {
          pairResults.push({
            frameIndex: i,
            action: parsed.action as Record<string, unknown> ?? parsed,
          });
        }
      }

      // Synthesize final workflow
      progress.status = 'generating';
      progress.currentFrame = frames.length - 1;
      progress.question = undefined;

      const synthesisPrompt = buildWorkflowSynthesisPrompt(project.globalGoal, pairResults);
      const synthesisResponse = await provider.generateText(synthesisPrompt);
      const duration = Date.now() - startTime;

      const workflowData = synthesisResponse.parsed as Partial<Workflow> | null;
      if (!workflowData || typeof workflowData !== 'object') {
        throw new Error('Failed to parse workflow from LLM response');
      }

      const threshold = project.settings?.confidenceThreshold ?? DEFAULT_CONFIDENCE_THRESHOLD;

      const steps: WorkflowStep[] = flagReviewSteps(
        (workflowData.steps ?? []).map((s, i) => ({
          ...s,
          id: s.id || nanoid(),
          index: i,
          sourceFrameIds: s.sourceFrameIds?.length ? s.sourceFrameIds : [frames[Math.min(i, frames.length - 1)].id],
          needsReview: false,
        })) as WorkflowStep[],
        threshold,
      );

      const workflow: Workflow = {
        id: nanoid(),
        projectId,
        version: 1,
        title: workflowData.title ?? project.name,
        goal: workflowData.goal ?? project.globalGoal,
        preconditions: workflowData.preconditions ?? [],
        steps,
        postconditions: workflowData.postconditions ?? [],
        metadata: {
          application: workflowData.metadata?.application ?? '',
          totalSteps: steps.length,
          averageConfidence: calculateAverageConfidence(steps),
          lowConfidenceSteps: countLowConfidenceSteps(steps, threshold),
          generationModel: synthesisResponse.model,
          generationDuration: duration,
        },
        generatedAt: new Date().toISOString(),
      };

      await storage.saveWorkflow(projectId, workflow);
      await storage.updateProject(projectId, { status: 'workflow_generated' });

      progress.status = 'completed';
      return workflow;
    } catch (err) {
      progress.status = 'error';
      progress.error = (err as Error).message;
      throw err;
    }
  }
}
