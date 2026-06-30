import type { UIAnalysisResult } from '@worktrace/shared';
import { storage } from '../app.js';
import { getDefaultProvider } from './llm/factory.js';
import { buildUIAnalysisPrompt } from '../prompts/ui-analysis.js';
import { pMap, withRetry } from '../utils/concurrency.js';
import { LLMError } from '../utils/llm-errors.js';

const LLM_CONCURRENCY = 3;

export interface AnalysisCallbacks {
  onFrameComplete?: () => void;
  onFrameFailed?: (frameId: string, error: string) => void;
}

export class UIAnalyzer {
  async analyzeProject(
    projectId: string,
    callbacks?: AnalysisCallbacks,
  ): Promise<UIAnalysisResult[]> {
    const project = await storage.getProject(projectId);
    if (!project) {
      throw new Error(`Project not found: ${projectId}`);
    }

    const frames = await storage.listFrames(projectId);
    if (frames.length === 0) {
      return [];
    }

    const provider = await getDefaultProvider();

    const settled = await pMap(
      frames,
      async (frame) => {
        const imageBuffer = await storage.getFrameImage(projectId, frame.id);
        if (!imageBuffer) {
          throw new Error(`Image not found for frame ${frame.id}`);
        }

        const prompt = buildUIAnalysisPrompt(
          project.globalGoal,
          frame.description,
        );

        const result = await withRetry(
          async () => {
            let response = await provider.analyzeUI(imageBuffer, prompt);
            let parsed = response.parsed as UIAnalysisResult | null;

            if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.elements)) {
              const retryPrompt = `${prompt}\n\nPlease return valid JSON only`;
              response = await provider.analyzeUI(imageBuffer, retryPrompt);
              parsed = response.parsed as UIAnalysisResult | null;
            }

            if (!parsed || typeof parsed !== 'object') {
              throw new LLMError(
                `Failed to parse UI analysis for frame ${frame.id}`,
                'parse',
                true,
              );
            }

            return {
              ...parsed,
              frameId: frame.id,
              analyzedAt: new Date().toISOString(),
              llmProvider: provider.name,
              llmModel: response.model,
            } as UIAnalysisResult;
          },
          {
            maxRetries: 2,
            delays: [1000, 3000],
            shouldRetry: (err) => err instanceof LLMError && err.retryable,
          },
        );

        await storage.saveUIAnalysis(projectId, result);
        callbacks?.onFrameComplete?.();
        return result;
      },
      LLM_CONCURRENCY,
    );

    const results: UIAnalysisResult[] = [];
    const errors: string[] = [];
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        results.push(outcome.value);
      } else {
        const msg = outcome.reason?.message ?? String(outcome.reason);
        errors.push(msg);
        const frameId = (outcome.reason as any)?.frameId ?? 'unknown';
        callbacks?.onFrameFailed?.(frameId, msg);
      }
    }

    if (results.length === 0 && frames.length > 0) {
      throw new Error(`All ${frames.length} frame(s) failed UI analysis: ${errors[0]}`);
    }

    return results;
  }
}
