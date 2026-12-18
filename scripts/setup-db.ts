/* Create the collections and indexes the api needs on a fresh database.
Usage: npm run setup-db   (reads DATABASE_URL from .env; safe to run again)

Vector search indexes are created by `npm run load-examples`, because they need the examples collection. */

import { connectDb, run } from "./db.js";
import User from "../src/models/User.js";
import Doc from "../src/models/Doc.js";
import RefreshToken from "../src/models/RefreshToken.js";
import ResetToken from "../src/models/ResetToken.js";
import Settings from "../src/models/Settings.js";
import Example from "../src/models/Example.js";
import GlossaryTerm from "../src/models/GlossaryTerm.js";
import { getSettings } from "../src/services/settings/settings.js";

run(async () => {
  await connectDb();

  for (const model of [
    User,
    Doc,
    RefreshToken,
    ResetToken,
    Settings,
    Example,
    GlossaryTerm,
  ]) {
    await model.createCollection().catch(() => undefined); // already exists
    await model.syncIndexes();
    const indexes = await model.collection.indexes();
    console.log(
      `✔ ${model.collection.collectionName}: ${indexes
        .map((index) => index.name)
        .join(", ")}`
    );
  }

  const settings = await getSettings();
  console.log(
    `✔ settings: ${settings.provider}:${settings.model}, monthly budget ${settings.monthlyTokenBudget} tokens`
  );
});
