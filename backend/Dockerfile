FROM node:24-bookworm-slim AS build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY backend/scripts ./scripts
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
COPY backend/scripts/migrate.cjs scripts/
COPY database /app/database
COPY backend/scalar ./scalar
COPY backend/uploads ./uploads
RUN mkdir -p uploads
EXPOSE 3000
CMD ["sh","-ec","node scripts/migrate.cjs && if [ \"$SEED_DEMO\" = true ]; then node dist/scripts/seed.js; fi; exec node dist/src/main.js"]
