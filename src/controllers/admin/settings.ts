import { RequestHandler } from "express";
import {
  currentMonth,
  getSettings,
  updateSettings,
} from "../../services/settings/settings.js";
import { getAvailableProviders } from "../../services/llm/providers.js";
import { ISettings } from "../../models/Settings.js";
import logger from "../../utils/logger.js";

const toResponse = (settings: ISettings) => ({
  provider: settings.provider,
  model: settings.model,
  monthlyTokenBudget: settings.monthlyTokenBudget,
  budgetUsed:
    settings.budgetMonth === currentMonth() ? settings.budgetUsed : 0,
  budgetMonth: currentMonth(),
  providers: getAvailableProviders(), // only providers with an API key configured
});

/**
 * @swagger
 * /api/admin/settings:
 *  get:
 *   description: Get the active LLM provider/model, the app-wide monthly token budget and the providers that can be selected.
 *   tags: [Admin]
 *   security:
 *   - bearerAuth: []
 *   responses:
 *    200:
 *     description: Current settings.
 *  patch:
 *   description: Switch the LLM provider/model and/or change the monthly token budget (0 = unlimited). Takes effect on the next translation.
 *   tags: [Admin]
 *   security:
 *   - bearerAuth: []
 *   requestBody:
 *     required: true
 *     content:
 *      application/json:
 *        schema:
 *         type: object
 *         properties:
 *          provider:
 *            type: string
 *            example: gemini
 *          model:
 *            type: string
 *            example: gemini-2.5-flash
 *          monthlyTokenBudget:
 *            type: number
 *            example: 1000000
 *   responses:
 *    200:
 *     description: Updated settings.
 *    400:
 *     description: The model is not available or the budget is invalid.
 */
export const getAppSettings: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json({ status: "success", data: toResponse(await getSettings()) });
  } catch (error) {
    next(error);
  }
};

export const updateAppSettings: RequestHandler = async (req, res, next) => {
  try {
    const { provider, model, monthlyTokenBudget } = req.body ?? {};
    const settings = await updateSettings({ provider, model, monthlyTokenBudget });

    logger.info(
      `⚙️  Settings changed by ${req.currentUser?.email}: ${settings.provider}:${settings.model}, budget ${settings.monthlyTokenBudget}`
    );

    res.status(200).json({ status: "success", data: toResponse(settings) });
  } catch (error) {
    next(error);
  }
};
