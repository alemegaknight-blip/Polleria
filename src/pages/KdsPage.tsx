import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChefHat, Clock, Flame, UtensilsCrossed } from "lucide-react";
import { Layout } from "@/components/Layout";
import { useApp } from "@/context/AppContext";
import {
  CANALES_META,
  ESTACIONES_META,
  type EstacionCodigo,
  type EstadoKds,
} from "@/lib/types";

export function KdsPage() {
  const { db, activeEmpresa, activeSucursal, actions } = useApp();
  const [estacionFiltro, setEstacionFiltro] = useState<"ALL" | EstacionCodigo>("ALL");
  const [origenFiltro, setOrigenFiltro] = useState<"ALL" | "SALON" | "DELIVERY">("ALL");
  const [mostrarListos, setMostrarListos] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const tickets = useMemo(() => {
    return db.comandas
      .filter((c) => {
        if (c.empresaId !== empresaId || c.sucursalId !== sucursalId) return false;
        if (c.estado === "ANULADA") return false;
        if (origenFiltro === "SALON" && c.canal !== "SALON") return false;
        if (origenFiltro === "DELIVERY" && c.canal === "SALON") return false;
        return true;
      })
      .map((comanda) => {
        const items = comanda.detalles.filter((d) => {
          if (d.estadoCocina === "ANULADO") return false;
          if (!mostrarListos && d.estadoCocina === "LISTO") return false;
          if (estacionFiltro !== "ALL" && d.estacionCodigo !== estacionFiltro) {
            return false;
          }
          return true;
        });
        const mesa = comanda.mesaId
          ? db.mesas.find((m) => m.id === comanda.mesaId) ?? null
          : null;
        const entrega = db.entregasDelivery.find((e) => e.comandaId === comanda.id) ?? null;
        return { comanda, items, mesa, entrega };
      })
      .filter((t) => t.items.length > 0)
      .sort(
        (a, b) =>
          new Date(a.comanda.fechaHora).getTime() - new Date(b.comanda.fechaHora).getTime()
      );
  }, [db.comandas, db.entregasDelivery, db.mesas, empresaId, estacionFiltro, mostrarListos, origenFiltro, sucursalId]);

  const estaciones: Array<{ key: "ALL" | EstacionCodigo; label: string }> = [
    { key: "ALL", label: "Todas (4 estaciones)" },
    { key: "BRASA_PARRILLA", label: "Brasa / Parrilla" },
    { key: "PASTAS_CRIOLLOS", label: "Pastas / Criollos" },
    { key: "PIZZERIA", label: "Pizzería" },
    { key: "BAR_BEBIDAS", label: "Bar / Bebidas" },
  ];

  const nextEstado = (curr: EstadoKds): Exclude<EstadoKds, "ANULADO"> =>
    curr === "PENDIENTE" ? "EN_PREPARACION" : "LISTO";

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "COCINA", "MOZO"]}>
      <div className="bg-stone-950 text-stone-100 rounded-2xl p-4 sm:p-5 space-y-5 min-h-[78vh]">
        {/* Cabecera KDS */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2 text-white">
              <ChefHat className="w-6 h-6 text-orange-400" />
              KDS Cocina en Tiempo Real — {activeSucursal?.nombre}
            </h1>
            <p className="text-xs text-stone-400">
              Cola ordenada por tiempo de espera · Diferencia Salón (2 pisos) vs. Delivery (Web / Teléfono / Rappi / DiDi Food)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-stone-900 rounded-xl p-1 border border-stone-800">
              {(["ALL", "SALON", "DELIVERY"] as const).map((op) => (
                <button
                  type="button"
                  key={op}
                  onClick={() => setOrigenFiltro(op)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    origenFiltro === op
                      ? "bg-orange-600 text-white"
                      : "text-stone-400 hover:text-white"
                  }`}
                >
                  {op === "ALL" ? "Todos" : op === "SALON" ? "Salón" : "Delivery"}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-300 bg-stone-900 px-3 py-2 rounded-xl border border-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={mostrarListos}
                onChange={(e) => setMostrarListos(e.target.checked)}
                className="accent-orange-500"
              />
              Ver ítems listos
            </label>
          </div>
        </div>

        {/* Pestañas de 4 estaciones */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {estaciones.map((est) => {
            const active = estacionFiltro === est.key;
            return (
              <button
                type="button"
                key={est.key}
                onClick={() => setEstacionFiltro(est.key)}
                className={`touch-target px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  active
                    ? "bg-orange-600 text-white shadow-lg shadow-orange-950/60"
                    : "bg-stone-900 text-stone-300 border border-stone-800 hover:border-stone-600"
                }`}
              >
                {est.label}
              </button>
            );
          })}
        </div>

        {/* Tarjetas de Comandas KDS */}
        {tickets.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <UtensilsCrossed className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-lg font-bold text-white">Sin comandas pendientes en esta estación</p>
            <p className="text-xs text-stone-400">
              Crea un pedido en Salón o Delivery y aparecerá aquí al instante.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tickets.map(({ comanda, items, mesa, entrega }) => {
              const elapsedMin = Math.max(
                0,
                Math.floor((nowMs - new Date(comanda.fechaHora).getTime()) / 60000)
              );
              const urgencyBorder =
                elapsedMin >= 20
                  ? "border-rose-500"
                  : elapsedMin >= 10
                  ? "border-amber-500"
                  : "border-stone-700";

              const canalMeta = CANALES_META[comanda.canal];

              return (
                <div
                  key={comanda.id}
                  className={`bg-stone-900 rounded-2xl border-2 ${urgencyBorder} overflow-hidden flex flex-col`}
                >
                  <div className="p-3.5 bg-stone-950/80 border-b border-stone-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-base text-white">
                          {comanda.codigo}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${canalMeta.badgeClass}`}
                        >
                          {comanda.canal === "SALON" && mesa
                            ? `SALÓN · P${mesa.piso} ${mesa.codigo}`
                            : `DELIVERY · ${canalMeta.label}`}
                        </span>
                      </div>
                      {entrega && (
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {entrega.clienteNombre} · Ref: {entrega.referenciaExterna}
                        </p>
                      )}
                    </div>

                    <div
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                        elapsedMin >= 20
                          ? "bg-rose-600 text-white"
                          : elapsedMin >= 10
                          ? "bg-amber-500 text-stone-950"
                          : "bg-stone-800 text-stone-200"
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {elapsedMin} min
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2.5 flex-1">
                    {items.map((item) => {
                      const est = ESTACIONES_META[item.estacionCodigo];
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span
                                className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border mb-1 ${est.darkClass}`}
                              >
                                {est.label}
                              </span>
                              <p className="text-sm font-extrabold text-white">
                                {item.cantidad}x {item.nombreProducto}
                              </p>
                              {item.modificadores.length > 0 && (
                                <p className="text-xs text-amber-300 mt-0.5">
                                  {item.modificadores.map((m) => m.opcion).join(" · ")}
                                </p>
                              )}
                              {item.notas && (
                                <p className="text-xs text-rose-300 italic mt-0.5">
                                  Nota: {item.notas}
                                </p>
                              )}
                            </div>
                          </div>

                          {item.estadoCocina === "LISTO" ? (
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              LISTO PARA DESPACHO
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                actions.cambiarEstadoKds(
                                  comanda.id,
                                  item.id,
                                  nextEstado(item.estadoCocina)
                                )
                              }
                              className={`w-full touch-target py-2.5 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors ${
                                item.estadoCocina === "PENDIENTE"
                                  ? "bg-amber-500 hover:bg-amber-400 text-stone-950"
                                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
                              }`}
                            >
                              {item.estadoCocina === "PENDIENTE" ? (
                                <>
                                  <Flame className="w-4 h-4" />
                                  Iniciar preparación
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-4 h-4" />
                                  Marcar LISTO y notificar
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
