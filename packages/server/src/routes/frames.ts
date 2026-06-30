import type { FastifyPluginAsync } from 'fastify';
import { nanoid } from 'nanoid';
import sharp from 'sharp';
import {
  updateFrameSchema,
  reorderFramesSchema,
  IMAGE_MAX_DIMENSION,
  SUPPORTED_IMAGE_TYPES,
} from '@worktrace/shared';
import type { Frame } from '@worktrace/shared';
import { storage } from '../app.js';

const frameRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /api/v1/projects/:id/frames — upload frames (multipart)
  fastify.post<{ Params: { id: string } }>(
    '/api/v1/projects/:id/frames',
    async (request, reply) => {
      const projectId = request.params.id;
      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const parts = request.parts();
      const uploadedFrames: Frame[] = [];
      let descriptions: Record<string, string> = {};
      const existingFrames = await storage.listFrames(projectId);
      let nextIndex = existingFrames.length;

      for await (const part of parts) {
        if (part.type === 'field' && part.fieldname === 'descriptions') {
          try {
            descriptions = JSON.parse(part.value as string);
          } catch {
            // ignore invalid JSON
          }
          continue;
        }

        if (part.type === 'file') {
          const mimeType = part.mimetype;
          if (!SUPPORTED_IMAGE_TYPES.includes(mimeType)) {
            continue; // skip unsupported files
          }

          const buffer = await part.toBuffer();

          // Resize with sharp — max IMAGE_MAX_DIMENSION on longest side
          const image = sharp(buffer);
          const metadata = await image.metadata();
          const width = metadata.width ?? 0;
          const height = metadata.height ?? 0;

          let processedBuffer: Buffer;
          let finalWidth = width;
          let finalHeight = height;

          if (width > IMAGE_MAX_DIMENSION || height > IMAGE_MAX_DIMENSION) {
            const resized = image.resize({
              width: IMAGE_MAX_DIMENSION,
              height: IMAGE_MAX_DIMENSION,
              fit: 'inside',
              withoutEnlargement: true,
            });
            processedBuffer = await resized.toBuffer();
            const resizedMeta = await sharp(processedBuffer).metadata();
            finalWidth = resizedMeta.width ?? finalWidth;
            finalHeight = resizedMeta.height ?? finalHeight;
          } else {
            processedBuffer = buffer;
          }

          const frameId = nanoid();
          const ext = part.filename.includes('.')
            ? part.filename.substring(part.filename.lastIndexOf('.'))
            : '.png';
          const filename = `${frameId}${ext}`;

          const frame: Frame = {
            id: frameId,
            projectId,
            index: nextIndex++,
            filename,
            storagePath: `projects/${projectId}/frames/${filename}`,
            description: descriptions[part.filename] ?? undefined,
            dimensions: { width: finalWidth, height: finalHeight },
            createdAt: new Date().toISOString(),
          };

          await storage.saveFrame(projectId, frame, processedBuffer);
          uploadedFrames.push(frame);
        }
      }

      // Update project frame count and status
      const allFrames = await storage.listFrames(projectId);
      await storage.updateProject(projectId, {
        frameCount: allFrames.length,
        status: allFrames.length > 0 ? 'frames_uploaded' : project.status,
      });

      return reply.status(201).send(uploadedFrames);
    }
  );

  // GET /api/v1/projects/:id/frames — list frames
  fastify.get<{ Params: { id: string } }>(
    '/api/v1/projects/:id/frames',
    async (request, reply) => {
      const project = await storage.getProject(request.params.id);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const frames = await storage.listFrames(request.params.id);
      return reply.send(frames);
    }
  );

  // GET /api/v1/projects/:id/frames/:frameId/image — serve frame image
  fastify.get<{ Params: { id: string; frameId: string } }>(
    '/api/v1/projects/:id/frames/:frameId/image',
    async (request, reply) => {
      const { id: projectId, frameId } = request.params;

      const frame = await storage.getFrame(projectId, frameId);
      if (!frame) {
        return reply.status(404).send({ error: 'Frame not found' });
      }

      const imageBuffer = await storage.getFrameImage(projectId, frameId);
      if (!imageBuffer) {
        return reply.status(404).send({ error: 'Image not found' });
      }

      // Determine content type from filename extension
      const ext = frame.filename.substring(frame.filename.lastIndexOf('.')).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
      };
      const contentType = mimeMap[ext] ?? 'application/octet-stream';

      return reply.type(contentType).send(imageBuffer);
    }
  );

  // PATCH /api/v1/projects/:id/frames/:frameId — update frame
  fastify.patch<{ Params: { id: string; frameId: string } }>(
    '/api/v1/projects/:id/frames/:frameId',
    async (request, reply) => {
      const { id: projectId, frameId } = request.params;

      const frame = await storage.getFrame(projectId, frameId);
      if (!frame) {
        return reply.status(404).send({ error: 'Frame not found' });
      }

      const parsed = updateFrameSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      await storage.updateFrame(projectId, frameId, parsed.data);
      const updated = await storage.getFrame(projectId, frameId);
      return reply.send(updated);
    }
  );

  // DELETE /api/v1/projects/:id/frames/:frameId — delete frame
  fastify.delete<{ Params: { id: string; frameId: string } }>(
    '/api/v1/projects/:id/frames/:frameId',
    async (request, reply) => {
      const { id: projectId, frameId } = request.params;

      const frame = await storage.getFrame(projectId, frameId);
      if (!frame) {
        return reply.status(404).send({ error: 'Frame not found' });
      }

      await storage.deleteFrame(projectId, frameId);

      // Update project frame count
      const remaining = await storage.listFrames(projectId);
      await storage.updateProject(projectId, { frameCount: remaining.length });

      return reply.status(204).send();
    }
  );

  // PUT /api/v1/projects/:id/frames/reorder — reorder frames
  fastify.put<{ Params: { id: string } }>(
    '/api/v1/projects/:id/frames/reorder',
    async (request, reply) => {
      const projectId = request.params.id;

      const project = await storage.getProject(projectId);
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const parsed = reorderFramesSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      const { frameIds } = parsed.data;
      const frames = await storage.listFrames(projectId);

      // Verify all IDs exist
      const existingIds = new Set(frames.map((f) => f.id));
      for (const fid of frameIds) {
        if (!existingIds.has(fid)) {
          return reply.status(400).send({ error: `Frame not found: ${fid}` });
        }
      }

      // Update indices
      for (let i = 0; i < frameIds.length; i++) {
        await storage.updateFrame(projectId, frameIds[i], { index: i });
      }

      const reordered = await storage.listFrames(projectId);
      return reply.send(reordered);
    }
  );
};

export default frameRoutes;
