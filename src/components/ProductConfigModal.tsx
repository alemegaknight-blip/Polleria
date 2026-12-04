import { useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import {
  ESTACIONES_META,
  formatPen,
  type ModificadorSeleccionado,
  type Producto,
} from "@/lib/types";

interface ProductConfigModalProps {
  producto: Producto;
  onClose: () => void;
  onConfirm: (payload: {
    producto: Producto;
    cantidad: number;
    modificadores: ModificadorSeleccionado[];
    notas: string;
    precioUnitPen: number;
  }) => void;
}

export function ProductConfigModal({
  producto,
  onClose,
  onConfirm,
}: ProductConfigModalProps) {
  const [cantidad, setCantidad] = useState(1);
  const [notas, setNotas] = useState("");
  const [selected, setSelected] = useState<ModificadorSeleccionado[]>(() => {
    const defaults: ModificadorSeleccionado[] = [];
    for (const grp of producto.modificadores) {
      if (grp.obligatorio && grp.opciones.length > 0) {
        defaults.push({
          grupo: grp.nombre,
          opcion: grp.opciones[0].nombre,
          precioExtra: grp.opciones[0].precioExtra,
        });
      }
    }
    if (producto.comboConfig) {
      for (const slot of producto.comboConfig.slots) {
        if (slot.obligatorio && slot.opciones.length > 0) {
          defaults.push({
            grupo: slot.titulo,
            opcion: slot.opciones[0].nombre,
            precioExtra: slot.opciones[0].precioExtra,
          });
        }
      }
    }
    return defaults;
  });

  const toggleOption = (
    grupo: string,
    opcion: string,
    precioExtra: number,
    multiple: boolean
  ) => {
    setSelected((prev) => {
      const exists = prev.some((m) => m.grupo === grupo && m.opcion === opcion);
      if (multiple) {
        return exists
          ? prev.filter((m) => !(m.grupo === grupo && m.opcion === opcion))
          : [...prev, { grupo, opcion, precioExtra }];
      }
      if (exists) {
        return prev.filter((m) => !(m.grupo === grupo && m.opcion === opcion));
      }
      return [...prev.filter((m) => m.grupo !== grupo), { grupo, opcion, precioExtra }];
    });
  };

  const extras = useMemo(
    () => selected.reduce((acc, m) => acc + (m.precioExtra || 0), 0),
    [selected]
  );
  const unitPrice = producto.precioPen + extras;
  const total = unitPrice * cantidad;

  const missingRequired = useMemo(() => {
    for (const grp of producto.modificadores) {
      if (grp.obligatorio && !selected.some((s) => s.grupo === grp.nombre)) {
        return grp.nombre;
      }
    }
    if (producto.comboConfig) {
      for (const slot of producto.comboConfig.slots) {
        if (slot.obligatorio && !selected.some((s) => s.grupo === slot.titulo)) {
          return slot.titulo;
        }
      }
    }
    return null;
  }, [producto, selected]);

  const est = ESTACIONES_META[producto.estacionCodigo];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-stone-200 flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded border mb-1 ${est.badgeClass}`}
            >
              {est.label}
            </span>
            <h2 className="text-lg font-bold text-stone-900">{producto.nombre}</h2>
            <p className="text-xs text-stone-500 mt-0.5">{producto.descripcion}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          {producto.comboConfig?.slots.map((slot) => (
            <div key={slot.titulo} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-stone-900">{slot.titulo}</p>
                <span className="text-[11px] font-semibold text-stone-500">
                  {slot.obligatorio ? "Obligatorio" : "Opcional"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {slot.opciones.map((op) => {
                  const active = selected.some(
                    (s) => s.grupo === slot.titulo && s.opcion === op.nombre
                  );
                  return (
                    <button
                      type="button"
                      key={op.nombre}
                      onClick={() =>
                        toggleOption(slot.titulo, op.nombre, op.precioExtra, false)
                      }
                      className={`touch-target px-3 py-2.5 rounded-xl border text-left text-sm font-medium transition-all flex items-center justify-between ${
                        active
                          ? "bg-orange-50 border-orange-500 text-orange-950 ring-1 ring-orange-500"
                          : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      <span>{op.nombre}</span>
                      {op.precioExtra > 0 && (
                        <span className="text-xs font-bold text-orange-700">
                          +{formatPen(op.precioExtra)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {producto.modificadores.map((grp) => (
            <div key={grp.nombre} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-stone-900">{grp.nombre}</p>
                <span className="text-[11px] font-semibold text-stone-500">
                  {grp.obligatorio
                    ? "Obligatorio"
                    : grp.multiple
                    ? "Selección múltiple"
                    : "Opcional"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {grp.opciones.map((op) => {
                  const active = selected.some(
                    (s) => s.grupo === grp.nombre && s.opcion === op.nombre
                  );
                  return (
                    <button
                      type="button"
                      key={op.nombre}
                      onClick={() =>
                        toggleOption(grp.nombre, op.nombre, op.precioExtra, grp.multiple)
                      }
                      className={`touch-target px-3 py-2.5 rounded-xl border text-left text-sm font-medium transition-all flex items-center justify-between ${
                        active
                          ? "bg-orange-50 border-orange-500 text-orange-950 ring-1 ring-orange-500"
                          : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      <span>{op.nombre}</span>
                      {op.precioExtra > 0 && (
                        <span className="text-xs font-bold text-orange-700">
                          +{formatPen(op.precioExtra)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700 uppercase">
              Nota para cocina / bar
            </label>
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Sin cebolla, poco hielo, bien dorado..."
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="p-4 border-t border-stone-200 bg-stone-50 space-y-3">
          {missingRequired && (
            <p className="text-xs font-semibold text-rose-600">
              Selecciona una opción obligatoria en: {missingRequired}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center border border-stone-300 rounded-xl bg-white">
              <button
                type="button"
                onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                className="p-3 text-stone-700 hover:bg-stone-100 rounded-l-xl"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 font-bold text-base">{cantidad}</span>
              <button
                type="button"
                onClick={() => setCantidad((c) => c + 1)}
                className="p-3 text-stone-700 hover:bg-stone-100 rounded-r-xl"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={Boolean(missingRequired)}
              onClick={() =>
                onConfirm({
                  producto,
                  cantidad,
                  modificadores: selected,
                  notas,
                  precioUnitPen: unitPrice,
                })
              }
              className="flex-1 touch-target py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm sm:text-base disabled:opacity-50 shadow-sm"
            >
              Agregar · {formatPen(total)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
