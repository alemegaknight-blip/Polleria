# Informe Integral de Automatización y Arquitectura en la Nube — Resumen Versionado

> Fuente de referencia: `Informe_Integral_Portobello_Arquitectura.pdf` (Diciembre 2026)

## 1. Ficha Técnica del Caso Piloto (PORTOBELLO Pastas Chicken Grill)

| Campo | Dato Registrado |
| :--- | :--- |
| **Nombre comercial** | PORTOBELLO Pastas Chicken Grill / Portobello Pasta Grill |
| **Giro de negocio** | Pollería, parrillas, pastas artesanales, pizzas y cocina fusión ítalo-peruana |
| **Dirección** | Jr. Montero Rosas 1000, Urb. Santa Beatriz, Cercado de Lima / Jesús María, Lima 15046 |
| **Teléfonos** | `946 234 405` / `(01) 415-8777` |
| **Horario** | Lunes a domingo, 12:00 p. m. – 10:30 p. m. |
| **Infraestructura** | 2 pisos de atención · 20 mesas en total · 4 estaciones de cocina |
| **Canales digitales** | Pedidos Web propios, Teléfono, Rappi y DiDi Food |
| **Datos pendientes de campo** | RUC, Razón Social exacta, Token OSE/SUNAT (configurables desde Ajustes de Sucursal) |

## 2. Requerimientos Funcionales (RF-01 a RF-16)

- **Salón y Comandas (`RF-01`–`RF-04`):** Mapa digital 2 pisos (20 mesas), toma táctil con modificadores, ruteo automático a 4 estaciones KDS (*Brasa/Parrilla*, *Pastas/Criollos*, *Pizzería*, *Bar/Bebidas*), notificación de platos listos, división de cuentas, cobros mixtos (Efectivo, Tarjeta POS, Yape/Plin), emisión SUNAT y arqueo de turno.
- **Delivery y Combos (`RF-05`–`RF-08`):** Pedidos web propios, constructor personalizado de combos, unificación de llamadas (`946 234 405` / `415-8777`), Rappi y DiDi Food, y asignación/confirmación para repartidores externos (`EntregaDelivery`).
- **Compras y Porcionado (`RF-09`–`RF-13`):** Registro de órdenes de compra (`OrdenCompra` *-- `DetalleCompra`), recetas estándar (`RecetaEstandar`), descuento automático al confirmar comanda (`«include»`), alertas de stock mínimo solo si `stock_actual <= stock_minimo` (`«extend»`), y cálculo de rentabilidad proyectada.
- **Control Remoto (`RF-14`–`RF-16`):** Tablero KPI remoto móvil/web, auditoría inmutable (`AuditLog`) de anulaciones, descuentos y diferencias de stock, y comparativa consolidada multi-sucursal.

## 3. Requerimientos No Funcionales (RNF-01 a RNF-08)

- `RNF-01`: RBAC y 100% logs inmutables (`AuditLog`).
- `RNF-02`: Latencia de comanda `< 2 s`.
- `RNF-03`: Disponibilidad `99.9%`.
- `RNF-04`: Tolerancia offline en POS (persistencia local + PWA Service Worker).
- `RNF-05`: Escalabilidad multi-empresa (`empresa_id`) y multi-sucursal (`sucursal_id`).
- `RNF-06`: Usabilidad táctil (`<= 3` toques por pedido).
- `RNF-07`: Respaldo y recuperación (`docs/database/schema.sql` PostgreSQL).
- `RNF-08`: Portabilidad remota (Web responsiva / PWA).
