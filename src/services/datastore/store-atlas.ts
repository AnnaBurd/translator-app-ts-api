import { EMBEDDINGS_MODEL } from "../../config.js";
import Example, { EXAMPLE_SEARCH_INDEXES } from "../../models/Example.js";
import { Language } from "../../models/Doc.js";
import logger from "../../utils/logger.js";
import { embedText, embeddingsConfigured } from "./embeddings.js";

/* Retrieve translation examples similar to the text being translated (Atlas Vector Search).
Any failure here only means "no examples": translation itself keeps working. */

const NUMBER_OF_EXAMPLES = 5;
const NUMBER_OF_CANDIDATES = 100;

// Checked once per process: do the stored embeddings come from the configured model?
let modelCheck: Promise<boolean> | null = null;

const storedEmbeddingsMatchModel = () => {
  if (!modelCheck)
    modelCheck = (async () => {
      const [total, matching] = await Promise.all([
        Example.estimatedDocumentCount(),
        Example.countDocuments({ embModel: EMBEDDINGS_MODEL }),
      ]);

      if (total === 0) {
        logger.warn(
          "📖 The examples collection is empty - run `npm run load-examples` to enable example retrieval"
        );
        return false;
      }

      if (matching === 0) {
        logger.warn(
          `📖 Stored examples were embedded with another model than EMBEDDINGS_MODEL=${EMBEDDINGS_MODEL} - re-run \`npm run load-examples\`. Translating without examples.`
        );
        return false;
      }

      if (matching < total)
        logger.warn(
          `📖 Only ${matching}/${total} examples match EMBEDDINGS_MODEL=${EMBEDDINGS_MODEL}`
        );

      return true;
    })().catch((error) => {
      modelCheck = null; // retry on the next request
      throw error;
    });

  return modelCheck;
};

export const getPromptExamples = async (
  prompt: string,
  originalLanguage = Language.Vn,
  translationLanguage = Language.Ru,
  maxLength = 2000
): Promise<Array<[string, string]>> => {
  // The dataset only has vn-ru pairs
  const isVnRu =
    (originalLanguage === Language.Vn && translationLanguage === Language.Ru) ||
    (originalLanguage === Language.Ru && translationLanguage === Language.Vn);
  if (!isVnRu || maxLength <= 0 || !embeddingsConfigured()) return [];

  try {
    if (!(await storedEmbeddingsMatchModel())) return [];

    const queryVector = await embedText(prompt);
    const from = originalLanguage === Language.Vn ? "vn" : "ru";
    const to = from === "vn" ? "ru" : "vn";

    const results = await Example.aggregate<{ vn: string; ru: string }>([
      {
        $vectorSearch: {
          index: EXAMPLE_SEARCH_INDEXES[from].name,
          path: EXAMPLE_SEARCH_INDEXES[from].path,
          queryVector,
          numCandidates: NUMBER_OF_CANDIDATES,
          limit: NUMBER_OF_EXAMPLES,
          filter: { embModel: EMBEDDINGS_MODEL },
        },
      },
      { $project: { _id: 0, vn: 1, ru: 1 } },
    ]);

    const examples: Array<[string, string]> = [];
    let totalLength = 0;

    for (const example of results) {
      const original = example[from];
      const translation = example[to];
      if (totalLength + original.length + translation.length >= maxLength)
        break;

      totalLength += original.length + translation.length;
      examples.push([original, translation]);
    }

    logger.verbose(
      `📖🔍 Attached ${examples.length} examples to the prompt:\n\t • ${examples
        .map((pair) => pair[0])
        .join("\n\t • ")}`
    );

    return examples;
  } catch (error) {
    logger.error(
      `📖🔍🔥 Example retrieval failed, translating without examples: ${
        (error as Error).message
      }`
    );
    return [];
  }
};
