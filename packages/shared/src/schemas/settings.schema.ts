import { z } from 'zod';

export const llmModelSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

const apiProviderTypeSchema = z.enum(['anthropic', 'openai']);
const cliStatusSchema = z.enum(['unknown', 'available', 'unavailable']);

const baseProviderShape = {
  name: z.string().min(1),
  defaultModel: z.string(),
  models: z.array(llmModelSchema),
  modelsRefreshedAt: z.string().nullable(),
};

export const apiProviderConfigSchema = z.object({
  ...baseProviderShape,
  type: apiProviderTypeSchema,
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
});

export const codexProviderConfigSchema = z.object({
  ...baseProviderShape,
  type: z.literal('codex'),
  cliStatus: cliStatusSchema.optional(),
});

export const providerConfigSchema = z.discriminatedUnion('type', [
  apiProviderConfigSchema,
  codexProviderConfigSchema,
]);

export const appSettingsSchema = z.object({
  defaultProvider: z.string().nullable(),
  providers: z.array(providerConfigSchema),
  language: z.enum(['zh', 'en']),
  theme: z.enum(['light', 'dark']),
});

const createApiProviderSchema = z.object({
  name: z.string().min(1),
  type: apiProviderTypeSchema,
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  defaultModel: z.string().min(1),
});

const createCodexProviderSchema = z.object({
  name: z.string().min(1),
  type: z.literal('codex'),
  defaultModel: z.string().optional().default(''),
});

export const createProviderSchema = z.discriminatedUnion('type', [
  createApiProviderSchema,
  createCodexProviderSchema,
]);

const updateApiProviderSchema = z.object({
  type: apiProviderTypeSchema.optional(),
  baseUrl: z.string().url().optional(),
  apiKey: z.string().min(1).optional(),
  defaultModel: z.string().optional(),
  models: z.array(llmModelSchema).optional(),
  modelsRefreshedAt: z.string().nullable().optional(),
});

const updateCodexProviderSchema = z.object({
  type: z.literal('codex').optional(),
  defaultModel: z.string().optional(),
  models: z.array(llmModelSchema).optional(),
  modelsRefreshedAt: z.string().nullable().optional(),
  cliStatus: cliStatusSchema.optional(),
});

export const updateProviderSchema = z.union([
  updateApiProviderSchema,
  updateCodexProviderSchema,
]);

const probeApiProviderSchema = z.object({
  type: apiProviderTypeSchema,
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  defaultModel: z.string().optional(),
});

const probeCodexProviderSchema = z.object({
  type: z.literal('codex'),
  defaultModel: z.string().optional().default(''),
});

export const probeProviderSchema = z.discriminatedUnion('type', [
  probeApiProviderSchema,
  probeCodexProviderSchema,
]);
