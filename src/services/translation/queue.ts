import PQueue from "p-queue";
import logger from "../../utils/logger.js";

// Limit concurrent and per-minute requests to the LLM API (free tiers have low rate limits)
const queue = new PQueue({
  concurrency: 10,
  timeout: 1000 * 60 * 10, // Wait for response maximum 10 minutes (rejects with a TimeoutError)
  intervalCap: 20,
  interval: 1000 * 60, // ~20 RPM
});

let count = 0;
queue.addEventListener("active", () => {
  logger.verbose(
    `🦄 Working on request #${++count}.  Queue size: ${queue.size}  Pending: ${queue.pending}`
  );
});

export default queue;
