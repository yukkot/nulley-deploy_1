# =====================================================================
# Backend (NestJS) — multi-stage build
# =====================================================================

# ---------- Stage 1: build ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Instala TODAS las dependencias (incluidas devDependencies como @nestjs/cli)
# porque se necesitan para compilar TypeScript.
COPY package*.json ./
RUN npm ci

# Copia el código fuente y compila a /app/dist
COPY . .
RUN npm run build

# Elimina las devDependencies para dejar solo lo necesario en runtime.
RUN npm prune --omit=dev


# ---------- Stage 2: runtime ----------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copia solo lo imprescindible desde el builder.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./package.json

# La carpeta `data/` contiene el CSV de Scimago (montado como volumen en
# docker-compose para no hornearlo en la imagen). Creamos el directorio
# para que exista aunque el volumen no traiga nada todavía.
RUN mkdir -p /app/data

# Ejecuta como usuario no-root por seguridad.
USER node

# El puerto se controla vía la variable de entorno PORT (default 3001).
EXPOSE 3001

CMD ["node", "dist/main"]
