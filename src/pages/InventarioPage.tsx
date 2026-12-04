import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  Edit3,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { useApp } from "@/context/AppContext";
import { formatPen, roundPen } from "@/lib/types";

export function InventarioPage() {
  const { db, currentUser, activeEmpresa, activeSucursal, actions, notify } = useApp();
  const [tab, setTab] = useState<"STOCK" | "RECETAS" | "COMPRAS" | "KARDEX">("STOCK");

  // Form OrdenCompra (1 *-- 1..* DetalleCompra)
  const [proveedor, setProveedor] = useState("");
  const [documentoRef, setDocumentoRef] = useState("");
  const [notasCompra, setNotasCompra] = useState("");
  const [compraItems, setCompraItems] = useState<
    Array<{ insumoId: string; cantidad: number; precioUnitPen: number }>
  >([]);

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const insumos = useMemo(
    () =>
      db.insumos
        .filter((i) => i.empresaId === empresaId && i.sucursalId === sucursalId)
        .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [db.insumos, empresaId, sucursalId]
  );

  const alertas = insumos.filter((i) => i.stockActual <= i.stockMinimo);

  const productos = useMemo(
    () =>
      db.productos.filter(
        (p) => p.empresaId === empresaId && p.sucursalId === sucursalId
      ),
    [db.productos, empresaId, sucursalId]
  );

  const recetas = useMemo(
    () =>
      db.recetas.filter(
        (r) => r.empresaId === empresaId && r.sucursalId === sucursalId
      ),
    [db.recetas, empresaId, sucursalId]
  );

  const movimientos = useMemo(
    () =>
      db.movimientosStock.filter(
        (m) => m.empresaId === empresaId && m.sucursalId === sucursalId
      ),
    [db.movimientosStock, empresaId, sucursalId]
  );

  const ordenesCompra = useMemo(
    () =>
      db.ordenesCompra.filter(
        (o) => o.empresaId === empresaId && o.sucursalId === sucursalId
      ),
    [db.ordenesCompra, empresaId, sucursalId]
  );

  const canManage =
    currentUser && ["SUPER_ADMIN", "DUENO", "ADMIN"].includes(currentUser.rol);

  const handleAjuste = (insumoId: string, nombre: string, actual: number) => {
    const valStr = window.prompt(
      `Conteo físico para "${nombre}" (Stock teórico actual: ${actual}):`,
      String(actual)
    );
    if (valStr === null) return;
    const fisico = Number(valStr);
    if (Number.isNaN(fisico) || fisico < 0) return;
    const motivo = window.prompt("Motivo obligatorio (Conteo físico / Merma):");
    if (!motivo) return;
    try {
      actions.ajustarStockFisico({
        insumoId,
        stockFisicoContado: fisico,
        tipo: fisico < actual ? "MERMA" : "AJUSTE_FISICO",
        motivo,
      });
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "Error en ajuste", "error");
    }
  };

  const handleCambioPrecio = (productoId: string, nombre: string, precioActual: number) => {
    const valStr = window.prompt(
      `Nuevo precio (S/) para "${nombre}" (actual: S/ ${precioActual.toFixed(2)}):`,
      String(precioActual)
    );
    if (valStr === null) return;
    const nuevoPrecio = Number(valStr);
    if (Number.isNaN(nuevoPrecio) || nuevoPrecio <= 0) return;
    const motivo = window.prompt("Motivo obligatorio para cambio de precio (AuditLog):");
    if (!motivo) return;
    try {
      actions.actualizarPrecioProducto(productoId, nuevoPrecio, motivo);
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "Error al actualizar", "error");
    }
  };

  const addCompraRow = () => {
    const first = insumos[0];
    if (!first) return;
    setCompraItems((prev) => [
      ...prev,
      { insumoId: first.id, cantidad: 10, precioUnitPen: first.costoUnitarioPen },
    ]);
  };

  const handleSubmitCompra = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      actions.registrarOrdenCompra({
        proveedor,
        documentoRef,
        notas: notasCompra,
        items: compraItems,
      });
      setProveedor("");
      setDocumentoRef("");
      setNotasCompra("");
      setCompraItems([]);
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo registrar compra", "error");
    }
  };

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "COCINA", "CAJERO"]}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <Package className="w-6 h-6 text-orange-600" />
              Inventario, Recetas Estándar y Compras (RF-09 a RF-13)
            </h1>
            <p className="text-xs text-stone-500">
              Regla UML estricta: cada comanda ejecuta descuento automático («include») y dispara alerta solo si stock_actual &le; stock_minimo («extend»).
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-xl bg-stone-100 p-1 gap-1">
            {(
              [
                ["STOCK", `Stock en vivo (${alertas.length} alertas)`],
                ["RECETAS", `Recetas y Margen (${productos.length})`],
                ["COMPRAS", `Órdenes de Compra (${ordenesCompra.length})`],
                ["KARDEX", "Kardex Movimientos"],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  tab === key ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Banner de alertas activas «extend» */}
        {alertas.length > 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-950">
                <p className="font-extrabold">
                  Alerta automática de reposición («extend»): {alertas.length} insumo(s) en stock mínimo
                </p>
                <p className="mt-0.5">
                  {alertas
                    .map((a) => `${a.nombre} (${a.stockActual} / mín. ${a.stockMinimo} ${a.unidad})`)
                    .join(" · ")}
                </p>
              </div>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setTab("COMPRAS");
                  setCompraItems(
                    alertas.map((a) => ({
                      insumoId: a.id,
                      cantidad: Math.max(10, a.stockMinimo * 2),
                      precioUnitPen: a.costoUnitarioPen,
                    }))
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                Generar Orden de Compra
              </button>
            )}
          </div>
        )}

        {tab === "STOCK" && (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Insumo</th>
                    <th className="px-4 py-3">Stock Actual</th>
                    <th className="px-4 py-3">Stock Mínimo</th>
                    <th className="px-4 py-3">Costo Unit.</th>
                    <th className="px-4 py-3">Estado</th>
                    {canManage && <th className="px-4 py-3 text-right">Conteo Físico / Merma</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {insumos.map((ins) => {
                    const bajo = ins.stockActual <= ins.stockMinimo;
                    return (
                      <tr key={ins.id} className={bajo ? "bg-rose-50/60" : ""}>
                        <td className="px-4 py-3 font-bold text-stone-900">
                          {ins.nombre}
                          <span className="text-xs font-normal text-stone-500 ml-1">
                            ({ins.unidad})
                          </span>
                        </td>
                        <td className="px-4 py-3 font-extrabold">{ins.stockActual}</td>
                        <td className="px-4 py-3 text-stone-600">{ins.stockMinimo}</td>
                        <td className="px-4 py-3 font-semibold">
                          {formatPen(ins.costoUnitarioPen)}
                        </td>
                        <td className="px-4 py-3">
                          {bajo ? (
                            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold">
                              REPONER (stock &le; mín)
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              OK
                            </span>
                          )}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleAjuste(ins.id, ins.nombre, ins.stockActual)
                              }
                              className="px-3 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-xs font-bold text-stone-700"
                            >
                              Registrar conteo
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "RECETAS" && (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Producto / Plato</th>
                    <th className="px-4 py-3">Receta Estándar (Insumos)</th>
                    <th className="px-4 py-3">Costo Teórico</th>
                    <th className="px-4 py-3">Precio Venta</th>
                    <th className="px-4 py-3">Margen Proyectado</th>
                    {canManage && <th className="px-4 py-3 text-right">Precio</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {productos.map((prod) => {
                    const recs = recetas.filter((r) => r.productoId === prod.id);
                    const costo = roundPen(
                      recs.reduce((acc, r) => {
                        const ins = insumos.find((i) => i.id === r.insumoId);
                        return acc + (ins ? ins.costoUnitarioPen * r.cantidadPorcion : 0);
                      }, 0)
                    );
                    const margen = roundPen(prod.precioPen - costo);
                    const pct = prod.precioPen > 0 ? roundPen((margen / prod.precioPen) * 100) : 0;

                    return (
                      <tr key={prod.id}>
                        <td className="px-4 py-3 font-bold text-stone-900">
                          {prod.nombre}
                          <p className="text-[11px] font-normal text-stone-500">
                            {prod.estacionCodigo}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-600">
                          {recs.map((r) => {
                            const ins = insumos.find((i) => i.id === r.insumoId);
                            return (
                              <span
                                key={r.id}
                                className="inline-block mr-1.5 mb-1 px-2 py-0.5 rounded bg-stone-100 text-stone-700"
                              >
                                {r.cantidadPorcion}x {ins?.nombre ?? r.insumoId}
                              </span>
                            );
                          })}
                        </td>
                        <td className="px-4 py-3 font-semibold text-stone-700">
                          {formatPen(costo)}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-stone-900">
                          {formatPen(prod.precioPen)}
                        </td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {formatPen(margen)} ({pct}%)
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                handleCambioPrecio(prod.id, prod.nombre, prod.precioPen)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-xs font-bold"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Editar
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "COMPRAS" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {canManage && (
              <form
                onSubmit={handleSubmitCompra}
                className="lg:col-span-6 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
              >
                <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-orange-600" />
                  Registrar Orden de Compra (OrdenCompra &rarr; DetalleCompra)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Proveedor (ej. Avícola San Fernando)"
                    value={proveedor}
                    onChange={(e) => setProveedor(e.target.value)}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Factura / Guía ref. (ej. F001-4589)"
                    value={documentoRef}
                    onChange={(e) => setDocumentoRef(e.target.value)}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-stone-600">
                      Detalle de Insumos
                    </span>
                    <button
                      type="button"
                      onClick={addCompraRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 text-white text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar línea
                    </button>
                  </div>

                  {compraItems.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-stone-50 p-2 rounded-xl border border-stone-200"
                    >
                      <select
                        value={row.insumoId}
                        onChange={(e) => {
                          const ins = insumos.find((i) => i.id === e.target.value);
                          setCompraItems((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    insumoId: e.target.value,
                                    precioUnitPen: ins?.costoUnitarioPen ?? r.precioUnitPen,
                                  }
                                : r
                            )
                          );
                        }}
                        className="col-span-6 rounded-lg border border-stone-300 px-2 py-1.5 text-xs bg-white"
                      >
                        {insumos.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.nombre} ({i.unidad})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.5"
                        min={0.5}
                        value={row.cantidad}
                        onChange={(e) =>
                          setCompraItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, cantidad: Number(e.target.value) } : r
                            )
                          )
                        }
                        className="col-span-2 rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
                        placeholder="Cant."
                      />
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={row.precioUnitPen}
                        onChange={(e) =>
                          setCompraItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, precioUnitPen: Number(e.target.value) } : r
                            )
                          )
                        }
                        className="col-span-3 rounded-lg border border-stone-300 px-2 py-1.5 text-xs"
                        placeholder="S/ Unit"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCompraItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 text-rose-600 flex justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <input
                  placeholder="Observaciones de recepción (opcional)"
                  value={notasCompra}
                  onChange={(e) => setNotasCompra(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />

                <button
                  type="submit"
                  disabled={compraItems.length === 0}
                  className="w-full touch-target py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-extrabold text-sm"
                >
                  Ingresar Compra al Stock ·{" "}
                  {formatPen(
                    compraItems.reduce((acc, r) => acc + r.cantidad * r.precioUnitPen, 0)
                  )}
                </button>
              </form>
            )}

            <div className={`${canManage ? "lg:col-span-6" : "lg:col-span-12"} bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3`}>
              <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-orange-600" />
                Historial de Órdenes de Compra ({ordenesCompra.length})
              </h2>
              {ordenesCompra.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Aún no se han registrado órdenes de compra en esta sesión.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {ordenesCompra.map((oc) => (
                    <div
                      key={oc.id}
                      className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs space-y-1.5"
                    >
                      <div className="flex justify-between font-bold text-stone-900">
                        <span>
                          {oc.proveedor} ({oc.documentoRef})
                        </span>
                        <span className="text-emerald-700">
                          {formatPen(oc.costoTotalPen)}
                        </span>
                      </div>
                      <p className="text-stone-500">
                        {new Date(oc.fecha).toLocaleString()} · Registrado por {oc.usuarioNombre}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {oc.detalles.map((d) => (
                          <span
                            key={d.id}
                            className="px-2 py-0.5 rounded bg-white border border-stone-200"
                          >
                            +{d.cantidad} {d.insumoNombre} ({formatPen(d.precioUnitPen)})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "KARDEX" && (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Insumo</th>
                    <th className="px-4 py-3">Cantidad</th>
                    <th className="px-4 py-3">Stock Ant &rarr; Post</th>
                    <th className="px-4 py-3">Motivo / Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {movimientos.slice(0, 60).map((m) => {
                    const ins = insumos.find((i) => i.id === m.insumoId);
                    return (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5 text-stone-500">
                          {new Date(m.createdAt).toLocaleTimeString()}
                        </td>
                        <td className="px-4 py-2.5 font-bold">{m.tipo}</td>
                        <td className="px-4 py-2.5 font-semibold text-stone-900">
                          {ins?.nombre ?? m.insumoId}
                        </td>
                        <td className="px-4 py-2.5 font-bold">{m.cantidad}</td>
                        <td className="px-4 py-2.5">
                          {m.stockAnterior} &rarr; <strong>{m.stockPosterior}</strong>
                        </td>
                        <td className="px-4 py-2.5 text-stone-600">{m.motivo}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
