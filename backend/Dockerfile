# ---- build ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
# Compila e copia os .sql das migrações (o tsc não copia arquivos .sql).
RUN npm run build && cp -r src/db/migrations dist/db/migrations

# ---- runtime ----
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Apenas dependências de produção (imagem enxuta).
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 3333
# Aplica as migrações (idempotente) e então sobe o servidor.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/server.js"]
