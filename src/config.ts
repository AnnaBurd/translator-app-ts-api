// Load variables from .env file to the node environment (no-op in production, where the platform injects them)
import dns from "node:dns";
import * as dotenv from "dotenv";
dotenv.config({ quiet: true });

const list = (value?: string) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

// Optional DNS servers for Node's own lookups (e.g. the mongodb+srv SRV record), for machines whose
// local resolver (a VPN or DNS proxy on 127.0.0.1) refuses them. Example: DNS_SERVERS=1.1.1.1,8.8.8.8
const DNS_SERVERS = list(process.env.DNS_SERVERS);
if (DNS_SERVERS.length > 0) dns.setServers(DNS_SERVERS);

// Application
export const NODE_ENV = process.env.NODE_ENV;
export const PORT = process.env.PORT;

// Frontend origins allowed by CORS. The first one is the canonical frontend url (used in emails when the request origin is unknown).
export const CLIENT_URLS = list(process.env.CLIENT_URLS).map((url) =>
  url.replace(/\/+$/, "")
);
export const CLIENT_URL = CLIENT_URLS[0] || "http://localhost:5173";

// Database
export const DATABASE_URL = process.env.DATABASE_URL;

// Email (Resend HTTP API)
export const RESEND_API_KEY = process.env.RESEND_API_KEY;
export const EMAIL_FROM =
  process.env.EMAIL_FROM || "Translator App <noreply@geotranslate.app>";
export const NOTIFICATIONS_EMAIL = process.env.NOTIFICATIONS_EMAIL;

// LLM: default "<provider>:<model>", used until the admin picks another one in the dashboard
export const LLM_DEFAULT = process.env.LLM_DEFAULT || "";
export const LLM_MONTHLY_TOKEN_BUDGET = Number(
  process.env.LLM_MONTHLY_TOKEN_BUDGET ?? 1_000_000
);

// Cloudflare account (Workers AI chat + embeddings)
export const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
export const CLOUDFLARE_AI_TOKEN = process.env.CLOUDFLARE_AI_TOKEN;

// Embeddings for example retrieval (any OpenAI-compatible /embeddings endpoint, Workers AI bge-m3 by default)
export const EMBEDDINGS_MODEL = process.env.EMBEDDINGS_MODEL || "@cf/baai/bge-m3";
export const EMBEDDINGS_DIMENSIONS = Number(
  process.env.EMBEDDINGS_DIMENSIONS || 1024
);
export const EMBEDDINGS_BASE_URL =
  process.env.EMBEDDINGS_BASE_URL ||
  (CLOUDFLARE_ACCOUNT_ID
    ? `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/v1`
    : undefined);
export const EMBEDDINGS_API_KEY =
  process.env.EMBEDDINGS_API_KEY || CLOUDFLARE_AI_TOKEN;

// Auth
export const REFRESH_TOKEN_TOP_SECRET = process.env.REFRESH_TOKEN_TOP_SECRET;
export const ACCESS_TOKEN_TOP_SECRET = process.env.ACCESS_TOKEN_TOP_SECRET;
export const REFRESH_TOKEN_NAME = process.env.REFRESH_TOKEN_NAME;
export const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN;
export const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN;

// Logging (stdout always; a file only when FILE_LOG_PATH is set)
export const LOG_LEVEL = process.env.LOG_LEVEL || "info";
export const FILE_LOG_LEVEL = process.env.FILE_LOG_LEVEL || "info";
export const FILE_LOG_PATH = process.env.FILE_LOG_PATH;
