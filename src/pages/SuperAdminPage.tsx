import React, { useState } from "react";
import { Building2, CheckCircle2, Plus, Power, Store } from "lucide-react";
import { Layout } from "@/components/Layout";
import { useApp } from "@/context/AppContext";
import { formatPen } from "@/lib/types";

export function SuperAdminPage() {
  const { db, actions, selectEmpresa, selectSucursal } = useApp();

  // Form nueva empresa
  const [nombreComercial, setNombreComercial] = useState("");
  const [razonSocial, setRazonSocial] = useState("");
  const [ruc, setRuc] = useState("");
  const [rubro, setRubro] = useState("Pollería y Parrillas");
  const [plan, setPlan] = useState<"PILOTO" | "PRO" | "ENTERPRISE">("PRO");
  const [sucursalNombre, setSucursalNombre] = useState("Sede Principal");
  const [sucursalDireccion, setSucursalDireccion] = useState("");
  const [telefonos, setTelefonos] = useState("");
  const [mesasPiso1, setMesasPiso1] = useState(10);
  const [mesasPiso2, setMesasPiso2] = useState(0);

  // Form nueva sucursal
  const [targetEmpresaId, setTargetEmpresaId] = useState(
    db.empresas[0]?.id ?? ""
  );
  const [nuevaSucNombre, setNuevaSucNombre] = useState("");
  const [nuevaSucDireccion, setNuevaSucDireccion] = useState("");
  const [nuevaSucTel, setNuevaSucTel] = useState("");
  const [nuevaSucP1, setNuevaSucP1] = useState(10);
  const [nuevaSucP2, setNuevaSucP2] = useState(10);

  const handleCrearEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreComercial.trim()) return;
    actions.crearEmpresa({
      nombreComercial,
      razonSocial,
      ruc,
      rubro,
      plan,
      sucursalNombre,
      sucursalDireccion,
      telefonos,
      mesasPiso1,
      mesasPiso2,
    });
    setNombreComercial("");
    setRazonSocial("");
    setRuc("");
    setSucursalDireccion("");
    setTelefonos("");
  };

  const handleCrearSucursal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmpresaId || !nuevaSucNombre.trim()) return;
    actions.crearSucursal({
      empresaId: targetEmpresaId,
      nombre: nuevaSucNombre,
      direccion: nuevaSucDireccion,
      telefonos: nuevaSucTel,
      mesasPiso1: nuevaSucP1,
      mesasPiso2: nuevaSucP2,
    });
    setNuevaSucNombre("");
    setNuevaSucDireccion("");
    setNuevaSucTel("");
  };

  return (
    <Layout allowedRoles={["SUPER_ADMIN"]}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-stone-900 flex items-center gap-2">
              <Building2 className="w-6 h-6 text-orange-600" />
              Panel SUPER_ADMIN — Software Factory SaaS
            </h1>
            <p className="text-sm text-stone-600">
              Administra empresas clientes aisladas (<code className="text-orange-700">empresa_id</code>) y escala nuevas sucursales (<code className="text-orange-700">sucursal_id</code>) sin rediseñar la plataforma.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-center">
              <p className="text-[11px] uppercase font-bold text-stone-500">Empresas</p>
              <p className="text-xl font-black text-stone-900">{db.empresas.length}</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-center">
              <p className="text-[11px] uppercase font-bold text-stone-500">Sucursales</p>
              <p className="text-xl font-black text-orange-600">{db.sucursales.length}</p>
            </div>
          </div>
        </div>

        {/* Lista de Empresas y sus Sucursales */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {db.empresas.map((emp) => {
            const sucs = db.sucursales.filter((s) => s.empresaId === emp.id);
            const ventasEmp = db.pagos
              .filter((p) => p.empresaId === emp.id)
              .reduce((acc, p) => acc + p.montoPen, 0);
            const comandasEmp = db.comandas.filter((c) => c.empresaId === emp.id).length;

            return (
              <div
                key={emp.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                        {emp.codigo}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          emp.activa
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {emp.activa ? `ACTIVA · ${emp.plan}` : "SUSPENDIDA"}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-stone-900 mt-1">
                      {emp.nombreComercial}
                    </h2>
                    <p className="text-xs text-stone-500">
                      RUC: {emp.ruc} · {emp.rubro}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => actions.toggleEmpresaActiva(emp.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      emp.activa
                        ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                        : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {emp.activa ? "Suspender" : "Activar"}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-stone-50 rounded-xl p-3 border border-stone-100">
                  <div>
                    <p className="text-[11px] text-stone-500">Sucursales</p>
                    <p className="font-extrabold text-stone-900">{sucs.length}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-stone-500">Comandas</p>
                    <p className="font-extrabold text-stone-900">{comandasEmp}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-stone-500">Ventas</p>
                    <p className="font-extrabold text-emerald-700">{formatPen(ventasEmp)}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-stone-500">
                    Sucursales activas (1 *-- 1..*)
                  </p>
                  {sucs.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-orange-600" />
                        <div>
                          <p className="font-bold text-stone-900">
                            {s.codigo} · {s.nombre}
                          </p>
                          <p className="text-stone-500">
                            {s.totalPisos} piso(s) · {s.totalMesas} mesas ({s.mesasPiso1} P1 / {s.mesasPiso2} P2) · RUC: {s.ruc}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          selectEmpresa(emp.id);
                          selectSucursal(s.id);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-stone-900 text-white font-semibold hover:bg-orange-600"
                      >
                        Inspeccionar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Formularios de alta Multi-Empresa y Multi-Sucursal */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCrearEmpresa}
            className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-orange-600" />
              Alta de Nueva Empresa Cliente (Tenant)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Nombre comercial (ej. Pollería El Carbón)"
                value={nombreComercial}
                onChange={(e) => setNombreComercial(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Razón Social (o POR_COMPLETAR)"
                value={razonSocial}
                onChange={(e) => setRazonSocial(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="RUC (11 dígitos o POR_COMPLETAR)"
                value={ruc}
                onChange={(e) => setRuc(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as "PILOTO" | "PRO" | "ENTERPRISE")}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="PILOTO">Plan PILOTO</option>
                <option value="PRO">Plan PRO</option>
                <option value="ENTERPRISE">Plan ENTERPRISE</option>
              </select>
              <input
                placeholder="Rubro gastronómico"
                value={rubro}
                onChange={(e) => setRubro(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                required
                placeholder="Nombre 1.ª sucursal (ej. Sede Surco)"
                value={sucursalNombre}
                onChange={(e) => setSucursalNombre(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Teléfonos"
                value={telefonos}
                onChange={(e) => setTelefonos(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Dirección del local"
                value={sucursalDireccion}
                onChange={(e) => setSucursalDireccion(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <div>
                <label className="text-xs font-semibold text-stone-600">Mesas Piso 1</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={mesasPiso1}
                  onChange={(e) => setMesasPiso1(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600">Mesas Piso 2</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={mesasPiso2}
                  onChange={(e) => setMesasPiso2(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm mt-1"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full touch-target py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Crear Empresa + Sede Inicial + Usuarios Demo
            </button>
          </form>

          <form
            onSubmit={handleCrearSucursal}
            className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Store className="w-5 h-5 text-orange-600" />
              Agregar Sucursal a Empresa Existente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-stone-600">Empresa</label>
                <select
                  value={targetEmpresaId}
                  onChange={(e) => setTargetEmpresaId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm mt-1"
                >
                  {db.empresas.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombreComercial} ({e.codigo})
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="Nombre nueva sede (ej. Portobello Miraflores)"
                value={nuevaSucNombre}
                onChange={(e) => setNuevaSucNombre(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                placeholder="Dirección"
                value={nuevaSucDireccion}
                onChange={(e) => setNuevaSucDireccion(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Teléfonos"
                value={nuevaSucTel}
                onChange={(e) => setNuevaSucTel(e.target.value)}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <div>
                <label className="text-xs font-semibold text-stone-600">Mesas Piso 1</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={nuevaSucP1}
                  onChange={(e) => setNuevaSucP1(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600">Mesas Piso 2</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={nuevaSucP2}
                  onChange={(e) => setNuevaSucP2(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm mt-1"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full touch-target py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm"
            >
              Crear Sucursal con Estaciones, Mesas y Carta
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
