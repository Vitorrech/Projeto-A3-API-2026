# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS workspaces
WORKDIR /app
COPY package.json package-lock.json ./
COPY auth-service/package.json ./auth-service/package.json
COPY kanban-service/package.json ./kanban-service/package.json

FROM workspaces AS build
RUN npm ci --workspace=auth-service --no-audit --no-fund
COPY tsconfig.base.json ./
COPY auth-service/tsconfig.json ./auth-service/
COPY auth-service/src ./auth-service/src
RUN npm run build --workspace=auth-service

FROM workspaces AS runtime
ENV NODE_ENV=production HOST=0.0.0.0
RUN npm ci --workspace=auth-service --omit=dev --no-audit --no-fund && npm cache clean --force
WORKDIR /app/auth-service
COPY --from=build /app/auth-service/dist ./dist
USER node
EXPOSE 3001
CMD ["node", "dist/server.js"]
