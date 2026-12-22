# syntax=docker/dockerfile:1
#
# ProPrep API image (also used for the BullMQ worker: same code, different command).
#
#   docker build -t proprep-api ./server
#
# MULTI-STAGE BUILD: the "deps" stage installs packages; the final stage copies
# in only what's needed to RUN. No npm cache, no dev dependencies (jest,
# eslint...) and no build tools end up in the image you ship.

ARG NODE_VERSION=24

# ---------- base: shared settings ----------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# ---------- deps: production dependencies only ----------
FROM base AS deps
# LAYER CACHING: copy ONLY the package files first. Docker caches each layer,
# so as long as package*.json don't change, `npm ci` is skipped on rebuilds
# even when your source code changed. Copying the code first would bust the
# cache on every edit and reinstall everything.
COPY package.json package-lock.json ./
# npm ci   = exact versions from package-lock.json (reproducible), fails if they drift
# --omit=dev = no test/lint tooling in production
# --ignore-scripts = don't run packages' install scripts (supply-chain safety; none are needed)
# cache mount = the npm download cache persists between builds but is NOT part of the image
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts

# ---------- runtime: the image that actually ships ----------
FROM base AS runtime

# Code and node_modules stay owned by root and are only READABLE by the app
# user. If the app is ever compromised, it can't rewrite its own code.
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# The only writable path: the local-disk upload folder (unused with STORAGE_DRIVER=s3).
# Also delete npm/npx/corepack: the app is started with `node`, so the package
# manager is dead weight here, plus extra CVEs for image scanners (Trivy) to
# flag and an extra tool for an attacker inside the container.
#
# `apk upgrade`: patch OS packages (openssl, busybox, zlib...) that got fixes
# AFTER the base image was published. Found by the Trivy scan in CI.
RUN apk upgrade --no-cache \
    && mkdir -p uploads && chown node:node uploads \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
              /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

# NON-ROOT: the official image ships a "node" user (uid 1000). Running as root
# inside a container means a container escape = root on the host.
USER node

EXPOSE 8000

# Docker restarts/flags the container when this fails. Uses node's built-in
# fetch, so no curl/wget is needed in the image. Checks LIVENESS only (/healthz):
# a DB outage must not make Docker kill healthy API processes.
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# EXEC FORM (JSON array) and `node` directly, NOT `npm start` and NOT a shell
# string: then node is the process that receives SIGTERM from `docker stop`,
# so the graceful shutdown in server.js runs. npm/sh don't reliably forward
# signals, so the app would be SIGKILLed after the timeout instead.
CMD ["node", "server.js"]
