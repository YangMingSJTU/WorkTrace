import type { FastifyPluginAsync } from 'fastify';
import { nanoid } from 'nanoid';
import {
  createProjectSchema,
  updateProjectSchema,
  DEFAULT_PROJECT_SETTINGS,
} from '@worktrace/shared';
import type { Project } from '@worktrace/shared';
import { storage } from '../app.js';

const projectRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /api/v1/projects — create project
  fastify.post('/api/v1/projects', async (request, reply) => {
    const parsed = createProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const { name, globalGoal, settings } = parsed.data;
    const now = new Date().toISOString();

    const project: Project = {
      id: nanoid(),
      name,
      globalGoal,
      status: 'draft',
      settings: {
        ...DEFAULT_PROJECT_SETTINGS,
        ...settings,
      },
      frameCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await storage.createProject(project);
    return reply.status(201).send(project);
  });

  // GET /api/v1/projects — list projects
  fastify.get('/api/v1/projects', async (_request, reply) => {
    const projects = await storage.listProjects();
    return reply.send(projects);
  });

  // GET /api/v1/projects/:id — get project
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id',
    async (request, reply) => {
      const project = await storage.getProject(request.params.id);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }
      return reply.send(project);
    }
  );

  // PATCH /api/v1/projects/:id — update project
  fastify.patch<{ Params: { id: string } }>(
    '/api/v1/projects/:id',
    async (request, reply) => {
      const project = await storage.getProject(request.params.id);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const parsed = updateProjectSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      const updates: Partial<Project> = {};
      if (parsed.data.name !== undefined) updates.name = parsed.data.name;
      if (parsed.data.globalGoal !== undefined) updates.globalGoal = parsed.data.globalGoal;
      if (parsed.data.settings !== undefined) {
        updates.settings = { ...project.settings, ...parsed.data.settings };
      }

      await storage.updateProject(request.params.id, updates);
      const updated = await storage.getProject(request.params.id);
      return reply.send(updated);
    }
  );

  // DELETE /api/v1/projects/:id — delete project
  fastify.delete<{ Params: { id: string } }>(
    '/api/v1/projects/:id',
    async (request, reply) => {
      const project = await storage.getProject(request.params.id);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      await storage.deleteProject(request.params.id);
      return reply.status(204).send();
    }
  );
};

export default projectRoutes;
