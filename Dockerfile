FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit
COPY tailwind.cjs ./
COPY public/ ./public/
RUN npm run build && test -s public/style.css && npm prune --omit=dev --ignore-scripts --no-audit

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3187
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY package.json server.js database.js store.js mcp.js check-mcp.js seed.json ./
USER node
EXPOSE 3187
HEALTHCHECK --interval=20s --timeout=5s --start-period=45s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3187/healthz').then(r=>process.exit(r.ok?0:1))"]
CMD ["node","server.js"]
