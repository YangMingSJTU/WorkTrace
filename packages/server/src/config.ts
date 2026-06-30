import { config as dotenvConfig } from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root (packages/server/src -> project root)
const projectRoot = path.resolve(__dirname, '..', '..', '..');
dotenvConfig({ path: path.join(projectRoot, '.env') });

const configSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  host: z.string().default('localhost'),
  dataDir: z.string().default(path.resolve(__dirname, '..', '..', '..', 'data')),
  defaultLlmProvider: z.enum(['openai', 'anthropic', 'codex']).default('anthropic'),
  openaiApiKey: z.string().optional(),
  anthropicApiKey: z.string().optional(),
});

const parsed = configSchema.parse({
  port: process.env.PORT,
  host: process.env.HOST,
  dataDir: process.env.DATA_DIR || undefined,
  defaultLlmProvider: process.env.DEFAULT_LLM_PROVIDER || undefined,
  openaiApiKey: process.env.OPENAI_API_KEY || undefined,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,
});

export const config = parsed;
