import React from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Building2,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  RotateCcw,
  ShoppingBag,
  Store,
  Truck,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { RolRBAC } from "@/lib/types";

interface NavItem {
  to: string;
  label: string;
  roles: RolRBAC[];
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/super-admin",
    label: "Super Admin SaaS",
    roles: ["SUPER_ADMIN"],
    icon: Building2,
  },
  {
    to: "/salon",
    label: "Salón (Mesas)",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO", "MOZO"],
    icon: Store,
  },
  {
    to: "/kds",
    label: "Cocina KDS",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "COCINA", "MOZO"],
    icon: ChefHat,
  },
  {
    to: "/delivery",
    label: "Delivery & Reparto",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO", "MOZO", "REPARTIDOR"],
    icon: Truck,
  },
  {
    to: "/pedir",
    label: "Pedido Web & Combos",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO", "CLIENTE"],
    icon: ShoppingBag,
  },
  {
    to: "/inventario",
    label: "Inventario & Compras",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "COCINA", "CAJERO"],
    icon: Package,
  },
  {
    to: "/caja",
    label: "Caja & SUNAT",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO"],
    icon: CreditCard,
  },
  {
    to: "/dashboard",
    label: "Tablero KPI Dueño",
    roles: ["SUPER_ADMIN", "DUENO", "ADMIN", "CAJERO"],
    icon: LayoutDashboard,
  },
];

export function Layout({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: RolRBAC[];
}) {
  const {
    db,
    currentUser,
    activeEmpresa,
    activeSucursal,
    availableEmpresas,
    availableSucursales,
    toasts,
    logout,
    selectEmpresa,
    selectSucursal,
    restaurarDatosDemo,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.rol)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-6">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-6 shadow-sm text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-stone-900">Acceso restringido (RBAC)</h1>
          <p className="text-sm text-stone-600">
            Tu rol actual (<strong>{currentUser.rol}</strong>) no tiene permiso para este módulo.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700"
            >
              Cambiar rol / usuario
            </button>
          </div>
        </div>
      </div>
    );
  }

  const lowStockCount = activeSucursal
    ? db.insumos.filter(
        (i) =>
          i.empresaId === activeEmpresa?.id &&
          i.sucursalId === activeSucursal.id &&
          i.stockActual <= i.stockMinimo
      ).length
    : 0;

  const visibleNav = NAV_ITEMS.filter((n) => n.roles.includes(currentUser.rol));

  return (
    <div className="min-h-screen flex flex-col bg-stone-50">
      <header className="sticky top-0 z-30 bg-stone-900 text-white border-b border-stone-800 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link to="/login" className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 font-black text-white text-lg">
                P
              </span>
              <div className="leading-tight">
                <p className="font-bold text-sm sm:text-base tracking-tight">
                  {activeEmpresa?.nombreComercial ?? "Software Factory SaaS"}
                </p>
                <p className="text-[11px] text-stone-400">
                  Tenant: <span className="text-orange-400 font-semibold">{activeEmpresa?.codigo ?? "GLOBAL"}</span>
                  {activeSucursal ? ` · ${activeSucursal.codigo} (${activeSucursal.nombre})` : ""}
                </p>
              </div>
            </Link>

            {currentUser.rol === "SUPER_ADMIN" && availableEmpresas.length > 0 && (
              <select
                aria-label="Cambiar empresa"
                value={activeEmpresa?.id ?? ""}
                onChange={(e) => selectEmpresa(e.target.value)}
                className="rounded-lg bg-stone-800 border border-stone-700 text-xs px-2.5 py-1.5 text-stone-100"
              >
                {availableEmpresas.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    Empresa: {emp.nombreComercial} {emp.activa ? "" : "(Inactiva)"}
                  </option>
                ))}
              </select>
            )}

            {(currentUser.rol === "SUPER_ADMIN" || currentUser.rol === "DUENO") &&
              availableSucursales.length > 1 && (
                <select
                  aria-label="Cambiar sucursal"
                  value={activeSucursal?.id ?? ""}
                  onChange={(e) => selectSucursal(e.target.value)}
                  className="rounded-lg bg-stone-800 border border-stone-700 text-xs px-2.5 py-1.5 text-stone-100"
                >
                  {availableSucursales.map((suc) => (
                    <option key={suc.id} value={suc.id}>
                      Sucursal: {suc.codigo} · {suc.nombre}
                    </option>
                  ))}
                </select>
              )}
          </div>

          <div className="flex items-center gap-2">
            {lowStockCount > 0 && (
              <Link
                to="/inventario"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-bold hover:bg-amber-500/30"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {lowStockCount} alerta(s) stock
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "¿Restaurar todos los datos demo (Portobello y Brasas del Norte) al estado inicial?"
                  )
                ) {
                  restaurarDatosDemo();
                  navigate("/login");
                }
              }}
              title="Restaurar datos demo"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-200 border border-stone-700"
            >
              <RotateCcw className="w-3.5 h-3.5 text-orange-400" />
              <span className="hidden md:inline">Restaurar demo</span>
            </button>

            <div className="hidden sm:flex flex-col items-end leading-tight pl-1">
              <span className="text-xs font-semibold text-white">{currentUser.nombre}</span>
              <span className="text-[10px] uppercase tracking-wider text-orange-400 font-bold">
                {currentUser.rol}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-rose-700 text-xs font-semibold text-stone-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cambiar rol</span>
            </button>
          </div>
        </div>

        <nav className="bg-stone-950/60 border-t border-stone-800">
          <div className="max-w-[1600px] mx-auto px-3 sm:px-5 flex items-center gap-1 overflow-x-auto py-1.5">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-orange-600 text-white shadow-sm"
                      : "text-stone-300 hover:bg-stone-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-3 sm:px-0">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl p-3.5 shadow-lg border flex items-start gap-3 ${
                t.tone === "warning"
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : t.tone === "error"
                  ? "bg-rose-50 border-rose-300 text-rose-950"
                  : "bg-emerald-950 border-emerald-700 text-white"
              }`}
            >
              <Bell
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  t.tone === "warning"
                    ? "text-amber-600"
                    : t.tone === "error"
                    ? "text-rose-600"
                    : "text-emerald-400"
                }`}
              />
              <div className="text-xs sm:text-sm">
                <p className="font-bold">{t.title}</p>
                <p className="opacity-90">{t.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5">{children}</main>
    </div>
  );
}
