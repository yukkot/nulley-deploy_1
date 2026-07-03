# =====================================================================
# Frontend (Next.js 14, output: 'standalone') — multi-stage build
# =====================================================================

# ---------- Stage 1: build ----------
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# IMPORTANTE: NEXT_PUBLIC_API_URL se "hornea" en el bundle en tiempo de
# BUILD (no de runtime), porque Next.js sustituye las variables
# NEXT_PUBLIC_* durante la compilación. Por eso se pasa como build arg.
# Debe apuntar a la URL PÚBLICA del backend a la que el NAVEGADOR del
# usuario podrá llegar (p. ej. https://api.tudominio.cl), NO a
# http://backend:3001 (ese nombre solo resuelve dentro de la red Docker).
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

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

USER node

EXPOSE 3000

CMD ["node", "server.js"]
