# syntax=docker/dockerfile:1

# ---- Stage 1: build the static files ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Baked into the bundle at build time
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ---- Stage 2: serve with nginx (unprivileged, runs as non-root) ----
FROM nginxinc/nginx-unprivileged:alpine3.24-perl

USER root
RUN apk del --no-cache \
      nginx-module-geoip nginx-module-image-filter \
      nginx-module-njs nginx-module-xslt \
 && apk upgrade --no-cache --available \
 && nginx -v
USER nginx

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080