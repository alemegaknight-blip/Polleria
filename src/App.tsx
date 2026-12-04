import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "@/context/AppContext";
import { LoginPage } from "@/pages/LoginPage";
import { SuperAdminPage } from "@/pages/SuperAdminPage";
import { SalonPage } from "@/pages/SalonPage";
import { KdsPage } from "@/pages/KdsPage";
import { DeliveryPage } from "@/pages/DeliveryPage";
import { PedirWebPage } from "@/pages/PedirWebPage";
import { InventarioPage } from "@/pages/InventarioPage";
import { CajaPage } from "@/pages/CajaPage";
import { DashboardPage } from "@/pages/DashboardPage";

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/super-admin" element={<SuperAdminPage />} />
          <Route path="/salon" element={<SalonPage />} />
          <Route path="/kds" element={<KdsPage />} />
          <Route path="/delivery" element={<DeliveryPage />} />
          <Route path="/pedir" element={<PedirWebPage />} />
          <Route path="/inventario" element={<InventarioPage />} />
          <Route path="/caja" element={<CajaPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}

export default App;
