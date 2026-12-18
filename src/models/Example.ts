import { Schema, model } from "mongoose";

/* Translation examples (vn-ru paragraph pairs from the private hand-checked dataset) with their embeddings.
Loaded by `npm run load-examples`, searched with Atlas Vector Search (see services/datastore/store-atlas.ts).

Embeddings are stored as BSON float32 vectors (Binary subtype 9), half the size of number arrays, which matters on the 512 MB free cluster. The script writes them through the raw driver, so the schema types them loosely. */

export interface IExample {
  vn: string;
  ru: string;
  embVn: unknown;
  embRu: unknown;
  embModel: string; // embedding model that produced embVn/embRu
}

const schema = new Schema<IExample>(
  {
    vn: { type: String, required: true },
    ru: { type: String, required: true },
    embVn: { type: Schema.Types.Mixed, required: true },
    embRu: { type: Schema.Types.Mixed, required: true },
    embModel: { type: String, required: true },
  },
  { collection: "examples" }
);

export const EXAMPLE_SEARCH_INDEXES = {
  vn: { name: "examples_vn_vector", path: "embVn" },
  ru: { name: "examples_ru_vector", path: "embRu" },
} as const;

const Example = model<IExample>("Example", schema);

export default Example;
