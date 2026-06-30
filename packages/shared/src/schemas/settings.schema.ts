import { z } from 'zod';

const llmModelSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const providerConfigSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['anthropic', 'openai']),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  defaultModel: z.string(),
  models: z.array(llmModelSchema),
  modelsRefreshedAt: z.string().nullable(),
});

export const appSettingsSchema = z.object({
  defaultProvider: z.string().nullable(),
  providers: z.array(providerConfigSchema),
  language: z.enum(['zh', 'en']),
  theme: z.enum(['light', 'dark']),
});

export const createProviderSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['anthropic', 'openai']),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  defaultModel: z.string().min(1),
});

export const updateProviderSchema = z.object({
  type: z.enum(['anthropic', 'openai']).optional(),
  baseUrl: z.string().url().optional(),
  apiKey: z.string().min(1).optional(),
  defaultModel: z.string().optional(),
  models: z.array(llmModelSchema).optional(),
  modelsRefreshedAt: z.string().nullable().optional(),
});
