import type { FastifyPluginAsync } from 'fastify';
import {
  appSettingsSchema,
  createProviderSchema,
  probeProviderSchema,
  updateProviderSchema,
} from '@worktrace/shared';
import type { LLMProviderConfig, ProviderCliStatus } from '@worktrace/shared';
import { SettingsService } from '../services/settings.js';
import { ModelProbeService } from '../services/model-probe.js';

const settingsService = new SettingsService();
const modelProbeService = new ModelProbeService();

const settingsRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /api/v1/settings — return settings with masked API keys
  fastify.get('/api/v1/settings', async (_request, reply) => {
    const settings = await settingsService.getSettings();
    return reply.send({
      ...settings,
      providers: settingsService.getMaskedProviders(settings.providers),
    });
  });

  // PUT /api/v1/settings — update settings
  fastify.put('/api/v1/settings', async (request, reply) => {
    const parsed = appSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    await settingsService.saveSettings(parsed.data);
    const settings = await settingsService.getSettings();
    return reply.send({
      ...settings,
      providers: settingsService.getMaskedProviders(settings.providers),
    });
  });

  // GET /api/v1/settings/providers — list providers (masked)
  fastify.get('/api/v1/settings/providers', async (_request, reply) => {
    const providers = await settingsService.getProviders();
    return reply.send(settingsService.getMaskedProviders(providers));
  });

  // POST /api/v1/settings/providers — add provider, then auto-probe metadata
  fastify.post('/api/v1/settings/providers', async (request, reply) => {
    const parsed = createProviderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    const input = parsed.data;

    // Check for duplicate name
    const existing = await settingsService.getProvider(input.name);
    if (existing) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: [{ message: `Provider "${input.name}" already exists` }],
      });
    }

    let models: LLMProviderConfig['models'] = [];
    let modelsRefreshedAt: string | null = null;
    let cliStatus: ProviderCliStatus | undefined;
    try {
      const probeResult = await modelProbeService.probeProvider(input);
      models = probeResult.models;
      modelsRefreshedAt = new Date().toISOString();
      cliStatus = probeResult.cliStatus;
    } catch {
      // Non-fatal: provider is created even if probe fails
    }

    const provider: LLMProviderConfig = input.type === 'codex'
      ? {
          name: input.name,
          type: 'codex',
          defaultModel: input.defaultModel ?? '',
          models,
          modelsRefreshedAt,
          cliStatus: cliStatus ?? 'unknown',
        }
      : {
          name: input.name,
          type: input.type,
          baseUrl: input.baseUrl,
          apiKey: input.apiKey,
          defaultModel: input.defaultModel,
          models,
          modelsRefreshedAt,
        };

    await settingsService.addProvider(provider);

    // Return the provider with masked key
    const masked = settingsService.getMaskedProviders([provider])[0];
    return reply.status(201).send(masked);
  });

  // PUT /api/v1/settings/providers/:name — update provider
  fastify.put<{ Params: { name: string } }>(
    '/api/v1/settings/providers/:name',
    async (request, reply) => {
      const { name } = request.params;
      const existing = await settingsService.getProvider(name);
      if (!existing) {
        return reply.status(404).send({ error: 'Provider not found' });
      }

      const parsed = updateProviderSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.issues,
        });
      }

      let updated: LLMProviderConfig | undefined;
      try {
        updated = await settingsService.updateProvider(name, parsed.data);
      } catch (err: unknown) {
        return reply.status(400).send({
          error: err instanceof Error ? err.message : 'Invalid provider update',
        });
      }
      if (!updated) {
        return reply.status(404).send({ error: 'Provider not found' });
      }

      const masked = settingsService.getMaskedProviders([updated])[0];
      return reply.send(masked);
    },
  );

  // DELETE /api/v1/settings/providers/:name — delete provider
  fastify.delete<{ Params: { name: string } }>(
    '/api/v1/settings/providers/:name',
    async (request, reply) => {
      const { name } = request.params;
      const deleted = await settingsService.deleteProvider(name);
      if (!deleted) {
        return reply.status(404).send({ error: 'Provider not found' });
      }
      return reply.status(204).send();
    },
  );

  // POST /api/v1/settings/providers/probe — probe a transient provider config without saving it
  fastify.post('/api/v1/settings/providers/probe', async (request, reply) => {
    const parsed = probeProviderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.issues,
      });
    }

    try {
      const result = await modelProbeService.probeProvider(parsed.data);
      return reply.send(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return reply.send({ error: message, models: [] });
    }
  });

  // POST /api/v1/settings/providers/:name/probe — probe models for a provider
  fastify.post<{ Params: { name: string } }>(
    '/api/v1/settings/providers/:name/probe',
    async (request, reply) => {
      const { name } = request.params;
      const provider = await settingsService.getProvider(name);
      if (!provider) {
        return reply.status(404).send({ error: 'Provider not found' });
      }

      try {
        const result = await modelProbeService.probeProvider(
          provider.type === 'codex'
            ? { type: 'codex', defaultModel: provider.defaultModel }
            : {
                type: provider.type,
                baseUrl: provider.baseUrl,
                apiKey: provider.apiKey,
                defaultModel: provider.defaultModel,
              },
        );
        const now = new Date().toISOString();
        await settingsService.updateProvider(name, {
          models: result.models,
          modelsRefreshedAt: now,
          ...(provider.type === 'codex' ? { cliStatus: result.cliStatus } : {}),
        });
        return reply.send(result);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        return reply.send({ error: message, models: [] });
      }
    },
  );

  // PUT /api/v1/settings/default-provider — set default provider
  fastify.put('/api/v1/settings/default-provider', async (request, reply) => {
    const body = request.body as { name?: string };
    if (!body || typeof body.name !== 'string' || !body.name) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: [{ message: 'name is required' }],
      });
    }

    const success = await settingsService.setDefaultProvider(body.name);
    if (!success) {
      return reply.status(404).send({ error: 'Provider not found' });
    }

    return reply.send({ defaultProvider: body.name });
  });
};

export default settingsRoutes;
