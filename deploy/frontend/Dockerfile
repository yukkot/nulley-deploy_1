# =====================================================================
# Frontend (Next.js 14, output: 'standalone') — multi-stage build
# =====================================================================

# ---------- Stage 1: build ----------
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

ARG BASE_PATH=""
ENV BASE_PATH=$BASE_PATH
ENV NEXT_PUBLIC_BASE_PATH=$BASE_PATH

# Site key pública del captcha del login. Vacía = captcha desactivado.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY

RUN npm run build

# ---------- Stage 2: runtime ----------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# El modo standalone de Next produce un servidor mínimo autocontenido.
# Copiamos su salida y los estáticos.
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# El directorio de caché de ISR (.next/cache) no viene incluido en el
# output "standalone" de Next. Sin esto, el usuario "node" (sin privilegios)
# no puede crearlo él mismo bajo /app (que queda con dueño root al copiar) →
# EACCES al intentar cachear cada página. Lo creamos y le damos dueño "node"
# ANTES de cambiar de usuario.
RUN mkdir -p .next/cache && chown -R node:node .next

USER node

EXPOSE 3000

CMD ["node", "server.js"]
