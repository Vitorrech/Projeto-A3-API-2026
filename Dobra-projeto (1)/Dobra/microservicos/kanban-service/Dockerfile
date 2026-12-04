# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS workspaces
WORKDIR /app
COPY package.json package-lock.json ./
COPY auth-service/package.json ./auth-service/package.json
COPY kanban-service/package.json ./kanban-service/package.json

FROM workspaces AS build
RUN npm ci --workspace=kanban-service --no-audit --no-fund
COPY tsconfig.base.json ./
COPY kanban-service/tsconfig.json ./kanban-service/
COPY kanban-service/src ./kanban-service/src
RUN npm run build --workspace=kanban-service

FROM workspaces AS runtime
ENV NODE_ENV=production HOST=0.0.0.0
RUN npm ci --workspace=kanban-service --omit=dev --no-audit --no-fund && npm cache clean --force
WORKDIR /app/kanban-service
COPY --from=build /app/kanban-service/dist ./dist
COPY kanban-service/supabase-ca.pem ./
USER node
EXPOSE 3002
CMD ["node", "dist/server.js"]
