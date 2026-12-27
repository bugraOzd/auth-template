# `api` and `web` are for development (compose.yaml). `migrate`, `api-production` and
# `web-production` are for deployments (compose.production.yaml).
FROM node:26-alpine AS base
WORKDIR /repo
RUN chown node:node /repo
COPY package.json ./
# Installs the pnpm version pinned in package.json
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
USER node
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS api-packages
COPY --chown=node:node apps/api/package.json apps/api/

FROM api-packages AS api
# pnpm caches facts about packages here, about 390 MB. The mount keeps them out of the image.
RUN --mount=type=cache,target=/home/node/.cache/pnpm,uid=1000,gid=1000 \
  pnpm install --frozen-lockfile --filter @auth-template/api
COPY --chown=node:node apps/api apps/api
WORKDIR /repo/apps/api
# The second command downloads the engine for migrations, so that a start needs no network.
RUN pnpm run db:generate && pnpm exec prisma version
# Applying migrations and seeding change nothing when there is nothing new. The seed needs the build.
CMD ["sh", "-c", "pnpm run db:deploy && pnpm run build && pnpm run db:seed && exec pnpm run dev"]

FROM base AS web
# The folder in apps/ of the web app to use
ARG WEB_APP=web
COPY --chown=node:node apps/${WEB_APP}/package.json apps/${WEB_APP}/
COPY --chown=node:node theme/package.json theme/
RUN --mount=type=cache,target=/home/node/.cache/pnpm,uid=1000,gid=1000 \
  pnpm install --frozen-lockfile --filter "./apps/${WEB_APP}"
COPY --chown=node:node theme theme
COPY --chown=node:node apps/${WEB_APP} apps/${WEB_APP}
WORKDIR /repo/apps/${WEB_APP}
CMD ["pnpm", "run", "dev", "--host", "0.0.0.0"]

# Runs once per deployment. Has the Prisma CLI, which the API image does not need.
FROM api AS migrate
RUN pnpm run build
CMD ["sh", "-c", "pnpm run db:deploy && pnpm run db:seed"]

FROM api-packages AS api-dependencies
# Prisma brings its query compiler for every kind of database, and only PostgreSQL is used.
RUN --mount=type=cache,target=/home/node/.cache/pnpm,uid=1000,gid=1000 \
  pnpm install --frozen-lockfile --prod --filter @auth-template/api \
  && find node_modules/.pnpm/@prisma+client@*/node_modules/@prisma/client/runtime \
    -name 'query_compiler_*' ! -name '*.postgresql.*' -delete

FROM node:26-alpine AS api-production
ENV NODE_ENV=production
WORKDIR /repo/apps/api
# Owned by root, so the process cannot change its own code.
COPY --from=api-dependencies --chown=root:root /repo /repo
COPY --from=migrate --chown=root:root /repo/apps/api/dist dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

FROM web AS web-build
RUN pnpm run build && mv dist /repo/web-dist

FROM nginxinc/nginx-unprivileged:1.30-alpine AS web-production
# Provides NGINX_LOCAL_RESOLVERS to the template.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
ENV API_HOST=api:3000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
ARG WEB_APP=web
COPY apps/${WEB_APP}/nginx-style-src.conf /etc/nginx/style-src.conf
COPY --from=web-build /repo/web-dist /usr/share/nginx/html
EXPOSE 8080
