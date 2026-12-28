# Build stage
FROM node:24.11.1-alpine AS builder
WORKDIR /app

COPY package.json yarn.lock .nvmrc ./
COPY packages/game-core/package.json packages/game-core/
COPY packages/game-protocol/package.json packages/game-protocol/
COPY server/package.json server/

RUN yarn install --frozen-lockfile

COPY packages/game-core/src packages/game-core/src
COPY packages/game-protocol/src packages/game-protocol/src
COPY server/src server/src
COPY server/prisma server/prisma
COPY server/tsconfig.json server/
COPY tsconfig.json ./

RUN yarn workspace @seabattle/game-core build && \
    yarn workspace @seabattle/game-protocol build && \
    yarn workspace @seabattle/server prisma generate && \
    yarn workspace @seabattle/server build

# Production stage
FROM node:24.11.1-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/yarn.lock ./
COPY --from=builder /app/server/package.json ./server/
COPY --from=builder /app/packages/game-core/package.json ./packages/game-core/
COPY --from=builder /app/packages/game-protocol/package.json ./packages/game-protocol/
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY server/prisma.config.ts ./server/
COPY --from=builder /app/server/src/generated ./server/src/generated
COPY --from=builder /app/packages/game-core/dist ./packages/game-core/dist
COPY --from=builder /app/packages/game-protocol/dist ./packages/game-protocol/dist
COPY scripts/backup ./scripts/backup

RUN node -e "const fs=require('fs'); ['package.json','server/package.json','packages/game-core/package.json','packages/game-protocol/package.json'].forEach(f=>{const p=JSON.parse(fs.readFileSync(f)); delete p.devDependencies; fs.writeFileSync(f,JSON.stringify(p,null,2))})" && \
    yarn install --frozen-lockfile --production && \
    yarn cache clean && \
    rm -rf /usr/local/share/.cache

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3001/api/v1/health').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "server/dist/index.js"]
