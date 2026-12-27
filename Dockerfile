# One multi-stage file for the monorepo; docker-compose picks a target per service.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci

FROM deps AS source
COPY tsconfig.base.json ./
COPY supabase ./supabase
COPY data ./data
COPY packages ./packages
COPY apps ./apps

# Runs migrations then the import job (both idempotent), then exits.
FROM source AS db-setup
CMD ["npm", "run", "db:setup"]

FROM source AS api
RUN npm run build --workspace @mmb/api
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@mmb/api"]

FROM source AS web
ARG API_URL=http://api:4000
ENV API_URL=$API_URL
RUN npm run build --workspace @mmb/web
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace", "@mmb/web"]
