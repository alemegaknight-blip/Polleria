import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { DEMO_PASSWORD } from "@/lib/seed-data";
import { ROLES_META, type RolRBAC } from "@/lib/types";

export function LoginPage() {
  const { db, loginAsUser, loginWithCredentials, restaurarDatosDemo } = useApp();
  const navigate = useNavigate();

  const [selectedEmpresaId, setSelectedEmpresaId] = useState<string>(
    db.empresas[0]?.id ?? ""
  );
  const [correo, setCorreo] = useState("dueno@portobello.pe");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState<string | null>(null);

  const sucursalesEmpresa = useMemo(
    () => db.sucursales.filter((s) => s.empresaId === selectedEmpresaId),
    [db.sucursales, selectedEmpresaId]
  );

  const [selectedSucursalId, setSelectedSucursalId] = useState<string>(
    db.sucursales[0]?.id ?? ""
  );

  const effectiveSucursalId = sucursalesEmpresa.some(
    (s) => s.id === selectedSucursalId
  )
    ? selectedSucursalId
    : sucursalesEmpresa[0]?.id ?? "";

  const superAdmin = db.usuarios.find((u) => u.rol === "SUPER_ADMIN");

  const usuariosEmpresa = useMemo(() => {
    return db.usuarios.filter(
      (u) => u.empresaId === selectedEmpresaId && u.activo
    );
  }, [db.usuarios, selectedEmpresaId]);

  const handleQuickLogin = (userId: string, rol: RolRBAC) => {
    setError(null);
    try {
      loginAsUser(userId, selectedEmpresaId, effectiveSucursalId);
      navigate(ROLES_META[rol].homePath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al iniciar sesión");
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const user = loginWithCredentials(correo, password);
      navigate(ROLES_META[user.rol].homePath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Credenciales inválidas");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-950 via-stone-900 to-orange-950 text-stone-100 flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto space-y-6">
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 pb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600 font-black text-2xl text-white shadow-lg shadow-orange-900/40">
              P
            </span>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Software Factory · Plataforma SaaS Multi-Empresa y Multi-Sucursal
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Portobello Cloud — PMV Operativo
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              restaurarDatosDemo();
              setSelectedEmpresaId("emp-portobello");
              setSelectedSucursalId("suc-portobello-01");
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-stone-200"
          >
            <RotateCcw className="w-4 h-4 text-orange-400" />
            Restaurar datos demo
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-950/80 border border-rose-700 px-4 py-3 text-sm text-rose-200 font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Selector rápido Multi-Empresa / Multi-Sucursal / Rol */}
          <div className="lg:col-span-8 bg-stone-900/90 border border-stone-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-orange-400" />
                  Selector Rápido de Demo (Multi-Tenant RBAC)
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Elige empresa, sucursal y rol para probar el aislamiento de datos en segundos.
                </p>
              </div>
              {superAdmin && (
                <button
                  type="button"
                  onClick={() => handleQuickLogin(superAdmin.id, "SUPER_ADMIN")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm"
                >
                  <Building2 className="w-4 h-4" />
                  Entrar como SUPER_ADMIN
                </button>
              )}
            </div>

            {/* Paso 1: Empresa */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-400">
                1. Selecciona la Empresa (Aislamiento por empresa_id)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {db.empresas.map((emp) => {
                  const sucs = db.sucursales.filter((s) => s.empresaId === emp.id);
                  const active = emp.id === selectedEmpresaId;
                  return (
                    <button
                      type="button"
                      key={emp.id}
                      onClick={() => {
                        setSelectedEmpresaId(emp.id);
                        setSelectedSucursalId(sucs[0]?.id ?? "");
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        active
                          ? "bg-orange-600/15 border-orange-500 ring-1 ring-orange-500"
                          : "bg-stone-950/60 border-stone-800 hover:border-stone-600"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-white">
                          {emp.nombreComercial}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            emp.activa
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {emp.activa ? emp.plan : "INACTIVA"}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">{emp.rubro}</p>
                      <p className="text-[11px] text-orange-300 mt-1.5 font-medium">
                        {sucs.length} sucursal(es) · ID: {emp.id}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paso 2: Sucursal */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-400">
                2. Sucursal activa (sucursal_id)
              </label>
              <div className="flex flex-wrap gap-2">
                {sucursalesEmpresa.map((suc) => {
                  const active = suc.id === effectiveSucursalId;
                  return (
                    <button
                      type="button"
                      key={suc.id}
                      onClick={() => setSelectedSucursalId(suc.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        active
                          ? "bg-stone-100 text-stone-950 border-white"
                          : "bg-stone-950/60 text-stone-300 border-stone-800 hover:border-stone-600"
                      }`}
                    >
                      <Store className="w-3.5 h-3.5 text-orange-500" />
                      {suc.codigo} · {suc.nombre} ({suc.totalMesas} mesas, {suc.totalPisos} piso
                      {suc.totalPisos > 1 ? "s" : ""})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paso 3: Roles RBAC */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-400">
                3. Ingresar con Rol RBAC (1 clic)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {usuariosEmpresa.map((u) => (
                  <button
                    type="button"
                    key={u.id}
                    onClick={() => handleQuickLogin(u.id, u.rol)}
                    className="p-3 rounded-xl bg-stone-950/80 hover:bg-stone-800 border border-stone-800 hover:border-orange-500/60 text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
                        {u.rol}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-stone-600 group-hover:text-emerald-400" />
                    </div>
                    <p className="text-sm font-bold text-white mt-1 truncate">
                      {u.nombre}
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-2">
                      {ROLES_META[u.rol].descripcion}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Login tradicional */}
          <div className="lg:col-span-4 bg-stone-900/90 border border-stone-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5 shadow-xl">
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-orange-400" />
                  Acceso con Credenciales
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Usa cualquiera de las cuentas seed (clave demo:{" "}
                  <code className="text-orange-300">{DEMO_PASSWORD}</code>).
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="w-full rounded-xl bg-stone-950 border border-stone-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-stone-950 border border-stone-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <button
                type="submit"
                className="w-full touch-target py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm shadow-lg shadow-orange-950/40"
              >
                Iniciar Sesión
              </button>
            </form>

            <div className="rounded-xl bg-stone-950/80 border border-stone-800 p-3.5 text-xs text-stone-400 space-y-1.5">
              <p className="font-bold text-stone-200">
                Caso Piloto · Portobello Santa Beatriz
              </p>
              <p>Jr. Montero Rosas 1000, Urb. Santa Beatriz, Lima</p>
              <p>Tel: 946 234 405 / (01) 415-8777 · 2 pisos · 20 mesas · 4 KDS</p>
              <p className="text-emerald-400 font-semibold">
                100% funcional offline/estático en GitHub Pages (localStorage).
              </p>
            </div>
          </div>
        </div>
      </div>

      <footer className="max-w-6xl w-full mx-auto pt-6 text-center text-xs text-stone-500">
        PMV Ingeniería de Software · Arquitectura Multi-Empresa &amp; Multi-Sucursal (UML 2.5)
      </footer>
    </div>
  );
}
