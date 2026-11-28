# Single-box deploy: Next.js web + inline FFmpeg render worker.
# Works on Railway, Render, Fly.io or any VPS. Needs DATABASE_URL (Postgres) and S3/R2 storage
# (or a persistent volume mounted at /app/.data when STORAGE_DRIVER=local).
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are inlined at build time; Railway passes service variables as build args.
ARG NEXT_PUBLIC_TRACKER_SRC
ARG NEXT_PUBLIC_TRACKER_SITE_ID
ARG NEXT_PUBLIC_TRACKER_ATTR
ENV NEXT_PUBLIC_TRACKER_SRC=$NEXT_PUBLIC_TRACKER_SRC \
    NEXT_PUBLIC_TRACKER_SITE_ID=$NEXT_PUBLIC_TRACKER_SITE_ID \
    NEXT_PUBLIC_TRACKER_ATTR=$NEXT_PUBLIC_TRACKER_ATTR
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS run
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/assets ./assets
COPY --from=build /app/next.config.ts ./
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/tsconfig.json ./
EXPOSE 3000
# Railway / Render / Fly inject $PORT.
CMD ["sh", "-c", "exec node node_modules/next/dist/bin/next start -p ${PORT:-3000}"]
