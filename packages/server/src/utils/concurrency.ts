/**
 * Run async tasks with bounded concurrency (like p-map).
 * Returns results in the same order as the input array.
 */
export async function pMap<T, R>(
  items: T[],
  fn: (item: T, index: number) => Promise<R>,
  concurrency: number,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const i = nextIndex++;
      try {
        results[i] = { status: 'fulfilled', value: await fn(items[i], i) };
      } catch (err) {
        results[i] = { status: 'rejected', reason: err };
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

/**
 * Retry an async function with exponential backoff.
 * Only retries when `shouldRetry` returns true.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: {
    maxRetries: number;
    delays: number[];
    shouldRetry: (err: unknown) => boolean;
  },
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= opts.maxRetries || !opts.shouldRetry(err)) {
        throw err;
      }
      const delay = opts.delays[attempt] ?? opts.delays[opts.delays.length - 1];
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}
