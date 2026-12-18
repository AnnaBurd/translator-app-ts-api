# syntax=docker/dockerfile:1

# ---- Build: compile TypeScript ----
FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY scripts/copy-assets.mjs ./scripts/
COPY src ./src
RUN npm run build

# ---- Runtime: production dependencies + compiled code only ----
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/build ./build

# The image never contains data/ or .env: the dataset lives in the database, secrets come from the platform
USER node
EXPOSE 3000

# Keep the heap small enough for 256-512 MB instances
CMD ["node", "--max-old-space-size=256", "build/server.js"]
