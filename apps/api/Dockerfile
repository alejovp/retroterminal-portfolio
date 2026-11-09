FROM oven/bun:1.4.4 AS install
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN bun install --frozen-lockfile --production --filter @portfolio/api

FROM oven/bun:1.4.4 AS runtime
WORKDIR /app
COPY --from=install /app/node_modules node_modules
COPY packages/shared packages/shared
COPY apps/api apps/api
COPY --from=install /app/apps/api/node_modules apps/api/node_modules
COPY --from=install /app/packages/shared/node_modules packages/shared/node_modules
WORKDIR /app/apps/api
ENV PORT=8080
EXPOSE 8080
USER bun
CMD ["bun", "src/index.ts"]
