import { Request } from "express";
import { CLIENT_URL, CLIENT_URLS } from "../config.js";

/* Frontend url to put into emails: the domain the user is on (when it is one of ours), otherwise the canonical one */
export const getClientUrl = (req: Request) => {
  const origin = req.get("origin")?.replace(/\/+$/, "");
  return origin && CLIENT_URLS.includes(origin) ? origin : CLIENT_URL;
};
