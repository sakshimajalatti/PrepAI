# syntax=docker/dockerfile:1
#
# ProPrep web image: build the React app with Node, serve it with nginx.
#
#   docker build -t proprep-web ./Client
#
# The final image contains NO Node.js and NO source code: just nginx and the
# static files from `vite build`. About 20 MB instead of the ~1 GB build stage.

ARG NODE_VERSION=24

# ---------- build ----------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .

# Vite inlines VITE_* variables into the JavaScript AT BUILD TIME (they are
# not read at runtime). Empty = same-origin relative URLs, because nginx
# proxies /api to the backend (see nginx/default.conf).
ARG VITE_BASE_URL=""
ENV VITE_BASE_URL=${VITE_BASE_URL}
RUN npm run build

# ---------- runtime ----------
# nginx-unprivileged: the official nginx, preconfigured to run as a NON-root
# user on port 8080 (ports below 1024 need root).
# MAINLINE (1.31), not "stable": mainline gets security fixes first and is what
# nginx.org recommends. In Dec 2026 stable-alpine still had 4 CRITICAL nginx
# CVEs that only mainline had fixed (caught by the Trivy gate in CI).
FROM nginxinc/nginx-unprivileged:1.31-alpine AS runtime
# Patch OS packages fixed after the base image was published (found by Trivy in CI).
# Needs root for a moment, then back to the unprivileged nginx user (uid 101).
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/nginx-health || exit 1
