import GlossaryTerm from "../../models/GlossaryTerm.js";
import logger from "../../utils/logger.js";

/* Company terminology attached to every prompt, cached in memory for a few minutes */

const CACHE_TTL = 1000 * 60 * 10;

let cache: { terms: Array<{ vn: string; ru: string }>; loadedAt: number } | null =
  null;

export const getGlossary = async () => {
  if (cache && Date.now() - cache.loadedAt < CACHE_TTL) return cache.terms;

  try {
    const terms = await GlossaryTerm.find({}, { _id: 0, vn: 1, ru: 1 }).lean();
    cache = { terms, loadedAt: Date.now() };
    return terms;
  } catch (error) {
    logger.error(`📖 Could not load glossary: ${(error as Error).message}`);
    return cache?.terms ?? [];
  }
};
