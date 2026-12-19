import "./styles/theme.css";

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";

import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";

import Login from "./pages/Login";
import CustomerWorkspace from "./pages/CustomerWorkspace";
import ItemsPage from "./pages/ItemPage";
import DealersWorkspace from "./pages/DealerWorkspace";
import Home from "./pages/Home";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public login page */}
          <Route path="/login" element={<Login />} />

          {/* All remaining pages require login */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/workspace" element={<CustomerWorkspace />} />
              <Route path="/items" element={<ItemsPage />} />
              <Route path="/dealers" element={<DealersWorkspace />} />
            </Route>
          </Route>

          {/* Unknown URLs */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
