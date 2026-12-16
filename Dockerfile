# ============================================
# TRANSOBRA — imagem pública (SPA + proxy /api)
# ============================================
# Multi-stage: build com devDependencies, runtime enxuto.
# A imagem NÃO contém segredos: o anon key do Supabase é público por
# design e o Worker é acessado por HTTPS.
#
#   docker build -t transobras-plataforma:latest .
#   docker run -p 2999:2999 transobras-plataforma:latest
#   # acesso: http://<IP_DO_SERVIDOR>:2999

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=2999
ENV HOST=0.0.0.0
ENV UPSTREAM=https://transobras.suporte04.workers.dev
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server-preview.mjs ./
EXPOSE 2999
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/__local/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server-preview.mjs"]
