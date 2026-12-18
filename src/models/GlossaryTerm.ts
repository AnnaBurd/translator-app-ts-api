import { Schema, model } from "mongoose";

/* Company terminology that is always attached to translation prompts (well, field and department names...).
Loaded from a private CSV by `npm run load-examples`; it used to live in the gitignored src/services/datastore/dataset/examples.ts. */

export interface IGlossaryTerm {
  vn: string;
  ru: string;
}

const schema = new Schema<IGlossaryTerm>(
  {
    vn: { type: String, required: true },
    ru: { type: String, required: true },
  },
  { collection: "glossary" }
);

const GlossaryTerm = model<IGlossaryTerm>("GlossaryTerm", schema);

export default GlossaryTerm;
