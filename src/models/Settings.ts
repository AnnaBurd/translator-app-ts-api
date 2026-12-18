import { Schema, model } from "mongoose";

/* Application-wide settings, stored as a single document (key: "app") */

export interface ISettings {
  key: string;
  provider: string; // active LLM provider id, see services/llm/providers.ts
  model: string; // active model id of that provider
  monthlyTokenBudget: number; // app-wide token cap per calendar month, 0 = unlimited
  budgetUsed: number; // tokens used in budgetMonth
  budgetMonth: string; // "YYYY-MM" (UTC) - when it differs from the current month, usage counters roll over
}

const schema = new Schema<ISettings>({
  key: { type: String, required: true, unique: true, default: "app" },
  provider: { type: String, default: "" },
  model: { type: String, default: "" },
  monthlyTokenBudget: { type: Number, default: 0, min: 0 },
  budgetUsed: { type: Number, default: 0 },
  budgetMonth: { type: String, default: "" },
});

const Settings = model<ISettings>("Settings", schema);

export default Settings;
