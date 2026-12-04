import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building,
  Plus,
  Settings,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { useApp } from "@/context/AppContext";
import {
  CANALES_META,
  formatPen,
  roundPen,
  type CanalPedido,
  type MetodoPago,
} from "@/lib/types";

export function DashboardPage() {
  const { db, currentUser, activeEmpresa, activeSucursal, actions, selectSucursal } =
    useApp();

  const [alcance, setAlcance] = useState<"SUCURSAL" | "TODAS">("SUCURSAL");
  const [showNewSuc, setShowNewSuc] = useState(false);
  const [newSucNombre, setNewSucNombre] = useState("");
  const [newSucDir, setNewSucDir] = useState("");
  const [newSucP1, setNewSucP1] = useState(10);
  const [newSucP2, setNewSucP2] = useState(0);

  // Config sucursal SUNAT
  const [ruc, setRuc] = useState(activeSucursal?.ruc ?? "POR_COMPLETAR");
  const [razonSocial, setRazonSocial] = useState(
    activeSucursal?.razonSocial ?? "POR_COMPLETAR"
  );
  const [sunatOseToken, setSunatOseToken] = useState(
    activeSucursal?.sunatOseToken ?? "POR_COMPLETAR"
  );
  const [serieBoleta, setSerieBoleta] = useState(
    activeSucursal?.sunatSerieBoleta ?? "B001"
  );
  const [serieFactura, setSerieFactura] = useState(
    activeSucursal?.sunatSerieFactura ?? "F001"
  );

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalesEmpresa = useMemo(
    () => db.sucursales.filter((s) => s.empresaId === empresaId),
    [db.sucursales, empresaId]
  );

  const targetSucIds = useMemo(() => {
    if (
      alcance === "TODAS" &&
      (currentUser?.rol === "DUENO" || currentUser?.rol === "SUPER_ADMIN")
    ) {
      return new Set(sucursalesEmpresa.map((s) => s.id));
    }
    return new Set(activeSucursal ? [activeSucursal.id] : []);
  }, [activeSucursal, alcance, currentUser?.rol, sucursalesEmpresa]);

  const metrics = useMemo(() => {
    const comandas = db.comandas.filter(
      (c) => c.empresaId === empresaId && targetSucIds.has(c.sucursalId)
    );
    const pagos = db.pagos.filter(
      (p) => p.empresaId === empresaId && targetSucIds.has(p.sucursalId)
    );
    const mesas = db.mesas.filter(
      (m) => m.empresaId === empresaId && targetSucIds.has(m.sucursalId)
    );
    const insumos = db.insumos.filter(
      (i) => i.empresaId === empresaId && targetSucIds.has(i.sucursalId)
    );
    const productos = db.productos.filter(
      (p) => p.empresaId === empresaId && targetSucIds.has(p.sucursalId)
    );
    const logs = db.auditLogs.filter(
      (a) => a.empresaId === empresaId && targetSucIds.has(a.sucursalId)
    );

    const ventasPorCanal: Record<CanalPedido, number> = {
      SALON: 0,
      TELEFONO: 0,
      WEB: 0,
      RAPPI: 0,
      DIDI_FOOD: 0,
    };
    const ventasPorMetodo: Record<MetodoPago, number> = {
      EFECTIVO: 0,
      TARJETA: 0,
      YAPE: 0,
      PLIN: 0,
    };

    const comandaMap = new Map(comandas.map((c) => [c.id, c]));
    let ventasTotales = 0;

    for (const p of pagos) {
      const cmd = comandaMap.get(p.comandaId);
      if (!cmd || cmd.estado === "ANULADA") continue;
      ventasTotales = roundPen(ventasTotales + p.montoPen);
      ventasPorCanal[cmd.canal] = roundPen(ventasPorCanal[cmd.canal] + p.montoPen);
      ventasPorMetodo[p.metodo] = roundPen(ventasPorMetodo[p.metodo] + p.montoPen);
    }

    const pagadas = comandas.filter((c) => c.estado === "PAGADA");
    const prodCostoMap = new Map(productos.map((p) => [p.id, p.costoEstimadoPen]));
    let costoTeorico = 0;
    for (const c of pagadas) {
      for (const d of c.detalles) {
        if (d.estadoCocina === "ANULADO") continue;
        costoTeorico = roundPen(
          costoTeorico + (prodCostoMap.get(d.productoId) ?? 0) * d.cantidad
        );
      }
    }

    const ticketPromedio =
      pagadas.length > 0 ? roundPen(ventasTotales / pagadas.length) : 0;
    const margenBruto = roundPen(ventasTotales - costoTeorico);
    const pctMargen =
      ventasTotales > 0 ? roundPen((margenBruto / ventasTotales) * 100) : 0;

    const ocupadas = mesas.filter((m) => m.estado !== "LIBRE").length;
    const alertasStock = insumos.filter((i) => i.stockActual <= i.stockMinimo);
    const anulaciones = logs.filter(
      (l) => l.accion === "ANULACION_COMANDA" || l.accion === "ANULACION_ITEM"
    );

    return {
      ventasTotales,
      ticketPromedio,
      costoTeorico,
      margenBruto,
      pctMargen,
      ventasPorCanal,
      ventasPorMetodo,
      mesasTotal: mesas.length,
      mesasOcupadas: ocupadas,
      alertasStock,
      anulacionesCount: anulaciones.length,
      logs: logs.slice(0, 40),
    };
  }, [db, empresaId, targetSucIds]);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSucursal) return;
    actions.actualizarConfigSucursal({
      ruc,
      razonSocial,
      sunatOseToken,
      sunatSerieBoleta: serieBoleta,
      sunatSerieFactura: serieFactura,
      telefonos: activeSucursal.telefonos,
      direccion: activeSucursal.direccion,
    });
  };

  const handleCreateSucursal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmpresa || !newSucNombre.trim()) return;
    const created = actions.crearSucursal({
      empresaId: activeEmpresa.id,
      nombre: newSucNombre,
      direccion: newSucDir,
      telefonos: activeSucursal?.telefonos ?? "POR_COMPLETAR",
      mesasPiso1: newSucP1,
      mesasPiso2: newSucP2,
    });
    selectSucursal(created.id);
    setNewSucNombre("");
    setNewSucDir("");
    setShowNewSuc(false);
  };

  const canExpand =
    currentUser?.rol === "DUENO" || currentUser?.rol === "SUPER_ADMIN";
  const canConfig =
    currentUser?.rol === "DUENO" ||
    currentUser?.rol === "ADMIN" ||
    currentUser?.rol === "SUPER_ADMIN";

  const maxCanal = Math.max(1, ...Object.values(metrics.ventasPorCanal));

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO"]}>
      <div className="space-y-5">
        {/* Cabecera Gerencial */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-orange-600" />
              Tablero Gerencial KPI — {activeEmpresa?.nombreComercial}
            </h1>
            <p className="text-xs text-stone-500">
              Control remoto en tiempo real (RF-13 a RF-16) · Aislamiento estricto por{" "}
              <code>{empresaId}</code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canExpand && sucursalesEmpresa.length > 1 && (
              <div className="inline-flex rounded-xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setAlcance("SUCURSAL")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    alcance === "SUCURSAL" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                  }`}
                >
                  {activeSucursal?.codigo}
                </button>
                <button
                  type="button"
                  onClick={() => setAlcance("TODAS")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    alcance === "TODAS" ? "bg-orange-600 text-white shadow-sm" : "text-stone-600"
                  }`}
                >
                  Consolidado ({sucursalesEmpresa.length} sedes)
                </button>
              </div>
            )}

            {canExpand && (
              <button
                type="button"
                onClick={() => setShowNewSuc((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-orange-600 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                Nueva sucursal
              </button>
            )}
          </div>
        </div>

        {/* Expansión rápida Multi-Sucursal */}
        {showNewSuc && (
          <form
            onSubmit={handleCreateSucursal}
            className="bg-orange-50 border border-orange-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-orange-950">
                Nombre de nueva sucursal
              </label>
              <input
                required
                placeholder="Ej: Portobello Miraflores (Sede 2)"
                value={newSucNombre}
                onChange={(e) => setNewSucNombre(e.target.value)}
                className="w-full mt-1 rounded-xl border border-orange-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-orange-950">Dirección</label>
              <input
                placeholder="Av. Benavides 1200"
                value={newSucDir}
                onChange={(e) => setNewSucDir(e.target.value)}
                className="w-full mt-1 rounded-xl border border-orange-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="text-[11px] font-bold text-orange-950">Piso 1</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={newSucP1}
                  onChange={(e) => setNewSucP1(Number(e.target.value))}
                  className="w-full mt-1 rounded-xl border border-orange-300 bg-white px-2 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-orange-950">Piso 2</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={newSucP2}
                  onChange={(e) => setNewSucP2(Number(e.target.value))}
                  className="w-full mt-1 rounded-xl border border-orange-300 bg-white px-2 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="touch-target px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-extrabold hover:bg-orange-700"
            >
              Crear sede
            </button>
          </form>
        )}

        {/* Tarjetas KPI Principales */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-stone-500">Ventas Cobradas</p>
            <p className="text-2xl font-black text-stone-900 mt-1">
              {formatPen(metrics.ventasTotales)}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-1">
              Ticket prom: {formatPen(metrics.ticketPromedio)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-stone-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Rentabilidad Proyectada
            </p>
            <p className="text-2xl font-black text-emerald-700 mt-1">
              {formatPen(metrics.margenBruto)}
            </p>
            <p className="text-[11px] text-stone-500 font-semibold mt-1">
              Margen bruto: <strong>{metrics.pctMargen}%</strong> (Costo: {formatPen(metrics.costoTeorico)})
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-stone-500">Ocupación Salón</p>
            <p className="text-2xl font-black text-stone-900 mt-1">
              {metrics.mesasOcupadas} / {metrics.mesasTotal}
            </p>
            <p className="text-[11px] text-stone-500 mt-1">
              {metrics.mesasTotal > 0
                ? Math.round((metrics.mesasOcupadas / metrics.mesasTotal) * 100)
                : 0}
              % mesas activas
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-stone-500">Alertas Stock Mínimo</p>
            <p
              className={`text-2xl font-black mt-1 ${
                metrics.alertasStock.length > 0 ? "text-amber-600" : "text-emerald-700"
              }`}
            >
              {metrics.alertasStock.length}
            </p>
            <p className="text-[11px] text-stone-500 mt-1">Insumos bajo umbral</p>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-stone-500">Anulaciones Auditadas</p>
            <p className="text-2xl font-black text-rose-700 mt-1">
              {metrics.anulacionesCount}
            </p>
            <p className="text-[11px] text-stone-500 mt-1">100% logs inmutables</p>
          </div>
        </div>

        {/* Gráficos de barras: Ventas por Canal y por Medio de Pago */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-stone-900">
              Ventas del Día por Canal
            </h2>
            <div className="space-y-2.5">
              {(Object.keys(metrics.ventasPorCanal) as CanalPedido[]).map((canal) => {
                const val = metrics.ventasPorCanal[canal];
                const pct = Math.round((val / maxCanal) * 100);
                return (
                  <div key={canal} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{CANALES_META[canal].label}</span>
                      <span>{formatPen(val)}</span>
                    </div>
                    <div className="h-2.5 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-600 rounded-full"
                        style={{ width: `${Math.max(val > 0 ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-stone-900">
              Cobros por Medio de Pago
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(metrics.ventasPorMetodo) as MetodoPago[]).map((m) => (
                <div
                  key={m}
                  className="p-3.5 rounded-xl bg-stone-50 border border-stone-200"
                >
                  <p className="text-xs font-bold text-stone-500">{m}</p>
                  <p className="text-xl font-black text-stone-900 mt-1">
                    {formatPen(metrics.ventasPorMetodo[m])}
                  </p>
                </div>
              ))}
            </div>
            {metrics.alertasStock.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Reponer urgente:</strong>{" "}
                  {metrics.alertasStock
                    .map((i) => `${i.nombre} (${i.stockActual}/${i.stockMinimo})`)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Comparativa Multi-Sucursal (RF-16) */}
        {sucursalesEmpresa.length > 1 && (
          <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
              <Building className="w-4 h-4 text-orange-600" />
              Comparativa Multi-Sucursal (RF-16)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Sucursal</th>
                    <th className="px-3 py-2.5">Mesas</th>
                    <th className="px-3 py-2.5">Comandas</th>
                    <th className="px-3 py-2.5">Ventas Cobradas</th>
                    <th className="px-3 py-2.5">Alertas Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {sucursalesEmpresa.map((s) => {
                    const ventasS = db.pagos
                      .filter((p) => p.sucursalId === s.id)
                      .reduce((a, p) => a + p.montoPen, 0);
                    const cmdsS = db.comandas.filter((c) => c.sucursalId === s.id).length;
                    const alertS = db.insumos.filter(
                      (i) => i.sucursalId === s.id && i.stockActual <= i.stockMinimo
                    ).length;
                    return (
                      <tr key={s.id}>
                        <td className="px-3 py-2.5 font-bold text-stone-900">
                          {s.codigo} · {s.nombre}
                        </td>
                        <td className="px-3 py-2.5">{s.totalMesas}</td>
                        <td className="px-3 py-2.5">{cmdsS}</td>
                        <td className="px-3 py-2.5 font-extrabold text-emerald-700">
                          {formatPen(ventasS)}
                        </td>
                        <td className="px-3 py-2.5">{alertS}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* AuditLog Inmutable + Configuración SUNAT */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-orange-600" />
              AuditLog Inmutable (RNF-01 · Solo lectura)
            </h2>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Hora</th>
                    <th className="px-3 py-2">Usuario / Rol</th>
                    <th className="px-3 py-2">Acción</th>
                    <th className="px-3 py-2">Motivo y Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {metrics.logs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-3 py-2 text-stone-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-bold text-stone-900">{log.usuarioNombre}</p>
                        <p className="text-[10px] text-orange-700 font-bold">{log.rol}</p>
                      </td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 rounded bg-stone-100 font-bold text-stone-800">
                          {log.accion}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-stone-700">
                        <p className="font-semibold">{log.motivo}</p>
                        <p className="text-[11px] text-stone-500">{log.detalle}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canConfig && activeSucursal && (
            <form
              onSubmit={handleSaveConfig}
              className="xl:col-span-5 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-orange-600" />
                Ajustes SUNAT / Campo ({activeSucursal.codigo})
              </h2>
              <p className="text-xs text-stone-500">
                Completa el RUC y Razón Social levantados en campo para pasar los comprobantes a estado <code>EMITIDO_SIMULADO</code>.
              </p>
              <div className="space-y-2.5">
                <div>
                  <label className="text-xs font-bold text-stone-700">RUC Emisor</label>
                  <input
                    value={ruc}
                    onChange={(e) => setRuc(e.target.value)}
                    className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700">Razón Social</label>
                  <input
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700">Token OSE / SUNAT</label>
                  <input
                    value={sunatOseToken}
                    onChange={(e) => setSunatOseToken(e.target.value)}
                    className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-stone-700">Serie Boleta</label>
                    <input
                      value={serieBoleta}
                      onChange={(e) => setSerieBoleta(e.target.value)}
                      className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Serie Factura</label>
                    <input
                      value={serieFactura}
                      onChange={(e) => setSerieFactura(e.target.value)}
                      className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="w-full touch-target py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold"
              >
                Guardar configuración de sucursal
              </button>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}
