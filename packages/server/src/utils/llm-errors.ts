export class LLMError extends Error {
  constructor(
    message: string,
    public readonly code: LLMErrorCode,
    public readonly retryable: boolean,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'LLMError';
  }
}

export type LLMErrorCode =
  | 'auth'
  | 'rate_limit'
  | 'server_error'
  | 'timeout'
  | 'network'
  | 'parse'
  | 'unknown';

export function classifyLLMError(err: unknown): LLMError {
  if (err instanceof LLMError) return err;

  const status = (err as any)?.status ?? (err as any)?.response?.status;
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as any)?.code;

  if (status === 401 || status === 403) {
    return new LLMError(
      `LLM authentication failed (${status}). Please check your API Key and Base URL in Settings.`,
      'auth',
      false,
      err,
    );
  }

  if (status === 429) {
    return new LLMError(
      'LLM rate limit exceeded. Retrying...',
      'rate_limit',
      true,
      err,
    );
  }

  if (status && status >= 500) {
    return new LLMError(
      `LLM server error (${status}). Retrying...`,
      'server_error',
      true,
      err,
    );
  }

  if (code === 'ECONNABORTED' || message.includes('timeout')) {
    return new LLMError(
      'LLM request timed out. Retrying...',
      'timeout',
      true,
      err,
    );
  }

  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ENETUNREACH' ||
    message.includes('fetch failed') ||
    message.includes('network')
  ) {
    return new LLMError(
      `Cannot reach LLM service. Please check your Base URL in Settings. (${message})`,
      'network',
      false,
      err,
    );
  }

  return new LLMError(message, 'unknown', false, err);
}

/**
 * Detect image MIME type from the first bytes of a Buffer.
 */
export function detectImageMime(
  buf: Buffer,
): 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x52 && buf[1] === 0x49) return 'image/webp';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  return 'image/png';
}
