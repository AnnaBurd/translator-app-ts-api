import { RequestHandler } from "express";

import Settings from "../../models/Settings.js";
import User from "../../models/User.js";
import Doc from "../../models/Doc.js";
import logger from "../../utils/logger.js";
import { SETTINGS_KEY, currentMonth, getSettings } from "./settings.js";

/* Lazy monthly reset of usage counters (replaces the old Atlas scheduled trigger).

On the first request of a new calendar month (UTC):
 - every user's monthly counters are saved into user.tokenUsageStats and zeroed,
 - the app-wide budget counter (Settings.budgetUsed) is zeroed.

No cron is needed, which matters because the free Render instance sleeps when idle.
Each user is updated with a filter on its own usageMonth, so a crash halfway or a concurrent run never pushes the same month twice. */

const monthStart = (month: string) => new Date(`${month}-01T00:00:00.000Z`);

const previousMonth = (month: string) => {
  const date = monthStart(month);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return currentMonth(date);
};

const rollOverUsers = async (month: string) => {
  const users = await User.find(
    { usageMonth: { $ne: month } },
    { tokensUsedMonth: 1, wordsTranslatedMonth: 1, usageMonth: 1 }
  ).lean();

  for (const user of users) {
    const statsMonth = user.usageMonth || previousMonth(month);
    const hadUsage =
      (user.tokensUsedMonth || 0) > 0 || (user.wordsTranslatedMonth || 0) > 0;

    const update: Record<string, unknown> = {
      $set: { tokensUsedMonth: 0, wordsTranslatedMonth: 0, usageMonth: month },
    };

    if (hadUsage) {
      const documentsChangedMonth = await Doc.countDocuments({
        owner: user._id,
        changedAt: { $gte: monthStart(statsMonth), $lt: monthStart(month) },
      });

      update.$push = {
        tokenUsageStats: {
          tokensUsedMonth: user.tokensUsedMonth,
          wordsTranslatedMonth: user.wordsTranslatedMonth,
          documentsChangedMonth,
          date: monthStart(statsMonth), // the month the numbers describe
        },
      };
    }

    await User.updateOne(
      { _id: user._id, usageMonth: user.usageMonth ?? { $exists: false } },
      update
    );
  }

  // Users with no usage this month are "inactive" (blocked users keep their status)
  await User.updateMany(
    { usageMonth: month, tokensUsedMonth: 0, isBlocked: { $ne: true } },
    { $set: { status: "inactive" } }
  );

  return users.length;
};

const rollOver = async (month: string) => {
  await getSettings(); // make sure the settings document exists

  const claimed = await Settings.findOneAndUpdate(
    { key: SETTINGS_KEY, budgetMonth: { $ne: month } },
    { $set: { budgetMonth: month, budgetUsed: 0 } }
  );
  if (claimed)
    logger.info(
      `📅 New month ${month}: app budget counter reset (used ${claimed.budgetUsed} tokens in ${claimed.budgetMonth})`
    );

  const rolledUsers = await rollOverUsers(month);
  if (rolledUsers > 0)
    logger.info(`📅 New month ${month}: reset usage of ${rolledUsers} users`);
};

let checkedMonth = "";
let running: Promise<void> | null = null;

export const ensureMonthlyRollover = async () => {
  const month = currentMonth();
  if (checkedMonth === month) return;

  if (!running) {
    running = rollOver(month)
      .then(() => {
        checkedMonth = month;
      })
      .finally(() => {
        running = null;
      });
  }

  await running;
};

/* Express middleware: runs the rollover once per month per process, otherwise costs nothing */
export const usageRollover: RequestHandler = async (_req, _res, next) => {
  try {
    await ensureMonthlyRollover();
    next();
  } catch (error) {
    logger.error(`📅 Monthly usage rollover failed: ${(error as Error).message}`);
    next(); // do not block the request, the rollover is retried on the next one
  }
};
