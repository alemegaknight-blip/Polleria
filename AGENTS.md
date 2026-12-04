# AGENTS.md — PMV SaaS Multi-Empresa y Multi-Sucursal (Piloto: Portobello Pastas Chicken Grill)

Este archivo reemplaza cualquier `AGENTS.md` o `agent.md` anterior del repositorio y establece las reglas obligatorias para **continuar, auditar, limpiar y finalizar** el Primer Producto Mínimo Viable (PMV) basado en `Informe_Integral_Portobello_Arquitectura.pdf`.

---

## 0. Protocolo Obligatorio al Retomar el Repositorio (Auditoría y Limpieza)

Antes de escribir código nuevo, el agente **DEBE**:
1. **Inspeccionar el proyecto existente:** Revisar estructura de carpetas, `package.json`, componentes, rutas, estado/persistencia y archivos creados en sesiones previas.
2. **Evaluar qué sirve y qué debe eliminarse:**
   - **Conservar y reutilizar** componentes, estilos, tipos o vistas que ya funcionen bien y se alineen con este documento.
   - **Refactorizar** piezas incompletas o mal acopladas (por ejemplo, datos hardcodeados sin `empresa_id` o `sucursal_id`).
   - **Eliminar sin miedo** archivos huérfanos, código muerto, dependencias innecesarias, configuraciones rotas o partes de backend que impidan compilar o desplegar en **GitHub Pages**.
3. **Validar compilación base:** Asegurar que `npm install` y `npm run build` funcionen limpiamente antes y después de los cambios.

---

## 1. Visión del Producto (Software Factory · Multi-Empresa + Multi-Sucursal)

El sistema es una plataforma SaaS desarrollada por una *software factory* para replicarse en múltiples pollerías y restaurantes.
- **Caso piloto (Empresa 1):** **PORTOBELLO Pastas Chicken Grill** (Jr. Montero Rosas 1000, Urb. Santa Beatriz, Lima) — **2 pisos, 20 mesas, 4 estaciones de cocina, carta en Soles (`S/`)**.
- **Aislamiento Multi-Empresa (`empresa_id`):** Cada cliente de la *software factory* opera de forma aislada. El seed debe incluir a **Portobello** y una **segunda empresa de ejemplo** (ej. *Brasas del Norte*) para demostrar en vivo que los datos nunca se mezclan.
- **Escalabilidad Multi-Sucursal (`sucursal_id`):** Cada `Empresa` inicia con 1 local activo y puede crear nuevas sucursales (`Empresa 1 *-- 1..* Sucursal`) sin rediseñar el sistema.

---

## 2. Stack y Compatibilidad Dual (GitHub Pages + Local)

El PMV debe ejecutarse **tanto localmente (`npm run dev`) como publicado de forma estática en GitHub Pages** sin requerir un servidor externo activo:
- **Frontend:** React + Vite + TypeScript + Tailwind CSS (SPA/PWA).
- **Enrutamiento seguro para GitHub Pages:** Usar `HashRouter` (o rutas relativas seguras) y configurar `base` en `vite.config.ts` para evitar errores `404`.
- **Persistencia desacoplada:** Capa de repositorio usando `localStorage` / `IndexedDB` con botón/opción de *"Restaurar datos demo"* para pruebas limpias.
- **Respaldo de arquitectura Cloud:** Mantener en `docs/database/schema.sql` el script relacional PostgreSQL completo (`empresa_id`, `sucursal_id`) como referencia para el despliegue cloud definitivo.

---

## 3. Modelo de Datos y Reglas de Negocio (UML 2.5 Corregido)

Todas las operaciones deben respetar estas entidades y multiplicidades:
- **Estructura y Seguridad:**
  - `Empresa` (`1 *-- 1..*` `Sucursal`)
  - `Sucursal` (`1 *-- 1..*` `Mesa`, `EstacionCocina`, `TurnoCaja`)
  - `Usuario` con roles **RBAC**: `SUPER_ADMIN` (software factory), `DUENO`, `ADMIN`, `CAJERO`, `MOZO`, `COCINA`, `CLIENTE`, `REPARTIDOR`.
  - `AuditLog` (**inmutable**): registra toda anulación de comanda, descuento manual, cambio de precio o apertura/cierre de caja (`usuario`, `rol`, `accion`, `entidad`, `motivo`, `timestamp`). Nunca borrar registros auditados.
- **Salón, Cocina y Delivery:**
  - `Mesa` (`0..1 -- 0..*` `Comanda`, porque delivery no usa mesa).
  - `Comanda` (`1 *-- 1..*` `DetalleComanda`) con canales: `SALON`, `TELEFONO`, `WEB`, `RAPPI`, `DIDI_FOOD`.
  - `EstacionCocina` (4 áreas en Portobello: **Brasa/Parrilla**, **Pastas/Criollos**, **Pizzería**, **Bar/Bebidas**).
  - `EntregaDelivery` (`0..1` respecto a `Comanda`) para dirección, plataforma y confirmación de repartidor externo (`RF-08`).
- **Caja y Facturación SUNAT:**
  - `Comanda` (`1 -- 0..*` `Pago`): soporta cuentas abiertas (0 pagos) y pagos mixtos (**Efectivo, Tarjeta POS, Yape/Plin**).
  - `Comanda` (`1 -- 0..*` `ComprobanteElectronico`): soporta **división de cuentas** emitiendo múltiples boletas/facturas SUNAT (con RUC y Razón Social configurables en ajustes de sucursal).
  - `TurnoCaja` (`1 -- 0..*` `Pago`): apertura, cobros y arqueo de cierre.
- **Inventario, Compras y Porcionado:**
  - `Producto` (`1 -- 1..*` `RecetaEstandar`) ↔ `Insumo`.
  - **Regla UML estricta:** Al confirmar una comanda se ejecuta **siempre** el descuento de stock/porciones (`«include»`). La alerta de stock mínimo se dispara **solo si** `stock_actual <= stock_minimo` (`«extend»`).
  - `OrdenCompra` (`1 *-- 1..*` `DetalleCompra`) ↔ `Insumo` (cantidad y precio unitario por compra).

---

## 4. Módulos y Vistas Mínimas del PMV

1. **Login / Selector Rápido de Demo:** Selección de `Empresa`, `Sucursal` y `Rol` para probar todo en segundos.
2. **Panel `SUPER_ADMIN`:** Crear/activar empresas y sucursales adicionales.
3. **Salón (2 pisos, 20 mesas):** Mapa Piso 1 y Piso 2, toma de pedidos táctil (`<= 3` toques) con modificadores y división de cuenta.
4. **Cocina KDS (4 estaciones):** Cola filtrable por estación diferenciando `Salón` vs. `Delivery`, con cambio de estado (`Pendiente` -> `En preparación` -> `Listo`).
5. **Delivery y Combos:** Pedido web con constructor de combos + registro unificado de llamadas (`946 234 405` / `415-8777`), Rappi y DiDi Food + vista de confirmación de entrega para `REPARTIDOR`.
6. **Compras, Inventario y Porcionado:** Recetas estándar, registro de órdenes de compra, tabla de stock en vivo y alertas de stock mínimo.
7. **Caja, SUNAT y Tablero KPI del Dueño:** Cobros mixtos, boleta/factura simulada, arqueo, `AuditLog` inmutable y dashboard móvil/web con ventas por canal, ticket promedio, ocupación y rentabilidad proyectada.

---

## 5. Documentación, Git y Despliegue en GitHub Pages

1. **README.md:** Documentar descripción, arquitectura Multi-Empresa/Multi-Sucursal, requisitos, instalación local (`npm install`, `npm run dev`), `npm run build`, usuarios demo por rol y despliegue en GitHub Pages.
2. **GitHub Actions:** Crear `.github/workflows/deploy.yml` para publicar `dist/` en GitHub Pages automáticamente en cada push a `main`.
3. **Control de versiones con Git:**
   - Mantener `.gitignore` limpio (`node_modules`, `dist`, `.env`).
   - Verificar que `npm run build` pase sin errores ni warnings críticos.
   - Ejecutar `git status`, `git add .`, `git commit -m "..."` y `git push -u origin main` (si no hay `origin` configurado, solicitar la URL del repositorio al usuario antes del push).