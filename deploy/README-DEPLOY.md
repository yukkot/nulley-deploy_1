# Despliegue de Nulley con Docker

Este paquete levanta todo el sistema (PostgreSQL, MongoDB, backend NestJS y
frontend Next.js) con un solo `docker compose`.

**La base de datos arranca vacía a propósito.** El backend crea todo el
esquema automáticamente al iniciar, y los datos se cargan después importando
el Excel de académicos desde el panel de administración. No hay que restaurar
ningún dump.

## Estructura del paquete

```
deploy/
├── docker-compose.yml
├── .env                      ← lo creas tú a partir de .env.example
├── .env.example
├── backend/                  ← backend + Dockerfile
├── frontend/                 ← frontend + Dockerfile
└── data/
    └── scimago_journal_rank.csv   ← lo descargas tú (ver Paso 3)
```

---

## Paso 0 — Requisitos

En el servidor solo hace falta **Docker** con **Compose v2**:

```bash
docker --version
docker compose version
```

---

## Paso 1 — Configurar variables de entorno

```bash
cp .env.example .env
```

Edita `.env` y rellena:

- **POSTGRES_PASSWORD**: una contraseña fuerte.
- **ADMIN_PASSWORD_HASH**: genera el hash con el script del backend:
  ```bash
  docker run --rm -v "$PWD/backend":/app -w /app node:20-alpine \
    sh -c "npm ci --silent && node generate-password-hash.js 'TU_PASSWORD_ADMIN'"
  ```
  Pega el hash resultante (empieza con `$2b$10$...`).
- **JWT_SECRET**: algo largo y aleatorio: `openssl rand -base64 48`.
- **WOS_API_KEY** y **SCOPUS_API_KEY**: las claves reales.
- **FRONTEND_URL**: dominio público del portal (CORS). Ej. `https://nulley.ucn.cl`
- **NEXT_PUBLIC_API_URL**: URL pública del backend a la que llega el
  navegador. Ej. `https://api.nulley.ucn.cl`
- **DB_SYNCHRONIZE**: déjalo en `true` para el primer despliegue.

---

## Paso 2 — Levantar todo

```bash
docker compose up -d --build
```

La primera vez tarda unos minutos (compila backend y frontend, descarga
Postgres y Mongo). Al arrancar, el backend crea automáticamente todas las
tablas en la base vacía.

Verifica que todo está sano:

```bash
docker compose ps
docker compose logs -f backend   # Ctrl-C para salir
```

Espera a que `postgres` y `mongo` estén `healthy` y el backend diga algo como
`API listening on http://localhost:3001`.

---

## Paso 3 — CSV de Scimago (recomendado)

Para que las publicaciones reciban cuartil (Q1–Q4):

1. Descárgalo de https://www.scimagojr.com/journalrank.php (botón "Download data").
2. Guárdalo como `data/scimago_journal_rank.csv`.

Puedes ponerlo antes o después de arrancar; si lo agregas después, reinicia
el backend: `docker compose restart backend`.

---

## Paso 4 — Cargar los datos (desde la app)

1. Abre el portal: `http://localhost:3000` (o tu dominio).
2. Entra a **Admin → Login** con `admin` / la contraseña que hasheaste.
3. Ve a **Admin → Upload Excel** y sube el Excel de académicos con sus IDs.
   Deberías ver el resumen "Successful Import" con los conteos.
4. Ve a **Admin → Sync WOS/Scopus** y pulsa **Synchronize WOS and Scopus**
   para traer las publicaciones desde las APIs. Corre en segundo plano.

---

## Acceso

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:3001`
- Health check: `http://localhost:3001/health`

---

## Notas importantes

### `NEXT_PUBLIC_API_URL` se hornea en build-time
Si cambias esta URL, hay que **reconstruir el frontend**:
```bash
docker compose up -d --build frontend
```

### Reverse proxy / HTTPS (producción real)
Conviene poner nginx o Traefik delante con TLS y **no** exponer los puertos
3000/3001 directamente. En ese caso, quita los `ports:` de `backend` y
`frontend`, enruta el proxy a los servicios por su nombre de red, y usa los
dominios `https://` en `FRONTEND_URL` y `NEXT_PUBLIC_API_URL`.

### Puertos de base de datos
Postgres y Mongo no exponen puertos al host (más seguro). Descomenta los
bloques `ports:` en el compose solo si necesitas un cliente externo.

### DB_SYNCHRONIZE
- `true`  → el backend crea/actualiza el esquema al arrancar (primer despliegue).
- `false` → nunca toca el esquema (útil una vez que la base ya está estable,
  para evitar cambios accidentales en reinicios).

---

## Comandos útiles

```bash
docker compose logs -f backend        # logs en vivo
docker compose restart backend        # reiniciar un servicio
docker compose down                   # parar (conserva datos)
docker compose down -v                # parar y BORRAR datos (¡cuidado!)

# Backup de Postgres cuando ya tengas datos:
docker compose exec postgres pg_dump -U postgres research_publications > backup_$(date +%F).sql
```
