import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState } from "react";

const navigation = [
  { name: "Dashboard", path: "/", icon: "▦" },
  { name: "Customer Workspace", path: "/workspace", icon: "▤" },
  { name: "Items Catalogue", path: "/items", icon: "▧" },
  { name: "Dealer Accounts", path: "/dealers", icon: "▥" },
];

export default function AppLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { user } = useAuth();
  const username = user?.username || "Owner";
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <div className="appShell">
      <aside className="sidebar">
        <div className="sidebarBrand">
          <div className="brandLogo">BI</div>
          <div>
            <h2>Gomendra Hardware</h2>
            <p>STORE MANAGEMENT</p>
          </div>
        </div>

        <div className="sidebarSectionLabel">MAIN MENU</div>

        <nav className="sidebarNav">
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `sidebarLink ${isActive ? "active" : ""}`
              }
            >
              <span className="sidebarIcon">{item.icon}</span>
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebarFooter">
          <div className="sidebarStore">
            <div className="storeStatusDot" />
            <div>
              <strong>Store Active</strong>
              <span>Owner account</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="mainArea">
        <header className="topbar">
          <div>
            <p className="topbarEyebrow">BISHNU IRON STORE</p>
            <h1 className="topbarTitle">Management Portal</h1>
          </div>

          <div className="topbarRight">
            <div className="ownerProfile">
              <div className="ownerAvatar">
                {username.charAt(0).toUpperCase()}
              </div>
              <div className="ownerDetails">
                <strong>{username}</strong>
                <span>Administrator</span>
              </div>
            </div>

            <button
              className="logoutButton"
              onClick={() => setLogoutConfirm(true)}
            >
              <span>↪</span>
              Logout
            </button>
          </div>
        </header>

        <main className="pageContent">
          <Outlet />
        </main>
      </div>
      {logoutConfirm && (
        <div className="modalBack">
          <div className="modal logoutConfirmModal">
            <h3>Confirm Logout</h3>

            <p>Are you sure you want to log out of your account?</p>

            <div className="logoutConfirmActions">
              <button className="btn" onClick={() => setLogoutConfirm(false)}>
                Cancel
              </button>

              <button className="btn btnDanger" onClick={handleLogout}>
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
