import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import handlebars from "handlebars";
import { Resend } from "resend";

import {
  CLIENT_URL,
  EMAIL_FROM,
  NOTIFICATIONS_EMAIL,
  RESEND_API_KEY,
} from "../../config.js";
import logger from "../../utils/logger.js";

/* Transactional emails, sent through the Resend HTTP API (no SMTP ports needed).
Templates live next to this file and are copied into build/ by `npm run build`. */

const templatesPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "templates"
);

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

const templateCache = new Map<string, HandlebarsTemplateDelegate>();

const compileTemplate = async (name: string, data: object) => {
  let template = templateCache.get(name);
  if (!template) {
    const source = await fs.readFile(path.join(templatesPath, name), "utf8");
    template = handlebars.compile(source);
    templateCache.set(name, template);
  }
  return template(data);
};

/* Send an email without throwing: failures are logged, the request that triggered the email carries on */
const sendEmail = async (
  to: string | undefined,
  subject: string,
  template: string,
  data: object
) => {
  if (!to) return;

  if (!resend) {
    logger.warn(
      `📨 Mail service: RESEND_API_KEY is not set, skipping "${subject}" to ${to}`
    );
    return;
  }

  try {
    const html = await compileTemplate(template, data);
    const { data: result, error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject,
      html,
    });

    if (error) throw new Error(`${error.name}: ${error.message}`);
    logger.info(`📨 Mail service: sent "${subject}" (${result?.id})`);
  } catch (error) {
    logger.error(
      `📨 Mail service: could not send "${subject}": ${(error as Error).message}`
    );
  }
};

export const sendWelcomeEmail = (email: string, clientUrl = CLIENT_URL) =>
  sendEmail(email, "Welcome to the Translator App!", "welcome.hbs", {
    url: `${clientUrl}/dashboard`,
  });

export const sendNotificationOnNewUser = (
  newUserEmail: string,
  clientUrl = CLIENT_URL
) =>
  sendEmail(NOTIFICATIONS_EMAIL, "New user", "new-user.hbs", {
    newEmail: newUserEmail,
    url: `${clientUrl}/users`,
  });

export const sendPasswordResetLink = (
  userEmail: string,
  token: string,
  url: string
) =>
  sendEmail(
    userEmail,
    "Password reset for Translator App",
    "password-reset.hbs",
    { token, url }
  );
