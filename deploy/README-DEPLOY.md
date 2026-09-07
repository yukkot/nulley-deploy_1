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
- **ADMIN_USER / ADMIN_PASSWORD_HASH**: usa una contraseña generada de 16+
  caracteres, no una de diccionario. Genera el hash con el script del backend:
  ```bash
  docker run --rm -v "$PWD/backend":/app -w /app node:20-alpine \
    sh -c "npm ci --silent && node generate-password-hash.js 'TU_PASSWORD_ADMIN'"
  ```
  Pega el hash resultante (empieza con `$2b$12$...`) **duplicando cada `$`**
  (`$$2b$$12$$...`), porque Compose interpola `$` en el `.env`.
- **JWT_SECRET**: algo largo y aleatorio: `openssl rand -base64 48`.
- **WOS_API_KEY** y **SCOPUS_API_KEY**: las claves reales.
- **FRONTEND_URL**: dominio público del portal (CORS).
- **NEXT_PUBLIC_API_URL**: URL pública del backend a la que llega el
  navegador.
- **MONGO_USER / MONGO_PASSWORD**: credenciales de MongoDB. Ya no arranca sin
  autenticación.
- **DB_SYNCHRONIZE**: `true` **solo** para el primer despliegue con la base
  vacía. Apenas existan datos, ponlo en `false` y reinicia el backend (ver
  "DB_SYNCHRONIZE" más abajo).
- **NEXT_PUBLIC_TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY**: el captcha del
  login (ver "Captcha del login" más abajo).

---

## Paso 2 — Levantar todo

```bash
docker compose -f docker-compose.yml up -d --build
```

El `-f docker-compose.yml` es importante: si en la carpeta hay un
`docker-compose.override.yml` (el de desarrollo), Compose lo carga solo y
publica Postgres, Mongo y el backend directo al host, dejando nginx apagado.

La primera vez tarda unos minutos (compila backend y frontend, descarga
Postgres y Mongo). Al arrancar, el backend crea automáticamente todas las
tablas en la base vacía.

Verifica que todo está sano:

```bash
docker compose ps
docker compose logs -f backend   # Ctrl-C para salir
```


---

## Paso 3 — CSV de Scimago (recomendado)

Para que las publicaciones reciban cuartil (Q1–Q4):

1. Descárgalo de https://www.scimagojr.com/journalrank.php (botón "Download data").
2. Guárdalo como `data/scimago_journal_rank.csv`.

Puedes ponerlo antes o después de arrancar; si lo agregas después, reinicia
el backend: `docker compose restart backend`.

---

## Paso 4 — Cargar los datos (desde la app)

1. Abre el portal
2. Entra a **Admin → Login**
3. Ve a **Admin → Upload Excel** y sube el Excel de académicos con sus IDs.
   Deberías ver el resumen "Successful Import" con los conteos.
4. Ve a **Admin → Sync WOS/Scopus** y pulsa **Synchronize WOS and Scopus**
   para traer las publicaciones desde las APIs. Corre en segundo plano.


---

## Notas importantes

### `NEXT_PUBLIC_API_URL` en build-time
Si cambias esta URL, hay que **reconstruir el frontend**:
```bash
docker compose up -d --build frontend
```

### Captcha del login (Cloudflare Turnstile)
El formulario de `/admin/login` muestra un captcha de Cloudflare sobre el botón
"Sign in", y el backend verifica el token contra Cloudflare antes de comparar
las credenciales. Es lo que impide que alguien tire miles de contraseñas al
endpoint con un script.

**Obtener las claves** (gratis, no requiere que el dominio esté en Cloudflare):

1. En el dashboard de Cloudflare → **Turnstile** → **Add widget**.
2. Hostname: `eic-proyectos.ucn.cl`. Para probar en local, agrega también
   `localhost`.
3. Widget mode: **Managed** (el recomendado).
4. Copia las dos claves al `.env`:
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ← *Site Key* (pública).
   - `TURNSTILE_SECRET_KEY` ← *Secret Key* (privada, nunca al navegador).
5. Reconstruye el frontend, porque la site key se inyecta al compilar:
   ```bash
   docker compose up -d --build frontend backend
   ```

**Si dejas las dos vacías**, el login sigue funcionando sin captcha y el backend
lo avisa en el log al primer intento (`TURNSTILE_SECRET_KEY no está
configurada`). Sirve para desarrollo, no para producción.

**Cuidado con configurar solo una**: con únicamente la site key sale el widget
pero nadie valida el token; con únicamente la secret, el backend rechaza todos
los logins porque el navegador nunca manda uno.

Claves de prueba de Cloudflare, útiles para verificar el cableado sin crear un
widget real (`1x...` pasa siempre, `2x...` falla siempre):

```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

Si Cloudflare no responde, el backend **rechaza** el login (503) en vez de
dejarlo pasar: una caída de Cloudflare o un bloqueo de salida en el firewall no
puede convertirse en un bypass del captcha. Para desactivarlo a propósito, quita
`TURNSTILE_SECRET_KEY` y reinicia el backend.

`TURNSTILE_CHECK_REMOTE_IP=true` ata cada token a la IP que resolvió el desafío.
Déjalo en `false` hasta confirmar que `TRUST_PROXY_HOPS` cuenta bien los saltos
de proxy: si la IP que ve el backend no es la del navegador, Cloudflare rechaza
logins legítimos. La IP que el backend cree que es la real aparece en el log de
cada login (`authentication_success ... ip=...`).

El captcha necesita que la CSP permita `challenges.cloudflare.com`; ya está en
`nginx/nginx.conf` (`script-src`, `frame-src` y `connect-src`). Si el widget no
aparece y la consola del navegador muestra un error de CSP, es que se está
sirviendo una CSP distinta (por ejemplo, la del proxy TLS institucional) y hay
que agregar ese dominio ahí también.

### Reverse proxy / HTTPS (producción real)
Conviene poner nginx o Traefik delante con TLS y **no** exponer los puertos
directamente. Enruta el proxy a los servicios por su nombre de red, y usa los
dominios `https://` en `FRONTEND_URL` y `NEXT_PUBLIC_API_URL`.

### Puertos de base de datos
Con `docker compose -f docker-compose.yml`, Postgres y Mongo **no** publican
puertos al host: solo se llegan desde la red interna de Compose. Esto deja de
ser cierto si se levanta el stack sin `-f` y hay un `docker-compose.override.yml`
en la carpeta.

### DB_SYNCHRONIZE
- `true`  → el backend crea/actualiza el esquema al arrancar. Solo para el
  primer despliegue, con la base vacía.
- `false` → nunca toca el esquema. **Es el valor que debe quedar en producción.**

Con `true`, TypeORM compara las entidades contra el esquema vivo en cada
arranque y emite el DDL necesario para que coincidan: renombrar o borrar una
propiedad en un `*.entity.ts` hace `DROP COLUMN` de la columna y sus datos en
el siguiente `docker compose restart backend`, sin confirmación y sin vuelta
atrás. El plan a futuro es reemplazarlo por migraciones de TypeORM.

### Autenticación de MongoDB en un despliegue que ya existe
`MONGO_INITDB_ROOT_USERNAME` solo crea el usuario cuando el volumen está
vacío. Si `mongo_data` ya tiene datos, hay que crearlo a mano **antes** de
aplicar estos cambios, o el backend no podrá conectarse:

```bash
docker compose exec mongo mongosh --quiet --eval '
  db.getSiblingDB("admin").createUser({
    user: "TU_MONGO_USER",
    pwd:  "TU_MONGO_PASSWORD",
    roles: [{ role: "root", db: "admin" }]
  })'
```

Después ya se puede levantar con `--auth`. Para un volumen nuevo no hace falta:
el usuario se crea solo con las variables del `.env`.

### Requisito de TLS
nginx sirve **HTTP plano** en el puerto 6000: se asume un proxy TLS por
delante (el institucional). El puerto no debe quedar accesible más allá de ese
proxy — ver `NGINX_BIND` en `.env.example`.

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
