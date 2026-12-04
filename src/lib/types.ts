export type RolRBAC =
  | "SUPER_ADMIN"
  | "DUENO"
  | "ADMIN"
  | "CAJERO"
  | "MOZO"
  | "COCINA"
  | "CLIENTE"
  | "REPARTIDOR";

export type EstacionCodigo =
  | "BRASA_PARRILLA"
  | "PASTAS_CRIOLLOS"
  | "PIZZERIA"
  | "BAR_BEBIDAS";

export type EstadoMesa = "LIBRE" | "OCUPADA" | "POR_COBRAR";

export type CanalPedido = "SALON" | "TELEFONO" | "WEB" | "RAPPI" | "DIDI_FOOD";

export type EstadoComanda =
  | "ABIERTA"
  | "EN_COCINA"
  | "LISTA"
  | "POR_COBRAR"
  | "PAGADA"
  | "ANULADA";

export type EstadoKds = "PENDIENTE" | "EN_PREPARACION" | "LISTO" | "ANULADO";

export type EstadoEntrega =
  | "PENDIENTE"
  | "EN_PREPARACION"
  | "LISTO_DESPACHO"
  | "EN_CAMINO"
  | "ENTREGADO";

export type MetodoPago = "EFECTIVO" | "TARJETA" | "YAPE" | "PLIN";

export type TipoComprobante = "BOLETA" | "FACTURA" | "TICKET_INTERNO";

export type TipoMovimientoStock =
  | "ENTRADA_COMPRA"
  | "SALIDA_VENTA"
  | "MERMA"
  | "AJUSTE_FISICO";

export interface Empresa {
  id: string;
  codigo: string;
  nombreComercial: string;
  razonSocial: string;
  ruc: string;
  rubro: string;
  plan: "PILOTO" | "PRO" | "ENTERPRISE";
  activa: boolean;
  createdAt: string;
}

export interface Sucursal {
  id: string;
  empresaId: string;
  codigo: string;
  nombre: string;
  direccion: string;
  telefonos: string;
  horario: string;
  ruc: string;
  razonSocial: string;
  sunatOseToken: string;
  sunatSerieBoleta: string;
  sunatSerieFactura: string;
  totalPisos: number;
  totalMesas: number;
  mesasPiso1: number;
  mesasPiso2: number;
  activa: boolean;
  createdAt: string;
}

export interface EstacionCocina {
  id: string;
  empresaId: string;
  sucursalId: string;
  codigo: EstacionCodigo;
  nombre: string;
  tipoSalida: "KDS" | "TICKET";
  activa: boolean;
}

export interface Usuario {
  id: string;
  empresaId: string | null; // null para SUPER_ADMIN de la software factory
  sucursalId: string | null; // null para SUPER_ADMIN o acceso multi-sucursal
  nombre: string;
  correo: string;
  passwordDemo: string;
  rol: RolRBAC;
  estacionAsignada: EstacionCodigo | null;
  activo: boolean;
}

export interface Mesa {
  id: string;
  empresaId: string;
  sucursalId: string;
  numero: number;
  codigo: string;
  piso: number;
  capacidad: number;
  estado: EstadoMesa;
  comandaActivaId: string | null;
}

export interface Categoria {
  id: string;
  empresaId: string;
  sucursalId: string;
  nombre: string;
  slug: string;
  orden: number;
  rangoPrecio: string;
}

export interface ModificadorGrupo {
  nombre: string;
  obligatorio: boolean;
  multiple: boolean;
  opciones: Array<{
    nombre: string;
    precioExtra: number;
  }>;
}

export interface ComboSlot {
  titulo: string;
  obligatorio: boolean;
  opciones: Array<{
    nombre: string;
    precioExtra: number;
    insumoId?: string;
    cantidadInsumo?: number;
  }>;
}

export interface ComboConfig {
  permitePersonalizar: boolean;
  slots: ComboSlot[];
}

export interface ModificadorSeleccionado {
  grupo: string;
  opcion: string;
  precioExtra: number;
}

export interface Producto {
  id: string;
  empresaId: string;
  sucursalId: string;
  categoriaId: string;
  nombre: string;
  descripcion: string;
  precioPen: number;
  estacionCodigo: EstacionCodigo;
  esCombo: boolean;
  disponible: boolean;
  modificadores: ModificadorGrupo[];
  comboConfig: ComboConfig | null;
  costoEstimadoPen: number;
}

export interface Insumo {
  id: string;
  empresaId: string;
  sucursalId: string;
  nombre: string;
  unidad: string;
  stockActual: number;
  stockMinimo: number;
  costoUnitarioPen: number;
  updatedAt: string;
}

export interface RecetaEstandar {
  id: string;
  empresaId: string;
  sucursalId: string;
  productoId: string;
  insumoId: string;
  cantidadPorcion: number;
}

export interface MovimientoStock {
  id: string;
  empresaId: string;
  sucursalId: string;
  insumoId: string;
  tipo: TipoMovimientoStock;
  cantidad: number;
  stockAnterior: number;
  stockPosterior: number;
  costoTotalPen: number;
  referencia: string;
  motivo: string;
  usuarioNombre: string;
  createdAt: string;
}

export interface DetalleCompra {
  id: string;
  ordenCompraId: string;
  insumoId: string;
  insumoNombre: string;
  cantidad: number;
  precioUnitPen: number;
  subtotalPen: number;
}

export interface OrdenCompra {
  id: string;
  empresaId: string;
  sucursalId: string;
  proveedor: string;
  documentoRef: string;
  fecha: string;
  costoTotalPen: number;
  usuarioNombre: string;
  notas: string;
  detalles: DetalleCompra[];
}

export interface DetalleComanda {
  id: string;
  empresaId: string;
  sucursalId: string;
  comandaId: string;
  productoId: string;
  nombreProducto: string;
  cantidad: number;
  precioUnitPen: number;
  subtotalPen: number;
  estacionCodigo: EstacionCodigo;
  estadoCocina: EstadoKds;
  modificadores: ModificadorSeleccionado[];
  notas: string;
  subcuenta: number;
  pagado: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EntregaDelivery {
  id: string;
  empresaId: string;
  sucursalId: string;
  comandaId: string;
  plataforma: Exclude<CanalPedido, "SALON">;
  direccion: string;
  clienteNombre: string;
  clienteTelefono: string;
  referenciaExterna: string;
  repartidorId: string | null;
  repartidorNombre: string | null;
  estadoEntrega: EstadoEntrega;
  actualizadoAt: string;
}

export interface Comanda {
  id: string;
  empresaId: string;
  sucursalId: string;
  codigo: string;
  canal: CanalPedido;
  estado: EstadoComanda;
  mesaId: string | null;
  mozoId: string | null;
  mozoNombre: string | null;
  subtotalPen: number;
  descuentoPen: number;
  totalPen: number;
  saldoPendientePen: number;
  notas: string;
  fechaHora: string;
  updatedAt: string;
  detalles: DetalleComanda[];
}

export interface TurnoCaja {
  id: string;
  empresaId: string;
  sucursalId: string;
  cajeroId: string;
  cajeroNombre: string;
  estado: "ABIERTA" | "CERRADA";
  apertura: string;
  cierre: string | null;
  montoInicialPen: number;
  totalEfectivoPen: number;
  totalTarjetaPen: number;
  totalYapePen: number;
  totalPlinPen: number;
  montoEsperadoEfectivoPen: number;
  montoCierreDeclaradoPen: number | null;
  diferenciaPen: number | null;
  observaciones: string;
}

export interface Pago {
  id: string;
  empresaId: string;
  sucursalId: string;
  comandaId: string;
  turnoCajaId: string;
  cajeroNombre: string;
  metodo: MetodoPago;
  montoPen: number;
  subcuenta: number | null;
  detalleIds: string[];
  fechaPago: string;
}

export interface ComprobanteElectronico {
  id: string;
  empresaId: string;
  sucursalId: string;
  comandaId: string;
  pagoId: string;
  tipo: TipoComprobante;
  serieNumero: string;
  rucEmisor: string;
  razonSocialEmisor: string;
  clienteDocTipo: string | null;
  clienteDocNumero: string | null;
  clienteRazonSocial: string | null;
  opGravadaPen: number;
  igvPen: number;
  totalPen: number;
  estadoSunat: "EMITIDO_SIMULADO" | "PENDIENTE_CONFIG_SUNAT" | "TICKET_INTERNO";
  emitidoAt: string;
}

export interface AuditLog {
  id: string;
  empresaId: string;
  sucursalId: string;
  usuarioId: string;
  usuarioNombre: string;
  rol: RolRBAC;
  accion: string;
  entidad: string;
  entidadId: string | null;
  motivo: string;
  detalle: string;
  timestamp: string;
}

export interface DatabaseState {
  version: number;
  empresas: Empresa[];
  sucursales: Sucursal[];
  estaciones: EstacionCocina[];
  usuarios: Usuario[];
  mesas: Mesa[];
  categorias: Categoria[];
  productos: Producto[];
  insumos: Insumo[];
  recetas: RecetaEstandar[];
  movimientosStock: MovimientoStock[];
  ordenesCompra: OrdenCompra[];
  comandas: Comanda[];
  entregasDelivery: EntregaDelivery[];
  turnosCaja: TurnoCaja[];
  pagos: Pago[];
  comprobantes: ComprobanteElectronico[];
  auditLogs: AuditLog[];
}

export const ESTACIONES_META: Record<
  EstacionCodigo,
  { label: string; short: string; badgeClass: string; darkClass: string }
> = {
  BRASA_PARRILLA: {
    label: "Brasa / Parrilla",
    short: "Brasa",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-300",
    darkClass: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  },
  PASTAS_CRIOLLOS: {
    label: "Pastas / Criollos",
    short: "Pastas",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
    darkClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  PIZZERIA: {
    label: "Pizzería",
    short: "Pizza",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
    darkClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  BAR_BEBIDAS: {
    label: "Bar / Bebidas",
    short: "Bar",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-300",
    darkClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
};

export const CANALES_META: Record<
  CanalPedido,
  { label: string; badgeClass: string }
> = {
  SALON: { label: "Salón", badgeClass: "bg-emerald-100 text-emerald-800" },
  TELEFONO: { label: "Teléfono", badgeClass: "bg-indigo-100 text-indigo-800" },
  WEB: { label: "Web Delivery", badgeClass: "bg-blue-100 text-blue-800" },
  RAPPI: { label: "Rappi", badgeClass: "bg-orange-100 text-orange-800" },
  DIDI_FOOD: { label: "DiDi Food", badgeClass: "bg-amber-100 text-amber-900" },
};

export const ROLES_META: Record<
  RolRBAC,
  { label: string; descripcion: string; homePath: string }
> = {
  SUPER_ADMIN: {
    label: "Super Admin (Software Factory)",
    descripcion: "Gestiona empresas clientes y sus sucursales SaaS",
    homePath: "/super-admin",
  },
  DUENO: {
    label: "Dueño",
    descripcion: "KPIs remotos, rentabilidad, auditoría y expansión multi-sucursal",
    homePath: "/dashboard",
  },
  ADMIN: {
    label: "Administrador",
    descripcion: "Recetas, inventario, órdenes de compra, precios y configuración",
    homePath: "/inventario",
  },
  CAJERO: {
    label: "Cajero",
    descripcion: "Cobros mixtos, SUNAT, división de cuenta, arqueo y delivery",
    homePath: "/caja",
  },
  MOZO: {
    label: "Mozo",
    descripcion: "Mapa de 2 pisos (20 mesas), pedidos táctiles y división de cuenta",
    homePath: "/salon",
  },
  COCINA: {
    label: "Cocina (KDS)",
    descripcion: "Pantallas por 4 estaciones de cocina en tiempo real",
    homePath: "/kds",
  },
  CLIENTE: {
    label: "Cliente Web",
    descripcion: "Portal de pedidos delivery y constructor de combos",
    homePath: "/pedir",
  },
  REPARTIDOR: {
    label: "Repartidor Externo",
    descripcion: "Asignación y confirmación de entregas delivery (RF-08)",
    homePath: "/delivery",
  },
};

export function roundPen(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatPen(val: number): string {
  return `S/ ${roundPen(val).toFixed(2)}`;
}
