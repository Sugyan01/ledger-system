import { NavLink, Outlet } from "react-router-dom";

export default function AppLayout() {
  const linkStyle = ({ isActive }) => ({
    padding: "10px 12px",
    borderRadius: 12,
    border: "1px solid var(--border)",
    background: isActive ? "var(--primary-soft)" : "white",
    color: isActive ? "var(--primary)" : "var(--text)",
    fontWeight: 700,
  });

  return (
    <>
      <header className="header">
        <div className="headerInner">
          <div>
            <h1 className="brandTitle">Bishnu Iron Store</h1>
            <p className="brandSub">Ledger system</p>
          </div>

          <div className="badge">
            <span className="dot" />
            Bishnu Iron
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
