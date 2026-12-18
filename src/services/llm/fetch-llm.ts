import { backOff } from "exponential-backoff";
import OpenAI from "openai";

import { AppError, AppErrorName } from "../../middlewares/errorHandler.js";
import logger from "../../utils/logger.js";
import { modelSettings } from "../translation/translation.config.js";
import { getProviderClient } from "./providers.js";

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ModelChoice {
  provider: string;
  model: string;
}

// Extra output room for providers that count "thinking" tokens in max_tokens (Gemini)
const REASONING_TOKENS_ALLOWANCE = 2048;

const RETRYABLE_STATUSES = [408, 409, 429, 500, 502, 503, 504];

const isRetryable = (error: unknown) => {
  if (error instanceof OpenAI.APIConnectionError) return true; // includes timeouts
  if (error instanceof OpenAI.APIError)
    return RETRYABLE_STATUSES.includes(error.status ?? 0);
  return false;
};

/* Send chat messages to the selected provider/model, retry on rate limits and transient errors.
Returns the completion text and token usage. */
export const fetchLLMResponse = async (
  messages: Array<ChatMessage>,
  choice: ModelChoice,
  options?: { maxTokens?: number }
): Promise<[string, TokenUsage]> => {
  const { client, reasoningEffort } = getProviderClient(choice.provider);

  logger.verbose(`🧌  Fetching completion from ${choice.provider}:${choice.model}`);

  const maxTokens = options?.maxTokens
    ? options.maxTokens + (reasoningEffort ? REASONING_TOKENS_ALLOWANCE : 0)
    : undefined;

  const request = () =>
    client.chat.completions.create({
      model: choice.model,
      messages,
      temperature: modelSettings.temperature,
      top_p: modelSettings.top_p,
      ...(maxTokens ? { max_tokens: maxTokens } : {}),
      ...(reasoningEffort
        ? { reasoning_effort: reasoningEffort as "low" }
        : {}),
    });

  let response: OpenAI.Chat.Completions.ChatCompletion;
  try {
    response = await backOff(request, {
      numOfAttempts: 6,
      startingDelay: 1000 * 5,
      timeMultiple: 2,
      maxDelay: 1000 * 60,
      jitter: "full",
      delayFirstAttempt: false,
      retry: (error: unknown, attemptNumber: number) => {
        const retry = isRetryable(error);
        logger.warn(
          `🧌🌋  ${choice.provider} request failed (attempt ${attemptNumber}${
            retry ? ", retrying" : ""
          }): ${(error as Error).message}`
        );
        return retry;
      },
    });
  } catch (error) {
    throw new AppError(
      AppErrorName.ApiError,
      `🧌🌋  Error fetching translation from ${choice.provider}: ${
        (error as Error).message
      }`
    );
  }

  const choiceData = response.choices?.[0];
  const completion = choiceData?.message?.content?.trim();

  logger.verbose(
    `🧌  Got response ${response.id} (finish reason: ${choiceData?.finish_reason})`
  );

  if (!completion)
    throw new AppError(
      AppErrorName.ApiError,
      `🧌🌋  No completion from ${choice.provider} (finish reason: ${choiceData?.finish_reason})`
    );

  const usage: TokenUsage = {
    prompt_tokens: response.usage?.prompt_tokens ?? 0,
    completion_tokens: response.usage?.completion_tokens ?? 0,
    total_tokens: response.usage?.total_tokens ?? 0,
  };

  if (!response.usage)
    logger.warn(`🧌  No usage statistics from ${choice.provider}`);

  logger.verbose(
    `🧌  Usage: ${usage.prompt_tokens} + ${usage.completion_tokens} = ${usage.total_tokens}`
  );

  return [completion, usage];
};
