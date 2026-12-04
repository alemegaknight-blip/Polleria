import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  Receipt,
  Unlock,
  XCircle,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { useApp } from "@/context/AppContext";
import {
  CANALES_META,
  formatPen,
  roundPen,
  type Comanda,
  type ComprobanteElectronico,
  type MetodoPago,
  type TipoComprobante,
} from "@/lib/types";

export function CajaPage() {
  const { db, activeEmpresa, activeSucursal, actions, notify } = useApp();

  const [selectedComandaId, setSelectedComandaId] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<MetodoPago>("YAPE");
  const [tipoComprobante, setTipoComprobante] = useState<TipoComprobante>("BOLETA");
  const [montoPagar, setMontoPagar] = useState<string>("");
  const [selectedSubcuenta, setSelectedSubcuenta] = useState<number | "ALL">("ALL");
  const [clienteDoc, setClienteDoc] = useState("");
  const [clienteRazon, setClienteRazon] = useState("");
  const [descuento, setDescuento] = useState<string>("");
  const [motivoDescuento, setMotivoDescuento] = useState("");
  const [ultimoComprobante, setUltimoComprobante] =
    useState<ComprobanteElectronico | null>(null);

  // Turno Caja forms
  const [montoInicial, setMontoInicial] = useState("350");
  const [montoDeclarado, setMontoDeclarado] = useState("");
  const [obsCierre, setObsCierre] = useState("");

  const empresaId = activeEmpresa?.id ?? "";
  const sucursalId = activeSucursal?.id ?? "";

  const turnoAbierto = useMemo(
    () =>
      db.turnosCaja.find(
        (t) =>
          t.empresaId === empresaId &&
          t.sucursalId === sucursalId &&
          t.estado === "ABIERTA"
      ) ?? null,
    [db.turnosCaja, empresaId, sucursalId]
  );

  const turnosHistorial = useMemo(
    () =>
      db.turnosCaja.filter(
        (t) => t.empresaId === empresaId && t.sucursalId === sucursalId
      ),
    [db.turnosCaja, empresaId, sucursalId]
  );

  const pendientes = useMemo(
    () =>
      db.comandas.filter(
        (c) =>
          c.empresaId === empresaId &&
          c.sucursalId === sucursalId &&
          c.estado !== "PAGADA" &&
          c.estado !== "ANULADA" &&
          c.saldoPendientePen > 0
      ),
    [db.comandas, empresaId, sucursalId]
  );

  const selectedComanda: Comanda | null =
    pendientes.find((c) => c.id === selectedComandaId) ?? pendientes[0] ?? null;

  const subcuentasDisponibles = useMemo(() => {
    if (!selectedComanda) return [];
    const map = new Map<number, { total: number; detalleIds: string[] }>();
    for (const d of selectedComanda.detalles) {
      if (d.estadoCocina === "ANULADO" || d.pagado) continue;
      const cur = map.get(d.subcuenta) ?? { total: 0, detalleIds: [] };
      cur.total = roundPen(cur.total + d.subtotalPen);
      cur.detalleIds.push(d.id);
      map.set(d.subcuenta, cur);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [selectedComanda]);

  const montoSugerido = useMemo(() => {
    if (!selectedComanda) return 0;
    const descNum = Math.max(0, Number(descuento) || 0);
    if (selectedSubcuenta === "ALL") {
      return Math.max(0, roundPen(selectedComanda.saldoPendientePen - descNum));
    }
    const sub = subcuentasDisponibles.find(([n]) => n === selectedSubcuenta);
    const base = sub ? sub[1].total : selectedComanda.saldoPendientePen;
    return Math.min(selectedComanda.saldoPendientePen, Math.max(0, roundPen(base - descNum)));
  }, [descuento, selectedComanda, selectedSubcuenta, subcuentasDisponibles]);

  const comprobantesSucursal = useMemo(
    () =>
      db.comprobantes
        .filter((c) => c.empresaId === empresaId && c.sucursalId === sucursalId)
        .slice(0, 15),
    [db.comprobantes, empresaId, sucursalId]
  );

  const handleCobrar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComanda) return;
    const montoFinal = montoPagar.trim() ? Number(montoPagar) : montoSugerido;
    const descNum = Number(descuento) || 0;
    const subInfo =
      selectedSubcuenta === "ALL"
        ? null
        : subcuentasDisponibles.find(([n]) => n === selectedSubcuenta);

    try {
      const comp = actions.registrarPagoYComprobante({
        comandaId: selectedComanda.id,
        metodo,
        montoPen: montoFinal,
        tipoComprobante,
        clienteDocNumero: clienteDoc,
        clienteRazonSocial: clienteRazon,
        subcuenta: selectedSubcuenta === "ALL" ? null : selectedSubcuenta,
        detalleIds: subInfo ? subInfo[1].detalleIds : [],
        descuentoManualPen: descNum > 0 ? descNum : undefined,
        motivoDescuento: descNum > 0 ? motivoDescuento : undefined,
      });
      setUltimoComprobante(comp);
      setMontoPagar("");
      setDescuento("");
      setMotivoDescuento("");
      setClienteDoc("");
      setClienteRazon("");
      setSelectedSubcuenta("ALL");
    } catch (err) {
      notify("Error al cobrar", err instanceof Error ? err.message : "Error", "error");
    }
  };

  const handleAbrirCaja = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      actions.abrirTurnoCaja(Number(montoInicial) || 0, "Apertura de turno");
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo abrir caja", "error");
    }
  };

  const handleCerrarCaja = (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnoAbierto) return;
    try {
      actions.cerrarTurnoCaja(
        turnoAbierto.id,
        Number(montoDeclarado),
        obsCierre
      );
      setMontoDeclarado("");
      setObsCierre("");
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo cerrar", "error");
    }
  };

  const handleAnular = (comandaId: string) => {
    const motivo = window.prompt(
      "Motivo obligatorio de anulación (AuditLog inmutable):"
    );
    if (!motivo) return;
    try {
      actions.anularComandaOItem(comandaId, motivo);
    } catch (err) {
      notify("Error", err instanceof Error ? err.message : "No se pudo anular", "error");
    }
  };

  return (
    <Layout allowedRoles={["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO"]}>
      <div className="space-y-5">
        {/* Resumen TurnoCaja y Arqueo */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-orange-600" />
                Caja, Pagos Mixtos, SUNAT y Arqueo (RF-04)
              </h1>
              <p className="text-xs text-stone-500">
                RUC emisor actual: <strong>{activeSucursal?.ruc}</strong> · Razón Social:{" "}
                <strong>{activeSucursal?.razonSocial}</strong> (editable en Ajustes del Tablero KPI)
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold ${
                turnoAbierto
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {turnoAbierto ? (
                <>
                  <Unlock className="w-3.5 h-3.5" /> TURNO CAJA ABIERTA
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" /> CAJA CERRADA
                </>
              )}
            </span>
          </div>

          {!turnoAbierto ? (
            <form
              onSubmit={handleAbrirCaja}
              className="flex flex-wrap items-end gap-3 bg-stone-50 p-4 rounded-xl border border-stone-200"
            >
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Fondo inicial en efectivo (S/)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  required
                  value={montoInicial}
                  onChange={(e) => setMontoInicial(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm w-44"
                />
              </div>
              <button
                type="submit"
                className="touch-target px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
              >
                Abrir Turno de Caja
              </button>
            </form>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <p className="text-[11px] text-stone-500 font-semibold">Fondo Inicial</p>
                <p className="text-base font-black">{formatPen(turnoAbierto.montoInicialPen)}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] text-emerald-700 font-semibold">Efectivo</p>
                <p className="text-base font-black text-emerald-900">
                  {formatPen(turnoAbierto.totalEfectivoPen)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                <p className="text-[11px] text-indigo-700 font-semibold">Tarjeta POS</p>
                <p className="text-base font-black text-indigo-900">
                  {formatPen(turnoAbierto.totalTarjetaPen)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                <p className="text-[11px] text-purple-700 font-semibold">Yape</p>
                <p className="text-base font-black text-purple-900">
                  {formatPen(turnoAbierto.totalYapePen)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200">
                <p className="text-[11px] text-cyan-700 font-semibold">Plin</p>
                <p className="text-base font-black text-cyan-900">
                  {formatPen(turnoAbierto.totalPlinPen)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-stone-900 text-white">
                <p className="text-[11px] text-stone-400 font-semibold">Esperado Gaveta</p>
                <p className="text-base font-black text-orange-400">
                  {formatPen(turnoAbierto.montoEsperadoEfectivoPen)}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Columna izquierda: Cuentas abiertas pendientes de cobro */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold uppercase text-stone-700">
              Cuentas Pendientes de Cobro ({pendientes.length})
            </h2>
            {pendientes.length === 0 ? (
              <p className="text-xs text-stone-500 py-8 text-center">
                No hay comandas pendientes de cobro en este momento.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {pendientes.map((cmd) => {
                  const mesa = cmd.mesaId
                    ? db.mesas.find((m) => m.id === cmd.mesaId)
                    : null;
                  const pagosCmd = db.pagos.filter((p) => p.comandaId === cmd.id);
                  const isSel = selectedComanda?.id === cmd.id;
                  return (
                    <div
                      key={cmd.id}
                      onClick={() => {
                        setSelectedComandaId(cmd.id);
                        setSelectedSubcuenta("ALL");
                        setMontoPagar("");
                      }}
                      className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                        isSel
                          ? "border-orange-600 bg-orange-50/50"
                          : "border-stone-200 hover:border-stone-400 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-stone-900">{cmd.codigo}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${CANALES_META[cmd.canal].badgeClass}`}
                          >
                            {mesa
                              ? `Mesa ${mesa.codigo} (P${mesa.piso})`
                              : CANALES_META[cmd.canal].label}
                          </span>
                        </div>
                        <span className="font-black text-orange-700">
                          Saldo: {formatPen(cmd.saldoPendientePen)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        Total: {formatPen(cmd.totalPen)} · Pagos previos: {pagosCmd.length}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Columna derecha: Terminal de cobro mixto + SUNAT */}
          <div className="xl:col-span-7 space-y-4">
            {selectedComanda && turnoAbierto && (
              <form
                onSubmit={handleCobrar}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-stone-900">
                      Cobrar {selectedComanda.codigo}
                    </h2>
                    <p className="text-xs text-stone-500">
                      Soporta pagos parciales / mixtos (Efectivo + Yape/Plin + Tarjeta) y múltiples comprobantes SUNAT por división de cuenta.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAnular(selectedComanda.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Anular
                  </button>
                </div>

                {/* Selector de Subcuenta (División de cuenta) */}
                {subcuentasDisponibles.length > 1 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase text-stone-600">
                      Cobrar cuenta completa o por subcuenta dividida
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubcuenta("ALL");
                          setMontoPagar("");
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          selectedSubcuenta === "ALL"
                            ? "bg-stone-900 text-white border-stone-900"
                            : "bg-stone-50 text-stone-700 border-stone-200"
                        }`}
                      >
                        Todo el saldo ({formatPen(selectedComanda.saldoPendientePen)})
                      </button>
                      {subcuentasDisponibles.map(([num, info]) => (
                        <button
                          type="button"
                          key={num}
                          onClick={() => {
                            setSelectedSubcuenta(num);
                            setMontoPagar(String(info.total));
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                            selectedSubcuenta === num
                              ? "bg-orange-600 text-white border-orange-600"
                              : "bg-stone-50 text-stone-700 border-stone-200"
                          }`}
                        >
                          Subcuenta #{num} ({formatPen(info.total)})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Medio de pago */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-stone-600">
                    Medio de pago
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["EFECTIVO", "TARJETA", "YAPE", "PLIN"] as const).map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => setMetodo(m)}
                        className={`touch-target py-2.5 rounded-xl border text-xs font-extrabold ${
                          metodo === m
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-stone-50 text-stone-700 border-stone-200"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Monto (permite pago mixto parcial) + Descuento manual auditado */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-stone-700">
                      Monto a cobrar ahora (S/)
                    </label>
                    <input
                      type="number"
                      step="0.10"
                      min="0.10"
                      max={selectedComanda.saldoPendientePen}
                      placeholder={montoSugerido.toFixed(2)}
                      value={montoPagar}
                      onChange={(e) => setMontoPagar(e.target.value)}
                      className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">
                      Descuento manual (S/)
                    </label>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      placeholder="0.00"
                      value={descuento}
                      onChange={(e) => setDescuento(e.target.value)}
                      className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">
                      Motivo descuento (si aplica)
                    </label>
                    <input
                      placeholder="Ej: Cortesía dueño"
                      value={motivoDescuento}
                      onChange={(e) => setMotivoDescuento(e.target.value)}
                      className="w-full mt-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Comprobante Electrónico SUNAT */}
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase text-stone-700 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-orange-600" />
                      Comprobante Electrónico SUNAT (Simulado)
                    </span>
                    <div className="inline-flex rounded-lg bg-white border border-stone-200 p-0.5">
                      {(["BOLETA", "FACTURA", "TICKET_INTERNO"] as const).map((t) => (
                        <button
                          type="button"
                          key={t}
                          onClick={() => setTipoComprobante(t)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                            tipoComprobante === t
                              ? "bg-stone-900 text-white"
                              : "text-stone-600"
                          }`}
                        >
                          {t.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  {tipoComprobante !== "TICKET_INTERNO" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder={
                          tipoComprobante === "FACTURA"
                            ? "RUC cliente (11 dígitos) *"
                            : "DNI cliente (opcional)"
                        }
                        value={clienteDoc}
                        onChange={(e) => setClienteDoc(e.target.value)}
                        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        placeholder={
                          tipoComprobante === "FACTURA"
                            ? "Razón Social del cliente *"
                            : "Nombre del cliente (opcional)"
                        }
                        value={clienteRazon}
                        onChange={(e) => setClienteRazon(e.target.value)}
                        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full touch-target py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Registrar Pago ({metodo}) y Emitir {tipoComprobante} ·{" "}
                  {formatPen(montoPagar.trim() ? Number(montoPagar) : montoSugerido)}
                </button>
              </form>
            )}

            {/* Previsualización del último comprobante SUNAT emitido */}
            {ultimoComprobante && (
              <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 space-y-2 border border-stone-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-emerald-400 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4" /> Comprobante generado: {ultimoComprobante.serieNumero}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-stone-800 text-amber-300">
                    {ultimoComprobante.estadoSunat}
                  </span>
                </div>
                <p className="text-xs text-stone-300">
                  Emisor: <strong>{ultimoComprobante.razonSocialEmisor}</strong> (RUC:{" "}
                  {ultimoComprobante.rucEmisor})
                </p>
                <p className="text-xs text-stone-300">
                  Cliente: {ultimoComprobante.clienteRazonSocial}{" "}
                  {ultimoComprobante.clienteDocNumero
                    ? `(${ultimoComprobante.clienteDocTipo}: ${ultimoComprobante.clienteDocNumero})`
                    : ""}
                </p>
                <div className="flex gap-4 text-xs pt-1 border-t border-stone-800">
                  <span>Op. Gravada: {formatPen(ultimoComprobante.opGravadaPen)}</span>
                  <span>IGV (18%): {formatPen(ultimoComprobante.igvPen)}</span>
                  <span className="font-black text-white">
                    TOTAL: {formatPen(ultimoComprobante.totalPen)}
                  </span>
                </div>
              </div>
            )}

            {/* Arqueo y cierre de turno */}
            {turnoAbierto && (
              <form
                onSubmit={handleCerrarCaja}
                className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
              >
                <h3 className="text-sm font-extrabold text-stone-900">
                  Arqueo y Cierre de Turno
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    required
                    type="number"
                    step="0.10"
                    min="0"
                    placeholder={`Efectivo contado (Esp: ${turnoAbierto.montoEsperadoEfectivoPen.toFixed(2)})`}
                    value={montoDeclarado}
                    onChange={(e) => setMontoDeclarado(e.target.value)}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Observaciones de arqueo"
                    value={obsCierre}
                    onChange={(e) => setObsCierre(e.target.value)}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="touch-target px-4 py-2 rounded-xl bg-stone-900 hover:bg-rose-700 text-white text-xs font-bold"
                  >
                    Cerrar Caja y Registrar Arqueo
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Comprobantes e historial de arqueos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-sm font-extrabold text-stone-900">
              Últimos Comprobantes SUNAT Emitidos ({comprobantesSucursal.length})
            </h3>
            <div className="divide-y divide-stone-100 text-xs max-h-56 overflow-y-auto">
              {comprobantesSucursal.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-stone-900">
                      {c.tipo} · {c.serieNumero}
                    </p>
                    <p className="text-stone-500">
                      {c.clienteRazonSocial} · {c.estadoSunat}
                    </p>
                  </div>
                  <span className="font-extrabold text-stone-900">
                    {formatPen(c.totalPen)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-sm font-extrabold text-stone-900">
              Historial de Turnos y Arqueos ({turnosHistorial.length})
            </h3>
            <div className="divide-y divide-stone-100 text-xs max-h-56 overflow-y-auto">
              {turnosHistorial.map((t) => (
                <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-stone-900">
                      {t.cajeroNombre} ·{" "}
                      <span className={t.estado === "ABIERTA" ? "text-emerald-700" : "text-stone-500"}>
                        {t.estado}
                      </span>
                    </p>
                    <p className="text-stone-500">
                      Esperado Efec: {formatPen(t.montoEsperadoEfectivoPen)}
                      {t.diferenciaPen !== null && (
                        <> · Dif: <strong>{formatPen(t.diferenciaPen)}</strong></>
                      )}
                    </p>
                  </div>
                  <span className="font-bold text-stone-700">
                    {formatPen(
                      t.totalEfectivoPen +
                        t.totalTarjetaPen +
                        t.totalYapePen +
                        t.totalPlinPen
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
