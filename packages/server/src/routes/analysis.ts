import type { FastifyPluginAsync } from 'fastify';
import { storage } from '../app.js';
import { UIAnalyzer } from '../services/ui-analyzer.js';
import { StateDiffer } from '../services/state-differ.js';

// ── In-memory progress tracker ────────────────────────────────────────

interface AnalysisProgress {
  status: 'analyzing' | 'analyzed' | 'error';
  uiAnalysis: { completed: number; failed: number; total: number };
  stateDiffs: { completed: number; failed: number; total: number };
  error?: string;
}

const analysisJobs = new Map<string, AnalysisProgress>();

// ── Routes ────────────────────────────────────────────────────────────

const analysisRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /api/v1/projects/:id/analyze — start async analysis pipeline
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/analyze',
    async (request, reply) => {
      const projectId = request.params.id;
      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      // Prevent duplicate concurrent runs
      const existing = analysisJobs.get(projectId);
      if (existing && existing.status === 'analyzing') {
        return reply.status(409).send({
          error: 'Analysis is already running for this project',
        });
      }

      const frames = await storage.listFrames(projectId);
      const totalFrames = frames.length;
      const totalDiffs = Math.max(0, totalFrames - 1);

      if (totalFrames === 0) {
        return reply.status(400).send({
          error: 'No frames uploaded. Please upload at least one frame before analysis.',
        });
      }

      // Initialise progress
      const progress: AnalysisProgress = {
        status: 'analyzing',
        uiAnalysis: { completed: 0, failed: 0, total: totalFrames },
        stateDiffs: { completed: 0, failed: 0, total: totalDiffs },
      };
      analysisJobs.set(projectId, progress);

      // Update project status synchronously so the caller sees it immediately
      await storage.updateProject(projectId, { status: 'analyzing' });

      // Fire-and-forget — run analysis asynchronously
      void runAnalysis(projectId, progress, fastify.log);

      return reply.send({ status: 'started' });
    },
  );

  // GET /api/v1/projects/:id/analysis/status — poll progress
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/analysis/status',
    async (request, reply) => {
      const projectId = request.params.id;
      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const progress = analysisJobs.get(projectId);
      if (progress) {
        return reply.send({
          status: progress.status,
          progress: {
            uiAnalysis: progress.uiAnalysis,
            stateDiffs: progress.stateDiffs,
          },
          ...(progress.error ? { error: progress.error } : {}),
        });
      }

      // Fallback: no in-memory entry (e.g. after server restart)
      // Check if analysis results already exist in storage before declaring error
      if (project.status === 'analyzing' || project.status === 'error') {
        const frames = await storage.listFrames(projectId);
        const existingAnalyses = await Promise.all(
          frames.map((f) => storage.getUIAnalysis(projectId, f.id)),
        );
        const hasResults = existingAnalyses.some((a) => a !== null && a !== undefined);

        if (hasResults) {
          // Analysis actually completed but status wasn't updated — fix it
          await storage.updateProject(projectId, { status: 'analyzed' });
          return reply.send({
            status: 'analyzed',
            progress: {
              uiAnalysis: { completed: frames.length, failed: 0, total: frames.length },
              stateDiffs: { completed: Math.max(0, frames.length - 1), failed: 0, total: Math.max(0, frames.length - 1) },
            },
          });
        }

        // No results exist — genuinely failed or interrupted
        if (project.status === 'analyzing') {
          await storage.updateProject(projectId, { status: 'error' as any });
        }
        return reply.send({
          status: 'error',
          progress: {
            uiAnalysis: { completed: 0, failed: 0, total: 0 },
            stateDiffs: { completed: 0, failed: 0, total: 0 },
          },
          error: 'Analysis was interrupted or failed. Please retry.',
        });
      }

      return reply.send({
        status: project.status === 'analyzed' || project.status === 'workflow_generated'
          ? project.status
          : 'idle',
        progress: {
          uiAnalysis: { completed: 0, failed: 0, total: 0 },
          stateDiffs: { completed: 0, failed: 0, total: 0 },
        },
      });
    },
  );

  // GET /api/v1/projects/:id/frames/:frameId/analysis — get single frame analysis
  fastify.get<{ Params: { id: string; frameId: string } }>(
    '/api/v1/projects/:id/frames/:frameId/analysis',
    async (request, reply) => {
      const { id: projectId, frameId } = request.params;

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const analysis = await storage.getUIAnalysis(projectId, frameId);
      if (!analysis) {
        return reply.status(404).send({ error: 'Analysis not found for this frame' });
      }

      return reply.send(analysis);
    },
  );

  // GET /api/v1/projects/:id/diffs — list all state diffs
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/diffs',
    async (request, reply) => {
      const projectId = request.params.id;

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const diffs = await storage.listStateDiffs(projectId);
      return reply.send(diffs);
    },
  );
};

// ── Async pipeline runner ─────────────────────────────────────────────

async function runAnalysis(
  projectId: string,
  progress: AnalysisProgress,
  log: { error: (...args: unknown[]) => void },
): Promise<void> {
  try {
    const project = await storage.getProject(projectId);

    // Phase 1 — UI analysis
    const uiAnalyzer = new UIAnalyzer();
    const analysisResults = await uiAnalyzer.analyzeProject(projectId, {
      onFrameComplete: () => {
        progress.uiAnalysis.completed += 1;
      },
      onFrameFailed: (_frameId, _error) => {
        progress.uiAnalysis.failed += 1;
      },
    });

    // Phase 2 — State diffs
    const stateDiffer = new StateDiffer();
    const diffs = await stateDiffer.diffProject(
      projectId,
      {
        onDiffComplete: () => {
          progress.stateDiffs.completed += 1;
        },
        onDiffFailed: (_pair, _error) => {
          progress.stateDiffs.failed += 1;
        },
      },
      project?.globalGoal,
    );

    // Mark complete
    progress.status = 'analyzed';
    await storage.updateProject(projectId, { status: 'analyzed' });
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : 'Unknown analysis error';
    progress.status = 'error';
    progress.error = errorMessage;
    await storage.updateProject(projectId, { status: 'error' as any });
    log.error({ err, projectId }, 'Analysis pipeline failed');
  }
}

export default analysisRoutes;
