import React, { useMemo, useState } from "react";
import {
  Bike,
  CheckCircle2,
  MapPin,
  PhoneCall,
  Plus,
  Send,
  Trash2,
  Truck,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { ProductConfigModal } from "@/components/ProductConfigModal";
import { useApp } from "@/context/AppContext";
import {
  CANALES_META,
  formatPen,
  type CanalPedido,
  type EstadoEntrega,
  type ModificadorSeleccionado,
  type Producto,
} from "@/lib/types";

interface DraftItem {
  tempId: string;
  producto: Producto;
  cantidad: number;
  modificadores: ModificadorSeleccionado[];
  notas: string;
  precioUnitPen: number;
}

export function DeliveryPage() {
  const { db, currentUser, activeEmpresa, activeSucursal, actions, notify } = useApp();
  const [tab, setTab] = useState<"DESPACHO" | "REGISTRO">("DESPACHO");
  const [canal, setCanal] = useState<Exclude<CanalPedido, "SALON">>("TELEFONO");
  const [clienteNombre, setClienteNombre] = useState("");
  const [clienteTelefono, setClienteTelefono] = useState("");
  const [clienteDireccion, setClienteDireccion] = useState("");
  const [referenciaExterna, setReferenciaExterna] = useState("");
  const [notas, setNotas] = useState("");
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [configProduct, setConfigProduct] = useState<Producto | null>(null);

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const entregas = useMemo(() => {
    return db.entregasDelivery
      .filter((e) => e.empresaId === empresaId && e.sucursalId === sucursalId)
      .map((entrega) => ({
        entrega,
        comanda: db.comandas.find((c) => c.id === entrega.comandaId) ?? null,
      }))
      .filter((x) => x.comanda && x.comanda.estado !== "ANULADA");
  }, [db.comandas, db.entregasDelivery, empresaId, sucursalId]);

  const productos = useMemo(
    () =>
      db.productos.filter(
        (p) => p.empresaId === empresaId && p.sucursalId === sucursalId && p.disponible
      ),
    [db.productos, empresaId, sucursalId]
  );

  const isRepartidorOnly = currentUser?.rol === "REPARTIDOR";

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.length) {
      notify("Faltan productos", "Agrega al menos un plato o combo al pedido.", "warning");
      return;
    }
    try {
      actions.crearComanda({
        canal,
        clienteNombre,
        clienteTelefono,
        clienteDireccion,
        referenciaExterna: referenciaExterna || `${canal}-${Date.now().toString().slice(-4)}`,
        notas,
        items: draft.map((d) => ({
          productoId: d.producto.id,
          cantidad: d.cantidad,
          modificadores: d.modificadores,
          notas: d.notas,
        })),
      });
      setClienteNombre("");
      setClienteTelefono("");
      setClienteDireccion("");
      setReferenciaExterna("");
      setNotas("");
      setDraft([]);
      setTab("DESPACHO");
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo registrar", "error");
    }
  };

  const nextEntregaAction = (
    estado: EstadoEntrega
  ): { next: EstadoEntrega; label: string; tone: string } | null => {
    if (estado === "PENDIENTE" || estado === "EN_PREPARACION" || estado === "LISTO_DESPACHO") {
      return {
        next: "EN_CAMINO",
        label: "Tomar pedido y salir en camino",
        tone: "bg-indigo-600 hover:bg-indigo-700 text-white",
      };
    }
    if (estado === "EN_CAMINO") {
      return {
        next: "ENTREGADO",
        label: "Confirmar entrega al cliente (RF-08)",
        tone: "bg-emerald-600 hover:bg-emerald-700 text-white",
      };
    }
    return null;
  };

  const draftTotal = draft.reduce((acc, d) => acc + d.precioUnitPen * d.cantidad, 0);

  return (
    <Layout
      allowedRoles={[
        "SUPER_ADMIN",
        "DUENO",
        "ADMIN",
        "CAJERO",
        "MOZO",
        "REPARTIDOR",
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <Truck className="w-6 h-6 text-orange-600" />
              Delivery Unificado &amp; Panel Repartidores (RF-05 a RF-08)
            </h1>
            <p className="text-xs text-stone-500">
              Centraliza llamadas ({activeSucursal?.telefonos}), Web, Rappi y DiDi Food en una sola cola KDS y de despacho.
            </p>
          </div>

          {!isRepartidorOnly && (
            <div className="inline-flex rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setTab("DESPACHO")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                  tab === "DESPACHO"
                    ? "bg-white text-stone-900 shadow-sm"
                    : "text-stone-600"
                }`}
              >
                Cola de Entregas ({entregas.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("REGISTRO")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  tab === "REGISTRO"
                    ? "bg-orange-600 text-white shadow-sm"
                    : "text-stone-600"
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Registrar Teléfono / Rappi / DiDi
              </button>
            </div>
          )}
        </div>

        {tab === "DESPACHO" || isRepartidorOnly ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {entregas.length === 0 ? (
              <div className="col-span-full bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
                No hay pedidos delivery activos en esta sucursal.
              </div>
            ) : (
              entregas.map(({ entrega, comanda }) => {
                if (!comanda) return null;
                const canalMeta = CANALES_META[entrega.plataforma];
                const action = nextEntregaAction(entrega.estadoEntrega);
                return (
                  <div
                    key={entrega.id}
                    className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-base text-stone-900">
                            {comanda.codigo}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${canalMeta.badgeClass}`}
                          >
                            {canalMeta.label}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            entrega.estadoEntrega === "ENTREGADO"
                              ? "bg-emerald-100 text-emerald-800"
                              : entrega.estadoEntrega === "EN_CAMINO"
                              ? "bg-indigo-100 text-indigo-800"
                              : entrega.estadoEntrega === "LISTO_DESPACHO"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-stone-100 text-stone-700"
                          }`}
                        >
                          {entrega.estadoEntrega}
                        </span>
                      </div>

                      <div className="text-xs text-stone-700 space-y-1 bg-stone-50 p-3 rounded-xl border border-stone-100">
                        <p className="font-bold text-stone-900">
                          {entrega.clienteNombre} · {entrega.clienteTelefono || "Sin tel."}
                        </p>
                        <p className="flex items-start gap-1 text-stone-600">
                          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                          {entrega.direccion}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          Ref: <strong>{entrega.referenciaExterna}</strong>
                          {entrega.repartidorNombre && (
                            <> · Repartidor: <strong>{entrega.repartidorNombre}</strong></>
                          )}
                        </p>
                      </div>

                      <div className="space-y-1 text-xs">
                        {comanda.detalles
                          .filter((d) => d.estadoCocina !== "ANULADO")
                          .map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between text-stone-700"
                            >
                              <span>
                                {d.cantidad}x {d.nombreProducto}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-100">
                                {d.estadoCocina}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-100 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-stone-500">Total pedido:</span>
                        <span className="text-base font-black text-stone-900">
                          {formatPen(comanda.totalPen)}
                        </span>
                      </div>

                      {action ? (
                        <button
                          type="button"
                          onClick={() =>
                            actions.actualizarEntregaDelivery(entrega.id, action.next)
                          }
                          className={`w-full touch-target py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 ${action.tone}`}
                        >
                          <Bike className="w-4 h-4" />
                          {action.label}
                        </button>
                      ) : (
                        <div className="text-center py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Entrega confirmada
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSubmitOrder}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4"
          >
            <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-bold uppercase text-stone-700">
                1. Canal y Datos de Entrega
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {(["TELEFONO", "RAPPI", "DIDI_FOOD", "WEB"] as const).map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCanal(c)}
                    className={`touch-target py-2 px-3 rounded-xl border text-xs font-bold ${
                      canal === c
                        ? "bg-orange-600 text-white border-orange-600"
                        : "bg-stone-50 text-stone-700 border-stone-200"
                    }`}
                  >
                    {CANALES_META[c].label}
                  </button>
                ))}
              </div>
              <input
                required
                placeholder="Nombre del cliente"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Teléfono / Celular"
                  value={clienteTelefono}
                  onChange={(e) => setClienteTelefono(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  placeholder="Código app (ej. RAPPI-123)"
                  value={referenciaExterna}
                  onChange={(e) => setReferenciaExterna(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
              <input
                required
                placeholder="Dirección de entrega completa"
                value={clienteDireccion}
                onChange={(e) => setClienteDireccion(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />
              <input
                placeholder="Referencia / notas de despacho"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
              />

              {draft.length > 0 && (
                <div className="rounded-xl bg-orange-50 border border-orange-200 p-3 space-y-2">
                  <p className="text-xs font-extrabold text-orange-900">
                    Resumen del pedido ({draft.length} ítems)
                  </p>
                  {draft.map((d) => (
                    <div
                      key={d.tempId}
                      className="flex items-center justify-between text-xs bg-white p-2 rounded-lg"
                    >
                      <span>
                        <strong>{d.cantidad}x</strong> {d.producto.nombre}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">
                          {formatPen(d.precioUnitPen * d.cantidad)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => prev.filter((x) => x.tempId !== d.tempId))
                          }
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="submit"
                    className="w-full touch-target py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-sm flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Enviar pedido a cocina KDS · {formatPen(draftTotal)}
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-bold uppercase text-stone-700">
                2. Selecciona Platos o Combos Personalizables
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[540px] overflow-y-auto pr-1">
                {productos.map((prod) => (
                  <button
                    type="button"
                    key={prod.id}
                    onClick={() => setConfigProduct(prod)}
                    className="p-3 rounded-xl border border-stone-200 hover:border-orange-500 text-left flex flex-col justify-between"
                  >
                    <div>
                      {prod.esCombo && (
                        <span className="inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 mb-1">
                          COMBO ARMABLE
                        </span>
                      )}
                      <p className="text-xs font-bold text-stone-900 line-clamp-2">
                        {prod.nombre}
                      </p>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-extrabold text-orange-700">
                        {formatPen(prod.precioPen)}
                      </span>
                      <Plus className="w-4 h-4 text-stone-400" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>

      {configProduct && (
        <ProductConfigModal
          producto={configProduct}
          onClose={() => setConfigProduct(null)}
          onConfirm={(payload) => {
            setDraft((prev) => [
              ...prev,
              { tempId: `${Date.now()}-${Math.random()}`, ...payload },
            ]);
            setConfigProduct(null);
          }}
        />
      )}
    </Layout>
  );
}
