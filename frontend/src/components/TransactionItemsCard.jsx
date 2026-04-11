import { useMemo, useState } from "react";

export default function TransactionItemsCard({
  mode = "sale",
  items,
  onSubmit,
}) {
  const isSale = mode === "sale";

  const title = isSale ? "Add Sale (Debit)" : "Purchase (Debit)";
  const subtitle = isSale
    ? "Customer credit sale with item-wise lines"
    : "Dealer stock purchase with item-wise lines";
  const notesPlaceholder = isSale
    ? "e.g. Cement + Rod, house builder credit..."
    : "e.g. Bill no / truck no / supplier note...";

  const saveText = isSale ? "Save Sale" : "Save Purchase";

  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState([{ item_id: "", quantity: 1, price: "" }]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  function getItem(id) {
    return items.find((it) => String(it.id) === String(id));
  }

  function updateRow(index, patch) {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    );
  }

  function addRow() {
    setRows((prev) => [...prev, { item_id: "", quantity: 1, price: "" }]);
  }

  function removeRow(index) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function rowTotal(r) {
    const q = Number(r.quantity);
    const p = Number(r.price);
    if (!Number.isFinite(q) || !Number.isFinite(p)) return 0;
    return q * p;
  }

  const total = useMemo(
    () => rows.reduce((sum, r) => sum + rowTotal(r), 0),
    [rows],
  );

  async function handleSave() {
    setErr("");

    const cleaned = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const itemId = Number(r.item_id);
      const qty = Number(r.quantity);
      const price = Number(r.price);

      if (!Number.isFinite(itemId) || itemId <= 0)
        return setErr(`Row ${i + 1}: Select an item`);
      if (!Number.isFinite(qty) || qty <= 0)
        return setErr(`Row ${i + 1}: Quantity must be > 0`);
      if (!Number.isFinite(price) || price < 0)
        return setErr(`Row ${i + 1}: Price must be >= 0`);

      cleaned.push({ item_id: itemId, quantity: qty, price });
    }

    setLoading(true);
    try {
      await onSubmit({ notes: notes.trim(), items: cleaned });
      setNotes("");
      setRows([{ item_id: "", quantity: 1, price: "" }]);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="cardHead">
        <div>
          <h3 className="cardTitle">{title}</h3>
          <p className="cardSub">{subtitle}</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="pill pillDebit">DEBIT</span>
          <span className="pill">
            Total:{" "}
            <strong style={{ marginLeft: 6, color: "var(--text)" }}>
              Rs {total.toFixed(2)}
            </strong>
          </span>
        </div>
      </div>

      <div className="cardBody">
        <div style={{ maxWidth: 760 }}>
          <div className="label">Notes (optional)</div>
          <input
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={notesPlaceholder}
          />
        </div>

        <div style={{ height: 12 }} />

        <div className="tableWrap">
          <table className="table" style={{ minWidth: 980 }}>
            <thead>
              <tr>
                <th>Item</th>
                <th style={{ width: 120 }}>Qty</th>
                <th style={{ width: 140 }}>Price</th>
                <th style={{ width: 160 }}>Line Total</th>
                <th style={{ width: 120 }}></th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r, idx) => {
                const selected = r.item_id ? getItem(r.item_id) : null;

                return (
                  <tr key={idx}>
                    <td>
                      <select
                        className="select"
                        value={r.item_id}
                        onChange={(e) => {
                          const newId = e.target.value;
                          const it = getItem(newId);
                          const autoPrice =
                            it?.current_price != null
                              ? String(it.current_price)
                              : "";
                          updateRow(idx, { item_id: newId, price: autoPrice });
                        }}
                      >
                        <option value="">Select item…</option>
                        {items.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name} {it.unit ? `(${it.unit})` : ""}
                          </option>
                        ))}
                      </select>

                      {selected?.current_price != null && (
                        <div className="muted" style={{ marginTop: 6 }}>
                          Current price: Rs {selected.current_price}
                        </div>
                      )}
                    </td>

                    <td>
                      <input
                        className="input"
                        value={r.quantity}
                        onChange={(e) =>
                          updateRow(idx, { quantity: e.target.value })
                        }
                      />
                    </td>

                    <td>
                      <input
                        className="input"
                        value={r.price}
                        onChange={(e) =>
                          updateRow(idx, { price: e.target.value })
                        }
                      />
                    </td>

                    <td className="numDebit">Rs {rowTotal(r).toFixed(2)}</td>

                    <td>
                      <button
                        className="btn btnDanger"
                        onClick={() => removeRow(idx)}
                        disabled={rows.length === 1}
                        style={{ padding: "8px 10px" }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {err && <div className="alertError">{err}</div>}

        <div
          style={{
            marginTop: 12,
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
          }}
        >
          <button className="btn" onClick={addRow} disabled={loading}>
            + Add Item
          </button>
          <button
            className="btn btnPrimary"
            onClick={handleSave}
            disabled={loading}
          >
            {loading ? "Saving…" : saveText}
          </button>
        </div>
      </div>
    </div>
  );
}
