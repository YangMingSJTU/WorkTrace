import { z } from 'zod';

export const projectSettingsSchema = z.object({
  llmProvider: z.enum(['openai', 'anthropic']),
  confidenceThreshold: z.number().min(0).max(1).default(0.7),
  language: z.enum(['en', 'zh']).default('zh'),
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  globalGoal: z.string().max(2000).default(''),
  settings: projectSettingsSchema.partial().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  globalGoal: z.string().max(2000).optional(),
  settings: projectSettingsSchema.partial().optional(),
});

export const updateFrameSchema = z.object({
  description: z.string().max(1000).optional(),
  index: z.number().int().min(0).optional(),
});

export const reorderFramesSchema = z.object({
  frameIds: z.array(z.string()),
});
