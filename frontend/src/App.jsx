import "./styles/theme.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import AppLayout from "./layouts/AppLayout";
import CustomerWorkspace from "./pages/CustomerWorkspace";
import ItemsPage from "./pages/ItemPage";
import DealersWorkspace from "./pages/DealerWorkspace";
import Home from "./pages/Home";
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/" element={<Navigate to="/workspace" replace />} />
          <Route path="/workspace" element={<CustomerWorkspace />} />
          <Route path="/items" element={<ItemsPage />} />
          <Route path="/dealers" element={<DealersWorkspace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
