import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AppLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const linkStyle = ({ isActive }) => ({
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid var(--border)",
    background: isActive ? "var(--primary-soft)" : "white",
    color: isActive ? "var(--primary)" : "var(--text)",
    fontWeight: 700,
  });

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <>
      <header className="header">
        <div className="headerInner">
          <div>
            <h1 className="brandTitle">Bishnu Iron Store</h1>
            <p className="brandSub">Ledger system</p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="badge">
              <span className="dot" />
              Bishnu Iron
            </div>

            <button
              onClick={handleLogout}
              style={{
                padding: "9px 13px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "white",
                color: "#dc2626",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          <NavLink to="/" style={linkStyle}>
            Home
          </NavLink>

          <NavLink to="/workspace" style={linkStyle}>
            Workspace
          </NavLink>

          <NavLink to="/items" style={linkStyle}>
            Items
          </NavLink>

          <NavLink to="/dealers" style={linkStyle}>
            Dealers
          </NavLink>
        </div>

        <Outlet />
      </main>
    </>
  );
}
