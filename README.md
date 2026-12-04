# Portobello Cloud — PMV SaaS Multi-Empresa y Multi-Sucursal

Plataforma web progresiva (**SPA / PWA**) desarrollada como Primer Producto Mínimo Viable (**PMV**) de una *software factory* para automatizar pollerías y restaurantes, tomando como caso piloto a **PORTOBELLO Pastas Chicken Grill** (Santa Beatriz, Lima — 2 pisos, 20 mesas, 4 estaciones de cocina, carta en Soles `S/`).

Funciona al **100% en local (`npm run dev`) y publicada de forma estática en GitHub Pages** sin requerir un servidor externo activo, respaldada por una capa de persistencia local (`localStorage` + sincronización en vivo entre pestañas vía `BroadcastChannel`) y un esquema relacional cloud completo en [`docs/database/schema.sql`](docs/database/schema.sql).

---

## Arquitectura Multi-Empresa y Multi-Sucursal (UML 2.5)

- **Aislamiento Multi-Empresa (`empresa_id`):** Cada restaurante cliente opera completamente aislado. El seed incluye dos empresas desde el primer inicio:
  1. **PORTOBELLO Pastas Chicken Grill** (`emp-portobello` — Piloto, 1 sucursal activa: *Sede Santa Beatriz*, 2 pisos, 20 mesas, 4 estaciones KDS).
  2. **Brasas del Norte** (`emp-brasas-norte` — Empresa demo secundaria, 1 sucursal activa: *Sede Los Olivos*, 10 mesas) para comprobar en vivo que los datos nunca se mezclan.
- **Escalabilidad Multi-Sucursal (`Empresa 1 *-- 1..* Sucursal`):** Tanto `SUPER_ADMIN` como `DUENO` pueden crear nuevas sucursales sin rediseñar la aplicación y comparar KPIs consolidados (`RF-16`).
- **Reglas de Negocio UML 2.5 implementadas:**
  - `Comanda` (`1 *-- 1..*` `DetalleComanda`) rutea ítems automáticamente a 4 estaciones (`BRASA_PARRILLA`, `PASTAS_CRIOLLOS`, `PIZZERIA`, `BAR_BEBIDAS`).
  - `Mesa` (`0..1 -- 0..*` `Comanda`) porque los pedidos de delivery (`WEB`, `TELEFONO`, `RAPPI`, `DIDI_FOOD`) no usan mesa y crean una `EntregaDelivery` (`0..1`).
  - `Producto` (`1 -- 1..*` `RecetaEstandar`) ↔ `Insumo`: al confirmar comanda se ejecuta siempre el descuento automático (`«include»`) y se dispara alerta **únicamente** si `stock_actual <= stock_minimo` (`«extend»`).
  - `OrdenCompra` (`1 *-- 1..*` `DetalleCompra`) ↔ `Insumo` para abastecimiento y actualización de costos unitarios.
  - `Comanda` (`1 -- 0..*` `Pago`) y (`1 -- 0..*` `ComprobanteElectronico`) soportando cobros mixtos (**Efectivo, Tarjeta POS, Yape, Plin**) y división de cuentas con múltiples boletas/facturas SUNAT simuladas.
  - `AuditLog` **inmutable** (`RNF-01`) para anulaciones, descuentos manuales, cambios de precio, ajustes de stock, aperturas/cierres de caja y cambios de configuración.

---

## Módulos Incluidos en el PMV

1. **Login y Selector Rápido Demo (`/login`):** Selección de Empresa, Sucursal y Rol en 1 clic + botón **Restaurar datos demo**.
2. **Panel `SUPER_ADMIN` (`/super-admin`):** Crear/activar empresas clientes SaaS y agregar sucursales con mesas, estaciones y carta base.
3. **Salón 2 Pisos · 20 Mesas (`/salon`):** Mapa interactivo Piso 1 (`M01`–`M10`) y Piso 2 (`M11`–`M20`), toma táctil (`<= 3` toques) con modificadores y división de cuenta por subcuentas.
4. **Cocina KDS · 4 Estaciones (`/kds`):** Pantalla oscura de alto contraste filtrable por estación y origen (`Salón` vs. `Delivery`), temporizador por orden y transición `Pendiente` → `En preparación` → `Listo`.
5. **Delivery y Reparto (`/delivery`) + Portal Web & Combos (`/pedir`):** Constructor personalizado de combos, registro unificado de llamadas (`946 234 405` / `415-8777`), Rappi y DiDi Food, y panel de confirmación para repartidores externos (`RF-08`).
6. **Inventario, Compras y Porcionado (`/inventario`):** Stock en vivo con alertas mínimas, recetas estándar con cálculo de margen bruto, órdenes de compra multi-línea, conteo físico/merma y kardex.
7. **Caja, SUNAT (`/caja`) y Tablero KPI del Dueño (`/dashboard`):** Cobros mixtos, boleta/factura SUNAT simulada (RUC y Razón Social configurables en ajustes de sucursal), arqueo de turno, `AuditLog` inmutable y dashboard responsivo de ventas por canal, ticket promedio, ocupación y rentabilidad proyectada.

---

## Requisitos Previos

- **Node.js** `>= 20.x`
- **npm** `>= 10.x`
- **Git** `>= 2.40`

---

## Instalación y Ejecución Local

1. **Clonar el repositorio:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd <NOMBRE_DEL_REPOSITORIO>
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Ejecutar en modo desarrollo:**
   ```bash
   npm run dev
   ```
   Abre la URL local que muestre Vite (por defecto `http://localhost:5173`).

4. **Compilar para producción (estático para GitHub Pages):**
   ```bash
   npm run build
   ```
   El paquete estático se genera en la carpeta `dist/`. Puedes previsualizarlo localmente con:
   ```bash
   npm run preview
   ```

---

## Usuarios Demo por Rol (RBAC)

Contraseña demo para todas las cuentas: **`Portobello2026!`** (también disponibles con acceso de 1 clic en la pantalla de inicio).

| Rol RBAC | Empresa | Correo | Alcance principal |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Software Factory (Global) | `superadmin@factory.pe` | Crear/activar empresas y sucursales |
| `DUENO` | Portobello | `dueno@portobello.pe` | KPIs remotos, rentabilidad, auditoría y nuevas sedes |
| `ADMIN` | Portobello | `admin@portobello.pe` | Inventario, recetas, compras, precios y ajustes SUNAT |
| `CAJERO` | Portobello | `cajero@portobello.pe` | Cobros mixtos, boletas/facturas SUNAT, arqueo |
| `MOZO` | Portobello | `mozo@portobello.pe` | Salón 2 pisos (20 mesas), pedidos táctiles, división |
| `COCINA` | Portobello | `cocina@portobello.pe` | KDS de 4 estaciones en tiempo real |
| `CLIENTE` | Portobello | `cliente@portobello.pe` | Portal de delivery web y armado de combos |
| `REPARTIDOR` | Portobello | `repartidor@portobello.pe` | Toma y confirmación de entregas delivery (`RF-08`) |
| `DUENO` | Brasas del Norte (Demo 2) | `dueno@brasasdelnorte.pe` | Demostración de aislamiento Multi-Empresa |

---

## Estructura del Proyecto

```text
├── .github/workflows/deploy.yml       # Despliegue automático a GitHub Pages
├── docs/
│   ├── database/schema.sql            # Esquema PostgreSQL Multi-Empresa / Multi-Sucursal
│   └── Informe_Integral_Portobello_Resumen.md
├── public/
│   ├── icon.svg
│   ├── manifest.webmanifest           # Manifiesto PWA
│   └── sw.js                          # Service Worker offline
├── src/
│   ├── components/                    # Layout RBAC y modal táctil de modificadores/combos
│   ├── context/AppContext.tsx         # Estado global + BroadcastChannel multi-pestaña
│   ├── lib/
│   │   ├── types.ts                   # Entidades UML 2.5 (empresa_id, sucursal_id)
│   │   ├── seed-data.ts               # Seed Portobello (20 mesas, 7 categorías) + Brasas del Norte
│   │   └── repository.ts              # Repositorio localStorage + reglas «include»/«extend» + AuditLog
│   ├── pages/                         # Login, SuperAdmin, Salón, KDS, Delivery, Pedir, Inventario, Caja, Dashboard
│   ├── App.tsx                        # HashRouter seguro para GitHub Pages
│   └── main.tsx
├── AGENTS.md
├── package.json
└── vite.config.ts                     # base: "./" compatible con GitHub Pages y local
```

---

## Despliegue Automático en GitHub Pages

El repositorio incluye el workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), `vite.config.ts` configurado con `base: "./"` y enrutamiento `HashRouter` para evitar errores `404`.

Para activarlo en GitHub:
1. Sube la rama `main` a tu repositorio en GitHub.
2. Ve a **Settings → Pages** en tu repositorio.
3. En **Build and deployment → Source**, selecciona **GitHub Actions**.
4. Cada `git push` a `main` ejecutará `npm run build` y publicará automáticamente `dist/` en `https://<TU_USUARIO>.github.io/<TU_REPOSITORIO>/`.
