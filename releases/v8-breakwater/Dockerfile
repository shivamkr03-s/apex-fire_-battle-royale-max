# Immutable build stage. All runtime JS dependencies are already in the repo.
FROM python:3.12-slim-bookworm AS build
WORKDIR /src
ARG RAILWAY_GIT_COMMIT_SHA
COPY . .
RUN python build.py && python server/prepare-host.py

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build --chown=node:node /src/server ./server
RUN cd server && npm ci --omit=dev --ignore-scripts --no-audit --no-fund
ENV NODE_ENV=production
# Railway mounts its storage as root-owned. Bootstrap only the exact dedicated
# app data directory, then drop privileges before running the network service.
RUN apt-get update && apt-get install -y --no-install-recommends gosu && rm -rf /var/lib/apt/lists/* && mkdir -p /data/apex && chown node:node /data/apex && chmod 0700 /data/apex
EXPOSE 3077
CMD ["sh","-ec","if [ \"${RAILWAY_VOLUME_MOUNT_PATH:-/data}\" != /data ]; then echo 'Expected dedicated /data volume' >&2; exit 1; fi; mkdir -p /data/apex; chown node:node /data/apex; chmod 0700 /data/apex; exec gosu node node server/start.mjs"]
