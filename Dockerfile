FROM oven/bun:1.3 AS web
WORKDIR /app/web
COPY web/package.json ./
RUN bun install
COPY web/ ./
COPY numbers.json /app/numbers.json
RUN bun run build

FROM oven/bun:1.3-slim
WORKDIR /app
ARG GIT_COMMIT=dev
ENV GIT_COMMIT=$GIT_COMMIT NODE_ENV=production PORT=8080
COPY server.ts package.json ./
COPY src ./src
COPY --from=web /app/web/dist ./web/dist
EXPOSE 8080
CMD ["bun", "server.ts"]
