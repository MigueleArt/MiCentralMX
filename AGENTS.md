# Reglas para Agentes de IA · MiCentralMX

Este archivo define las convenciones, reglas de arquitectura y flujo de trabajo de **MiCentralMX** para que cualquier agente de IA mantenga consistencia en el proyecto.

---

## 1. Idioma y Estilo General
- **Idioma:** Todo el código nuevo (nombres de archivos, variables, funciones, tablas SQL, rutas, textos de UI y mensajes de commit) debe escribirse en **español**, siguiendo el estilo existente del repositorio.
- **Monorepo:** npm workspaces desde la raíz (`packages/shared`, `backend`, `frontend`). Nunca instales dependencias duplicadas dentro de subcarpetas si ya existen en la raíz.
- **Sin secretos en el repo:** Nunca incluyas `.env`, contraseñas, `JWT_SECRETO`, `PLATAFORMA_TOKEN`, IPs/llaves SSH privadas ni credenciales en commits o documentación.

---

## 2. Flujo de Git, Ramas y Versionado (Estricto)
- **`main` es solo producción:**
  - **NUNCA** hagas push directo a `main` ni abras PRs de ramas `feat/*` o `fix/*` directo a `main`.
  - Un push/merge a `main` dispara automáticamente el despliegue a Azure (`.github/workflows/deploy.yml`) y la creación automática del Tag y Release SemVer (`.github/workflows/release.yml`).
- **`develop` es la rama de integración:**
  - Crea siempre cada nueva rama **desde `develop`**:
    - `feat/<descripcion-corta>` (nuevas funcionalidades)
    - `fix/<descripcion-corta>` (correcciones de errores)
    - `refactor/<descripcion-corta>` (reestructuración interna)
    - `style/<descripcion-corta>` (mejoras visuales/CSS)
    - `ci/<descripcion-corta>` (workflows y CI/CD)
  - Todos los PRs de trabajo diario apuntan **solo a `develop`**.
  - Solo el usuario decide cuándo abrir el PR de `develop` → `main` (momento en que corre la suite E2E de Playwright en `.github/workflows/e2e.yml`).
- **Conventional Commits (determinan el SemVer automático `MiCentralMX-vX.Y.Z`):**
  - `feat(modulo): ...` → sube **MINOR** (`1.X.0`)
  - `fix(modulo): ...` / `refactor(...)` / `style(...)` / `ci(...)` / `docs(...)` → sube **PATCH** (`1.X.Y`)
  - `feat!:` o `BREAKING CHANGE:` → sube **MAJOR** (`X.0.0`)

---

## 3. Reglas de Arquitectura y Negocio (No romper)
1. **PostgreSQL 18 + Row Level Security (RLS):**
   - Toda tabla operativa de negocio debe tener `negocio_id`, RLS habilitado y forzado (`enable/force row level security`), y política `aislamiento_negocio`.
   - Roles separados: `mc_owner` (migraciones), `mc_app` (API del negocio, `NOBYPASSRLS`), `mc_plataforma` (Consola Superadmin en `/api/plataforma/*`). La API jamás usa superusuario.
   - Las migraciones viven en `database/migraciones/NNNN_nombre.sql` (en orden consecutivo; reflejar cambios en `backend/src/db/esquema.ts` y `packages/shared/src/`).
2. **Offline-First e Idempotencia:**
   - Si agregas o modificas una operación offline (`sync/push` y `sync/pull`), impleméntala en **los 3 lugares**:
     1. `frontend/src/dominio/operaciones.ts` (y `db.ts` / `motor.ts` si aplica)
     2. `backend/src/modulos/sync/esquemas.ts`, `aplicar.ts` y `bajada.ts`
     3. `frontend/src/demo/servidor.ts` y `frontend/src/demo/semilla.ts` (para que no sea rechazada en modo demo).
3. **Precisión financiera y cantidades:**
   - Usa `decimal.js` (`D`, `aImporte`, `aCantidad`) y `numeric` en SQL. No uses aritmética de punto flotante nativa para dinero.
   - En **Cajas por recuperar (`envases`)**, las cantidades son siempre **números enteros** y aplican tanto a **clientes** como a **proveedores/ranchos**.
4. **Separación de UI Móvil vs Escritorio:**
   - Estilos exclusivos de escritorio: `frontend/src/styles/web-escritorio.css` (estrictamente dentro de `@media (min-width: 1024px)` / `1280px`).
   - Estilos exclusivos de móvil (Android/iOS): `frontend/src/styles/movil-ux.css` (`@media (max-width: 767px)`).
   - No rompas la vista móvil al modificar escritorio ni viceversa.
   - En móvil, la barra inferior usa navegación con historial plano (`replace`) para que el botón **Atrás** regrese a Inicio y luego salga de la app.
5. **Flujos operativos aprobados:**
   - **Carga del día** (`/carga/nueva`) y **Ventas** (`/ventas/nueva`) se mantienen como flujos separados.
   - En **Nueva Venta**, el selector de cliente siempre está visible (opcional en contado/transferencia, obligatorio en crédito) junto con el control de cajas prestadas y devueltas.
   - **Carga del día** muestra las cargas de hoy y cualquier carga que siga `abierta`.
   - **Consola Superadmin** vive en `/plataforma` (aislada del login de bodega, protegida por `X-Plataforma-Token`).

---

## 4. Comandos y Validación Obligatoria
- **Desarrollo local (backend + frontend):** `npm run dev` (requiere PostgreSQL local con `docker compose up -d db`).
- **Modo demo rápido (sin base de datos):** `npm run dev:demo`.
- **Antes de hacer commit**, valida siempre lo que tocaste:
  ```bash
  npm run typecheck
  npm run build --workspace backend    # si cambiaste backend o shared
  npm run build --workspace frontend   # si cambiaste frontend o shared
  npm test --workspace frontend
  ```
- **Seguridad en `docker-compose.yml`:** mantén PostgreSQL mapeado solo a `127.0.0.1:5432:5432` para no exponerlo a Internet.
