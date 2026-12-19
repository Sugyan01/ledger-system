import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { user, login, loading } = useAuth();
  const location = useLocation();

  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <div style={styles.loading}>Loading...</div>;
  }

  if (user) {
    return <Navigate to={location.state?.from || "/"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message || "Login failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logo}>BI</div>

        <h1 style={styles.title}>Bishnu Iron Store</h1>
        <p style={styles.subtitle}>Ledger Management System</p>

        <form onSubmit={handleSubmit}>
          <label style={styles.label}>Username</label>
          <input
            style={styles.input}
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Enter username"
            autoComplete="username"
            required
          />

          <label style={styles.label}>Password</label>
          <input
            style={styles.input}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            autoComplete="current-password"
            required
          />

          {error && <div style={styles.error}>{error}</div>}

          <button
            type="submit"
            disabled={submitting}
            style={{
              ...styles.button,
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p style={styles.footer}>Authorized owner access only</p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f3f6fb",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    background: "#ffffff",
    padding: "36px 30px",
    borderRadius: 18,
    boxShadow: "0 12px 40px rgba(20, 40, 80, 0.09)",
    border: "1px solid #e5eaf2",
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 15,
    background: "#2563eb",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 21,
    fontWeight: 800,
    margin: "0 auto 20px",
  },
  title: {
    textAlign: "center",
    fontSize: 25,
    color: "#172033",
    margin: "0 0 7px",
  },
  subtitle: {
    textAlign: "center",
    color: "#778196",
    margin: "0 0 30px",
    fontSize: 14,
  },
  label: {
    display: "block",
    fontSize: 14,
    fontWeight: 700,
    color: "#344054",
    marginBottom: 8,
    marginTop: 18,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px 14px",
    borderRadius: 10,
    border: "1px solid #d7deea",
    fontSize: 15,
    outline: "none",
  },
  button: {
    width: "100%",
    marginTop: 25,
    padding: 14,
    border: "none",
    borderRadius: 10,
    background: "#2563eb",
    color: "#ffffff",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
  },
  error: {
    color: "#b42318",
    background: "#fef3f2",
    padding: 11,
    borderRadius: 8,
    marginTop: 15,
    fontSize: 13,
  },
  footer: {
    textAlign: "center",
    color: "#98a2b3",
    fontSize: 12,
    marginTop: 25,
    marginBottom: 0,
  },
  loading: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    color: "#667085",
  },
};
