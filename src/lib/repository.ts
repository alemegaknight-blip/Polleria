import {
  createEstacionesForSucursal,
  createInitialSeedState,
  createMesasForSucursal,
  createPortobelloCatalog,
  DEMO_PASSWORD,
} from "./seed-data";
import {
  roundPen,
  type AuditLog,
  type CanalPedido,
  type Comanda,
  type ComprobanteElectronico,
  type DatabaseState,
  type DetalleComanda,
  type DetalleCompra,
  type Empresa,
  type EntregaDelivery,
  type EstadoEntrega,
  type EstadoKds,
  type Insumo,
  type MetodoPago,
  type ModificadorSeleccionado,
  type OrdenCompra,
  type Pago,
  type Producto,
  type Sucursal,
  type TipoComprobante,
  type TurnoCaja,
  type Usuario,
} from "./types";

export const STORAGE_KEY = "portobello_saas_pmv_db_v1";
export const SESSION_KEY = "portobello_saas_pmv_session_v1";

function uid(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

export function loadDatabase(): DatabaseState {
  if (typeof window === "undefined") {
    return createInitialSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as DatabaseState;
    if (!parsed || !Array.isArray(parsed.empresas) || parsed.empresas.length === 0) {
      const seed = createInitialSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    const seed = createInitialSeedState();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

export function saveDatabase(state: DatabaseState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDatabaseToSeed(): DatabaseState {
  const seed = createInitialSeedState();
  saveDatabase(seed);
  return seed;
}

function appendAudit(
  db: DatabaseState,
  entry: Omit<AuditLog, "id" | "timestamp">
): AuditLog {
  const log: AuditLog = {
    ...entry,
    id: uid("audit"),
    timestamp: new Date().toISOString(),
  };
  // Inmutable: solo se inserta, nunca se modifica ni borra
  db.auditLogs.unshift(log);
  return log;
}

export interface NuevoItemComanda {
  productoId: string;
  cantidad: number;
  modificadores: ModificadorSeleccionado[];
  notas?: string;
  subcuenta?: number;
}

function descontarStockPorRecetas(
  db: DatabaseState,
  empresaId: string,
  sucursalId: string,
  codigoComanda: string,
  items: Array<{
    producto: Producto;
    cantidad: number;
    modificadores: ModificadorSeleccionado[];
  }>,
  usuarioNombre: string,
  nowIso: string
): Insumo[] {
  const insumosEnAlerta = new Set<string>();

  const descontar = (insumoId: string, cantidad: number, motivo: string) => {
    if (cantidad <= 0) return;
    const insumo = db.insumos.find(
      (i) =>
        i.id === insumoId &&
        i.empresaId === empresaId &&
        i.sucursalId === sucursalId
    );
    if (!insumo) return;

    // Regla UML «include»: siempre descuenta stock al confirmar comanda
    const stockAnterior = insumo.stockActual;
    const stockPosterior = Math.max(0, Number((stockAnterior - cantidad).toFixed(3)));
    insumo.stockActual = stockPosterior;
    insumo.updatedAt = nowIso;

    db.movimientosStock.unshift({
      id: uid("mov"),
      empresaId,
      sucursalId,
      insumoId: insumo.id,
      tipo: "SALIDA_VENTA",
      cantidad,
      stockAnterior,
      stockPosterior,
      costoTotalPen: roundPen(cantidad * insumo.costoUnitarioPen),
      referencia: codigoComanda,
      motivo,
      usuarioNombre,
      createdAt: nowIso,
    });

    // Regla UML «extend»: alerta SOLO si stock_actual <= stock_minimo
    if (stockPosterior <= insumo.stockMinimo) {
      insumosEnAlerta.add(insumo.id);
    }
  };

  for (const it of items) {
    const recetas = db.recetas.filter(
      (r) =>
        r.productoId === it.producto.id &&
        r.empresaId === empresaId &&
        r.sucursalId === sucursalId
    );
    for (const r of recetas) {
      descontar(
        r.insumoId,
        Number((r.cantidadPorcion * it.cantidad).toFixed(3)),
        `Porcionado ${codigoComanda}: ${it.producto.nombre} x${it.cantidad}`
      );
    }

    if (it.producto.comboConfig) {
      for (const mod of it.modificadores) {
        const slot = it.producto.comboConfig.slots.find((s) => s.titulo === mod.grupo);
        const opt = slot?.opciones.find((o) => o.nombre === mod.opcion);
        if (opt?.insumoId && opt.cantidadInsumo) {
          descontar(
            opt.insumoId,
            Number((opt.cantidadInsumo * it.cantidad).toFixed(3)),
            `Agregado combo ${codigoComanda}: ${opt.nombre} x${it.cantidad}`
          );
        }
      }
    }
  }

  return db.insumos.filter((i) => insumosEnAlerta.has(i.id));
}

function recalcularTotalesComanda(db: DatabaseState, comanda: Comanda): void {
  const activos = comanda.detalles.filter((d) => d.estadoCocina !== "ANULADO");
  comanda.subtotalPen = roundPen(activos.reduce((acc, d) => acc + d.subtotalPen, 0));
  comanda.totalPen = Math.max(0, roundPen(comanda.subtotalPen - comanda.descuentoPen));
  const pagado = roundPen(
    db.pagos
      .filter((p) => p.comandaId === comanda.id)
      .reduce((acc, p) => acc + p.montoPen, 0)
  );
  comanda.saldoPendientePen = Math.max(0, roundPen(comanda.totalPen - pagado));
}

function buildDetalle(
  db: DatabaseState,
  empresaId: string,
  sucursalId: string,
  comandaId: string,
  item: NuevoItemComanda,
  nowIso: string
): { detalle: DetalleComanda; producto: Producto } {
  const producto = db.productos.find(
    (p) =>
      p.id === item.productoId &&
      p.empresaId === empresaId &&
      p.sucursalId === sucursalId
  );
  if (!producto) throw new Error("Producto no encontrado en la sucursal actual.");
  if (!producto.disponible) {
    throw new Error(`El producto "${producto.nombre}" no está disponible.`);
  }

  const extras = item.modificadores.reduce((acc, m) => acc + (m.precioExtra || 0), 0);
  const precioUnitPen = roundPen(producto.precioPen + extras);
  const subtotalPen = roundPen(precioUnitPen * item.cantidad);

  return {
    producto,
    detalle: {
      id: uid("det"),
      empresaId,
      sucursalId,
      comandaId,
      productoId: producto.id,
      nombreProducto: producto.nombre,
      cantidad: item.cantidad,
      precioUnitPen,
      subtotalPen,
      estacionCodigo: producto.estacionCodigo,
      estadoCocina: "PENDIENTE",
      modificadores: item.modificadores,
      notas: item.notas?.trim() ?? "",
      subcuenta: item.subcuenta ?? 1,
      pagado: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export const repository = {
  // === SUPER ADMIN: Multi-Empresa & Multi-Sucursal ===
  crearEmpresa(
    prev: DatabaseState,
    input: {
      nombreComercial: string;
      razonSocial: string;
      ruc: string;
      rubro: string;
      plan: Empresa["plan"];
      sucursalNombre: string;
      sucursalDireccion: string;
      telefonos: string;
      mesasPiso1: number;
      mesasPiso2: number;
      actor: Usuario;
    }
  ): { next: DatabaseState; empresa: Empresa; sucursal: Sucursal } {
    const db = structuredClone(prev);
    const nowIso = new Date().toISOString();
    const slug = input.nombreComercial
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 18);
    const empresaId = `emp-${slug}-${Date.now().toString(36).slice(-4)}`;
    const sucursalId = `suc-${slug}-01`;

    const empresa: Empresa = {
      id: empresaId,
      codigo: slug.toUpperCase().slice(0, 12) || "TENANT",
      nombreComercial: input.nombreComercial.trim(),
      razonSocial: input.razonSocial.trim() || "POR_COMPLETAR",
      ruc: input.ruc.trim() || "POR_COMPLETAR",
      rubro: input.rubro.trim() || "Pollería y Restaurante",
      plan: input.plan,
      activa: true,
      createdAt: nowIso,
    };

    const sucursal: Sucursal = {
      id: sucursalId,
      empresaId,
      codigo: `${empresa.codigo.slice(0, 4)}-01`,
      nombre: input.sucursalNombre.trim() || "Sede Principal",
      direccion: input.sucursalDireccion.trim() || "Por definir",
      telefonos: input.telefonos.trim() || "POR_COMPLETAR",
      horario: "Lunes a domingo, 12:00 p. m. – 10:30 p. m.",
      ruc: empresa.ruc,
      razonSocial: empresa.razonSocial,
      sunatOseToken: "POR_COMPLETAR",
      sunatSerieBoleta: "B001",
      sunatSerieFactura: "F001",
      totalPisos: input.mesasPiso2 > 0 ? 2 : 1,
      totalMesas: input.mesasPiso1 + input.mesasPiso2,
      mesasPiso1: input.mesasPiso1,
      mesasPiso2: input.mesasPiso2,
      activa: true,
      createdAt: nowIso,
    };

    db.empresas.push(empresa);
    db.sucursales.push(sucursal);
    db.estaciones.push(...createEstacionesForSucursal(empresaId, sucursalId));
    db.mesas.push(
      ...createMesasForSucursal(empresaId, sucursalId, input.mesasPiso1, input.mesasPiso2)
    );
    const cat = createPortobelloCatalog(empresaId, sucursalId, nowIso);
    db.categorias.push(...cat.categorias);
    db.insumos.push(...cat.insumos);
    db.productos.push(...cat.productos);
    db.recetas.push(...cat.recetas);

    const dominio = `${slug || "empresa"}.pe`;
    db.usuarios.push(
      { id: uid("usr"), empresaId, sucursalId, nombre: `Dueño ${empresa.nombreComercial}`, correo: `dueno@${dominio}`, passwordDemo: DEMO_PASSWORD, rol: "DUENO", estacionAsignada: null, activo: true },
      { id: uid("usr"), empresaId, sucursalId, nombre: `Admin ${sucursal.nombre}`, correo: `admin@${dominio}`, passwordDemo: DEMO_PASSWORD, rol: "ADMIN", estacionAsignada: null, activo: true },
      { id: uid("usr"), empresaId, sucursalId, nombre: `Cajero ${sucursal.nombre}`, correo: `cajero@${dominio}`, passwordDemo: DEMO_PASSWORD, rol: "CAJERO", estacionAsignada: null, activo: true },
      { id: uid("usr"), empresaId, sucursalId, nombre: `Mozo ${sucursal.nombre}`, correo: `mozo@${dominio}`, passwordDemo: DEMO_PASSWORD, rol: "MOZO", estacionAsignada: null, activo: true },
      { id: uid("usr"), empresaId, sucursalId, nombre: `Cocina ${sucursal.nombre}`, correo: `cocina@${dominio}`, passwordDemo: DEMO_PASSWORD, rol: "COCINA", estacionAsignada: "BRASA_PARRILLA", activo: true }
    );

    appendAudit(db, {
      empresaId,
      sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "CREAR_EMPRESA",
      entidad: "Empresa",
      entidadId: empresaId,
      motivo: `Alta de nueva empresa SaaS: ${empresa.nombreComercial}`,
      detalle: `Sede inicial: ${sucursal.nombre} (${sucursal.totalMesas} mesas)`,
    });

    saveDatabase(db);
    return { next: db, empresa, sucursal };
  },

  toggleEmpresaActiva(
    prev: DatabaseState,
    empresaId: string,
    actor: Usuario
  ): DatabaseState {
    const db = structuredClone(prev);
    const emp = db.empresas.find((e) => e.id === empresaId);
    if (!emp) throw new Error("Empresa no encontrada.");
    emp.activa = !emp.activa;

    const firstSuc = db.sucursales.find((s) => s.empresaId === empresaId);
    appendAudit(db, {
      empresaId,
      sucursalId: firstSuc?.id ?? "GLOBAL",
      usuarioId: actor.id,
      usuarioNombre: actor.nombre,
      rol: actor.rol,
      accion: "CAMBIO_ESTADO_EMPRESA",
      entidad: "Empresa",
      entidadId: empresaId,
      motivo: `${emp.activa ? "Activación" : "Suspensión"} de empresa ${emp.nombreComercial}`,
      detalle: `activa=${emp.activa}`,
    });

    saveDatabase(db);
    return db;
  },

  crearSucursal(
    prev: DatabaseState,
    input: {
      empresaId: string;
      nombre: string;
      direccion: string;
      telefonos: string;
      mesasPiso1: number;
      mesasPiso2: number;
      actor: Usuario;
    }
  ): { next: DatabaseState; sucursal: Sucursal } {
    const db = structuredClone(prev);
    const emp = db.empresas.find((e) => e.id === input.empresaId);
    if (!emp) throw new Error("Empresa no encontrada.");

    const nowIso = new Date().toISOString();
    const existentes = db.sucursales.filter((s) => s.empresaId === emp.id).length;
    const num = String(existentes + 1).padStart(2, "0");
    const sucursalId = `suc-${emp.codigo.toLowerCase()}-${num}-${Date.now().toString(36).slice(-3)}`;

    const sucursal: Sucursal = {
      id: sucursalId,
      empresaId: emp.id,
      codigo: `${emp.codigo.slice(0, 4)}-${num}`,
      nombre: input.nombre.trim(),
      direccion: input.direccion.trim() || "Por definir",
      telefonos: input.telefonos.trim() || "POR_COMPLETAR",
      horario: "Lunes a domingo, 12:00 p. m. – 10:30 p. m.",
      ruc: emp.ruc,
      razonSocial: emp.razonSocial,
      sunatOseToken: "POR_COMPLETAR",
      sunatSerieBoleta: `B0${num}`,
      sunatSerieFactura: `F0${num}`,
      totalPisos: input.mesasPiso2 > 0 ? 2 : 1,
      totalMesas: input.mesasPiso1 + input.mesasPiso2,
      mesasPiso1: input.mesasPiso1,
      mesasPiso2: input.mesasPiso2,
      activa: true,
      createdAt: nowIso,
    };

    db.sucursales.push(sucursal);
    db.estaciones.push(...createEstacionesForSucursal(emp.id, sucursalId));
    db.mesas.push(
      ...createMesasForSucursal(emp.id, sucursalId, input.mesasPiso1, input.mesasPiso2)
    );

    const cat = createPortobelloCatalog(emp.id, sucursalId, nowIso);
    db.categorias.push(...cat.categorias);
    db.insumos.push(...cat.insumos);
    db.productos.push(...cat.productos);
    db.recetas.push(...cat.recetas);

    appendAudit(db, {
      empresaId: emp.id,
      sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "CREAR_SUCURSAL",
      entidad: "Sucursal",
      entidadId: sucursalId,
      motivo: `Expansión multi-sucursal: ${sucursal.nombre}`,
      detalle: `${sucursal.totalMesas} mesas (${sucursal.mesasPiso1} P1 / ${sucursal.mesasPiso2} P2)`,
    });

    saveDatabase(db);
    return { next: db, sucursal };
  },

  actualizarConfigSucursal(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      ruc: string;
      razonSocial: string;
      sunatOseToken: string;
      sunatSerieBoleta: string;
      sunatSerieFactura: string;
      telefonos: string;
      direccion: string;
      actor: Usuario;
    }
  ): DatabaseState {
    const db = structuredClone(prev);
    const suc = db.sucursales.find(
      (s) => s.id === input.sucursalId && s.empresaId === input.empresaId
    );
    if (!suc) throw new Error("Sucursal no encontrada.");

    const prevRuc = suc.ruc;
    suc.ruc = input.ruc.trim() || "POR_COMPLETAR";
    suc.razonSocial = input.razonSocial.trim() || "POR_COMPLETAR";
    suc.sunatOseToken = input.sunatOseToken.trim() || "POR_COMPLETAR";
    suc.sunatSerieBoleta = input.sunatSerieBoleta.trim() || "B001";
    suc.sunatSerieFactura = input.sunatSerieFactura.trim() || "F001";
    suc.telefonos = input.telefonos.trim();
    suc.direccion = input.direccion.trim();

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "CONFIG_SUCURSAL",
      entidad: "Sucursal",
      entidadId: suc.id,
      motivo: "Actualización de datos SUNAT y sucursal",
      detalle: `RUC ${prevRuc} -> ${suc.ruc} | Razón Social: ${suc.razonSocial}`,
    });

    saveDatabase(db);
    return db;
  },

  // === SALÓN, COMANDAS Y DELIVERY ===
  crearComanda(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      canal: CanalPedido;
      mesaId?: string | null;
      clienteNombre?: string;
      clienteTelefono?: string;
      clienteDireccion?: string;
      referenciaExterna?: string;
      notas?: string;
      items: NuevoItemComanda[];
      actor: Usuario;
    }
  ): { next: DatabaseState; comanda: Comanda; alertasStock: Insumo[] } {
    if (!input.items.length) throw new Error("Agrega al menos un producto.");
    const db = structuredClone(prev);
    const nowIso = new Date().toISOString();

    let mesa = null;
    if (input.canal === "SALON") {
      if (!input.mesaId) throw new Error("Selecciona una mesa para pedidos de salón.");
      mesa = db.mesas.find(
        (m) =>
          m.id === input.mesaId &&
          m.empresaId === input.empresaId &&
          m.sucursalId === input.sucursalId
      );
      if (!mesa) throw new Error("Mesa no encontrada en esta sucursal.");
      if (mesa.comandaActivaId) {
        throw new Error(`La mesa ${mesa.codigo} ya tiene una comanda activa.`);
      }
    } else if (!input.clienteNombre?.trim()) {
      throw new Error("El nombre del cliente es obligatorio para pedidos delivery.");
    }

    const comandaId = uid("cmd");
    const countSuc = db.comandas.filter(
      (c) => c.empresaId === input.empresaId && c.sucursalId === input.sucursalId
    ).length;
    const codigo = `CMD-${String(countSuc + 1).padStart(4, "0")}`;

    const built = input.items.map((it) =>
      buildDetalle(db, input.empresaId, input.sucursalId, comandaId, it, nowIso)
    );
    const detalles = built.map((b) => b.detalle);
    const subtotalPen = roundPen(detalles.reduce((acc, d) => acc + d.subtotalPen, 0));

    const comanda: Comanda = {
      id: comandaId,
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      codigo,
      canal: input.canal,
      estado: "EN_COCINA",
      mesaId: mesa ? mesa.id : null,
      mozoId: input.canal === "SALON" ? input.actor.id : null,
      mozoNombre: input.canal === "SALON" ? input.actor.nombre : null,
      subtotalPen,
      descuentoPen: 0,
      totalPen: subtotalPen,
      saldoPendientePen: subtotalPen,
      notas: input.notas?.trim() ?? "",
      fechaHora: nowIso,
      updatedAt: nowIso,
      detalles,
    };

    db.comandas.unshift(comanda);

    if (mesa) {
      mesa.estado = "OCUPADA";
      mesa.comandaActivaId = comanda.id;
    }

    if (input.canal !== "SALON") {
      const entrega: EntregaDelivery = {
        id: uid("ent"),
        empresaId: input.empresaId,
        sucursalId: input.sucursalId,
        comandaId: comanda.id,
        plataforma: input.canal,
        direccion: input.clienteDireccion?.trim() || "Recojo / Por confirmar",
        clienteNombre: input.clienteNombre?.trim() || "Cliente",
        clienteTelefono: input.clienteTelefono?.trim() || "",
        referenciaExterna: input.referenciaExterna?.trim() || codigo,
        repartidorId: null,
        repartidorNombre: null,
        estadoEntrega: "PENDIENTE",
        actualizadoAt: nowIso,
      };
      db.entregasDelivery.unshift(entrega);
    }

    // Regla UML estricta: «include» descuento stock + «extend» alertas solo si stock <= mínimo
    const alertasStock = descontarStockPorRecetas(
      db,
      input.empresaId,
      input.sucursalId,
      comanda.codigo,
      built.map((b) => ({
        producto: b.producto,
        cantidad: b.detalle.cantidad,
        modificadores: b.detalle.modificadores,
      })),
      input.actor.nombre,
      nowIso
    );

    saveDatabase(db);
    return { next: db, comanda, alertasStock };
  },

  agregarItemsComanda(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      comandaId: string;
      items: NuevoItemComanda[];
      actor: Usuario;
    }
  ): { next: DatabaseState; comanda: Comanda; alertasStock: Insumo[] } {
    if (!input.items.length) throw new Error("Selecciona al menos un producto.");
    const db = structuredClone(prev);
    const comanda = db.comandas.find(
      (c) =>
        c.id === input.comandaId &&
        c.empresaId === input.empresaId &&
        c.sucursalId === input.sucursalId
    );
    if (!comanda) throw new Error("Comanda no encontrada.");
    if (comanda.estado === "PAGADA" || comanda.estado === "ANULADA") {
      throw new Error(`No se pueden agregar ítems a una comanda ${comanda.estado}.`);
    }

    const nowIso = new Date().toISOString();
    const built = input.items.map((it) =>
      buildDetalle(db, input.empresaId, input.sucursalId, comanda.id, it, nowIso)
    );
    comanda.detalles.push(...built.map((b) => b.detalle));
    comanda.estado = "EN_COCINA";
    comanda.updatedAt = nowIso;
    recalcularTotalesComanda(db, comanda);

    if (comanda.mesaId) {
      const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
      if (mesa && mesa.estado === "POR_COBRAR") mesa.estado = "OCUPADA";
    }

    const alertasStock = descontarStockPorRecetas(
      db,
      input.empresaId,
      input.sucursalId,
      comanda.codigo,
      built.map((b) => ({
        producto: b.producto,
        cantidad: b.detalle.cantidad,
        modificadores: b.detalle.modificadores,
      })),
      input.actor.nombre,
      nowIso
    );

    saveDatabase(db);
    return { next: db, comanda, alertasStock };
  },

  cambiarEstadoKds(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      comandaId: string;
      detalleId: string;
      estadoCocina: Exclude<EstadoKds, "ANULADO">;
    }
  ): { next: DatabaseState; comanda: Comanda; detalle: DetalleComanda } {
    const db = structuredClone(prev);
    const comanda = db.comandas.find(
      (c) =>
        c.id === input.comandaId &&
        c.empresaId === input.empresaId &&
        c.sucursalId === input.sucursalId
    );
    if (!comanda) throw new Error("Comanda no encontrada.");

    const detalle = comanda.detalles.find((d) => d.id === input.detalleId);
    if (!detalle || detalle.estadoCocina === "ANULADO") {
      throw new Error("Ítem no disponible en KDS.");
    }

    const nowIso = new Date().toISOString();
    detalle.estadoCocina = input.estadoCocina;
    detalle.updatedAt = nowIso;
    comanda.updatedAt = nowIso;

    const activos = comanda.detalles.filter((d) => d.estadoCocina !== "ANULADO");
    const todosListos =
      activos.length > 0 && activos.every((d) => d.estadoCocina === "LISTO");
    const algunoEnPrep = activos.some(
      (d) => d.estadoCocina === "EN_PREPARACION" || d.estadoCocina === "LISTO"
    );

    if (todosListos) {
      if (comanda.estado !== "PAGADA" && comanda.estado !== "ANULADA") {
        comanda.estado = comanda.canal === "SALON" ? "POR_COBRAR" : "LISTA";
      }
      if (comanda.mesaId && comanda.saldoPendientePen > 0) {
        const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
        if (mesa) mesa.estado = "POR_COBRAR";
      }
      const ent = db.entregasDelivery.find((e) => e.comandaId === comanda.id);
      if (ent && ent.estadoEntrega !== "ENTREGADO" && ent.estadoEntrega !== "EN_CAMINO") {
        ent.estadoEntrega = "LISTO_DESPACHO";
        ent.actualizadoAt = nowIso;
      }
    } else if (algunoEnPrep) {
      const ent = db.entregasDelivery.find((e) => e.comandaId === comanda.id);
      if (ent && ent.estadoEntrega === "PENDIENTE") {
        ent.estadoEntrega = "EN_PREPARACION";
        ent.actualizadoAt = nowIso;
      }
    }

    saveDatabase(db);
    return { next: db, comanda, detalle };
  },

  actualizarEntregaDelivery(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      entregaId: string;
      estadoEntrega: EstadoEntrega;
      actor: Usuario;
    }
  ): DatabaseState {
    const db = structuredClone(prev);
    const entrega = db.entregasDelivery.find(
      (e) =>
        e.id === input.entregaId &&
        e.empresaId === input.empresaId &&
        e.sucursalId === input.sucursalId
    );
    if (!entrega) throw new Error("Entrega delivery no encontrada.");

    entrega.estadoEntrega = input.estadoEntrega;
    if (!entrega.repartidorId && input.actor.rol === "REPARTIDOR") {
      entrega.repartidorId = input.actor.id;
      entrega.repartidorNombre = input.actor.nombre;
    } else if (!entrega.repartidorId && input.estadoEntrega === "EN_CAMINO") {
      entrega.repartidorId = input.actor.id;
      entrega.repartidorNombre = input.actor.nombre;
    }
    entrega.actualizadoAt = new Date().toISOString();

    saveDatabase(db);
    return db;
  },

  dividirCuenta(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      comandaId: string;
      asignaciones: Array<{ detalleId: string; subcuenta: number }>;
      actor: Usuario;
    }
  ): DatabaseState {
    const db = structuredClone(prev);
    const comanda = db.comandas.find(
      (c) =>
        c.id === input.comandaId &&
        c.empresaId === input.empresaId &&
        c.sucursalId === input.sucursalId
    );
    if (!comanda) throw new Error("Comanda no encontrada.");

    for (const a of input.asignaciones) {
      const det = comanda.detalles.find((d) => d.id === a.detalleId);
      if (det && !det.pagado) det.subcuenta = Math.max(1, Math.min(10, a.subcuenta));
    }

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "DIVISION_CUENTA",
      entidad: "Comanda",
      entidadId: comanda.id,
      motivo: `División de cuenta en ${comanda.codigo}`,
      detalle: `${input.asignaciones.length} ítem(s) reasignados por subcuenta`,
    });

    saveDatabase(db);
    return db;
  },

  // === CAJA, PAGOS MIXTOS, SUNAT Y ANULACIONES ===
  abrirTurnoCaja(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      montoInicialPen: number;
      observaciones?: string;
      actor: Usuario;
    }
  ): DatabaseState {
    const db = structuredClone(prev);
    const abierto = db.turnosCaja.find(
      (t) =>
        t.empresaId === input.empresaId &&
        t.sucursalId === input.sucursalId &&
        t.estado === "ABIERTA"
    );
    if (abierto) throw new Error("Ya existe un turno de caja abierto en esta sucursal.");
    if (input.montoInicialPen < 0) throw new Error("El monto inicial no puede ser negativo.");

    const nowIso = new Date().toISOString();
    const turno: TurnoCaja = {
      id: uid("turno"),
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      cajeroId: input.actor.id,
      cajeroNombre: input.actor.nombre,
      estado: "ABIERTA",
      apertura: nowIso,
      cierre: null,
      montoInicialPen: roundPen(input.montoInicialPen),
      totalEfectivoPen: 0,
      totalTarjetaPen: 0,
      totalYapePen: 0,
      totalPlinPen: 0,
      montoEsperadoEfectivoPen: roundPen(input.montoInicialPen),
      montoCierreDeclaradoPen: null,
      diferenciaPen: null,
      observaciones: input.observaciones?.trim() ?? "",
    };

    db.turnosCaja.unshift(turno);
    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "APERTURA_CAJA",
      entidad: "TurnoCaja",
      entidadId: turno.id,
      motivo: turno.observaciones || "Apertura de turno de caja",
      detalle: `Fondo inicial: S/ ${turno.montoInicialPen.toFixed(2)}`,
    });

    saveDatabase(db);
    return db;
  },

  cerrarTurnoCaja(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      turnoId: string;
      montoCierreDeclaradoPen: number;
      observaciones?: string;
      actor: Usuario;
    }
  ): DatabaseState {
    const db = structuredClone(prev);
    const turno = db.turnosCaja.find(
      (t) =>
        t.id === input.turnoId &&
        t.empresaId === input.empresaId &&
        t.sucursalId === input.sucursalId &&
        t.estado === "ABIERTA"
    );
    if (!turno) throw new Error("No se encontró el turno abierto.");

    turno.estado = "CERRADA";
    turno.cierre = new Date().toISOString();
    turno.montoCierreDeclaradoPen = roundPen(input.montoCierreDeclaradoPen);
    turno.diferenciaPen = roundPen(
      turno.montoCierreDeclaradoPen - turno.montoEsperadoEfectivoPen
    );
    if (input.observaciones?.trim()) turno.observaciones = input.observaciones.trim();

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "CIERRE_CAJA",
      entidad: "TurnoCaja",
      entidadId: turno.id,
      motivo: `Arqueo y cierre de caja (Diferencia: S/ ${turno.diferenciaPen.toFixed(2)})`,
      detalle: `Esperado efectivo: S/ ${turno.montoEsperadoEfectivoPen.toFixed(2)} | Declarado: S/ ${turno.montoCierreDeclaradoPen.toFixed(2)}`,
    });

    saveDatabase(db);
    return db;
  },

  registrarPagoYComprobante(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      comandaId: string;
      metodo: MetodoPago;
      montoPen: number;
      tipoComprobante: TipoComprobante;
      clienteDocNumero?: string;
      clienteRazonSocial?: string;
      subcuenta?: number | null;
      detalleIds?: string[];
      descuentoManualPen?: number;
      motivoDescuento?: string;
      actor: Usuario;
    }
  ): { next: DatabaseState; pago: Pago; comprobante: ComprobanteElectronico } {
    const db = structuredClone(prev);
    const comanda = db.comandas.find(
      (c) =>
        c.id === input.comandaId &&
        c.empresaId === input.empresaId &&
        c.sucursalId === input.sucursalId
    );
    if (!comanda) throw new Error("Comanda no encontrada.");
    if (comanda.estado === "PAGADA" || comanda.estado === "ANULADA") {
      throw new Error(`La comanda ${comanda.codigo} ya está ${comanda.estado}.`);
    }

    const sucursal = db.sucursales.find((s) => s.id === input.sucursalId)!;
    const turno = db.turnosCaja.find(
      (t) =>
        t.empresaId === input.empresaId &&
        t.sucursalId === input.sucursalId &&
        t.estado === "ABIERTA"
    );
    if (!turno) {
      throw new Error("Debes abrir un Turno de Caja antes de registrar cobros.");
    }

    if (input.descuentoManualPen && input.descuentoManualPen > 0) {
      if (!input.motivoDescuento?.trim()) {
        throw new Error("Un descuento manual requiere motivo obligatorio (RNF-01).");
      }
      if (input.descuentoManualPen > comanda.subtotalPen) {
        throw new Error("El descuento no puede exceder el subtotal.");
      }
      const prevDesc = comanda.descuentoPen;
      comanda.descuentoPen = roundPen(comanda.descuentoPen + input.descuentoManualPen);
      recalcularTotalesComanda(db, comanda);

      appendAudit(db, {
        empresaId: input.empresaId,
        sucursalId: input.sucursalId,
        usuarioId: input.actor.id,
        usuarioNombre: input.actor.nombre,
        rol: input.actor.rol,
        accion: "DESCUENTO_MANUAL",
        entidad: "Comanda",
        entidadId: comanda.id,
        motivo: input.motivoDescuento.trim(),
        detalle: `Comanda ${comanda.codigo}: descuento S/ ${prevDesc.toFixed(2)} -> S/ ${comanda.descuentoPen.toFixed(2)}`,
      });
    }

    const montoPen = roundPen(input.montoPen);
    if (montoPen <= 0) throw new Error("El monto debe ser mayor a S/ 0.00.");
    if (montoPen > roundPen(comanda.saldoPendientePen + 0.01)) {
      throw new Error(
        `El monto (S/ ${montoPen.toFixed(2)}) supera el saldo pendiente (S/ ${comanda.saldoPendientePen.toFixed(2)}).`
      );
    }

    if (input.tipoComprobante === "FACTURA") {
      if (!input.clienteDocNumero || input.clienteDocNumero.trim().length !== 11) {
        throw new Error("Para Factura SUNAT ingresa un RUC de 11 dígitos.");
      }
      if (!input.clienteRazonSocial?.trim()) {
        throw new Error("Para Factura SUNAT ingresa la Razón Social del cliente.");
      }
    }

    const nowIso = new Date().toISOString();
    const pago: Pago = {
      id: uid("pago"),
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      comandaId: comanda.id,
      turnoCajaId: turno.id,
      cajeroNombre: input.actor.nombre,
      metodo: input.metodo,
      montoPen,
      subcuenta: input.subcuenta ?? null,
      detalleIds: input.detalleIds ?? [],
      fechaPago: nowIso,
    };
    db.pagos.unshift(pago);

    if (input.detalleIds?.length) {
      for (const d of comanda.detalles) {
        if (input.detalleIds.includes(d.id)) d.pagado = true;
      }
    } else if (input.subcuenta) {
      for (const d of comanda.detalles) {
        if (d.subcuenta === input.subcuenta) d.pagado = true;
      }
    }

    recalcularTotalesComanda(db, comanda);
    if (comanda.saldoPendientePen <= 0.01) {
      comanda.saldoPendientePen = 0;
      comanda.estado = "PAGADA";
      for (const d of comanda.detalles) {
        if (d.estadoCocina !== "ANULADO") d.pagado = true;
      }
      if (comanda.mesaId) {
        const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
        if (mesa) {
          mesa.estado = "LIBRE";
          mesa.comandaActivaId = null;
        }
      }
    } else {
      comanda.estado = "POR_COBRAR";
      if (comanda.mesaId) {
        const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
        if (mesa) mesa.estado = "POR_COBRAR";
      }
    }
    comanda.updatedAt = nowIso;

    // Acumular en TurnoCaja
    if (input.metodo === "EFECTIVO") {
      turno.totalEfectivoPen = roundPen(turno.totalEfectivoPen + montoPen);
      turno.montoEsperadoEfectivoPen = roundPen(
        turno.montoInicialPen + turno.totalEfectivoPen
      );
    } else if (input.metodo === "TARJETA") {
      turno.totalTarjetaPen = roundPen(turno.totalTarjetaPen + montoPen);
    } else if (input.metodo === "YAPE") {
      turno.totalYapePen = roundPen(turno.totalYapePen + montoPen);
    } else if (input.metodo === "PLIN") {
      turno.totalPlinPen = roundPen(turno.totalPlinPen + montoPen);
    }

    // Emitir ComprobanteElectronico (1 Comanda -- 0..* ComprobanteElectronico para división de cuentas)
    const compCount = db.comprobantes.filter(
      (c) => c.empresaId === input.empresaId && c.sucursalId === input.sucursalId
    ).length;
    const serie =
      input.tipoComprobante === "BOLETA"
        ? sucursal.sunatSerieBoleta
        : input.tipoComprobante === "FACTURA"
        ? sucursal.sunatSerieFactura
        : "TK01";
    const opGravadaPen = roundPen(montoPen / 1.18);
    const igvPen = roundPen(montoPen - opGravadaPen);
    const rucConfigurado = sucursal.ruc !== "POR_COMPLETAR";

    const comprobante: ComprobanteElectronico = {
      id: uid("comp"),
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      comandaId: comanda.id,
      pagoId: pago.id,
      tipo: input.tipoComprobante,
      serieNumero: `${serie}-${String(compCount + 1).padStart(6, "0")}`,
      rucEmisor: sucursal.ruc,
      razonSocialEmisor: sucursal.razonSocial,
      clienteDocTipo:
        input.tipoComprobante === "FACTURA"
          ? "RUC"
          : input.clienteDocNumero?.trim()
          ? "DNI"
          : null,
      clienteDocNumero: input.clienteDocNumero?.trim() || null,
      clienteRazonSocial: input.clienteRazonSocial?.trim() || "Cliente General",
      opGravadaPen,
      igvPen,
      totalPen: montoPen,
      estadoSunat:
        input.tipoComprobante === "TICKET_INTERNO"
          ? "TICKET_INTERNO"
          : rucConfigurado
          ? "EMITIDO_SIMULADO"
          : "PENDIENTE_CONFIG_SUNAT",
      emitidoAt: nowIso,
    };
    db.comprobantes.unshift(comprobante);

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "PAGO_REGISTRADO",
      entidad: "Pago",
      entidadId: pago.id,
      motivo: `Cobro ${pago.metodo} en ${comanda.codigo} (${comprobante.serieNumero})`,
      detalle: `Monto: S/ ${pago.montoPen.toFixed(2)} | Saldo restante: S/ ${comanda.saldoPendientePen.toFixed(2)}`,
    });

    saveDatabase(db);
    return { next: db, pago, comprobante };
  },

  anularComandaOItem(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      comandaId: string;
      detalleId?: string | null;
      motivo: string;
      actor: Usuario;
    }
  ): DatabaseState {
    if (input.motivo.trim().length < 3) {
      throw new Error("Ingresa un motivo obligatorio (mínimo 3 caracteres) para auditoría.");
    }
    const db = structuredClone(prev);
    const comanda = db.comandas.find(
      (c) =>
        c.id === input.comandaId &&
        c.empresaId === input.empresaId &&
        c.sucursalId === input.sucursalId
    );
    if (!comanda) throw new Error("Comanda no encontrada.");
    if (comanda.estado === "PAGADA" || comanda.estado === "ANULADA") {
      throw new Error(`No se puede anular una comanda en estado ${comanda.estado}.`);
    }

    const nowIso = new Date().toISOString();

    if (input.detalleId) {
      const det = comanda.detalles.find((d) => d.id === input.detalleId);
      if (!det || det.estadoCocina === "ANULADO") {
        throw new Error("Ítem no encontrado o ya anulado.");
      }
      det.estadoCocina = "ANULADO";
      det.updatedAt = nowIso;
      recalcularTotalesComanda(db, comanda);

      const quedanActivos = comanda.detalles.some((d) => d.estadoCocina !== "ANULADO");
      if (!quedanActivos) {
        comanda.estado = "ANULADA";
        if (comanda.mesaId) {
          const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
          if (mesa) {
            mesa.estado = "LIBRE";
            mesa.comandaActivaId = null;
          }
        }
      }

      appendAudit(db, {
        empresaId: input.empresaId,
        sucursalId: input.sucursalId,
        usuarioId: input.actor.id,
        usuarioNombre: input.actor.nombre,
        rol: input.actor.rol,
        accion: "ANULACION_ITEM",
        entidad: "DetalleComanda",
        entidadId: det.id,
        motivo: input.motivo.trim(),
        detalle: `Anulado ${det.nombreProducto} x${det.cantidad} (S/ ${det.subtotalPen.toFixed(2)}) en ${comanda.codigo}`,
      });
    } else {
      comanda.estado = "ANULADA";
      comanda.saldoPendientePen = 0;
      comanda.updatedAt = nowIso;
      for (const d of comanda.detalles) {
        d.estadoCocina = "ANULADO";
        d.updatedAt = nowIso;
      }
      if (comanda.mesaId) {
        const mesa = db.mesas.find((m) => m.id === comanda.mesaId);
        if (mesa) {
          mesa.estado = "LIBRE";
          mesa.comandaActivaId = null;
        }
      }

      appendAudit(db, {
        empresaId: input.empresaId,
        sucursalId: input.sucursalId,
        usuarioId: input.actor.id,
        usuarioNombre: input.actor.nombre,
        rol: input.actor.rol,
        accion: "ANULACION_COMANDA",
        entidad: "Comanda",
        entidadId: comanda.id,
        motivo: input.motivo.trim(),
        detalle: `Comanda ${comanda.codigo} anulada completamente (S/ ${comanda.totalPen.toFixed(2)})`,
      });
    }

    saveDatabase(db);
    return db;
  },

  // === INVENTARIO, COMPRAS Y PRECIOS ===
  registrarOrdenCompra(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      proveedor: string;
      documentoRef: string;
      notas?: string;
      items: Array<{ insumoId: string; cantidad: number; precioUnitPen: number }>;
      actor: Usuario;
    }
  ): DatabaseState {
    if (!input.proveedor.trim()) throw new Error("El proveedor es obligatorio.");
    if (!input.items.length) throw new Error("Agrega al menos un insumo a la compra.");

    const db = structuredClone(prev);
    const nowIso = new Date().toISOString();
    const ordenId = uid("oc");
    const detalles: DetalleCompra[] = [];
    let costoTotalPen = 0;

    for (const it of input.items) {
      if (it.cantidad <= 0 || it.precioUnitPen < 0) {
        throw new Error("Cantidad y precio unitario deben ser válidos.");
      }
      const insumo = db.insumos.find(
        (i) =>
          i.id === it.insumoId &&
          i.empresaId === input.empresaId &&
          i.sucursalId === input.sucursalId
      );
      if (!insumo) throw new Error("Insumo no encontrado.");

      const subtotalPen = roundPen(it.cantidad * it.precioUnitPen);
      costoTotalPen = roundPen(costoTotalPen + subtotalPen);

      detalles.push({
        id: uid("detc"),
        ordenCompraId: ordenId,
        insumoId: insumo.id,
        insumoNombre: insumo.nombre,
        cantidad: it.cantidad,
        precioUnitPen: roundPen(it.precioUnitPen),
        subtotalPen,
      });

      const stockAnterior = insumo.stockActual;
      const stockPosterior = Number((stockAnterior + it.cantidad).toFixed(3));
      insumo.stockActual = stockPosterior;
      insumo.costoUnitarioPen = roundPen(it.precioUnitPen);
      insumo.updatedAt = nowIso;

      db.movimientosStock.unshift({
        id: uid("mov"),
        empresaId: input.empresaId,
        sucursalId: input.sucursalId,
        insumoId: insumo.id,
        tipo: "ENTRADA_COMPRA",
        cantidad: it.cantidad,
        stockAnterior,
        stockPosterior,
        costoTotalPen: subtotalPen,
        referencia: input.documentoRef.trim() || ordenId,
        motivo: `Ingreso compra - ${input.proveedor.trim()}`,
        usuarioNombre: input.actor.nombre,
        createdAt: nowIso,
      });
    }

    const orden: OrdenCompra = {
      id: ordenId,
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      proveedor: input.proveedor.trim(),
      documentoRef: input.documentoRef.trim() || `OC-${db.ordenesCompra.length + 1}`,
      fecha: nowIso,
      costoTotalPen,
      usuarioNombre: input.actor.nombre,
      notas: input.notas?.trim() ?? "",
      detalles,
    };

    db.ordenesCompra.unshift(orden);

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "ORDEN_COMPRA",
      entidad: "OrdenCompra",
      entidadId: orden.id,
      motivo: `Compra a ${orden.proveedor} (${orden.documentoRef})`,
      detalle: `${detalles.length} insumo(s) | Total: S/ ${orden.costoTotalPen.toFixed(2)}`,
    });

    saveDatabase(db);
    return db;
  },

  ajustarStockFisico(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      insumoId: string;
      stockFisicoContado: number;
      tipo: "AJUSTE_FISICO" | "MERMA";
      motivo: string;
      actor: Usuario;
    }
  ): { next: DatabaseState; insumo: Insumo; alertaDisparada: boolean } {
    if (input.motivo.trim().length < 3) {
      throw new Error("Ingresa un motivo obligatorio para el ajuste o merma.");
    }
    const db = structuredClone(prev);
    const insumo = db.insumos.find(
      (i) =>
        i.id === input.insumoId &&
        i.empresaId === input.empresaId &&
        i.sucursalId === input.sucursalId
    );
    if (!insumo) throw new Error("Insumo no encontrado.");

    const nowIso = new Date().toISOString();
    const stockAnterior = insumo.stockActual;
    const stockPosterior = Math.max(0, Number(input.stockFisicoContado.toFixed(3)));
    const diferencia = Number((stockPosterior - stockAnterior).toFixed(3));
    insumo.stockActual = stockPosterior;
    insumo.updatedAt = nowIso;

    db.movimientosStock.unshift({
      id: uid("mov"),
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      insumoId: insumo.id,
      tipo: input.tipo,
      cantidad: Math.abs(diferencia),
      stockAnterior,
      stockPosterior,
      costoTotalPen: roundPen(Math.abs(diferencia) * insumo.costoUnitarioPen),
      referencia: "CONTEO_FISICO",
      motivo: input.motivo.trim(),
      usuarioNombre: input.actor.nombre,
      createdAt: nowIso,
    });

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "AJUSTE_STOCK",
      entidad: "Insumo",
      entidadId: insumo.id,
      motivo: input.motivo.trim(),
      detalle: `${insumo.nombre}: teórico ${stockAnterior} -> físico ${stockPosterior} (dif: ${diferencia})`,
    });

    saveDatabase(db);
    return {
      next: db,
      insumo,
      alertaDisparada: stockPosterior <= insumo.stockMinimo,
    };
  },

  actualizarPrecioProducto(
    prev: DatabaseState,
    input: {
      empresaId: string;
      sucursalId: string;
      productoId: string;
      nuevoPrecioPen: number;
      motivo: string;
      actor: Usuario;
    }
  ): DatabaseState {
    if (input.motivo.trim().length < 3) {
      throw new Error("El cambio de precio requiere motivo obligatorio (AuditLog).");
    }
    if (input.nuevoPrecioPen <= 0) throw new Error("El precio debe ser mayor a S/ 0.00.");

    const db = structuredClone(prev);
    const prod = db.productos.find(
      (p) =>
        p.id === input.productoId &&
        p.empresaId === input.empresaId &&
        p.sucursalId === input.sucursalId
    );
    if (!prod) throw new Error("Producto no encontrado.");

    const precioAnterior = prod.precioPen;
    prod.precioPen = roundPen(input.nuevoPrecioPen);

    appendAudit(db, {
      empresaId: input.empresaId,
      sucursalId: input.sucursalId,
      usuarioId: input.actor.id,
      usuarioNombre: input.actor.nombre,
      rol: input.actor.rol,
      accion: "CAMBIO_PRECIO",
      entidad: "Producto",
      entidadId: prod.id,
      motivo: input.motivo.trim(),
      detalle: `${prod.nombre}: S/ ${precioAnterior.toFixed(2)} -> S/ ${prod.precioPen.toFixed(2)}`,
    });

    saveDatabase(db);
    return db;
  },
};
