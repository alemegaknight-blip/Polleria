import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ChefHat,
  CreditCard,
  Plus,
  Send,
  Split,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { ProductConfigModal } from "@/components/ProductConfigModal";
import { useApp } from "@/context/AppContext";
import {
  ESTACIONES_META,
  formatPen,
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

export function SalonPage() {
  const { db, currentUser, activeEmpresa, activeSucursal, actions, notify } = useApp();
  const navigate = useNavigate();

  const [pisoFiltro, setPisoFiltro] = useState<"ALL" | 1 | 2>(1);
  const [selectedMesaId, setSelectedMesaId] = useState<string | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string>("ALL");
  const [configProduct, setConfigProduct] = useState<Producto | null>(null);
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [orderNotas, setOrderNotas] = useState("");
  const [showSplit, setShowSplit] = useState(false);
  const [splitMap, setSplitMap] = useState<Record<string, number>>({});

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const mesas = useMemo(
    () =>
      db.mesas
        .filter((m) => m.empresaId === empresaId && m.sucursalId === sucursalId)
        .sort((a, b) => a.numero - b.numero),
    [db.mesas, empresaId, sucursalId]
  );

  const hasPiso2 = mesas.some((m) => m.piso === 2);

  const mesasVisibles = useMemo(() => {
    if (pisoFiltro === "ALL" || !hasPiso2) return mesas;
    return mesas.filter((m) => m.piso === pisoFiltro);
  }, [hasPiso2, mesas, pisoFiltro]);

  const categorias = useMemo(
    () =>
      db.categorias
        .filter((c) => c.empresaId === empresaId && c.sucursalId === sucursalId)
        .sort((a, b) => a.orden - b.orden),
    [db.categorias, empresaId, sucursalId]
  );

  const productos = useMemo(
    () =>
      db.productos.filter(
        (p) =>
          p.empresaId === empresaId &&
          p.sucursalId === sucursalId &&
          p.disponible &&
          (selectedCatId === "ALL" || p.categoriaId === selectedCatId)
      ),
    [db.productos, empresaId, selectedCatId, sucursalId]
  );

  const selectedMesa = mesas.find((m) => m.id === selectedMesaId) ?? mesas[0] ?? null;

  const comandaActiva = useMemo(() => {
    if (!selectedMesa?.comandaActivaId) return null;
    return db.comandas.find((c) => c.id === selectedMesa.comandaActivaId) ?? null;
  }, [db.comandas, selectedMesa]);

  const handleTapProduct = (producto: Producto) => {
    const necesitaModal =
      Boolean(producto.comboConfig) ||
      producto.modificadores.some((m) => m.obligatorio) ||
      producto.modificadores.length > 0;

    if (necesitaModal) {
      setConfigProduct(producto);
      return;
    }

    // 1 toque directo (<= 3 toques por pedido, RNF-06)
    setDraft((prev) => {
      const idx = prev.findIndex(
        (i) => i.producto.id === producto.id && i.modificadores.length === 0 && !i.notas
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], cantidad: next[idx].cantidad + 1 };
        return next;
      }
      return [
        ...prev,
        {
          tempId: `${Date.now()}-${Math.random()}`,
          producto,
          cantidad: 1,
          modificadores: [],
          notas: "",
          precioUnitPen: producto.precioPen,
        },
      ];
    });
  };

  const handleSendToKitchen = () => {
    if (!selectedMesa || draft.length === 0) return;
    try {
      const payloadItems = draft.map((d) => ({
        productoId: d.producto.id,
        cantidad: d.cantidad,
        modificadores: d.modificadores,
        notas: d.notas,
      }));
      if (comandaActiva) {
        actions.agregarItemsComanda(comandaActiva.id, payloadItems);
      } else {
        actions.crearComanda({
          canal: "SALON",
          mesaId: selectedMesa.id,
          notas: orderNotas,
          items: payloadItems,
        });
      }
      setDraft([]);
      setOrderNotas("");
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo enviar comanda", "error");
    }
  };

  const openSplitModal = () => {
    if (!comandaActiva) return;
    const init: Record<string, number> = {};
    for (const d of comandaActiva.detalles) {
      if (d.estadoCocina !== "ANULADO") init[d.id] = d.subcuenta;
    }
    setSplitMap(init);
    setShowSplit(true);
  };

  const saveSplit = () => {
    if (!comandaActiva) return;
    actions.dividirCuenta(
      comandaActiva.id,
      Object.entries(splitMap).map(([detalleId, subcuenta]) => ({
        detalleId,
        subcuenta,
      }))
    );
    setShowSplit(false);
  };

  const handleAnular = (detalleId?: string) => {
    if (!comandaActiva) return;
    const motivo = window.prompt(
      "Motivo obligatorio de anulación (quedará registrado en AuditLog inmutable):"
    );
    if (!motivo) return;
    try {
      actions.anularComandaOItem(comandaActiva.id, motivo, detalleId);
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo anular", "error");
    }
  };

  const draftTotal = draft.reduce((acc, i) => acc + i.precioUnitPen * i.cantidad, 0);
  const libres = mesas.filter((m) => m.estado === "LIBRE").length;
  const ocupadas = mesas.filter((m) => m.estado === "OCUPADA").length;
  const porCobrar = mesas.filter((m) => m.estado === "POR_COBRAR").length;

  const canAnular =
    currentUser &&
    ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO"].includes(currentUser.rol);

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO", "MOZO"]}>
      <div className="space-y-4">
        {/* Cabecera + Filtros de Piso */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900">
              Mapa de Salón — {activeSucursal?.nombre}
            </h1>
            <p className="text-xs text-stone-500">
              {mesas.length} mesas · Toma de pedidos táctil (&le; 3 toques) con ruteo automático a 4 estaciones KDS
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setPisoFiltro(1)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  pisoFiltro === 1 ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                }`}
              >
                Piso 1 ({mesas.filter((m) => m.piso === 1).length})
              </button>
              {hasPiso2 && (
                <button
                  type="button"
                  onClick={() => setPisoFiltro(2)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    pisoFiltro === 2 ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                  }`}
                >
                  Piso 2 ({mesas.filter((m) => m.piso === 2).length})
                </button>
              )}
              {hasPiso2 && (
                <button
                  type="button"
                  onClick={() => setPisoFiltro("ALL")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    pisoFiltro === "ALL" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"
                  }`}
                >
                  Todos ({mesas.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                Libres: {libres}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                Ocupadas: {ocupadas}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
                Por cobrar: {porCobrar}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Columna izquierda: Mapa visual de mesas */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-stone-700 uppercase tracking-wider">
              Selecciona una mesa ({mesasVisibles.length})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-2 gap-2.5">
              {mesasVisibles.map((mesa) => {
                const cmd = mesa.comandaActivaId
                  ? db.comandas.find((c) => c.id === mesa.comandaActivaId)
                  : null;
                const listosCount = cmd
                  ? cmd.detalles.filter((d) => d.estadoCocina === "LISTO").length
                  : 0;
                const activosCount = cmd
                  ? cmd.detalles.filter((d) => d.estadoCocina !== "ANULADO").length
                  : 0;
                const isSelected = selectedMesa?.id === mesa.id;

                const tone =
                  mesa.estado === "LIBRE"
                    ? "bg-emerald-50 border-emerald-200 hover:border-emerald-400"
                    : mesa.estado === "OCUPADA"
                    ? "bg-amber-50 border-amber-300 hover:border-amber-500"
                    : "bg-rose-50 border-rose-300 hover:border-rose-500";

                return (
                  <button
                    type="button"
                    key={mesa.id}
                    onClick={() => {
                      setSelectedMesaId(mesa.id);
                      setDraft([]);
                    }}
                    className={`touch-target p-3 rounded-xl border-2 text-left transition-all ${tone} ${
                      isSelected ? "ring-2 ring-orange-600 border-orange-600 shadow-md" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-base text-stone-900">
                        {mesa.codigo}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 text-stone-700">
                        Piso {mesa.piso}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-stone-600 mt-1">
                      <Users className="w-3 h-3" /> {mesa.capacidad} pers.
                    </div>
                    {cmd ? (
                      <div className="mt-2 pt-2 border-t border-black/10 space-y-0.5">
                        <p className="text-xs font-extrabold text-stone-900">
                          {formatPen(cmd.saldoPendientePen)}
                        </p>
                        <p className="text-[11px] font-semibold text-stone-600 flex items-center gap-1">
                          <ChefHat className="w-3 h-3" /> {listosCount}/{activosCount} listos
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] font-bold text-emerald-700">
                        Disponible
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Columna derecha: Toma de pedidos táctil + Comanda activa */}
          <div className="xl:col-span-7 space-y-4">
            {selectedMesa && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-extrabold text-stone-900">
                        Mesa {selectedMesa.codigo} · Piso {selectedMesa.piso}
                      </h2>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                        {selectedMesa.estado}
                      </span>
                    </div>
                    {comandaActiva && (
                      <p className="text-xs text-stone-500 mt-0.5">
                        Comanda activa: <strong>{comandaActiva.codigo}</strong> · Total{" "}
                        <strong>{formatPen(comandaActiva.totalPen)}</strong> · Saldo{" "}
                        <strong className="text-orange-700">
                          {formatPen(comandaActiva.saldoPendientePen)}
                        </strong>
                      </p>
                    )}
                  </div>

                  {comandaActiva && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={openSplitModal}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800"
                      >
                        <Split className="w-3.5 h-3.5" />
                        Dividir cuenta
                      </button>
                      {canAnular && (
                        <>
                          <button
                            type="button"
                            onClick={() => navigate("/caja")}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Ir a cobrar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAnular()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Anular comanda
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Comanda ya enviada a cocina */}
                {comandaActiva && (
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2">
                    <p className="text-xs font-bold uppercase text-stone-500">
                      Ítems en cocina / servidos ({comandaActiva.codigo})
                    </p>
                    <div className="divide-y divide-stone-200 max-h-48 overflow-y-auto">
                      {comandaActiva.detalles.map((det) => {
                        const est = ESTACIONES_META[det.estacionCodigo];
                        return (
                          <div
                            key={det.id}
                            className={`py-2 flex items-center justify-between gap-2 text-xs ${
                              det.estadoCocina === "ANULADO" ? "opacity-45 line-through" : ""
                            }`}
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-stone-900">
                                  {det.cantidad}x {det.nombreProducto}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${est.badgeClass}`}
                                >
                                  {est.short}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-bold">
                                  Cta #{det.subcuenta}
                                </span>
                                {det.pagado && (
                                  <span className="text-[10px] font-bold text-emerald-700">
                                    PAGADO
                                  </span>
                                )}
                              </div>
                              {det.modificadores.length > 0 && (
                                <p className="text-[11px] text-stone-500">
                                  {det.modificadores.map((m) => m.opcion).join(" · ")}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  det.estadoCocina === "LISTO"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : det.estadoCocina === "EN_PREPARACION"
                                    ? "bg-amber-100 text-amber-800"
                                    : det.estadoCocina === "ANULADO"
                                    ? "bg-stone-200 text-stone-600"
                                    : "bg-sky-100 text-sky-800"
                                }`}
                              >
                                {det.estadoCocina}
                              </span>
                              <span className="font-bold text-stone-800">
                                {formatPen(det.subtotalPen)}
                              </span>
                              {canAnular && det.estadoCocina !== "ANULADO" && !det.pagado && (
                                <button
                                  type="button"
                                  title="Anular ítem"
                                  onClick={() => handleAnular(det.id)}
                                  className="text-rose-600 hover:text-rose-800"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Categorías (Toque 1) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCatId("ALL")}
                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                      selectedCatId === "ALL"
                        ? "bg-stone-900 text-white"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    Toda la carta
                  </button>
                  {categorias.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setSelectedCatId(c.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                        selectedCatId === c.id
                          ? "bg-orange-600 text-white"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      {c.nombre}
                    </button>
                  ))}
                </div>

                {/* Grilla táctil de productos (Toque 2) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                  {productos.map((prod) => {
                    const est = ESTACIONES_META[prod.estacionCodigo];
                    return (
                      <button
                        type="button"
                        key={prod.id}
                        onClick={() => handleTapProduct(prod)}
                        className="touch-target p-2.5 rounded-xl border border-stone-200 hover:border-orange-500 hover:bg-orange-50/40 text-left flex flex-col justify-between transition-all"
                      >
                        <div>
                          <span
                            className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border mb-1 ${est.badgeClass}`}
                          >
                            {est.short} {prod.esCombo ? "· COMBO" : ""}
                          </span>
                          <p className="text-xs font-bold text-stone-900 leading-snug line-clamp-2">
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
                    );
                  })}
                </div>

                {/* Borrador de comanda (Toque 3: Enviar) */}
                {draft.length > 0 && (
                  <div className="rounded-xl bg-orange-50 border border-orange-200 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold uppercase text-orange-900">
                        Por enviar a cocina ({draft.length} línea/s)
                      </p>
                      <button
                        type="button"
                        onClick={() => setDraft([])}
                        className="text-xs text-rose-700 font-semibold hover:underline"
                      >
                        Limpiar
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {draft.map((item) => (
                        <div
                          key={item.tempId}
                          className="flex items-center justify-between text-xs bg-white rounded-lg px-2.5 py-2 border border-orange-100"
                        >
                          <div>
                            <span className="font-bold">
                              {item.cantidad}x {item.producto.nombre}
                            </span>
                            {item.modificadores.length > 0 && (
                              <span className="text-stone-500 ml-1">
                                ({item.modificadores.map((m) => m.opcion).join(", ")})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">
                              {formatPen(item.precioUnitPen * item.cantidad)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev.filter((d) => d.tempId !== item.tempId)
                                )
                              }
                              className="text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {!comandaActiva && (
                      <input
                        type="text"
                        value={orderNotas}
                        onChange={(e) => setOrderNotas(e.target.value)}
                        placeholder="Observación general de la mesa (opcional)..."
                        className="w-full rounded-xl bg-white border border-orange-200 px-3 py-2 text-xs"
                      />
                    )}

                    <button
                      type="button"
                      onClick={handleSendToKitchen}
                      className="w-full touch-target py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Send className="w-4 h-4" />
                      {comandaActiva ? "Agregar ítems a cocina" : "Confirmar y enviar a cocina"} ·{" "}
                      {formatPen(draftTotal)}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de modificadores / combo */}
      {configProduct && (
        <ProductConfigModal
          producto={configProduct}
          onClose={() => setConfigProduct(null)}
          onConfirm={(payload) => {
            setDraft((prev) => [
              ...prev,
              {
                tempId: `${Date.now()}-${Math.random()}`,
                ...payload,
              },
            ]);
            setConfigProduct(null);
          }}
        />
      )}

      {/* Modal de División de Cuenta */}
      {showSplit && comandaActiva && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Split className="w-5 h-5 text-orange-600" />
              Dividir cuenta · {comandaActiva.codigo}
            </h3>
            <p className="text-xs text-stone-500">
              Asigna cada ítem a una subcuenta para emitir boletas o facturas separadas en Caja.
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {comandaActiva.detalles
                .filter((d) => d.estadoCocina !== "ANULADO" && !d.pagado)
                .map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    <div>
                      <p className="font-bold text-stone-900">
                        {d.cantidad}x {d.nombreProducto}
                      </p>
                      <p className="text-stone-500">{formatPen(d.subtotalPen)}</p>
                    </div>
                    <select
                      value={splitMap[d.id] ?? d.subcuenta}
                      onChange={(e) =>
                        setSplitMap((prev) => ({
                          ...prev,
                          [d.id]: Number(e.target.value),
                        }))
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Subcuenta #{n}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSplit(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveSplit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700"
              >
                <CheckCircle2 className="w-4 h-4" />
                Guardar división
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
