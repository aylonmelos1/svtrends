import { logger } from "../logger";

type FetchJsonOptions = {
  headers?: HeadersInit;
  method?: "GET" | "POST";
  body?: string;
  timeoutMs?: number;
  retries?: number;
};

const sleep = async (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const fetchJson = async <T>(
  url: string,
  options: FetchJsonOptions = {},
): Promise<T> => {
  const {
    method = "GET",
    headers,
    body,
    timeoutMs = 8000,
    retries = 2,
  } = options;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers,
        body,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} calling ${url}`);
      }

      return (await response.json()) as T;
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }

      const backoffMs = 300 * (attempt + 1);
      logger.warn("Retrying HTTP request after failure.", {
        url,
        attempt: attempt + 1,
        backoffMs,
        error,
      });
      await sleep(backoffMs);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error(`Unexpected fetch exhaustion for ${url}`);
};
