import OpenAI from "openai";
import { backOff } from "exponential-backoff";

import {
  EMBEDDINGS_API_KEY,
  EMBEDDINGS_BASE_URL,
  EMBEDDINGS_MODEL,
} from "../../config.js";
import logger from "../../utils/logger.js";

/* Embeddings through an OpenAI-compatible /embeddings endpoint.
Default: Cloudflare Workers AI @cf/baai/bge-m3 (multilingual, 1024 dimensions). */

let client: OpenAI | null = null;

export const embeddingsConfigured = () =>
  !!EMBEDDINGS_BASE_URL && !!EMBEDDINGS_API_KEY;

const getClient = () => {
  if (!embeddingsConfigured())
    throw new Error(
      "Embeddings are not configured (set CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_AI_TOKEN, or EMBEDDINGS_BASE_URL + EMBEDDINGS_API_KEY)"
    );

  if (!client)
    client = new OpenAI({
      apiKey: EMBEDDINGS_API_KEY,
      baseURL: EMBEDDINGS_BASE_URL,
      maxRetries: 0,
      timeout: 1000 * 60,
    });

  return client;
};

export const embedTexts = async (texts: string[]): Promise<number[][]> => {
  if (texts.length === 0) return [];

  const response = await backOff(
    () =>
      getClient().embeddings.create({
        model: EMBEDDINGS_MODEL,
        input: texts,
      }),
    {
      numOfAttempts: 5,
      startingDelay: 1000 * 2,
      timeMultiple: 2,
      retry: (error: any, attempt: number) => {
        const status = error?.status;
        const retry = !status || status === 429 || status >= 500;
        logger.warn(
          `📖 Embeddings request failed (attempt ${attempt}${
            retry ? ", retrying" : ""
          }): ${error?.message}`
        );
        return retry;
      },
    }
  );

  return [...response.data]
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
};

export const embedText = async (text: string) => (await embedTexts([text]))[0];
