# Development images for docker compose. Production images are planned for phase 7 (SPEC.md).
FROM node:26-alpine AS base
WORKDIR /repo
RUN chown node:node /repo
COPY package.json ./
# Installs the pnpm version pinned in package.json
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
USER node
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node apps/api/package.json apps/api/
COPY --chown=node:node apps/web/package.json apps/web/

FROM base AS api
RUN pnpm install --frozen-lockfile --filter @auth-template/api
COPY --chown=node:node apps/api apps/api
WORKDIR /repo/apps/api
RUN pnpm run db:generate
CMD ["pnpm", "run", "dev"]

FROM base AS web
RUN pnpm install --frozen-lockfile --filter @auth-template/web
COPY --chown=node:node apps/web apps/web
WORKDIR /repo/apps/web
CMD ["pnpm", "run", "dev", "--host", "0.0.0.0"]
