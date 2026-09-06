# Desarrollo local

Entorno aislado del stack que corre desde `~/Desktop/DeployNulleyFinal`
(proyecto compose `deploy`). Contenedores, volúmenes y puertos son distintos,
así que los dos pueden convivir prendidos.

| Servicio | URL / puerto en el host | Puerto interno |
|---|---|---|
| Frontend | http://localhost:3000 | 6000 |
| Backend  | http://localhost:3001 | 6001 |
| Postgres | `localhost:5433` | 5432 |
| Mongo    | `localhost:27018` | 27017 |
| nginx    | apagado (profile `proxy`) | 6000 |

Admin: el usuario y la contraseña que hayas puesto en tu `.env` local.
Genera el hash con `node generate-password-hash.js 'TU_PASSWORD'` desde
`backend/`. No uses la misma contraseña que en producción.

Sin `BASE_PATH` ni `API_GLOBAL_PREFIX`: la app vive en la raíz y el navegador
pega directo al backend, sin pasar por nginx.

## Archivos de configuración

- `.env` — stack dockerizado. **El hash bcrypt va con `$$`** porque compose
  interpola `$`. Gitignoreado.
- `docker-compose.override.yml` — nombres de contenedor, puertos publicados y
  nginx apagado. Compose lo carga solo. Gitignoreado a propósito: en el
  servidor expondría las bases y dejaría nginx afuera.
- `backend/.env` — para correr el backend fuera de Docker. Aquí el hash va con
  **un solo `$`** (lo lee dotenv, no compose).
- `frontend/.env.local` — para correr el frontend fuera de Docker.

## Comandos

```bash
# Todo dockerizado
docker compose up -d --build
docker compose logs -f backend
docker compose ps

# Apagar (conserva datos) / borrar datos
docker compose down
docker compose down -v

# Levantar el stack como en producción, ignorando el override
docker compose -f docker-compose.yml up -d --build

# Probar el proxy nginx igual que en producción (necesita 6000 libre)
docker compose --profile proxy up -d
```

### Trabajar con hot reload

```bash
# Solo las bases en Docker; apaga el backend dockerizado (comparten el 3001)
docker compose up -d postgres mongo
docker compose stop backend frontend

cd backend  && npm install && npm run start:dev   # :3001
cd frontend && npm install && npm run dev         # :3000
```

## Ojo

- `NEXT_PUBLIC_API_URL` y `BASE_PATH` se hornean en build-time. Si los cambias:
  `docker compose up -d --build frontend`.
- Los cuartiles y el JIF salen **solo** del JSON del JCR (`POST /upload/jcr`).
  El CSV de Scimago no se usa: `SjrResolverService` no está inyectado en
  ninguna parte, aunque el log diga "SJR Resolver ready".
- Las API keys de WOS y Scopus son credenciales de pago atribuidas a la
  institución y con cuota medida. Usa claves de desarrollo propias si el
  proveedor las emite; si no, no las dejes en el `.env` local y sáltate el
  sync desde la máquina de desarrollo.
