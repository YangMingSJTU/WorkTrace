import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { LocalFsStorage } from './services/storage/local-fs.js';
import projectRoutes from './routes/projects.js';
import frameRoutes from './routes/frames.js';
import settingsRoutes from './routes/settings.js';
import analysisRoutes from './routes/analysis.js';
import workflowRoutes from './routes/workflow.js';
import exportRoutes from './routes/export.js';
import executionRoutes from './routes/execution.js';

// Module-level singleton storage instance
export const storage = new LocalFsStorage();

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  // Register CORS — allow all origins for dev
  await app.register(cors, {
    origin: true,
  });

  // Register multipart — 20MB limit
  await app.register(multipart, {
    limits: {
      fileSize: 20 * 1024 * 1024, // 20MB
    },
  });

  // Health check
  app.get('/api/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Register route plugins
  await app.register(projectRoutes);
  await app.register(frameRoutes);
  await app.register(settingsRoutes);
  await app.register(analysisRoutes);
  await app.register(workflowRoutes);
  await app.register(exportRoutes);
  await app.register(executionRoutes);

  return app;
}
