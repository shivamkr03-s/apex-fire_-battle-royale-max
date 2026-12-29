# Immutable build stage. All runtime JS dependencies are already in the repo.
FROM python:3.12-slim-bookworm AS build
WORKDIR /src
COPY . .
RUN python build.py && python server/prepare-host.py

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build --chown=node:node /src/server ./server
ENV NODE_ENV=production
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3077
CMD ["node","server/start.mjs"]
