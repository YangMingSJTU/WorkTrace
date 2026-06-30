import type { FastifyPluginAsync } from 'fastify';
import { nanoid } from 'nanoid';
import {
  updateStepSchema,
  addStepSchema,
  reorderStepsSchema,
} from '@worktrace/shared';
import type { Workflow, WorkflowStep } from '@worktrace/shared';
import { storage } from '../app.js';
import { WorkflowGenerator, getGenerationProgress, submitAnswer } from '../services/workflow-generator.js';
import { WorkflowEvaluator } from '../services/workflow-evaluator.js';
import { getDefaultProvider } from '../services/llm/factory.js';
import type { WorkflowEvaluation } from '@worktrace/shared';

const workflowRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /api/v1/projects/:id/workflow/generate — start async generation
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/generate',
    async (request, reply) => {
      const projectId = request.params.id;
      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const generator = new WorkflowGenerator();
      void generator.generateWorkflow(projectId).catch(() => {});

      return reply.status(202).send({ status: 'started' });
    },
  );

  // GET /api/v1/projects/:id/workflow/generation-status — poll progress
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/generation-status',
    async (request, reply) => {
      const projectId = request.params.id;
      return reply.send(getGenerationProgress(projectId));
    },
  );

  // POST /api/v1/projects/:id/workflow/answer — submit user answer
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/answer',
    async (request, reply) => {
      const projectId = request.params.id;
      const { answer } = request.body as { answer: string };
      const ok = submitAnswer(projectId, answer);
      if (!ok) {
        return reply.status(400).send({ error: 'No pending question' });
      }
      return reply.send({ status: 'accepted' });
    },
  );

  // GET /api/v1/projects/:id/workflow — get workflow
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow',
    async (request, reply) => {
      const projectId = request.params.id;
      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const workflow = await storage.getWorkflow(projectId);
      if (!workflow) {
        return reply.status(404).send({ error: 'Workflow not found' });
      }

      return reply.send(workflow);
    },
  );

  // PATCH /api/v1/projects/:id/workflow/steps/:stepId — update step
  fastify.patch<{ Params: { id: string; stepId: string } }>(
    '/api/v1/projects/:id/workflow/steps/:stepId',
    async (request, reply) => {
      const { id: projectId, stepId } = request.params;

      const workflow = await getWorkflowOrFail(projectId, reply);
      if (!workflow) return;

      const parsed = updateStepSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      const stepIndex = workflow.steps.findIndex((s) => s.id === stepId);
      if (stepIndex < 0) {
        return reply.status(404).send({ error: 'Step not found' });
      }

      workflow.steps[stepIndex] = {
        ...workflow.steps[stepIndex],
        ...parsed.data,
      } as WorkflowStep;

      workflow.version += 1;
      workflow.editedAt = new Date().toISOString();

      await storage.saveWorkflow(projectId, workflow);
      return reply.send(workflow);
    },
  );

  // DELETE /api/v1/projects/:id/workflow/steps/:stepId — remove step
  fastify.delete<{ Params: { id: string; stepId: string } }>(
    '/api/v1/projects/:id/workflow/steps/:stepId',
    async (request, reply) => {
      const { id: projectId, stepId } = request.params;

      const workflow = await getWorkflowOrFail(projectId, reply);
      if (!workflow) return;

      const stepIndex = workflow.steps.findIndex((s) => s.id === stepId);
      if (stepIndex < 0) {
        return reply.status(404).send({ error: 'Step not found' });
      }

      workflow.steps.splice(stepIndex, 1);

      // Re-index remaining steps
      workflow.steps.forEach((s, i) => {
        s.index = i;
      });

      workflow.version += 1;
      workflow.editedAt = new Date().toISOString();
      workflow.metadata.totalSteps = workflow.steps.length;

      await storage.saveWorkflow(projectId, workflow);
      return reply.send(workflow);
    },
  );

  // POST /api/v1/projects/:id/workflow/steps — add step
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/steps',
    async (request, reply) => {
      const projectId = request.params.id;

      const workflow = await getWorkflowOrFail(projectId, reply);
      if (!workflow) return;

      const parsed = addStepSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      const { afterIndex, ...stepData } = parsed.data;
      const insertAt = afterIndex + 1;

      const newStep: WorkflowStep = {
        id: nanoid(),
        index: insertAt,
        action: stepData.action as WorkflowStep['action'],
        target: {
          elementType: stepData.target.elementType as WorkflowStep['target']['elementType'],
          label: stepData.target.label,
          location: stepData.target.location,
        },
        value: stepData.value,
        description: stepData.description,
        expectedResult: stepData.expectedResult,
        sourceFrameIds: [],
        confidence: 1.0,
        needsReview: false,
      };

      workflow.steps.splice(insertAt, 0, newStep);

      // Re-index
      workflow.steps.forEach((s, i) => {
        s.index = i;
      });

      workflow.version += 1;
      workflow.editedAt = new Date().toISOString();
      workflow.metadata.totalSteps = workflow.steps.length;

      await storage.saveWorkflow(projectId, workflow);
      return reply.status(201).send(workflow);
    },
  );

  // PUT /api/v1/projects/:id/workflow/steps/reorder — reorder steps
  fastify.put<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/steps/reorder',
    async (request, reply) => {
      const projectId = request.params.id;

      const workflow = await getWorkflowOrFail(projectId, reply);
      if (!workflow) return;

      const parsed = reorderStepsSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      const { stepIds } = parsed.data;
      const stepMap = new Map(workflow.steps.map((s) => [s.id, s]));

      // Verify all IDs exist
      for (const id of stepIds) {
        if (!stepMap.has(id)) {
          return reply.status(400).send({ error: `Step not found: ${id}` });
        }
      }

      // Rebuild steps in the requested order
      workflow.steps = stepIds.map((id, i) => {
        const step = stepMap.get(id)!;
        return { ...step, index: i };
      });

      workflow.version += 1;
      workflow.editedAt = new Date().toISOString();

      await storage.saveWorkflow(projectId, workflow);
      return reply.send(workflow);
    },
  );

  // POST /api/v1/projects/:id/workflow/steps/:stepId/regenerate — regenerate one step
  fastify.post<{ Params: { id: string; stepId: string } }>(
    '/api/v1/projects/:id/workflow/steps/:stepId/regenerate',
    async (request, reply) => {
      const { id: projectId, stepId } = request.params;

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const workflow = await storage.getWorkflow(projectId);
      if (!workflow) {
        return reply.status(404).send({ error: 'Workflow not found' });
      }

      const stepIndex = workflow.steps.findIndex((s) => s.id === stepId);
      if (stepIndex < 0) {
        return reply.status(404).send({ error: 'Step not found' });
      }

      const step = workflow.steps[stepIndex];

      try {
        const provider = await getDefaultProvider();

        // Build a prompt from the step's source frames
        const frameDescriptions: string[] = [];
        for (const frameId of step.sourceFrameIds) {
          const analysis = await storage.getUIAnalysis(projectId, frameId);
          if (analysis) {
            frameDescriptions.push(
              `Frame ${frameId}: ${analysis.summary}`,
            );
          }
        }

        const prompt = [
          `Project goal: ${project.globalGoal}`,
          '',
          'Source frame context:',
          frameDescriptions.length > 0
            ? frameDescriptions.join('\n')
            : 'No source frame analysis available.',
          '',
          `Current step (index ${step.index}):`,
          `  action: ${step.action}`,
          `  target: ${step.target.label} (${step.target.elementType})`,
          `  description: ${step.description}`,
          '',
          'Please regenerate a more accurate and detailed description for this workflow step.',
          'Return a JSON object with: { "description": string, "expectedResult": string, "confidence": number }',
        ].join('\n');

        const response = await provider.generateText(prompt);
        const parsed = response.parsed as {
          description?: string;
          expectedResult?: string;
          confidence?: number;
        } | null;

        if (parsed && typeof parsed === 'object') {
          if (parsed.description) {
            workflow.steps[stepIndex].description = parsed.description;
          }
          if (parsed.expectedResult) {
            workflow.steps[stepIndex].expectedResult = parsed.expectedResult;
          }
          if (typeof parsed.confidence === 'number') {
            workflow.steps[stepIndex].confidence = parsed.confidence;
          }
        }

        workflow.version += 1;
        workflow.editedAt = new Date().toISOString();

        await storage.saveWorkflow(projectId, workflow);
        return reply.send(workflow);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Step regeneration failed';
        return reply.status(500).send({ error: message });
      }
    },
  );
  // POST /api/v1/projects/:id/workflow/evaluate — evaluate execution
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/evaluate',
    async (request, reply) => {
      const projectId = request.params.id;
      const { executionId } = request.body as { executionId: string };
      if (!executionId) {
        return reply.status(400).send({ error: 'executionId is required' });
      }
      try {
        const evaluator = new WorkflowEvaluator();
        const evaluation = await evaluator.evaluate(projectId, executionId);
        return reply.send(evaluation);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Evaluation failed';
        return reply.status(500).send({ error: message });
      }
    },
  );

  // POST /api/v1/projects/:id/workflow/apply-improvements — apply evaluation suggestions
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/workflow/apply-improvements',
    async (request, reply) => {
      const projectId = request.params.id;
      const { evaluation, stepIndices } = request.body as {
        evaluation: WorkflowEvaluation;
        stepIndices: number[];
      };
      if (!evaluation || !stepIndices) {
        return reply.status(400).send({ error: 'evaluation and stepIndices are required' });
      }
      try {
        const evaluator = new WorkflowEvaluator();
        await evaluator.applyImprovements(projectId, evaluation, stepIndices);
        const workflow = await storage.getWorkflow(projectId);
        return reply.send(workflow);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Apply improvements failed';
        return reply.status(500).send({ error: message });
      }
    },
  );
};

// ── Helpers ───────────────────────────────────────────────────────────

/**
 * Load workflow for the given project. Sends 404 on the reply and
 * returns null if the project or workflow does not exist.
 */
async function getWorkflowOrFail(
  projectId: string,
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
): Promise<Workflow | null> {
  const project = await storage.getProject(projectId);
  if (!project) {
    reply.status(404).send({ error: 'Project not found' });
    return null;
  }

  const workflow = await storage.getWorkflow(projectId);
  if (!workflow) {
    reply.status(404).send({ error: 'Workflow not found' });
    return null;
  }

  return workflow;
}

export default workflowRoutes;
