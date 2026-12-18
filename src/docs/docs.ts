import path from "path";
import { fileURLToPath } from "url";
import swaggerJSDoc from "swagger-jsdoc";

const swaggerDefinition = {
  openapi: "3.0.0",
  info: {
    title: "Translator App API",
    version: "2.0.0",
    description:
      "Empowered by LLM APIs (Gemini / OpenAI / Workers AI / OpenRouter, switchable by the admin), this application facilitates seamless translations of technical documentation based on context. <br/><br/> Here you can find full API reference for the **[Translator App](https://geotranslate.app/)** *([View GitHub](https://github.com/AnnaBurd/translator-app-ts-api))*",
    license: {
      name: "MIT",
      url: "https://spdx.org/licenses/MIT.html",
    },
  },
  servers: [
    { url: "http://localhost:3000", description: "Development server" },
    {
      url: "https://api.geotranslate.app",
      description: "Production server",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
};

// Controllers' JSDoc comments: .ts sources in development, compiled .js files in the production build
const controllersPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../controllers/**/*.{ts,js}"
);

export const swaggerSpec = swaggerJSDoc({
  swaggerDefinition,
  apis: [controllersPath.replaceAll("\\", "/")],
});
