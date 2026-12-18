# <img src="https://raw.githubusercontent.com/AnnaBurd/translator-app-ts-front/492b9d9e7c1deacd02e615f8c5ffb2988676da7e/public/icon.svg" width="48" style="margin-bottom:-16px"> Translator AI App

> Empowered by LLM APIs (Gemini / OpenAI / Cloudflare Workers AI / OpenRouter), this application facilitates seamless translations of technical documentation based on context.

The translator app is an essential tool for businesses that require accurate translations of technical documentation. While popular text translation tools like Google Translate and commercial deep-learning-based solutions are effective for common communication topics, they often fall short when it comes to less commonly used languages or highly specialized terminology.

For instance, the bi-lingual international company the application was initially designed for requires all technical documents to be provided in both Russian and Vietnamese languages. Unfortunately, existing translation tools frequently produce unreadable gibberish due to the narrow-field terminology involved. This results in a significant amount of manual labor being required on what should otherwise be an automatable task.

To address this issue, we have developed an AI-powered application designed specifically for enhancing the accuracy of translations by utilizing private databases with pre-existing samples from various fields and industries. By doing so, we can significantly improve efficiency while also reducing costs associated with manual corrections - ultimately providing better quality service overall!

[**View Live** _(\* the free server sleeps when idle; the first request can take up to a minute)_](https://geotranslate.app/ "Translator App")

## Key Features

- Switchable LLM providers (Gemini, OpenAI, Cloudflare Workers AI, OpenRouter): the admin picks provider and model in the dashboard, no redeploy
- Private dataset of translation samples, retrieved with MongoDB Atlas Vector Search (multilingual `bge-m3` embeddings)
- App-wide monthly token budget plus per-user token limits; monthly usage statistics reset automatically
- Robust security ensured through JWT-based authentication and role-specific authorization
- Comprehensive user profile system that allows to easily reset password, change email address, profile photo and other personal information
- Automated email notifications (Resend)
- Runs anywhere in a small Docker container (~150 MB RAM)

## Build with

![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![NodeJS](https://img.shields.io/badge/node.js-6DA55F?style=for-the-badge&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/express.js-%23404d59.svg?style=for-the-badge&logo=express&logoColor=%2361DAFB)
![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens)
![MongoDB](https://img.shields.io/badge/MongoDB-%234ea94b.svg?style=for-the-badge&logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)
![Swagger](https://img.shields.io/badge/-Swagger-%23Clojure?style=for-the-badge&logo=swagger&logoColor=white)

## Roadmap

- [x] Update samples dataset (complete, add new data as required)
- [ ] Tests Coverage
- [ ] Allow to edit AI-generated translations and include edited versions into prompts as user-provided samples
- [x] App-wide monthly token budget

## Installation

Requires Node.js 22+. Copy `.env.example` to `.env` and fill in the values (never commit `.env`).

```bash
npm install          # Install dependencies
npm run dev          # Run in development mode (http://localhost:3000)

npm run build        # Compile to build/
npm start            # Run the compiled version
npm run typecheck    # Type-check src/ and scripts/
```

Database (fresh MongoDB Atlas cluster, free M0 is enough):

```bash
npm run setup-db                     # Create collections and indexes
npm run load-examples -- --examples <path/to/sample_translation_data_checked.csv> [--glossary <path/to/glossary.csv>]
                                     # Embed the private dataset, store it, create the vector search indexes
```

Both CSV files have `vn` and `ru` columns. They are private: keep them out of git and out of Docker images.

To make someone an admin, sign up in the app, then set `role: "Admin"` on the user document in Atlas.

Docker:

```bash
docker build -t translator-app-api .
docker run --env-file .env -p 3000:3000 translator-app-api
curl http://localhost:3000/api/health
```

## Deployment

Render free web service, defined in [`render.yaml`](render.yaml) (Blueprint). Render builds the Dockerfile and auto-deploys `main`; secret values are set in the Render dashboard. GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)) only runs checks.
The same image runs on any Docker host (e.g. Dokploy with a 256 MB memory limit) with the same environment variables.

This is the backend (api) part of the application, the frontend (client) is [here](https://github.com/AnnaBurd/translator-app-ts-front).

## Usage

[API Reference](https://app.swaggerhub.com/apis-docs/MANUTA1992_1/translator-app-api/1.0.0)

## Contributing

1. Fork project (<https://github.com/annaburd/translator-app-ts-api/fork>)
2. Create your feature branch (`git checkout -b feature/fooBar`)
3. Commit your changes (`git commit -am 'Add some fooBar'`)
4. Push to the branch (`git push origin feature/fooBar`)
5. Create a new Pull Request

## Support

[Report Bug](https://github.com/annaburd/translator-app-ts-api/issues)
·
[Discuss Issues](https://www.linkedin.com/in/anna-burdanova-b91453218)
