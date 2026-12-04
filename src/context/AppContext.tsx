import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  loadDatabase,
  repository,
  resetDatabaseToSeed,
  SESSION_KEY,
  STORAGE_KEY,
  type NuevoItemComanda,
} from "@/lib/repository";
import type {
  CanalPedido,
  DatabaseState,
  Empresa,
  EstadoEntrega,
  EstadoKds,
  MetodoPago,
  Sucursal,
  TipoComprobante,
  Usuario,
} from "@/lib/types";

export interface ToastItem {
  id: string;
  title: string;
  body: string;
  tone: "success" | "warning" | "error";
}

interface StoredSession {
  userId: string;
  activeEmpresaId: string | null;
  activeSucursalId: string | null;
}

interface AppContextValue {
  db: DatabaseState;
  currentUser: Usuario | null;
  activeEmpresa: Empresa | null;
  activeSucursal: Sucursal | null;
  availableEmpresas: Empresa[];
  availableSucursales: Sucursal[];
  toasts: ToastItem[];
  notify: (title: string, body: string, tone?: ToastItem["tone"]) => void;
  loginAsUser: (userId: string, overrideEmpresaId?: string, overrideSucursalId?: string) => void;
  loginWithCredentials: (correo: string, password: string) => Usuario;
  logout: () => void;
  selectEmpresa: (empresaId: string) => void;
  selectSucursal: (sucursalId: string) => void;
  restaurarDatosDemo: () => void;
  actions: {
    crearEmpresa: (input: Omit<Parameters<typeof repository.crearEmpresa>[1], "actor">) => {
      empresa: Empresa;
      sucursal: Sucursal;
    };
    toggleEmpresaActiva: (empresaId: string) => void;
    crearSucursal: (input: Omit<Parameters<typeof repository.crearSucursal>[1], "actor">) => Sucursal;
    actualizarConfigSucursal: (
      input: Omit<Parameters<typeof repository.actualizarConfigSucursal>[1], "actor" | "empresaId" | "sucursalId">
    ) => void;
    crearComanda: (input: {
      canal: CanalPedido;
      mesaId?: string | null;
      clienteNombre?: string;
      clienteTelefono?: string;
      clienteDireccion?: string;
      referenciaExterna?: string;
      notas?: string;
      items: NuevoItemComanda[];
    }) => ReturnType<typeof repository.crearComanda>["comanda"];
    agregarItemsComanda: (comandaId: string, items: NuevoItemComanda[]) => void;
    cambiarEstadoKds: (
      comandaId: string,
      detalleId: string,
      estadoCocina: Exclude<EstadoKds, "ANULADO">
    ) => void;
    actualizarEntregaDelivery: (entregaId: string, estadoEntrega: EstadoEntrega) => void;
    dividirCuenta: (
      comandaId: string,
      asignaciones: Array<{ detalleId: string; subcuenta: number }>
    ) => void;
    abrirTurnoCaja: (montoInicialPen: number, observaciones?: string) => void;
    cerrarTurnoCaja: (turnoId: string, montoCierreDeclaradoPen: number, observaciones?: string) => void;
    registrarPagoYComprobante: (input: {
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
    }) => ReturnType<typeof repository.registrarPagoYComprobante>["comprobante"];
    anularComandaOItem: (comandaId: string, motivo: string, detalleId?: string | null) => void;
    registrarOrdenCompra: (input: {
      proveedor: string;
      documentoRef: string;
      notas?: string;
      items: Array<{ insumoId: string; cantidad: number; precioUnitPen: number }>;
    }) => void;
    ajustarStockFisico: (input: {
      insumoId: string;
      stockFisicoContado: number;
      tipo: "AJUSTE_FISICO" | "MERMA";
      motivo: string;
    }) => void;
    actualizarPrecioProducto: (productoId: string, nuevoPrecioPen: number, motivo: string) => void;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

function loadStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DatabaseState>(() => loadDatabase());
  const [session, setSession] = useState<StoredSession | null>(() => loadStoredSession());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (title: string, body: string, tone: ToastItem["tone"] = "success") => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [{ id, title, body, tone }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  // Sincronización en tiempo real entre pestañas del navegador (Salón <-> KDS <-> Dueño)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setDb(loadDatabase());
      }
    };
    window.addEventListener("storage", onStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("portobello-saas-sync");
      channel.onmessage = (ev) => {
        setDb(loadDatabase());
        if (ev.data?.toast) {
          notify(ev.data.toast.title, ev.data.toast.body, ev.data.toast.tone);
        }
      };
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, [notify]);

  const broadcastSync = useCallback((toast?: Omit<ToastItem, "id">) => {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("portobello-saas-sync");
      ch.postMessage({ type: "sync", toast });
      ch.close();
    }
  }, []);

  const persistSession = useCallback((nextSession: StoredSession | null) => {
    setSession(nextSession);
    if (nextSession) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  }, []);

  const currentUser = useMemo(() => {
    if (!session) return null;
    return db.usuarios.find((u) => u.id === session.userId && u.activo) ?? null;
  }, [db.usuarios, session]);

  const activeEmpresa = useMemo(() => {
    if (!currentUser) return null;
    const targetId =
      currentUser.rol === "SUPER_ADMIN"
        ? session?.activeEmpresaId ?? db.empresas[0]?.id ?? null
        : currentUser.empresaId;
    return db.empresas.find((e) => e.id === targetId) ?? null;
  }, [currentUser, db.empresas, session?.activeEmpresaId]);

  const availableEmpresas = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.rol === "SUPER_ADMIN") return db.empresas;
    return db.empresas.filter((e) => e.id === currentUser.empresaId);
  }, [currentUser, db.empresas]);

  const availableSucursales = useMemo(() => {
    if (!activeEmpresa || !currentUser) return [];
    const sucs = db.sucursales.filter((s) => s.empresaId === activeEmpresa.id);
    if (currentUser.rol === "SUPER_ADMIN" || currentUser.rol === "DUENO") {
      return sucs;
    }
    return sucs.filter((s) => s.id === currentUser.sucursalId);
  }, [activeEmpresa, currentUser, db.sucursales]);

  const activeSucursal = useMemo(() => {
    if (!availableSucursales.length) return null;
    const found = availableSucursales.find((s) => s.id === session?.activeSucursalId);
    return found ?? availableSucursales[0];
  }, [availableSucursales, session?.activeSucursalId]);

  const loginAsUser = useCallback(
    (userId: string, overrideEmpresaId?: string, overrideSucursalId?: string) => {
      const user = db.usuarios.find((u) => u.id === userId && u.activo);
      if (!user) throw new Error("Usuario no encontrado o inactivo.");

      const empId =
        user.rol === "SUPER_ADMIN"
          ? overrideEmpresaId ?? db.empresas[0]?.id ?? null
          : user.empresaId;

      if (empId) {
        const emp = db.empresas.find((e) => e.id === empId);
        if (emp && !emp.activa && user.rol !== "SUPER_ADMIN") {
          throw new Error(`La empresa "${emp.nombreComercial}" está suspendida.`);
        }
      }

      const sucId =
        user.rol === "SUPER_ADMIN" || user.rol === "DUENO"
          ? overrideSucursalId ??
            user.sucursalId ??
            db.sucursales.find((s) => s.empresaId === empId)?.id ??
            null
          : user.sucursalId;

      persistSession({ userId: user.id, activeEmpresaId: empId, activeSucursalId: sucId });
      notify("Sesión iniciada", `${user.nombre} (${user.rol})`, "success");
    },
    [db.empresas, db.sucursales, db.usuarios, notify, persistSession]
  );

  const loginWithCredentials = useCallback(
    (correo: string, password: string): Usuario => {
      const user = db.usuarios.find(
        (u) => u.correo.toLowerCase() === correo.trim().toLowerCase() && u.activo
      );
      if (!user || user.passwordDemo !== password) {
        throw new Error("Correo o contraseña incorrectos.");
      }
      loginAsUser(user.id);
      return user;
    },
    [db.usuarios, loginAsUser]
  );

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const selectEmpresa = useCallback(
    (empresaId: string) => {
      if (!currentUser || currentUser.rol !== "SUPER_ADMIN") return;
      const firstSuc = db.sucursales.find((s) => s.empresaId === empresaId);
      persistSession({
        userId: currentUser.id,
        activeEmpresaId: empresaId,
        activeSucursalId: firstSuc?.id ?? null,
      });
    },
    [currentUser, db.sucursales, persistSession]
  );

  const selectSucursal = useCallback(
    (sucursalId: string) => {
      if (!currentUser || !activeEmpresa) return;
      if (currentUser.rol !== "SUPER_ADMIN" && currentUser.rol !== "DUENO") return;
      const target = db.sucursales.find(
        (s) => s.id === sucursalId && s.empresaId === activeEmpresa.id
      );
      if (!target) return;
      persistSession({
        userId: currentUser.id,
        activeEmpresaId: activeEmpresa.id,
        activeSucursalId: target.id,
      });
    },
    [activeEmpresa, currentUser, db.sucursales, persistSession]
  );

  const restaurarDatosDemo = useCallback(() => {
    const fresh = resetDatabaseToSeed();
    setDb(fresh);
    persistSession(null);
    broadcastSync({
      title: "Datos demo restaurados",
      body: "Se reiniciaron Portobello y Brasas del Norte a su estado inicial.",
      tone: "success",
    });
    notify(
      "Datos demo restaurados",
      "Base local reiniciada limpiamente con Portobello y Brasas del Norte.",
      "success"
    );
  }, [broadcastSync, notify, persistSession]);

  const requireContext = () => {
    if (!currentUser || !activeEmpresa || !activeSucursal) {
      throw new Error("Selecciona empresa, sucursal y usuario activo.");
    }
    return { user: currentUser, empresaId: activeEmpresa.id, sucursalId: activeSucursal.id };
  };

  const actions: AppContextValue["actions"] = {
    crearEmpresa(input) {
      if (!currentUser || currentUser.rol !== "SUPER_ADMIN") {
        throw new Error("Solo SUPER_ADMIN puede crear empresas.");
      }
      const res = repository.crearEmpresa(db, { ...input, actor: currentUser });
      setDb(res.next);
      broadcastSync();
      notify("Empresa creada", `${res.empresa.nombreComercial} lista con sede ${res.sucursal.nombre}.`);
      return { empresa: res.empresa, sucursal: res.sucursal };
    },

    toggleEmpresaActiva(empresaId) {
      if (!currentUser || currentUser.rol !== "SUPER_ADMIN") {
        throw new Error("Solo SUPER_ADMIN puede cambiar el estado de empresas.");
      }
      const next = repository.toggleEmpresaActiva(db, empresaId, currentUser);
      setDb(next);
      broadcastSync();
      notify("Estado actualizado", "Se actualizó el estado de la empresa SaaS.");
    },

    crearSucursal(input) {
      if (!currentUser || (currentUser.rol !== "SUPER_ADMIN" && currentUser.rol !== "DUENO")) {
        throw new Error("Solo SUPER_ADMIN o DUENO pueden crear nuevas sucursales.");
      }
      const res = repository.crearSucursal(db, { ...input, actor: currentUser });
      setDb(res.next);
      broadcastSync();
      notify("Nueva sucursal creada", `${res.sucursal.nombre} (${res.sucursal.totalMesas} mesas)`);
      return res.sucursal;
    },

    actualizarConfigSucursal(input) {
      const ctx = requireContext();
      const next = repository.actualizarConfigSucursal(db, {
        ...input,
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Configuración guardada", "Parámetros SUNAT y sucursal actualizados.");
    },

    crearComanda(input) {
      const ctx = requireContext();
      const res = repository.crearComanda(db, {
        ...input,
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        actor: ctx.user,
      });
      setDb(res.next);
      broadcastSync({
        title: `Nueva comanda ${res.comanda.codigo}`,
        body: `Canal ${res.comanda.canal} enviada a estaciones KDS.`,
        tone: "success",
      });
      notify(
        `Comanda ${res.comanda.codigo} enviada a cocina`,
        `Descuento de recetas aplicado («include»).`
      );
      if (res.alertasStock.length > 0) {
        const msg = res.alertasStock
          .map((i) => `${i.nombre} (${i.stockActual} <= ${i.stockMinimo})`)
          .join(", ");
        notify("Alerta stock mínimo («extend»)", msg, "warning");
        broadcastSync({
          title: "Alerta stock mínimo",
          body: msg,
          tone: "warning",
        });
      }
      return res.comanda;
    },

    agregarItemsComanda(comandaId, items) {
      const ctx = requireContext();
      const res = repository.agregarItemsComanda(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        comandaId,
        items,
        actor: ctx.user,
      });
      setDb(res.next);
      broadcastSync();
      notify(
        `Ítems agregados a ${res.comanda.codigo}`,
        "Enrutados a cocina y descontados de inventario."
      );
      if (res.alertasStock.length > 0) {
        notify(
          "Alerta stock mínimo («extend»)",
          res.alertasStock.map((i) => `${i.nombre}: ${i.stockActual}`).join(", "),
          "warning"
        );
      }
    },

    cambiarEstadoKds(comandaId, detalleId, estadoCocina) {
      const ctx = requireContext();
      const res = repository.cambiarEstadoKds(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        comandaId,
        detalleId,
        estadoCocina,
      });
      setDb(res.next);
      if (estadoCocina === "LISTO") {
        const toast = {
          title: `Plato listo · ${res.comanda.codigo}`,
          body: `${res.detalle.nombreProducto} listo para despacho (${res.comanda.canal}).`,
          tone: "success" as const,
        };
        notify(toast.title, toast.body, toast.tone);
        broadcastSync(toast);
      } else {
        broadcastSync();
      }
    },

    actualizarEntregaDelivery(entregaId, estadoEntrega) {
      const ctx = requireContext();
      const next = repository.actualizarEntregaDelivery(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        entregaId,
        estadoEntrega,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Delivery actualizado", `Estado cambiado a ${estadoEntrega}.`);
    },

    dividirCuenta(comandaId, asignaciones) {
      const ctx = requireContext();
      const next = repository.dividirCuenta(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        comandaId,
        asignaciones,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Cuenta dividida", "Ítems agrupados en subcuentas y registrados en AuditLog.");
    },

    abrirTurnoCaja(montoInicialPen, observaciones) {
      const ctx = requireContext();
      const next = repository.abrirTurnoCaja(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        montoInicialPen,
        observaciones,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Caja abierta", `Turno iniciado con fondo S/ ${montoInicialPen.toFixed(2)}.`);
    },

    cerrarTurnoCaja(turnoId, montoCierreDeclaradoPen, observaciones) {
      const ctx = requireContext();
      const next = repository.cerrarTurnoCaja(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        turnoId,
        montoCierreDeclaradoPen,
        observaciones,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Arqueo y cierre completado", "Registro inmutable guardado en AuditLog.");
    },

    registrarPagoYComprobante(input) {
      const ctx = requireContext();
      const res = repository.registrarPagoYComprobante(db, {
        ...input,
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        actor: ctx.user,
      });
      setDb(res.next);
      broadcastSync();
      notify(
        `Cobro registrado (${res.comprobante.serieNumero})`,
        `${res.pago.metodo} por S/ ${res.pago.montoPen.toFixed(2)}.`
      );
      return res.comprobante;
    },

    anularComandaOItem(comandaId, motivo, detalleId) {
      const ctx = requireContext();
      const next = repository.anularComandaOItem(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        comandaId,
        detalleId,
        motivo,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Anulación registrada", "AuditLog inmutable generado.", "warning");
    },

    registrarOrdenCompra(input) {
      const ctx = requireContext();
      const next = repository.registrarOrdenCompra(db, {
        ...input,
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Orden de compra registrada", `Stock actualizado por compra a ${input.proveedor}.`);
    },

    ajustarStockFisico(input) {
      const ctx = requireContext();
      const res = repository.ajustarStockFisico(db, {
        ...input,
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        actor: ctx.user,
      });
      setDb(res.next);
      broadcastSync();
      notify(
        "Stock ajustado",
        `${res.insumo.nombre}: nuevo stock ${res.insumo.stockActual} ${res.insumo.unidad}.`,
        res.alertaDisparada ? "warning" : "success"
      );
    },

    actualizarPrecioProducto(productoId, nuevoPrecioPen, motivo) {
      const ctx = requireContext();
      const next = repository.actualizarPrecioProducto(db, {
        empresaId: ctx.empresaId,
        sucursalId: ctx.sucursalId,
        productoId,
        nuevoPrecioPen,
        motivo,
        actor: ctx.user,
      });
      setDb(next);
      broadcastSync();
      notify("Precio actualizado", `Nuevo precio S/ ${nuevoPrecioPen.toFixed(2)} (Auditado).`);
    },
  };

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        activeEmpresa,
        activeSucursal,
        availableEmpresas,
        availableSucursales,
        toasts,
        notify,
        loginAsUser,
        loginWithCredentials,
        logout,
        selectEmpresa,
        selectSucursal,
        restaurarDatosDemo,
        actions,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de AppProvider.");
  return ctx;
}
