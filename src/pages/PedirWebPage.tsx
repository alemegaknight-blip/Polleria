import React, { useMemo, useState } from "react";
import { CheckCircle2, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { Layout } from "@/components/Layout";
import { ProductConfigModal } from "@/components/ProductConfigModal";
import { useApp } from "@/context/AppContext";
import { formatPen, type ModificadorSeleccionado, type Producto } from "@/lib/types";

interface CartItem {
  tempId: string;
  producto: Producto;
  cantidad: number;
  modificadores: ModificadorSeleccionado[];
  notas: string;
  precioUnitPen: number;
}

export function PedirWebPage() {
  const { db, currentUser, activeEmpresa, activeSucursal, actions, notify } = useApp();
  const [onlyCombos, setOnlyCombos] = useState(true);
  const [catFiltro, setCatFiltro] = useState("ALL");
  const [configProduct, setConfigProduct] = useState<Producto | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clienteNombre, setClienteNombre] = useState(currentUser?.nombre ?? "");
  const [clienteTelefono, setClienteTelefono] = useState("946 234 405");
  const [clienteDireccion, setClienteDireccion] = useState("");
  const [notas, setNotas] = useState("");
  const [lastCodigo, setLastCodigo] = useState<string | null>(null);

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const categorias = useMemo(
    () =>
      db.categorias
        .filter((c) => c.empresaId === empresaId && c.sucursalId === sucursalId)
        .sort((a, b) => a.orden - b.orden),
    [db.categorias, empresaId, sucursalId]
  );

  const productos = useMemo(
    () =>
      db.productos.filter((p) => {
        if (p.empresaId !== empresaId || p.sucursalId !== sucursalId || !p.disponible) {
          return false;
        }
        if (onlyCombos) return p.esCombo;
        if (catFiltro !== "ALL") return p.categoriaId === catFiltro;
        return true;
      }),
    [catFiltro, db.productos, empresaId, onlyCombos, sucursalId]
  );

  const total = cart.reduce((acc, c) => acc + c.precioUnitPen * c.cantidad, 0);

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    try {
      const cmd = actions.crearComanda({
        canal: "WEB",
        clienteNombre,
        clienteTelefono,
        clienteDireccion,
        notas,
        items: cart.map((c) => ({
          productoId: c.producto.id,
          cantidad: c.cantidad,
          modificadores: c.modificadores,
          notas: c.notas,
        })),
      });
      setLastCodigo(cmd.codigo);
      setCart([]);
      setNotas("");
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo confirmar", "error");
    }
  };

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO", "CLIENTE"]}>
      <div className="space-y-5">
        <div className="bg-gradient-to-r from-stone-900 to-orange-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-orange-300">
              <Sparkles className="w-3.5 h-3.5" /> Portal Delivery Propio &amp; Constructor de Combos (RF-05, RF-06)
            </span>
            <h1 className="text-2xl font-extrabold mt-1">
              {activeEmpresa?.nombreComercial}
            </h1>
            <p className="text-xs text-stone-300 mt-0.5">
              {activeSucursal?.direccion} · Tel: {activeSucursal?.telefonos} · {activeSucursal?.horario}
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-black/30 p-1">
            <button
              type="button"
              onClick={() => setOnlyCombos(true)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                onlyCombos ? "bg-orange-500 text-white" : "text-stone-300"
              }`}
            >
              Combos Personalizables
            </button>
            <button
              type="button"
              onClick={() => setOnlyCombos(false)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                !onlyCombos ? "bg-orange-500 text-white" : "text-stone-300"
              }`}
            >
              Carta Completa (S/)
            </button>
          </div>
        </div>

        {lastCodigo && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <div>
                <p className="font-extrabold text-emerald-900">
                  ¡Pedido Web confirmado! Código de seguimiento: {lastCodigo}
                </p>
                <p className="text-xs text-emerald-800">
                  Tu comanda ya ingresó a las estaciones de cocina KDS y a la cola de reparto.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastCodigo(null)}
              className="text-xs font-bold text-emerald-800 underline"
            >
              Cerrar
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Catálogo y constructor de combos */}
          <div className="lg:col-span-8 space-y-3">
            {!onlyCombos && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCatFiltro("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                    catFiltro === "ALL"
                      ? "bg-stone-900 text-white"
                      : "bg-white border border-stone-200 text-stone-700"
                  }`}
                >
                  Todas
                </button>
                {categorias.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setCatFiltro(c.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                      catFiltro === c.id
                        ? "bg-orange-600 text-white"
                        : "bg-white border border-stone-200 text-stone-700"
                    }`}
                  >
                    {c.nombre}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {productos.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      {prod.esCombo ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                          COMBO PERSONALIZABLE
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-stone-400">
                          {prod.estacionCodigo}
                        </span>
                      )}
                      <span className="text-base font-black text-orange-700">
                        {formatPen(prod.precioPen)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-stone-900 mt-1.5">
                      {prod.nombre}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">{prod.descripcion}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfigProduct(prod)}
                    className="w-full touch-target py-2.5 rounded-xl bg-stone-900 hover:bg-orange-600 text-white text-xs font-bold transition-colors"
                  >
                    {prod.esCombo ? "Armar mi combo" : "Personalizar y agregar"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Carrito y Checkout Web */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-4 bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-4 h-fit sticky top-28"
          >
            <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-orange-600" />
              Tu Pedido Delivery ({cart.length})
            </h2>

            {cart.length === 0 ? (
              <p className="text-xs text-stone-500 py-4 text-center">
                Elige un combo o plato de la carta para empezar.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {cart.map((c) => (
                  <div
                    key={c.tempId}
                    className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-stone-900">
                        {c.cantidad}x {c.producto.nombre}
                      </p>
                      {c.modificadores.length > 0 && (
                        <p className="text-[11px] text-stone-500">
                          {c.modificadores.map((m) => m.opcion).join(" · ")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold">
                        {formatPen(c.precioUnitPen * c.cantidad)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((x) => x.tempId !== c.tempId))
                        }
                        className="text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-stone-100">
              <input
                required
                placeholder="Tu nombre completo"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Teléfono / WhatsApp"
                value={clienteTelefono}
                onChange={(e) => setClienteTelefono(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Dirección de entrega (calle, nro, distrito)"
                value={clienteDireccion}
                onChange={(e) => setClienteDireccion(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Referencia / cremas / notas"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={cart.length === 0}
              className="w-full touch-target py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-extrabold text-sm"
            >
              Confirmar Pedido Web · {formatPen(total)}
            </button>
          </form>
        </div>
      </div>

      {configProduct && (
        <ProductConfigModal
          producto={configProduct}
          onClose={() => setConfigProduct(null)}
          onConfirm={(payload) => {
            setCart((prev) => [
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
