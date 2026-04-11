import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPatch } from "../api/client";

export default function ItemsPage() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // Add item
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const [adding, setAdding] = useState(false);
  const [addErr, setAddErr] = useState("");

  // inline price edit
  const [priceEdit, setPriceEdit] = useState({}); // { [id]: "123" }
  const [savingId, setSavingId] = useState(null);

  async function load() {
    setErr("");
    setLoading(true);
    try {
      const data = await apiGet(
        `/api/items?all=1&search=${encodeURIComponent(search.trim())}`,
      );
      setItems(data.items || []);

      // initialize price edit inputs
      const map = {};
      (data.items || []).forEach((it) => {
        map[it.id] = it.current_price == null ? "" : String(it.current_price);
      });
      setPriceEdit(map);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAdd() {
    setAddErr("");
    const n = name.trim();
    if (!n) return setAddErr("Name is required");

    let p = null;
    if (price.trim() !== "") {
      const num = Number(price);
      if (!Number.isFinite(num) || num < 0)
        return setAddErr("Price must be a number ≥ 0");
      p = num;
    }

    setAdding(true);
    try {
      await apiPost("/api/items", {
        name: n,
        unit: unit.trim(),
        current_price: p,
      });
      setName("");
      setUnit("");
      setPrice("");
      await load();
    } catch (e) {
      setAddErr(e.message);
    } finally {
      setAdding(false);
    }
  }

  async function savePrice(id) {
    const v = priceEdit[id];
    const num = Number(v);

    if (!Number.isFinite(num) || num < 0) {
      alert("Price must be a number ≥ 0");
      return;
    }

    setSavingId(id);
    try {
      await apiPatch(`/api/items/${id}/price`, { current_price: num });
      await load();
    } catch (e) {
      alert(e.message);
    } finally {
      setSavingId(null);
    }
  }

  async function toggleActive(id) {
    setSavingId(id);
    try {
      await apiPatch(`/api/items/${id}/toggle-active`, {});
      await load();
    } catch (e) {
      alert(e.message);
    } finally {
      setSavingId(null);
    }
  }

  const activeCount = useMemo(
    () => items.filter((i) => i.is_active).length,
    [items],
  );

  return (
    <div className="card">
      <div className="cardHead">
        <div>
          <h3 className="cardTitle">Item Master</h3>
          <p className="cardSub">
            Add items, update price, activate/deactivate
          </p>
        </div>
        <span className="pill">
          Active: {activeCount} / {items.length}
        </span>
      </div>

      <div className="cardBody">
        {/* Search */}
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div className="label">Search</div>
            <input
              className="input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or unit…"
            />
          </div>
          <button className="btn btnPrimary" onClick={load} disabled={loading}>
            {loading ? "Loading…" : "Search"}
          </button>
        </div>

        {err && <div className="alertError">{err}</div>}

        <div style={{ height: 14 }} />

        {/* Add item */}
        <div className="card" style={{ boxShadow: "none" }}>
          <div className="cardHead">
            <div>
              <h4 className="cardTitle">Add New Item</h4>
              <p className="cardSub">
                Unit is free-text (kg, pcs, ft, bundle, etc.)
              </p>
            </div>
          </div>
          <div className="cardBody">
            <div className="row">
              <div style={{ flex: 2, minWidth: 220 }}>
                <div className="label">Name *</div>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cement"
                />
              </div>
              <div style={{ flex: 1, minWidth: 140 }}>
                <div className="label">Unit</div>
                <input
                  className="input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="kg / pcs / ft"
                />
              </div>
              <div style={{ flex: 1, minWidth: 140 }}>
                <div className="label">Current Price</div>
                <input
                  className="input"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 120"
                />
              </div>
            </div>

            {addErr && <div className="alertError">{addErr}</div>}

            <div
              style={{
                marginTop: 12,
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
              }}
            >
              <button
                className="btn"
                onClick={() => {
                  setName("");
                  setUnit("");
                  setPrice("");
                  setAddErr("");
                }}
                disabled={adding}
              >
                Clear
              </button>
              <button
                className="btn btnPrimary"
                onClick={handleAdd}
                disabled={adding}
              >
                {adding ? "Adding…" : "Add Item"}
              </button>
            </div>
          </div>
        </div>

        <div style={{ height: 16 }} />

        {/* Items table */}
        <div className="tableWrap">
          <table className="table" style={{ minWidth: 900 }}>
            <thead>
              <tr>
                <th style={{ width: 80 }}>ID</th>
                <th>Name</th>
                <th style={{ width: 140 }}>Unit</th>
                <th style={{ width: 220 }}>Price</th>
                <th style={{ width: 140 }}>Status</th>
                <th style={{ width: 200 }}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>{it.id}</td>
                  <td style={{ fontWeight: 800 }}>{it.name}</td>
                  <td>{it.unit || <span className="muted">—</span>}</td>

                  <td>
                    <div className="row" style={{ alignItems: "center" }}>
                      <input
                        className="input"
                        style={{ maxWidth: 160 }}
                        value={priceEdit[it.id] ?? ""}
                        onChange={(e) =>
                          setPriceEdit((p) => ({
                            ...p,
                            [it.id]: e.target.value,
                          }))
                        }
                        placeholder="0"
                      />
                      <button
                        className="btn btnPrimary"
                        disabled={savingId === it.id}
                        onClick={() => savePrice(it.id)}
                      >
                        {savingId === it.id ? "Saving…" : "Save"}
                      </button>
                    </div>
                    <div className="muted" style={{ marginTop: 6 }}>
                      Current:{" "}
                      {it.current_price == null
                        ? "—"
                        : `Rs ${Number(it.current_price).toFixed(2)}`}
                    </div>
                  </td>

                  <td>
                    {it.is_active ? (
                      <span className="pill pillCredit">Active</span>
                    ) : (
                      <span className="pill pillDebit">Inactive</span>
                    )}
                  </td>

                  <td>
                    <button
                      className="btn btnDanger"
                      disabled={savingId === it.id}
                      onClick={() => toggleActive(it.id)}
                    >
                      {it.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}

              {items.length === 0 && (
                <tr>
                  <td
                    colSpan="6"
                    style={{ textAlign: "center", padding: 14 }}
                    className="muted"
                  >
                    No items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
