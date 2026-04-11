import { useState, Fragment } from "react";
import { apiGet, apiPatch, apiPost } from "../api/client";
import { formatMoney } from "../utils/format";
export default function LedgerTable({
  rows,
  onEdit,
  onVoid,
  items,
  scope,
  ownerId,
  onWorkspaceUpdate,
}) {
  const [expandedTx, setExpandedTx] = useState({});
  const [txItems, setTxItems] = useState({});
  const [loading, setLoading] = useState({});
  const [error, setError] = useState({});

  const [editOpen, setEditOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [activeTx, setActiveTx] = useState(null);
  const [editForm, setEditForm] = useState({
    created_at: "",
    notes: "",
    total_amount: "",
  });
  const [voidReason, setVoidReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const [editSaleOpen, setEditSaleOpen] = useState(false);
  const [editSaleTxId, setEditSaleTxId] = useState(null);
  const [editSaleRows, setEditSaleRows] = useState([]);

  async function toggleDetails(txId) {
    setExpandedTx((prev) => ({ ...prev, [txId]: !prev[txId] }));

    if (txItems[txId]) return;

    setLoading((prev) => ({ ...prev, [txId]: true }));
    setError((prev) => ({ ...prev, [txId]: "" }));

    try {
      const data = await apiGet(`/api/transactions/${txId}/items`);
      setTxItems((prev) => ({ ...prev, [txId]: data.items || [] }));
    } catch (e) {
      setError((prev) => ({ ...prev, [txId]: e.message }));
    } finally {
      setLoading((prev) => ({ ...prev, [txId]: false }));
    }
  }

  function typePill(type) {
    if (type === "PAYMENT")
      return <span className="pill pillCredit">PAYMENT</span>;
    if (type === "SALE") return <span className="pill pillDebit">SALE</span>;
    if (type === "SERVICE")
      return <span className="pill pillDebit">SERVICE</span>;
    if (type === "PURCHASE")
      return <span className="pill pillDebit">PURCHASE</span>;
    return <span className="pill">{type}</span>;
  }

  function openEdit(tx) {
    setActionError("");
    setActiveTx(tx);
    setEditForm({
      created_at: tx.created_at
        ? new Date(tx.created_at).toISOString().slice(0, 16)
        : "",
      notes: tx.description || "",
      total_amount:
        tx.type === "SALE"
          ? ""
          : tx.type === "PAYMENT"
            ? Number(tx.credit || 0)
            : Number(tx.debit || 0),
    });
    setEditOpen(true);
  }

  function openVoid(tx) {
    setActionError("");
    setActiveTx(tx);
    setVoidReason("");
    setVoidOpen(true);
  }

  function openEditSaleItems(txId) {
    const currentItems = txItems[txId] || [];
    setEditSaleRows(
      currentItems.map((it) => ({
        item_id: it.item_id,
        item_name: it.item_name,
        quantity: it.quantity,
        price: it.price,
      })),
    );
    setEditSaleTxId(txId);
    setEditSaleOpen(true);
  }
  function getBaseUrl() {
    if (scope === "customer") return `/api/workspace/customer/${ownerId}`;
    if (scope === "dealer") return `/api/dealer-workspace/dealer/${ownerId}`;
    throw new Error("Invalid scope for LedgerTable");
  }

  async function refreshWorkspace() {
    const base = getBaseUrl();
    // GET endpoints:
    // customer: /api/workspace/customer/:id
    // dealer:   /api/dealer-workspace/dealer/:dealerId
    const data = await apiGet(base);
    if (!data.ok) throw new Error(data.error || "Failed to refresh workspace");
    onWorkspaceUpdate && onWorkspaceUpdate(data.workspace);
  }

  async function submitEdit() {
    if (!activeTx) return;
    setActionBusy(true);
    setActionError("");

    try {
      const base = getBaseUrl();
      const txId = activeTx.id;

      // Backend expects: created_at, notes, total_amount (and maybe service_type later)
      const payload = {
        created_at: editForm.created_at
          ? new Date(editForm.created_at).toISOString()
          : null,
        notes: editForm.notes,
      };

      if (activeTx.type !== "SALE") {
        payload.total_amount = Number(editForm.total_amount);
      }

      // PATCH:
      // customer: /api/workspace/customer/:customerId/transactions/:txId
      // dealer:   /api/dealer-workspace/dealer/:dealerId/transactions/:txId
      const data = await apiPatch(`${base}/transactions/${txId}`, payload);

      if (!data.ok) throw new Error(data.error || "Edit failed");

      setEditOpen(false);
      setActiveTx(null);

      // Dealer route returns workspace already (in our backend changes)
      // Customer route currently returns { ok:true } only, so refresh
      if (data.workspace)
        onWorkspaceUpdate && onWorkspaceUpdate(data.workspace);
      else await refreshWorkspace();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setActionBusy(false);
    }
  }

  async function submitVoid() {
    if (!activeTx) return;
    setActionBusy(true);
    setActionError("");

    try {
      const base = getBaseUrl();
      const txId = activeTx.id;

      const data = await apiPost(`${base}/transactions/${txId}/void`, {
        reason: voidReason,
      });

      if (!data.ok) throw new Error(data.error || "Void failed");

      setVoidOpen(false);
      setActiveTx(null);

      if (data.workspace)
        onWorkspaceUpdate && onWorkspaceUpdate(data.workspace);
      else await refreshWorkspace();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setActionBusy(false);
    }
  }

  async function submitSaleItemsEdit() {
    if (!editSaleTxId) return;

    try {
      setActionBusy(true);

      await apiPatch(`/api/transactions/${editSaleTxId}/items`, {
        customer_id: ownerId,
        items: editSaleRows.map((r) => ({
          item_id: r.item_id,
          quantity: Number(r.quantity),
          price: Number(r.price),
        })),
      });

      setEditSaleOpen(false);
      setEditSaleTxId(null);

      // refresh workspace (ledger + totals)
      await refreshWorkspace();

      // reload items for this transaction
      const data = await apiGet(`/api/transactions/${editSaleTxId}/items`);
      setTxItems((prev) => ({
        ...prev,
        [editSaleTxId]: data.items || [],
      }));
    } catch (e) {
      setActionError(e.message);
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="cardHead">
        <div>
          <h3 className="cardTitle">Ledger</h3>
          <p className="cardSub">
            Generated from transactions (oldest → newest)
          </p>
        </div>
        <span className="pill">Rows: {rows.length}</span>
      </div>
      <div className="cardBody">
        {rows.length === 0 ? (
          <div className="sectionHint">No transactions yet.</div>
        ) : (
          <div className="tableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th style={{ width: 130 }}>Type</th>
                  <th>Description</th>
                  <th style={{ width: 120 }}>Debit</th>
                  <th style={{ width: 120 }}>Credit</th>
                  <th style={{ width: 120 }}>Balance</th>
                  <th style={{ width: 120 }}>Details</th>
                  <th style={{ width: 120 }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((r) => {
                  const isSale = r.type === "SALE";
                  const isOpen = !!expandedTx[r.id];

                  return (
                    <Fragment key={r.id}>
                      <tr>
                        <td>{new Date(r.created_at).toLocaleString()}</td>
                        <td>{typePill(r.type)}</td>
                        <td>
                          {r.description || <span className="muted">—</span>}
                        </td>
                        <td className={Number(r.debit) > 0 ? "numDebit" : ""}>
                          {Number(r.debit) > 0
                            ? `Rs ${formatMoney(r.debit)}`
                            : "—"}
                        </td>
                        <td className={Number(r.credit) > 0 ? "numCredit" : ""}>
                          {Number(r.credit) > 0
                            ? `Rs ${formatMoney(r.credit)}`
                            : "—"}
                        </td>
                        <td style={{ fontWeight: 800 }}>
                          Rs {formatMoney(r.balance || 0)}
                        </td>
                        <td>
                          {isSale ? (
                            <button
                              className="btn"
                              style={{ padding: "8px 10px" }}
                              onClick={() => toggleDetails(r.id)}
                            >
                              {isOpen ? "Hide" : "View"}
                            </button>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              className="btn"
                              style={{ padding: "8px 10px" }}
                              onClick={() => openEdit(r)}
                              disabled={actionBusy}
                            >
                              Edit
                            </button>

                            <button
                              className="btn"
                              style={{
                                padding: "8px 10px",
                                background: "#b00020",
                                color: "white",
                              }}
                              onClick={() => openVoid(r)}
                              disabled={actionBusy}
                            >
                              Void
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isSale && isOpen && (
                        <tr>
                          <td colSpan="8" style={{ padding: 0 }}>
                            <div
                              style={{
                                background: "var(--primary-soft)",
                                borderTop: "1px solid var(--border)",
                              }}
                            >
                              <div style={{ padding: 12 }}>
                                {loading[r.id] && (
                                  <div className="muted">Loading items…</div>
                                )}
                                {error[r.id] && (
                                  <div className="alertError">
                                    {error[r.id]}
                                  </div>
                                )}

                                {!loading[r.id] && !error[r.id] && (
                                  <>
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: 10,
                                      }}
                                    >
                                      <div style={{ fontWeight: 800 }}>
                                        Sale items
                                      </div>

                                      <button
                                        className="btn"
                                        style={{ padding: "6px 10px" }}
                                        onClick={() => openEditSaleItems(r.id)}
                                      >
                                        Edit Items
                                      </button>
                                    </div>

                                    {(txItems[r.id] || []).length === 0 ? (
                                      <div className="muted">
                                        No items found.
                                      </div>
                                    ) : (
                                      <div className="tableWrap">
                                        <table
                                          className="table"
                                          style={{ minWidth: 700 }}
                                        >
                                          <thead>
                                            <tr>
                                              <th>Item</th>
                                              <th style={{ width: 120 }}>
                                                Qty
                                              </th>
                                              <th style={{ width: 140 }}>
                                                Price
                                              </th>
                                              <th style={{ width: 140 }}>
                                                Total
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {(txItems[r.id] || []).map((it) => (
                                              <tr key={it.id}>
                                                <td>
                                                  {it.item_name}{" "}
                                                  {it.item_unit ? (
                                                    <span className="muted">
                                                      ({it.item_unit})
                                                    </span>
                                                  ) : null}
                                                </td>
                                                <td>{it.quantity}</td>
                                                <td>
                                                  Rs{" "}
                                                  {formatMoney(it.price || 0)}
                                                </td>
                                                <td className="numDebit">
                                                  Rs{" "}
                                                  {formatMoney(it.total || 0)}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* ===== EDIT MODAL ===== */}
      {editOpen && (
        <div className="modalBack">
          <div className="modal">
            <h3 style={{ marginTop: 0 }}>Edit Transaction</h3>

            {actionError && <div className="alertError">{actionError}</div>}

            <div className="muted" style={{ marginBottom: 10 }}>
              Type: <b>{activeTx?.type}</b>
              {activeTx?.type === "SALE" ? " (Sale amount is item-wise)" : ""}
            </div>

            <label>Date/Time</label>
            <input
              type="datetime-local"
              value={editForm.created_at}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  created_at: e.target.value,
                }))
              }
            />

            <label>Notes</label>
            <input
              value={editForm.notes}
              onChange={(e) =>
                setEditForm((p) => ({
                  ...p,
                  notes: e.target.value,
                }))
              }
            />

            {activeTx?.type !== "SALE" && (
              <>
                <label>Amount</label>
                <input
                  type="number"
                  value={editForm.total_amount}
                  onChange={(e) =>
                    setEditForm((p) => ({
                      ...p,
                      total_amount: e.target.value,
                    }))
                  }
                />
              </>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 12,
              }}
            >
              <button className="btn" onClick={() => setEditOpen(false)}>
                Cancel
              </button>

              <button className="btn" onClick={submitEdit}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ===== VOID MODAL ===== */}
      {voidOpen && (
        <div className="modalBack">
          <div className="modal">
            <h3 style={{ marginTop: 0 }}>Void Transaction</h3>

            {actionError && <div className="alertError">{actionError}</div>}

            <div className="muted" style={{ marginBottom: 10 }}>
              This removes it from ledger totals but keeps audit history.
            </div>

            <label>Reason</label>
            <input
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 12,
              }}
            >
              <button className="btn" onClick={() => setVoidOpen(false)}>
                Cancel
              </button>

              <button
                className="btn"
                style={{ background: "#b00020", color: "white" }}
                onClick={submitVoid}
              >
                Void
              </button>
            </div>
          </div>
        </div>
      )}
      {editSaleOpen && (
        <div className="modalBack">
          <div className="modal" style={{ width: 600 }}>
            <h3>Edit Sale Items</h3>

            <div className="tableWrap" style={{ marginTop: 12 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th style={{ width: 120 }}>Qty</th>
                    <th style={{ width: 140 }}>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {editSaleRows.map((row, idx) => (
                    <tr key={idx}>
                      <td>{row.item_name}</td>
                      <td>
                        <input
                          type="number"
                          value={row.quantity}
                          onChange={(e) => {
                            const updated = [...editSaleRows];
                            updated[idx].quantity = e.target.value;
                            setEditSaleRows(updated);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={row.price}
                          onChange={(e) => {
                            const updated = [...editSaleRows];
                            updated[idx].price = e.target.value;
                            setEditSaleRows(updated);
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 16,
              }}
            >
              <button className="btn" onClick={() => setEditSaleOpen(false)}>
                Cancel
              </button>

              <button
                className="btn"
                onClick={submitSaleItemsEdit}
                disabled={actionBusy}
              >
                {actionBusy ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
