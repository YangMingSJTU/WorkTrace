import type { FastifyPluginAsync } from 'fastify';
import { storage } from '../app.js';
import {
  executeWorkflow,
  getExecutionProgress,
  stopExecution,
} from '../services/computer-use/executor.js';
import type { ExecutionMode } from '../services/computer-use/executor.js';
import { listWindows } from '../services/computer-use/window-manager.js';
import { SettingsService } from '../services/settings.js';

const settingsService = new SettingsService();

const executionRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /api/v1/projects/:id/execute — start workflow execution
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/execute',
    async (request, reply) => {
      const projectId = request.params.id;

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const workflow = await storage.getWorkflow(projectId);
      if (!workflow) {
        return reply.status(404).send({ error: 'Workflow not found. Please generate a workflow first.' });
      }

      const defaultProvider = await settingsService.getDefaultProviderConfig();
      if (!defaultProvider) {
        return reply.status(400).send({
          error: 'No LLM provider configured. Please add one in Settings.',
        });
      }

      if (defaultProvider.type === 'codex') {
        return reply.status(400).send({
          error: 'The current default provider is Codex local account. It supports analysis, generation, and evaluation, but does not provide computer-use execution.',
        });
      }

      const providers = await settingsService.getProviders();
      const hasAnthropicExecutionProvider = providers.some(
        (provider) => provider.type === 'anthropic',
      );
      if (!hasAnthropicExecutionProvider) {
        return reply.status(400).send({
          error: 'Workflow execution requires an Anthropic provider because the current execution engine uses Anthropic computer-use tooling.',
        });
      }

      const steps = workflow.steps.map(s => ({
        index: s.index,
        action: s.action,
        description: s.description,
        target: `${s.target.label} (${s.target.elementType})`,
        value: s.value,
        expectedResult: s.expectedResult,
      }));

      const body = request.body as { mode?: ExecutionMode } | undefined;
      const execMode: ExecutionMode = body?.mode ?? 'real';
      const appName = workflow.metadata?.application ?? '';

      const executionId = executeWorkflow(projectId, workflow.title, workflow.goal, steps, 50, execMode, appName);

      return reply.status(202).send({ status: 'started', executionId });
    },
  );

  // GET /api/v1/projects/:id/execution/status — poll execution progress
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/execution/status',
    async (_request, reply) => {
      const projectId = _request.params.id;

      const progress = getExecutionProgress(projectId);
      if (!progress) {
        return reply.send({ status: 'idle' });
      }

      const totalActions = progress.actions.length;
      const recentActions = progress.actions.slice(-20);

      return reply.send({
        executionId: progress.id,
        status: progress.status,
        projectId: progress.projectId,
        currentIteration: progress.currentIteration,
        maxIterations: progress.maxIterations,
        actions: recentActions,
        totalActions,
        error: progress.error,
        startedAt: progress.startedAt,
        completedAt: progress.completedAt,
      });
    },
  );

  // POST /api/v1/projects/:id/execution/stop — stop execution
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/execution/stop',
    async (_request, reply) => {
      stopExecution();
      return reply.send({ status: 'stopping' });
    },
  );

  // GET /api/v1/executions — list ALL execution history across projects
  fastify.get(
    '/api/v1/executions',
    async (_request, reply) => {
      const summaries = await storage.listAllExecutions();
      return reply.send(summaries);
    },
  );

  // GET /api/v1/windows — list open windows
  fastify.get(
    '/api/v1/windows',
    async (_request, reply) => {
      const windows = await listWindows();
      return reply.send(windows);
    },
  );

  // GET /api/v1/projects/:id/executions — list execution history
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/executions',
    async (request, reply) => {
      const projectId = request.params.id;
      const summaries = await storage.listExecutions(projectId);
      return reply.send(summaries);
    },
  );

  // GET /api/v1/projects/:id/executions/:executionId — get execution detail
  fastify.get<{ Params: { id: string; executionId: string } }>(
    '/api/v1/projects/:id/executions/:executionId',
    async (request, reply) => {
      const { id: projectId, executionId } = request.params;
      const record = await storage.getExecution(projectId, executionId);
      if (!record) {
        return reply.status(404).send({ error: 'Execution record not found' });
      }
      return reply.send(record);
    },
  );
};

export default executionRoutes;
