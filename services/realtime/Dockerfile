# syntax=docker/dockerfile:1
# Servicio realtime de Aura Flow. Se construye desde la raíz del repositorio:
#   docker build -f services/realtime/Dockerfile -t aura-flow-realtime .

FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY tsconfig.json ./
COPY lib ./lib
COPY services/realtime ./services/realtime
RUN pnpm build:realtime

# La imagen final solo lleva Node y un archivo: el servicio empaquetado con sus dependencias.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080
COPY --from=build --chown=node:node /app/services/realtime/dist/ ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["node", "--enable-source-maps", "index.mjs"]
