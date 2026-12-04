FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig*.json ./
COPY src/ ./src/
RUN npm run build

FROM nginx:stable-alpine
ENV AUTH_UPSTREAM=http://auth-service:3001 \
    KANBAN_UPSTREAM=http://kanban-service:3002 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/browser/ /usr/share/nginx/html/
EXPOSE 8080
