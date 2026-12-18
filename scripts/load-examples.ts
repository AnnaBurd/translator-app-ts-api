/* Load the private translation dataset into the database, with embeddings, and create the Atlas Vector Search indexes.

Usage:
  npm run load-examples
  npm run load-examples -- --examples ../_private/data/sample_translation_data_checked.csv --glossary ../_private/data/glossary.csv

  --examples  CSV with columns "vn" and "ru" (the hand-checked dataset). Default: ./data/sample_translation_data_checked.csv
  --glossary  optional CSV with columns "vn" and "ru": company terms attached to every prompt. Default: ./data/glossary.csv (skipped if missing)

Reads DATABASE_URL and the EMBEDDINGS_* / CLOUDFLARE_* settings from .env. Re-running replaces the previous examples, so run it again after changing the embeddings model.
The dataset is private: keep it out of git and out of Docker images. */

import fs from "fs";
import { parseArgs } from "util";
import { csvParse } from "d3-dsv";
import { mongo } from "mongoose";

import { connectDb, run } from "./db.js";
import { EMBEDDINGS_DIMENSIONS, EMBEDDINGS_MODEL } from "../src/config.js";
import Example, { EXAMPLE_SEARCH_INDEXES } from "../src/models/Example.js";
import GlossaryTerm from "../src/models/GlossaryTerm.js";
import { embedTexts } from "../src/services/datastore/embeddings.js";

const BATCH_SIZE = 50;

type SearchIndexInfo = { name: string; status?: string; queryable?: boolean };

const { values: args } = parseArgs({
  options: {
    examples: {
      type: "string",
      default: "./data/sample_translation_data_checked.csv",
    },
    glossary: { type: "string", default: "./data/glossary.csv" },
  },
});

const readPairs = (path: string) => {
  const rows = csvParse(fs.readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  if (!rows.columns.includes("vn") || !rows.columns.includes("ru"))
    throw new Error(
      `${path} must have "vn" and "ru" columns (found: ${rows.columns.join(", ")})`
    );

  const seen = new Set<string>();
  const pairs: Array<{ vn: string; ru: string }> = [];
  for (const row of rows) {
    const vn = row.vn?.trim();
    const ru = row.ru?.trim();
    if (!vn || !ru) continue;

    const key = `${vn}\u0000${ru}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pairs.push({ vn, ru });
  }

  console.log(`📄 ${path}: ${rows.length} rows, ${pairs.length} unique pairs`);
  return pairs;
};

const toVector = (embedding: number[]) => {
  if (embedding.length !== EMBEDDINGS_DIMENSIONS)
    throw new Error(
      `${EMBEDDINGS_MODEL} returned ${embedding.length} dimensions, EMBEDDINGS_DIMENSIONS is ${EMBEDDINGS_DIMENSIONS}`
    );
  return mongo.Binary.fromFloat32Array(new Float32Array(embedding));
};

const embedAll = async (texts: string[], label: string) => {
  const vectors: mongo.Binary[] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = await embedTexts(texts.slice(i, i + BATCH_SIZE));
    vectors.push(...batch.map(toVector));
    process.stdout.write(
      `\r🧮 Embedding ${label}: ${Math.min(i + BATCH_SIZE, texts.length)}/${
        texts.length
      }`
    );
  }
  process.stdout.write("\n");
  return vectors;
};

const ensureVectorIndexes = async () => {
  const collection = Example.collection;
  const existing = (await collection.listSearchIndexes().toArray()) as SearchIndexInfo[];

  for (const { name, path } of Object.values(EXAMPLE_SEARCH_INDEXES)) {
    const definition = {
      fields: [
        {
          type: "vector",
          path,
          numDimensions: EMBEDDINGS_DIMENSIONS,
          similarity: "cosine",
        },
        { type: "filter", path: "embModel" },
      ],
    };

    if (existing.some((index) => index.name === name)) {
      await collection.updateSearchIndex(name, definition);
      console.log(`🔎 Updated vector index ${name}`);
    } else {
      await collection.createSearchIndex({
        name,
        type: "vectorSearch",
        definition,
      });
      console.log(`🔎 Created vector index ${name}`);
    }
  }

  // Indexes build asynchronously; wait until they can be queried
  const deadline = Date.now() + 1000 * 60 * 5;
  while (Date.now() < deadline) {
    const indexes = (await collection.listSearchIndexes().toArray()) as SearchIndexInfo[];
    const ours = indexes.filter((index) =>
      Object.values(EXAMPLE_SEARCH_INDEXES).some(
        ({ name }) => name === index.name
      )
    );
    const pending = ours.filter((index) => !index.queryable);
    if (ours.length > 0 && pending.length === 0) {
      console.log("🔎 Vector indexes are ready");
      return;
    }
    process.stdout.write(
      `\r🔎 Waiting for indexes: ${pending
        .map((index) => `${index.name} (${index.status})`)
        .join(", ")}   `
    );
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  console.log(
    "\n⚠️  Indexes are still building - check Atlas > Search & Vector Search. Retrieval starts working once they are ready."
  );
};

const loadGlossary = async (path: string) => {
  if (!fs.existsSync(path)) {
    console.log(`📄 No glossary at ${path}, keeping the current glossary`);
    return;
  }
  const terms = readPairs(path);
  await GlossaryTerm.deleteMany({});
  await GlossaryTerm.insertMany(terms);
  console.log(`✔ Glossary: ${terms.length} terms`);
};

run(async () => {
  if (!fs.existsSync(args.examples!))
    throw new Error(
      `Dataset not found at ${args.examples} (pass --examples <path to the checked csv>)`
    );

  const pairs = readPairs(args.examples!);
  if (pairs.length === 0) throw new Error("The dataset has no usable rows");

  // Embed everything before touching the database, so a failure leaves the current data in place
  const embVn = await embedAll(pairs.map((pair) => pair.vn), "vn");
  const embRu = await embedAll(pairs.map((pair) => pair.ru), "ru");

  await connectDb();
  await Example.createCollection().catch(() => undefined);

  const documents = pairs.map((pair, i) => ({
    ...pair,
    embVn: embVn[i],
    embRu: embRu[i],
    embModel: EMBEDDINGS_MODEL,
  }));

  // Raw driver insert keeps the Binary vectors as they are
  await Example.collection.deleteMany({});
  for (let i = 0; i < documents.length; i += 500)
    await Example.collection.insertMany(documents.slice(i, i + 500));
  console.log(`✔ Examples: ${documents.length} pairs (${EMBEDDINGS_MODEL})`);

  await loadGlossary(args.glossary!);
  await ensureVectorIndexes();
});
