import type { FastifyPluginAsync } from 'fastify';
import type { IExporter } from '@worktrace/shared';
import { storage } from '../app.js';
import { JsonExporter } from '../services/exporters/json.js';
import { DslExporter } from '../services/exporters/dsl.js';
import { MarkdownExporter } from '../services/exporters/markdown.js';

const exporters: Record<string, IExporter> = {
  json: new JsonExporter(),
  dsl: new DslExporter(),
  markdown: new MarkdownExporter(),
};

const exportRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /api/v1/projects/:id/export?format=json|dsl|markdown
  fastify.get<{
    Params: { id: string };
    Querystring: { format?: string };
  }>(
    '/api/v1/projects/:id/export',
    async (request, reply) => {
      const projectId = request.params.id;
      const format = (request.query as { format?: string }).format ?? 'json';

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const workflow = await storage.getWorkflow(projectId);
      if (!workflow) {
        return reply.status(404).send({ error: 'Workflow not found' });
      }

      const exporter = exporters[format];
      if (!exporter) {
        return reply.status(400).send({
          error: `Unsupported format: ${format}. Supported formats: ${Object.keys(exporters).join(', ')}`,
        });
      }

      const content = exporter.export(workflow);

      void reply.header('Content-Type', exporter.mimeType);
      void reply.header(
        'Content-Disposition',
        `attachment; filename="workflow-${projectId}${exporter.fileExtension}"`,
      );

      return reply.send(content);
    },
  );
};

export default exportRoutes;
