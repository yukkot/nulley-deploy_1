# Nulley — Frontend Navegador (Next.js 14)

Un frontend moderno y responsivo para la plataforma de gestión de académicos Nulley, construido con **Next.js 14 (App Router)**, **React 18**, y **Chart.js** para visualización de datos.

---

## 📋 Tabla de Contenidos

1. [Requisitos](#requisitos)
2. [Instalación y Ejecución](#instalación-y-ejecución)
3. [Estructura del Proyecto](#estructura-del-proyecto)
4. [Arquitectura Paso a Paso](#arquitectura-paso-a-paso)
5. [Flujo de Datos](#flujo-de-datos)
6. [Componentes](#componentes)
7. [Páginas](#páginas)
8. [Hooks Personalizados](#hooks-personalizados)
9. [Estilos y Tema](#estilos-y-tema)
10. [Integración con Backend](#integración-con-backend)
11. [Dependencias](#dependencias)

---

## 📦 Requisitos

- **Node.js** >= 18
- **npm** >= 9
- **Backend corriendo** en `http://localhost:3000` (PostgreSQL + MongoDB)

---

## 🚀 Instalación y Ejecución

### 1. Instalar dependencias
```bash
npm install
```

### 2. Crear archivo `.env.local`
En la raíz del proyecto, crea un archivo `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:3000
```

### 3. Ejecutar en modo desarrollo
```bash
npm run dev
```

El sitio estará disponible en `http://localhost:3001` (el backend ocupara 3000)

### 4. Compilar para producción
```bash
npm run build
npm start
```

---

## 🗂️ Estructura del Proyecto

```
Nulley-Frontend-Navegador/
├── app/
│   ├── layout.js                    # Layout raíz con TopNav
│   ├── page.js                      # Página principal (publicaciones)
│   ├── globals.css                  # Estilos globales y variables CSS
│   ├── estadisticas/
│   │   └── page.js                  # Dashboard de estadísticas
│   ├── nuestros-academicos/
│   │   ├── page.js                  # Lista de investigadores
│   │   └── [id]/
│   │       └── page.js              # Detalle del investigador
│   └── admin/
│       ├── create-researcher/
│       │   └── page.js              # Crear nuevo investigador
│       ├── upload-excel/
│       │   └── page.js              # Subir Excel para importar
│       └── imports/
│           ├── page.js              # Historial de importaciones
│           └── [id]/
│               └── page.js          # Detalles de una importación
│
├── components/
│   ├── top-nav.js                   # Barra de navegación superior
│   ├── theme-toggle.js              # Toggle claro/oscuro
│   ├── simple-chart.js              # Componente de gráficos (Line/Bar)
│   ├── global-yearly-chart.js       # Gráfico de publicaciones globales anuales
│   ├── yearly-per-researcher-chart.js # Gráfico por investigador seleccionado
│   ├── researcher-series-chart.js   # Gráfico de publicaciones por plataforma
│   ├── upload-excel-form.js         # Formulario de carga Excel
│   ├── researcher-profiles-list.js  # Listado de perfiles de investigadores
│   └── content-card.js              # Tarjeta de contenido genérica
│
├── lib/
│   ├── fetch-api.js                 # Cliente HTTP centralizado
│   ├── use-researchers.js           # Hooks para CRUD de investigadores
│   ├── use-profiles.js              # Hook para perfiles de investigadores
│   ├── use-imports.js               # Hook para historial de importaciones
│   ├── use-statistics.js            # Hooks para estadísticas globales
│   ├── imports-server.js            # Función servidor para detalle de importación
│   ├── site-data.js                 # Datos estáticos (navegación, etc)
│   └── mock-stats.json              # [ELIMINADO - Todo es API real]
│
├── public/
│   └── assets/
│       └── images/
│           └── profile/
│
├── jsconfig.json                    # Configuración alias @/
├── next.config.mjs                  # Configuración Next.js
├── package.json                     # Dependencias y scripts
└── README.md                        # Este archivo
```

---

## 🏗️ Arquitectura Paso a Paso

### Nivel 1: Inicialización de la Aplicación

```
Navegador (localhost:3001)
    ↓
app/layout.js (Server Component)
    ├─ Carga fuentes Google (NextFont)
    ├─ Incluye <TopNav /> (Client Component)
    ├─ Incluye <ThemeToggle /> (Client Component)
    ├─ Aplica globals.css
    └─ Renderiza {children} (páginas)
```

**`app/layout.js`** es la base de toda la aplicación. Es un **Server Component** que:
- Define la estructura HTML base (`<html>`, `<body>`)
- Incluye la barra de navegación superior
- Aplica estilos globales
- Usa Server Components para datos estáticos

---

### Nivel 2: Navegación y Tema

```
<TopNav />
    ├─ Logo (Nulley)
    ├─ Links de navegación (siteData.navigation)
    │   ├─ Home
    │   ├─ Publicaciones
    │   ├─ Estadísticas
    │   └─ Nuestros Académicos
    ├─ Botones Admin (New Researcher, Upload Excel, Imports)
    └─ <ThemeToggle /> (Cliente)
        └─ Cambia data-theme="dark"|"light"
```

**`components/top-nav.js`** es un Client Component que:
- Muestra navegación global
- Agrupa botones admin en flexbox
- Renderiza el toggle de tema

**`components/theme-toggle.js`** es un Client Component que:
- Detecta localStorage para preferencia guardada
- Cambia `document.documentElement.setAttribute('data-theme', 'light'|'dark')`
- Las variables CSS en `globals.css` se actualizan automáticamente

---

### Nivel 3: Páginas (Rutas)

Hay 6 páginas principales usando Next.js App Router:

#### 3.1 Página Principal (`app/page.js`)
```
GET /
    ↓
Server Component
    ├─ Fetch datos de /researchers
    └─ Renderiza tarjetas de investigadores
```

#### 3.2 Estadísticas (`app/estadisticas/page.js`)
```
GET /estadisticas
    ↓
Server Component
    ├─ <GlobalYearlyChart /> (Client)
    │   └─ useYearlyPerResearcher() hook
    │       └─ GET /statistics/global-yearly
    │
    └─ <YearlyPerResearcherChart /> (Client)
        ├─ useYearlyPerResearcher() hook
        │   └─ GET /statistics/yearly-per-researcher
        ├─ useState para selector de investigador
        └─ Muestra gráfico de barras anual por investigador
```

#### 3.3 Nuestros Académicos (`app/nuestros-academicos/page.js`)
```
GET /nuestros-academicos
    ↓
Server Component
    ├─ Fetch GET /researchers
    └─ Renderiza lista de investigadores
        ├─ Nombre
        ├─ Cantidad de perfiles
        ├─ Cantidad de publicaciones
        └─ Link a [id]/page.js
```

#### 3.4 Detalle Académico (`app/nuestros-academicos/[id]/page.js`)
```
GET /nuestros-academicos/[id]
    ↓
Server Component
    ├─ Fetch GET /researchers/:id
    └─ Renderiza:
        ├─ Información básica
        ├─ Perfiles (ORCID, WOS, etc)
        └─ Publicaciones por plataforma
```

#### 3.5 Crear Investigador (`app/admin/create-researcher/page.js`)
```
GET /admin/create-researcher
    ↓
Server Component con <CreateResearcherForm /> (Client)
    ├─ Formulario con campos:
    │   ├─ firstName
    │   ├─ lastName
    │   └─ email
    └─ POST /researchers
```

#### 3.6 Subir Excel (`app/admin/upload-excel/page.js`)
```
GET /admin/upload-excel
    ↓
Server Component con <UploadExcelForm /> (Client)
    ├─ Selector de archivo Excel
    ├─ POST /upload/excel (FormData)
    └─ Muestra resultado de importación
        ├─ Investigadores creados
        ├─ Perfiles añadidos
        ├─ Publicaciones procesadas
        └─ Lista de errores
```

#### 3.7 Importaciones (`app/admin/imports/page.js`)
```
GET /admin/imports
    ↓
Server Component
    ├─ Fetch GET /imports
    └─ Renderiza cards de importaciones
        ├─ Estado (éxito/error)
        ├─ Métricas
        └─ Link a [id]/page.js
```

#### 3.8 Detalle Importación (`app/admin/imports/[id]/page.js`)
```
GET /admin/imports/[id]
    ↓
Server Component
    ├─ fetchImportDetail() desde lib/imports-server.js
    │   └─ GET /imports/:id
    └─ Renderiza:
        ├─ Información de la importación
        ├─ Archivo origen
        ├─ Timestamp
        └─ Lista detallada de errores
```

---

## 🔄 Flujo de Datos

### Patrón 1: Server Components + Fetch directo

```javascript
// app/nuestros-academicos/page.js (Server Component)
async function ResearchersPage() {
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/researchers`);
  const researchers = await response.json();
  
  return (
    <div>
      {researchers.map(r => (
        <card key={r.id}>{r.fullName}</card>
      ))}
    </div>
  );
}
```

✅ **Ventajas:**
- Fetch directo en servidor (sin exponer credenciales)
- No requiere estado React
- Mejor performance (sin JS en cliente)

---

### Patrón 2: Client Components + Custom Hooks

```javascript
// components/global-yearly-chart.js (Client Component)
"use client";
import { useYearlyPerResearcher } from "@/lib/use-statistics";

export default function GlobalYearlyChart() {
  const { data, loading, error } = useYearlyPerResearcher();
  
  if (loading) return <p>Cargando...</p>;
  if (error) return <p>Error: {error}</p>;
  
  return <SimpleChart type="line" labels={...} values={...} />;
}
```

✅ **Ventajas:**
- Hook maneja estado y efectos
- Componente limpio y reutilizable
- Gestión centralizada de fetch

---

### Patrón 3: Fetch centralizado (`lib/fetch-api.js`)

```javascript
// lib/fetch-api.js
export async function fetchAPI(endpoint, options = {}) {
  const url = `${process.env.NEXT_PUBLIC_API_URL}${endpoint}`;
  try {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error(`❌ Fetch error: ${endpoint}`, error);
    return null;
  }
}
```

✅ **Ventajas:**
- Un solo lugar para lógica de fetch
- Manejo centralizado de errores
- Fácil de testear

---

## 🧩 Componentes

### 1. **TopNav** (`components/top-nav.js`)
Client Component que renderiza:
- Logo Nulley
- Links de navegación
- Botones admin (agrupad en flexbox)
- ThemeToggle

```javascript
<div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
  <Link href="/admin/create-researcher">New Researcher</Link>
  <Link href="/admin/upload-excel">Upload Excel</Link>
  <Link href="/admin/imports">Imports</Link>
  <ThemeToggle />
</div>
```

---

### 2. **ThemeToggle** (`components/theme-toggle.js`)
Client Component que:
- Detecta tema guardado en localStorage
- Cambia `data-theme` en documentElement
- Variables CSS se actualizan automáticamente

```javascript
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
}
```

---

### 3. **SimpleChart** (`components/simple-chart.js`)
Client Component para gráficos Line/Bar con Chart.js

```javascript
<SimpleChart
  type="line"  // o "bar"
  labels={["2020", "2021", "2022"]}
  values={[10, 15, 20]}
  options={{
    responsive: true,
    scales: { y: { beginAtZero: true } }
  }}
/>
```

**Características:**
- Registra plugins de Chart.js (Filler, Legend, Tooltip, etc)
- Detecta cambios de tema y actualiza colores
- Responsive y adaptable

---

### 4. **GlobalYearlyChart** (`components/global-yearly-chart.js`)
Client Component que:
- Fetch de `/statistics/global-yearly`
- Muestra línea con publicaciones globales anuales

---

### 5. **YearlyPerResearcherChart** (`components/yearly-per-researcher-chart.js`)
Client Component que:
- Hook `useYearlyPerResearcher()`
- Dropdown para seleccionar investigador
- Gráfico de barras con datos anuales
- Clase CSS `.researcher-chart-panel` para tema automático

**Flujo:**
```
1. Carga datos de todos los investigadores (GET /statistics/yearly-per-researcher)
2. Usuario selecciona investigador del dropdown
3. Filtra datos del investigador seleccionado
4. Muestra gráfico de barras con años vs publicaciones
5. Se actualiza automáticamente con cambios de tema
```

---

### 6. **UploadExcelForm** (`components/upload-excel-form.js`)
Client Component que:
- Selector de archivo Excel
- POST a `/upload/excel` con FormData
- Muestra resultado: investigadores, perfiles, publicaciones creadas
- Lista de errores si hubo

```javascript
const formData = new FormData();
formData.append('file', fileInput.files[0]);
const response = await fetch(`${API_URL}/upload/excel`, {
  method: 'POST',
  body: formData
});
```

---

### 7. **ResearcherProfilesList** (`components/researcher-profiles-list.js`)
Client Component que:
- Hook `useResearcherProfiles()`
- Grid de tarjetas con perfil de cada investigador
- Plataforma, ID externo, nombre, publicaciones, fecha

---

## 📚 Páginas

### Página Principal (`app/page.js`)
```
Server Component
├─ Fetch GET /researchers
├─ Renderiza grid de cards
│  ├─ Nombre del investigador
│  ├─ Cantidad de perfiles
│  ├─ Cantidad de publicaciones
│  └─ Link a detalle (/nuestros-academicos/[id])
└─ Estilos: .cards-grid, .panel-card
```

### Página Estadísticas (`app/estadisticas/page.js`)
```
Server Component con 2 Client Components
├─ <GlobalYearlyChart />
│  └─ Línea con publicaciones globales anuales
│
└─ <YearlyPerResearcherChart />
   ├─ Dropdown para seleccionar investigador
   └─ Gráfico de barras anual
   
Estilos: .chart-card, .researcher-chart-panel
```

### Admin: Crear Investigador (`app/admin/create-researcher/page.js`)
```
Server Component con <CreateResearcherForm /> Client
├─ Campo: firstName
├─ Campo: lastName
├─ Campo: email
└─ Botón POST /researchers
```

### Admin: Subir Excel (`app/admin/upload-excel/page.js`)
```
Server Component con <UploadExcelForm /> Client
├─ Selector archivo .xlsx/.xls
├─ Validación de tipo
├─ POST /upload/excel
└─ Muestra:
   ├─ Investigadores creados
   ├─ Perfiles añadidos
   ├─ Publicaciones procesadas
   └─ Errores detectados
```

### Admin: Importaciones (`app/admin/imports/page.js`)
```
Server Component
├─ Fetch GET /imports
└─ Renderiza cards:
   ├─ Estado (✓ exitosa / ✗ errores)
   ├─ Métricas (investigadores, perfiles, publicaciones)
   ├─ Archivo origen
   ├─ Timestamp
   └─ Link a detalle (/admin/imports/[id])
```

---

## 🎣 Hooks Personalizados

### `useResearchers()` (`lib/use-researchers.js`)
```javascript
const { researchers, loading, error } = useResearchers();
```
- Fetch GET /researchers
- Retorna array de investigadores

### `useResearcherDetail()` (`lib/use-researchers.js`)
```javascript
const { researcher, loading, error } = useResearcherDetail(id);
```
- Fetch GET /researchers/:id
- Retorna detalle de un investigador

### `useCreateResearcher()` (`lib/use-researchers.js`)
```javascript
const { create, loading, error } = useCreateResearcher();
const result = await create(firstName, lastName, email);
```
- POST /researchers
- Crea nuevo investigador

### `useYearlyPerResearcher()` (`lib/use-statistics.js`)
```javascript
const { data, loading, error } = useYearlyPerResearcher();
```
- Fetch GET /statistics/yearly-per-researcher
- Retorna array de investigadores con puntos anuales
- Estructura: `[{ fullName, points: [{ year, count }] }]`

### `useResearcherProfiles()` (`lib/use-profiles.js`)
```javascript
const { profiles, loading, error } = useResearcherProfiles();
```
- Fetch GET /researcher-profiles
- Retorna lista de todos los perfiles

### `useImports()` (`lib/use-imports.js`)
```javascript
const { imports, loading, error, refetch } = useImports();
```
- Fetch GET /imports
- Retorna historial de importaciones
- Incluye `refetch()` para recargar manualmente

---

## 🎨 Estilos y Tema

### Variables CSS (`app/globals.css`)

#### Tema Oscuro (por defecto)
```css
:root {
  --bg: #08111f;
  --bg-soft: #0d1727;
  --panel: rgba(13, 23, 39, 0.72);
  --surface-panel: rgba(14, 24, 41, 0.88);
  --text: #edf3ff;
  --text-strong: #ffffff;
  --muted: #9fb0c8;
  --border: rgba(255, 255, 255, 0.08);
  --accent: #7dd3fc;
  --accent-2: #f59e0b;
  --accent-3: #a78bfa;
}
```

#### Tema Claro
```css
:root[data-theme='light'] {
  --bg: #eef4ff;
  --panel: rgba(255, 255, 255, 0.8);
  --surface-panel: rgba(255, 255, 255, 0.95);
  --text: #10203a;
  --text-strong: #0d1a31;
  --muted: #4b5f84;
  --border: rgba(10, 22, 44, 0.14);
}
```

### Clases CSS principales

```css
.page-shell       /* Contenedor general */
.page-stack       /* Stack vertical con gap */
.cards-grid       /* Grid responsivo para cards */
.panel-card       /* Card con panel background */
.panel-card--wide /* Card ancha */
.chart-card       /* Card para gráficos */
.researcher-chart-panel  /* Panel especial para gráficos de investigador */
```

### Sistema de Colores

El sistema usa **variables CSS dinámicas** que cambian con `data-theme`:

```javascript
// En components/researcher-series-chart.js
<div className="researcher-chart-panel">
  {/* Automáticamente usa --panel, --text, --border, etc */}
</div>
```

En `SimpleChart`, el componente detecta tema y actualiza colores de gráfico:
```javascript
const getChartColors = () => {
  if (isDark) {
    return { gridColor: 'rgba(255,255,255,0.03)', ... }
  } else {
    return { gridColor: 'rgba(10,22,44,0.08)', ... }
  }
};
```

---

## 🔌 Integración con Backend

### Endpoint centralizado
Todos los requests pasan por `lib/fetch-api.js`:

```javascript
// lib/fetch-api.js
export async function fetchAPI(endpoint, options = {}) {
  const url = `${process.env.NEXT_PUBLIC_API_URL}${endpoint}`;
  // ...
}
```

### Variables de entorno (`.env.local`)
```
NEXT_PUBLIC_API_URL=http://localhost:3000
```

### Endpoints del Backend

**Investigadores:**
- `GET /researchers` — Lista todos
- `GET /researchers/:id` — Detalle
- `POST /researchers` — Crear

**Perfiles:**
- `GET /researcher-profiles` — Lista todos
- `POST /researcher-profiles` — Crear

**Importaciones:**
- `GET /imports` — Historial
- `GET /imports/:id` — Detalle
- `POST /upload/excel` — Subir Excel

**Estadísticas:**
- `GET /statistics/global-yearly` — Publicaciones globales anuales
- `GET /statistics/yearly-per-researcher` — Publicaciones por investigador
- `GET /statistics/researcher-series` — Publicaciones por plataforma

---

## 📦 Dependencias

```json
{
  "dependencies": {
    "next": "^14.2",
    "react": "^18.3",
    "react-dom": "^18.3",
    "react-chartjs-2": "^5.2",
    "chart.js": "^4.5",
    "xlsx": "^0.18" 
  }
}
```

### ¿Qué hace cada uno?

| Dependencia | Propósito |
|---|---|
| **next** | Framework React con App Router, SSR, optimizaciones |
| **react** | Librería React base |
| **react-dom** | Renderizado DOM para React |
| **chart.js** | Librería para gráficos (Line, Bar, etc) |
| **react-chartjs-2** | Wrapper React para Chart.js |
| **xlsx** | Lectura/escritura de archivos Excel |

---

## 🔐 Consideraciones de Seguridad

1. **No almacenar credenciales en cliente** — Usar `process.env.NEXT_PUBLIC_*` solo para URLs públicas
2. **Server Components para datos sensibles** — Las páginas usan Server Components cuando necesitan datos
3. **CORS** — Backend debe permitir origen del frontend
4. **Validación** — Frontend valida (UX), backend valida (seguridad)

---

## 📝 Flujo Completo: Ejemplo "Crear Investigador"

```
1. Usuario abre /admin/create-researcher
   ↓
2. Server Component renderiza <CreateResearcherForm />
   ↓
3. Usuario llena formulario (firstName, lastName, email)
   ↓
4. Usuario clickea "Crear"
   ↓
5. <CreateResearcherForm /> (Client) hace POST /researchers
   ↓
6. Backend crea registro y retorna { id, firstName, lastName, email }
   ↓
7. Frontend muestra mensaje de éxito ✅
   ↓
8. Redirige a /admin/imports o vuelve a home
```

---

## 🚧 En Desarrollo

- [ ] Confirmación antes de deletear investigadores
- [ ] Edición de investigadores existentes
- [ ] Filtros avanzados en lista de investigadores
- [ ] Exportar datos a CSV
- [ ] Gráficos más interactivos (zoom, tooltips mejorados)

---

## 📞 Soporte

Para más información sobre:
- **Next.js**: https://nextjs.org/docs
- **React**: https://react.dev
- **Chart.js**: https://www.chartjs.org
- **TailwindCSS** (si se integra): https://tailwindcss.com

---

**Última actualización:** Mayo 2026
**Versión:** 1.0.0
