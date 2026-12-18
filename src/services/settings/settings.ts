import { LLM_DEFAULT, LLM_MONTHLY_TOKEN_BUDGET } from "../../config.js";
import Settings, { ISettings } from "../../models/Settings.js";
import { AppError, AppErrorName } from "../../middlewares/errorHandler.js";
import {
  getAvailableProviders,
  isAllowedModel,
} from "../llm/providers.js";
import { ModelChoice } from "../llm/fetch-llm.js";
import logger from "../../utils/logger.js";

export const SETTINGS_KEY = "app";

/* Current calendar month in UTC, e.g. "2026-12" */
export const currentMonth = (date = new Date()) =>
  date.toISOString().slice(0, 7);

const parseDefaultModel = (): ModelChoice => {
  const [provider, ...rest] = LLM_DEFAULT.split(":");
  return { provider: provider || "", model: rest.join(":") };
};

/* Read the settings document, creating it with defaults from env on first use */
export const getSettings = async (): Promise<ISettings> => {
  const defaults = parseDefaultModel();

  const settings = await Settings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    {
      $setOnInsert: {
        key: SETTINGS_KEY,
        provider: defaults.provider,
        model: defaults.model,
        monthlyTokenBudget: LLM_MONTHLY_TOKEN_BUDGET,
        budgetUsed: 0,
        budgetMonth: currentMonth(),
      },
    },
    { upsert: true, new: true, lean: true }
  );

  return settings as ISettings;
};

/* The provider/model to use for the next translation.
Falls back to LLM_DEFAULT, then to the first available model, when the stored choice is no longer configured. */
export const getActiveModel = async (): Promise<ModelChoice> => {
  const settings = await getSettings();
  if (isAllowedModel(settings.provider, settings.model))
    return { provider: settings.provider, model: settings.model };

  const defaults = parseDefaultModel();
  if (isAllowedModel(defaults.provider, defaults.model)) {
    logger.warn(
      `⚙️  Stored model ${settings.provider}:${settings.model} is not available, using LLM_DEFAULT ${defaults.provider}:${defaults.model}`
    );
    return defaults;
  }

  const [first] = getAvailableProviders();
  if (first) {
    logger.warn(
      `⚙️  Neither the stored model nor LLM_DEFAULT is available, using ${first.id}:${first.models[0]}`
    );
    return { provider: first.id, model: first.models[0] };
  }

  throw new AppError(
    AppErrorName.ApiError,
    "No LLM provider is configured (set at least one provider API key)"
  );
};

/* Refuse new translations once the app-wide monthly budget is spent */
export const assertBudgetAvailable = async () => {
  const settings = await getSettings();
  const sameMonth = settings.budgetMonth === currentMonth();
  const used = sameMonth ? settings.budgetUsed : 0;

  if (settings.monthlyTokenBudget > 0 && used >= settings.monthlyTokenBudget)
    throw new AppError(
      AppErrorName.BudgetExceeded,
      "The translation budget for this month is used up. Please try again next month or contact the administrator."
    );
};

export const addBudgetUsage = async (tokens: number) => {
  if (!tokens) return;
  await Settings.updateOne(
    { key: SETTINGS_KEY, budgetMonth: currentMonth() },
    { $inc: { budgetUsed: tokens } }
  );
};

export const updateSettings = async (changes: {
  provider?: unknown;
  model?: unknown;
  monthlyTokenBudget?: unknown;
}) => {
  const current = await getSettings();
  const update: Partial<ISettings> = {};

  if (changes.provider !== undefined || changes.model !== undefined) {
    const provider = String(changes.provider ?? current.provider);
    const model = String(changes.model ?? current.model);

    if (!isAllowedModel(provider, model))
      throw new AppError(
        AppErrorName.ValidationError,
        `Model "${provider}:${model}" is not available. Check the provider API key and the model list.`
      );

    update.provider = provider;
    update.model = model;
  }

  if (changes.monthlyTokenBudget !== undefined) {
    const budget = Number(changes.monthlyTokenBudget);
    if (!Number.isInteger(budget) || budget < 0)
      throw new AppError(
        AppErrorName.ValidationError,
        "monthlyTokenBudget must be a whole number >= 0 (0 = unlimited)"
      );
    update.monthlyTokenBudget = budget;
  }

  await Settings.updateOne({ key: SETTINGS_KEY }, { $set: update });

  return getSettings();
};
