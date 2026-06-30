import { nanoid } from 'nanoid';
import type { StateDiff } from '@worktrace/shared';
import { storage } from '../app.js';
import { getDefaultProvider } from './llm/factory.js';
import { buildStateDiffPrompt } from '../prompts/state-diff.js';
import { pMap, withRetry } from '../utils/concurrency.js';
import { LLMError } from '../utils/llm-errors.js';

const LLM_CONCURRENCY = 3;

export interface DiffCallbacks {
  onDiffComplete?: () => void;
  onDiffFailed?: (pairLabel: string, error: string) => void;
}

export class StateDiffer {
  async diffProject(
    projectId: string,
    callbacks?: DiffCallbacks,
    globalGoal?: string,
  ): Promise<StateDiff[]> {
    const frames = await storage.listFrames(projectId);
    if (frames.length < 2) {
      return [];
    }

    const provider = await getDefaultProvider();

    const pairs: Array<[typeof frames[0], typeof frames[0]]> = [];
    for (let i = 0; i < frames.length - 1; i++) {
      pairs.push([frames[i], frames[i + 1]]);
    }

    const settled = await pMap(
      pairs,
      async ([frameA, frameB]) => {
        const [imageA, imageB] = await Promise.all([
          storage.getFrameImage(projectId, frameA.id),
          storage.getFrameImage(projectId, frameB.id),
        ]);

        if (!imageA) throw new Error(`Image not found for frame ${frameA.id}`);
        if (!imageB) throw new Error(`Image not found for frame ${frameB.id}`);

        const [analysisA, analysisB] = await Promise.all([
          storage.getUIAnalysis(projectId, frameA.id),
          storage.getUIAnalysis(projectId, frameB.id),
        ]);

        const prompt = buildStateDiffPrompt(
          analysisA?.summary ?? '',
          analysisB?.summary ?? '',
          frameA.description,
          frameB.description,
          globalGoal,
        );

        const diff = await withRetry(
          async () => {
            const response = await provider.compareFrames(imageA, imageB, prompt);
            const parsed = response.parsed as Omit<
              StateDiff,
              'id' | 'projectId' | 'fromFrameId' | 'toFrameId' | 'fromFrameIndex' | 'toFrameIndex' | 'analyzedAt'
            > | null;

            if (!parsed || typeof parsed !== 'object') {
              throw new LLMError(
                `Failed to parse state diff between frames ${frameA.id} and ${frameB.id}`,
                'parse',
                true,
              );
            }

            return {
              ...parsed,
              id: nanoid(),
              projectId,
              fromFrameId: frameA.id,
              toFrameId: frameB.id,
              fromFrameIndex: frameA.index,
              toFrameIndex: frameB.index,
              analyzedAt: new Date().toISOString(),
            } as StateDiff;
          },
          {
            maxRetries: 2,
            delays: [1000, 3000],
            shouldRetry: (err) => err instanceof LLMError && err.retryable,
          },
        );

        await storage.saveStateDiff(projectId, diff);
        callbacks?.onDiffComplete?.();
        return diff;
      },
      LLM_CONCURRENCY,
    );

    const diffs: StateDiff[] = [];
    const errors: string[] = [];
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        diffs.push(outcome.value);
      } else {
        const msg = outcome.reason?.message ?? String(outcome.reason);
        errors.push(msg);
        callbacks?.onDiffFailed?.('pair', msg);
      }
    }

    if (diffs.length === 0 && pairs.length > 0) {
      throw new Error(`All ${pairs.length} diff(s) failed: ${errors[0]}`);
    }

    return diffs;
  }
}
