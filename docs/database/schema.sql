-- ============================================================================
-- Plataforma SaaS Multi-Empresa y Multi-Sucursal (Software Factory)
-- Piloto: PORTOBELLO Pastas Chicken Grill (2 pisos, 20 mesas, 4 estaciones)
-- Esquema Relacional PostgreSQL >= 15 (Modelo UML 2.5 Corregido)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums de dominio
CREATE TYPE rol_rbac AS ENUM (
  'SUPER_ADMIN', 'DUENO', 'ADMIN', 'CAJERO', 'MOZO', 'COCINA', 'CLIENTE', 'REPARTIDOR'
);
CREATE TYPE estacion_codigo AS ENUM (
  'BRASA_PARRILLA', 'PASTAS_CRIOLLOS', 'PIZZERIA', 'BAR_BEBIDAS'
);
CREATE TYPE estado_mesa AS ENUM ('LIBRE', 'OCUPADA', 'POR_COBRAR');
CREATE TYPE canal_pedido AS ENUM ('SALON', 'TELEFONO', 'WEB', 'RAPPI', 'DIDI_FOOD');
CREATE TYPE estado_comanda AS ENUM ('ABIERTA', 'EN_COCINA', 'LISTA', 'POR_COBRAR', 'PAGADA', 'ANULADA');
CREATE TYPE estado_kds AS ENUM ('PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ANULADO');
CREATE TYPE estado_entrega AS ENUM ('PENDIENTE', 'EN_PREPARACION', 'LISTO_DESPACHO', 'EN_CAMINO', 'ENTREGADO');
CREATE TYPE metodo_pago AS ENUM ('EFECTIVO', 'TARJETA', 'YAPE', 'PLIN');
CREATE TYPE tipo_comprobante AS ENUM ('BOLETA', 'FACTURA', 'TICKET_INTERNO');
CREATE TYPE tipo_movimiento_stock AS ENUM ('ENTRADA_COMPRA', 'SALIDA_VENTA', 'MERMA', 'AJUSTE_FISICO');

-- 1. Empresa (1 *-- 1..* Sucursal) — Aislamiento Multi-Empresa (tenant_id / empresa_id)
CREATE TABLE empresas (
  empresa_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo           VARCHAR(32) NOT NULL UNIQUE,
  nombre_comercial VARCHAR(160) NOT NULL,
  razon_social     VARCHAR(200) NOT NULL DEFAULT 'POR_COMPLETAR',
  ruc              VARCHAR(20)  NOT NULL DEFAULT 'POR_COMPLETAR',
  rubro            VARCHAR(180) NOT NULL,
  plan             VARCHAR(32)  NOT NULL DEFAULT 'PILOTO',
  activa           BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Sucursal (1 *-- 1..* Mesa, EstacionCocina, TurnoCaja)
CREATE TABLE sucursales (
  sucursal_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          UUID         NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  codigo              VARCHAR(32)  NOT NULL,
  nombre              VARCHAR(160) NOT NULL,
  direccion           VARCHAR(240) NOT NULL,
  telefonos           VARCHAR(120) NOT NULL DEFAULT 'POR_COMPLETAR',
  horario             VARCHAR(160) NOT NULL DEFAULT 'Lunes a domingo, 12:00 p. m. - 10:30 p. m.',
  ruc                 VARCHAR(20)  NOT NULL DEFAULT 'POR_COMPLETAR',
  razon_social        VARCHAR(200) NOT NULL DEFAULT 'POR_COMPLETAR',
  sunat_ose_token     VARCHAR(240) NOT NULL DEFAULT 'POR_COMPLETAR',
  sunat_serie_boleta  VARCHAR(10)  NOT NULL DEFAULT 'B001',
  sunat_serie_factura VARCHAR(10)  NOT NULL DEFAULT 'F001',
  total_pisos         SMALLINT     NOT NULL DEFAULT 2 CHECK (total_pisos >= 1),
  total_mesas         SMALLINT     NOT NULL DEFAULT 20 CHECK (total_mesas >= 1),
  activa              BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (empresa_id, codigo)
);

CREATE INDEX idx_sucursales_empresa ON sucursales(empresa_id);

-- 3. EstacionCocina (4 áreas en Portobello)
CREATE TABLE estaciones_cocina (
  estacion_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id  UUID            NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id UUID            NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  codigo      estacion_codigo NOT NULL,
  nombre      VARCHAR(100)    NOT NULL,
  tipo_salida VARCHAR(20)     NOT NULL DEFAULT 'KDS' CHECK (tipo_salida IN ('KDS', 'TICKET')),
  activa      BOOLEAN         NOT NULL DEFAULT TRUE,
  UNIQUE (sucursal_id, codigo)
);

-- 4. Usuario (RBAC Multi-Tenant)
CREATE TABLE usuarios (
  usuario_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id        UUID            NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id       UUID            NULL REFERENCES sucursales(sucursal_id) ON DELETE SET NULL,
  nombre            VARCHAR(140)    NOT NULL,
  correo            VARCHAR(160)    NOT NULL UNIQUE,
  password_hash     TEXT            NOT NULL,
  rol               rol_rbac        NOT NULL,
  estacion_asignada estacion_codigo NULL,
  activo            BOOLEAN         NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_usuarios_tenant ON usuarios(empresa_id, sucursal_id, rol);

-- 5. Mesa (0..1 -- 0..* Comanda)
CREATE TABLE mesas (
  mesa_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id  UUID        NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id UUID        NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  numero      SMALLINT    NOT NULL CHECK (numero >= 1),
  codigo      VARCHAR(16) NOT NULL,
  piso        SMALLINT    NOT NULL DEFAULT 1 CHECK (piso >= 1),
  capacidad   SMALLINT    NOT NULL DEFAULT 4,
  estado      estado_mesa NOT NULL DEFAULT 'LIBRE',
  UNIQUE (sucursal_id, numero)
);

CREATE INDEX idx_mesas_tenant ON mesas(empresa_id, sucursal_id, piso);

-- 6. Categoría y Producto
CREATE TABLE categorias (
  categoria_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id   UUID         NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id  UUID         NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  nombre       VARCHAR(120) NOT NULL,
  slug         VARCHAR(80)  NOT NULL,
  orden        SMALLINT     NOT NULL DEFAULT 0,
  rango_precio VARCHAR(60)  NOT NULL DEFAULT '',
  UNIQUE (sucursal_id, slug)
);

CREATE TABLE productos (
  producto_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         UUID            NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id        UUID            NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  categoria_id       UUID            NOT NULL REFERENCES categorias(categoria_id),
  estacion_id        UUID            NOT NULL REFERENCES estaciones_cocina(estacion_id),
  nombre             VARCHAR(160)    NOT NULL,
  descripcion        TEXT            NOT NULL DEFAULT '',
  precio_pen         NUMERIC(10, 2)  NOT NULL CHECK (precio_pen > 0),
  costo_estimado_pen NUMERIC(10, 2)  NOT NULL DEFAULT 0,
  es_combo           BOOLEAN         NOT NULL DEFAULT FALSE,
  disponible         BOOLEAN         NOT NULL DEFAULT TRUE,
  modificadores_json JSONB           NOT NULL DEFAULT '[]'::jsonb,
  combo_config_json  JSONB           NULL
);

CREATE INDEX idx_productos_tenant ON productos(empresa_id, sucursal_id, categoria_id);

-- 7. Insumo y RecetaEstandar (Producto 1 -- 1..* RecetaEstandar <-> Insumo)
CREATE TABLE insumos (
  insumo_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id        UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  nombre             VARCHAR(160)   NOT NULL,
  unidad             VARCHAR(40)    NOT NULL,
  stock_actual       NUMERIC(10, 3) NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
  stock_minimo       NUMERIC(10, 3) NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  costo_unitario_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
  updated_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_insumos_tenant ON insumos(empresa_id, sucursal_id);

CREATE TABLE recetas_estandar (
  receta_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id       UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id      UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  producto_id      UUID           NOT NULL REFERENCES productos(producto_id) ON DELETE CASCADE,
  insumo_id        UUID           NOT NULL REFERENCES insumos(insumo_id),
  cantidad_porcion NUMERIC(10, 3) NOT NULL CHECK (cantidad_porcion > 0),
  UNIQUE (producto_id, insumo_id)
);

CREATE TABLE movimientos_stock (
  movimiento_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      UUID                  NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id     UUID                  NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  insumo_id       UUID                  NOT NULL REFERENCES insumos(insumo_id),
  tipo            tipo_movimiento_stock NOT NULL,
  cantidad        NUMERIC(10, 3)        NOT NULL,
  stock_anterior  NUMERIC(10, 3)        NOT NULL,
  stock_posterior NUMERIC(10, 3)        NOT NULL,
  costo_total_pen NUMERIC(10, 2)        NOT NULL DEFAULT 0,
  referencia      VARCHAR(100)          NOT NULL DEFAULT '',
  motivo          TEXT                  NOT NULL DEFAULT '',
  usuario_id      UUID                  NULL REFERENCES usuarios(usuario_id),
  created_at      TIMESTAMPTZ           NOT NULL DEFAULT NOW()
);

-- 8. OrdenCompra (1 *-- 1..* DetalleCompra) <-> Insumo
CREATE TABLE ordenes_compra (
  orden_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id      UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id     UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  proveedor       VARCHAR(160)   NOT NULL,
  documento_ref   VARCHAR(80)    NOT NULL DEFAULT '',
  fecha           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  costo_total_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
  usuario_id      UUID           NOT NULL REFERENCES usuarios(usuario_id),
  notas           TEXT           NOT NULL DEFAULT ''
);

CREATE TABLE detalle_compra (
  detalle_compra_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  orden_id          UUID           NOT NULL REFERENCES ordenes_compra(orden_id) ON DELETE CASCADE,
  insumo_id         UUID           NOT NULL REFERENCES insumos(insumo_id),
  cantidad          NUMERIC(10, 3) NOT NULL CHECK (cantidad > 0),
  precio_unit_pen   NUMERIC(10, 2) NOT NULL CHECK (precio_unit_pen >= 0),
  subtotal_pen      NUMERIC(10, 2) NOT NULL
);

-- 9. Comanda (1 *-- 1..* DetalleComanda) y EntregaDelivery (0..1)
CREATE TABLE comandas (
  comanda_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id         UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  codigo              VARCHAR(32)    NOT NULL,
  canal               canal_pedido   NOT NULL,
  estado              estado_comanda NOT NULL DEFAULT 'EN_COCINA',
  mesa_id             UUID           NULL REFERENCES mesas(mesa_id),
  mozo_id             UUID           NULL REFERENCES usuarios(usuario_id),
  subtotal_pen        NUMERIC(10, 2) NOT NULL DEFAULT 0,
  descuento_pen       NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_pen           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  saldo_pendiente_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
  notas               TEXT           NOT NULL DEFAULT '',
  fecha_hora          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  UNIQUE (sucursal_id, codigo)
);

CREATE INDEX idx_comandas_tenant ON comandas(empresa_id, sucursal_id, estado, canal);

CREATE TABLE detalle_comanda (
  detalle_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id         UUID            NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id        UUID            NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  comanda_id         UUID            NOT NULL REFERENCES comandas(comanda_id) ON DELETE CASCADE,
  producto_id        UUID            NOT NULL REFERENCES productos(producto_id),
  estacion_codigo    estacion_codigo NOT NULL,
  cantidad           INTEGER         NOT NULL CHECK (cantidad > 0),
  precio_unit_pen    NUMERIC(10, 2)  NOT NULL,
  subtotal_pen       NUMERIC(10, 2)  NOT NULL,
  modificadores_json JSONB           NOT NULL DEFAULT '[]'::jsonb,
  estado_cocina      estado_kds      NOT NULL DEFAULT 'PENDIENTE',
  subcuenta          SMALLINT        NOT NULL DEFAULT 1,
  pagado             BOOLEAN         NOT NULL DEFAULT FALSE,
  notas              TEXT            NOT NULL DEFAULT '',
  created_at         TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE TABLE entregas_delivery (
  entrega_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id          UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id         UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  comanda_id          UUID           NOT NULL UNIQUE REFERENCES comandas(comanda_id) ON DELETE CASCADE,
  plataforma          canal_pedido   NOT NULL CHECK (plataforma <> 'SALON'),
  direccion           VARCHAR(260)   NOT NULL,
  cliente_nombre      VARCHAR(140)   NOT NULL,
  cliente_telefono    VARCHAR(40)    NOT NULL DEFAULT '',
  referencia_externa  VARCHAR(80)    NOT NULL DEFAULT '',
  repartidor_id       UUID           NULL REFERENCES usuarios(usuario_id),
  estado_entrega      estado_entrega NOT NULL DEFAULT 'PENDIENTE',
  actualizado_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- 10. TurnoCaja, Pago (0..* por Comanda) y ComprobanteElectronico (0..* por Comanda)
CREATE TABLE turnos_caja (
  turno_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id                 UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id                UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  cajero_id                  UUID           NOT NULL REFERENCES usuarios(usuario_id),
  estado                     VARCHAR(16)    NOT NULL DEFAULT 'ABIERTA' CHECK (estado IN ('ABIERTA', 'CERRADA')),
  apertura                   TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  cierre                     TIMESTAMPTZ    NULL,
  monto_inicial_pen          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_efectivo_pen         NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_tarjeta_pen          NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_yape_pen             NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_plin_pen             NUMERIC(10, 2) NOT NULL DEFAULT 0,
  monto_esperado_efectivo    NUMERIC(10, 2) NOT NULL DEFAULT 0,
  monto_cierre_declarado_pen NUMERIC(10, 2) NULL,
  diferencia_pen             NUMERIC(10, 2) NULL,
  observaciones              TEXT           NOT NULL DEFAULT ''
);

CREATE TABLE pagos (
  pago_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id   UUID           NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id  UUID           NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  comanda_id   UUID           NOT NULL REFERENCES comandas(comanda_id),
  turno_id     UUID           NOT NULL REFERENCES turnos_caja(turno_id),
  metodo       metodo_pago    NOT NULL,
  monto_pen    NUMERIC(10, 2) NOT NULL CHECK (monto_pen > 0),
  subcuenta    SMALLINT       NULL,
  fecha_pago   TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE comprobantes_electronicos (
  comprobante_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id           UUID             NOT NULL REFERENCES empresas(empresa_id) ON DELETE CASCADE,
  sucursal_id          UUID             NOT NULL REFERENCES sucursales(sucursal_id) ON DELETE CASCADE,
  comanda_id           UUID             NOT NULL REFERENCES comandas(comanda_id),
  pago_id              UUID             NOT NULL REFERENCES pagos(pago_id),
  tipo                 tipo_comprobante NOT NULL,
  serie_numero         VARCHAR(32)      NOT NULL,
  ruc_emisor           VARCHAR(20)      NOT NULL,
  razon_social_emisor  VARCHAR(200)     NOT NULL,
  cliente_doc_tipo     VARCHAR(16)      NULL,
  cliente_doc_numero   VARCHAR(20)      NULL,
  cliente_razon_social VARCHAR(200)     NULL,
  op_gravada_pen       NUMERIC(10, 2)   NOT NULL,
  igv_pen              NUMERIC(10, 2)   NOT NULL,
  total_pen            NUMERIC(10, 2)   NOT NULL,
  estado_sunat         VARCHAR(40)      NOT NULL,
  emitido_at           TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  UNIQUE (sucursal_id, serie_numero)
);

-- 11. AuditLog INMUTABLE (RNF-01)
CREATE TABLE audit_logs (
  log_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id     UUID         NOT NULL REFERENCES empresas(empresa_id),
  sucursal_id    UUID         NULL REFERENCES sucursales(sucursal_id),
  usuario_id     UUID         NOT NULL REFERENCES usuarios(usuario_id),
  usuario_nombre VARCHAR(140) NOT NULL,
  rol            rol_rbac     NOT NULL,
  accion         VARCHAR(64)  NOT NULL,
  entidad        VARCHAR(64)  NOT NULL,
  entidad_id     VARCHAR(80)  NULL,
  motivo         TEXT         NOT NULL,
  detalle        TEXT         NOT NULL DEFAULT '',
  timestamp      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_tenant ON audit_logs(empresa_id, sucursal_id, timestamp DESC);

-- Protección estricta de inmutabilidad en PostgreSQL (RNF-01)
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs es inmutable: no se permite UPDATE ni DELETE (RNF-01).';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
