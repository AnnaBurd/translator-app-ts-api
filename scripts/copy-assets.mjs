// Copy non-TypeScript assets that the server reads at runtime into build/
import { cpSync } from "node:fs";

cpSync("src/services/emails/templates", "build/services/emails/templates", {
  recursive: true,
});
