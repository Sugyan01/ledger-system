import { useEffect, useState } from "react";
import { apiGet, apiPost } from "../api/client";
import "../styles/workspace.css";
import {
  editCustomerTransaction,
  voidCustomerTransaction,
} from "../api/client";
import LeftPanel from "../components/LeftPanel";
import WorkspaceHeader from "../components/WorkSpaceHeader";
import PaymentCard from "../components/PaymentCard";
import ServiceCard from "../components/ServiceCard";
import TransactionItemsCard from "../components/TransactionItemsCard";
import LedgerTable from "../components/LedgerTable";
import { printLedger } from "../utils/printLedger";
import { formatMoney } from "../utils/format";

export default function CustomerWorkspace() {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");

  // Search + create
  const [searchText, setSearchText] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [activeTx, setActiveTx] = useState(null);

  const [editForm, setEditForm] = useState({ date: "", notes: "", amount: "" });
  const [voidReason, setVoidReason] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [directoryCustomers, setDirectoryCustomers] = useState([]);

  const [dirSort, setDirSort] = useState("name_asc");

  function openEdit(tx) {
    setActiveTx(tx);
    setEditForm({
      date: tx.date?.slice(0, 10) || "", // assuming ISO date
      notes: tx.notes || "",
      amount:
        tx.type === "SALE" ? "" : (tx.credit > 0 ? tx.credit : tx.debit) || "",
    });
    setEditOpen(true);
  }

  function openVoid(tx) {
    setActiveTx(tx);
    setVoidReason("");
    setVoidOpen(true);
  }

  async function loadCustomerDirectory() {
    setDirectoryError("");
    setDirectoryLoading(true);
    try {
      // empty search = get all
      const data = await apiGet(`/api/customers?include_balance=1`);
      setDirectoryCustomers(data.customers || []);
    } catch (e) {
      setDirectoryError(e.message);
    } finally {
      setDirectoryLoading(false);
    }
  }

  useEffect(() => {
    loadCustomerDirectory();
  }, []);

  async function deleteLedger() {
    const customerId = workspace?.customer?.id;
    if (!customerId) return;

    setDeleteBusy(true);
    setDeleteErr("");

    try {
      const data = await apiPost(
        `/api/workspace/customer/${customerId}/delete-ledger`,
        {
          password: deletePassword,
          reason: "Customer ledger deleted",
        },
      );

      if (!data.ok) throw new Error(data.error || "Delete failed");

      setDeleteOpen(false);
      setDeletePassword("");

      // refresh workspace
      await loadWorkspace(customerId);
    } catch (e) {
      setDeleteErr(e.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function submitEdit() {
    if (!activeTx) return;

    const payload = {
      id: activeTx.id,
      customerId: selectedCustomer.id, // you already have selected customer
      date: editForm.date || null,
      notes: editForm.notes || null,
      amount: activeTx.type === "SALE" ? null : Number(editForm.amount),
    };

    await editCustomerTransaction(payload);

    setEditOpen(false);
    setActiveTx(null);

    await loadCustomerLedger(); // <-- use YOUR existing function that fetches ledger + summary
  }

  async function submitVoid() {
    if (!activeTx) return;

    await voidCustomerTransaction({
      id: activeTx.id,
      customerId: selectedCustomer.id,
      reason: voidReason,
    });

    setVoidOpen(false);
    setActiveTx(null);

    await loadCustomerLedger(); // <-- re-fetch
  }

  async function loadWorkspace(customerId) {
    setWorkspaceError("");
    setLoading(true);
    try {
      const data = await apiGet(`/api/workspace/customer/${customerId}`);
      setWorkspace(data.workspace);
    } catch (e) {
      setWorkspace(null);
      setWorkspaceError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function searchCustomers(q) {
    const query = q.trim();
    setSearchError("");
    setSearchLoading(true);
    try {
      if (!query) {
        setSearchResults([]);
        return;
      }
      const data = await apiGet(
        `/api/customers?search=${encodeURIComponent(query)}`,
      );
      setSearchResults(data.customers || []);
    } catch (e) {
      setSearchError(e.message);
    } finally {
      setSearchLoading(false);
    }
  }

  async function createCustomer({ name, phone, address }) {
    setCreateError("");
    setCreateLoading(true);
    try {
      const data = await apiPost(`/api/workspace/customer`, {
        name,
        phone: phone || null,
        address: address || null,
      });

      await loadWorkspace(data.customer.id);

      // reset left panel
      setSearchText("");
      setSearchResults([]);
    } catch (e) {
      setCreateError(e.message);
    } finally {
      setCreateLoading(false);
    }
  }

  async function addPayment({ amount, notes }) {
    const customerId = workspace?.customer?.id;
    if (!customerId) return;

    const data = await apiPost(
      `/api/workspace/customer/${customerId}/payment-and-refresh`,
      {
        amount,
        notes: notes || null,
      },
    );
    setWorkspace(data.workspace);
  }

  async function addService({ service_type, amount, notes }) {
    const customerId = workspace?.customer?.id;
    if (!customerId) return;

    const data = await apiPost(
      `/api/workspace/customer/${customerId}/service-and-refresh`,
      {
        service_type,
        amount,
        notes: notes || null,
      },
    );
    setWorkspace(data.workspace);
  }

  async function addSale({ notes, items }) {
    const customerId = workspace?.customer?.id;
    if (!customerId) return;

    const data = await apiPost(
      `/api/workspace/customer/${customerId}/sale-and-refresh`,
      {
        notes: notes || null,
        items,
      },
    );
    setWorkspace(data.workspace);
  }

  function closeWorkspace() {
    setWorkspace(null);
    setWorkspaceError("");
    setLoading(false);

    // bring search back clean
    setSearchText("");
    setSearchResults([]);
    setSearchError("");

    loadCustomerDirectory();
  }

  const sortedDirectory = [...directoryCustomers].sort((a, b) => {
    const ba = Number(a.closing_balance || 0);
    const bb = Number(b.closing_balance || 0);

    if (dirSort === "balance_desc") return bb - ba;
    if (dirSort === "balance_asc") return ba - bb;
    return (a.name || "").localeCompare(b.name || "");
  });

  const groupedByLetter =
    dirSort === "name_asc"
      ? sortedDirectory.reduce((acc, c) => {
          const first = (c.name || "?").trim().charAt(0).toUpperCase() || "?";
          if (!acc[first]) acc[first] = [];
          acc[first].push(c);
          return acc;
        }, {})
      : null;

  return (
    <div className="grid">
      <LeftPanel
        selectedCustomer={workspace?.customer || null}
        onCloseLedger={closeWorkspace}
        searchText={searchText}
        searchLoading={searchLoading}
        searchError={searchError}
        searchResults={searchResults}
        onSearch={(v) => {
          setSearchText(v);
          searchCustomers(v);
        }}
        onSelectCustomer={(id) => {
          loadWorkspace(id);
          setSearchText("");
          setSearchResults([]);
        }}
        onCreateCustomer={async (payload) => {
          await createCustomer(payload);
          setSearchText("");
          setSearchResults([]);
        }}
        createLoading={createLoading}
        createError={createError}
      />

      <section className="card">
        <div className="cardBody">
          {!workspace && !loading && (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div className="dirHeader">
                  <h3 className="dirTitle">Customer List</h3>
                </div>
                <select
                  className="input"
                  style={{ width: 210 }}
                  value={dirSort}
                  onChange={(e) => setDirSort(e.target.value)}
                >
                  <option value="name_asc">A → Z</option>
                  <option value="balance_desc">Balance: High → Low</option>
                  <option value="balance_asc">Balance: Low → High</option>
                </select>
                <button
                  className="btn"
                  onClick={loadCustomerDirectory}
                  disabled={directoryLoading}
                >
                  {directoryLoading ? "Loading…" : "Refresh"}
                </button>
              </div>

              {directoryError && (
                <div className="alertError" style={{ marginTop: 12 }}>
                  {directoryError}
                </div>
              )}

              {!directoryLoading && directoryCustomers.length === 0 && (
                <div className="sectionHint" style={{ marginTop: 12 }}>
                  No customers found.
                </div>
              )}

              {!directoryLoading &&
                directoryCustomers.length > 0 &&
                dirSort == "name_asc" && (
                  <div className="dirWrap" style={{ marginTop: 12 }}>
                    {Object.entries(
                      directoryCustomers.reduce((acc, c) => {
                        const first =
                          (c.name || "?").trim().charAt(0).toUpperCase() || "?";
                        if (!acc[first]) acc[first] = [];
                        acc[first].push(c);
                        return acc;
                      }, {}),
                    )
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([letter, list]) => (
                        <div key={letter} className="dirSection">
                          <div className="dirSectionHead">
                            <div className="dirCount">{list.length} </div>
                          </div>

                          <div className="dirList">
                            {list
                              .sort((x, y) =>
                                (x.name || "").localeCompare(y.name || ""),
                              )
                              .map((c) => (
                                <button
                                  key={c.id}
                                  className="dirRow"
                                  onClick={() => loadWorkspace(c.id)}
                                >
                                  <div className="dirLeft">
                                    <div className="dirAvatar">
                                      {(c.name || "?")
                                        .trim()
                                        .charAt(0)
                                        .toUpperCase()}
                                    </div>

                                    <div style={{ minWidth: 0 }}>
                                      <div className="dirName">{c.name}</div>
                                      <div className="dirMeta">
                                        {c.phone || "-"}{" "}
                                        {c.address ? `• ${c.address}` : ""}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="dirRight">
                                    <span
                                      className="dirHintPill"
                                      style={{
                                        borderColor: "var(--border)",
                                        color:
                                          Number(c.closing_balance || 0) > 0
                                            ? "var(--debit)"
                                            : "var(--credit)",
                                        fontWeight: 900,
                                      }}
                                      title="Closing balance"
                                    >
                                      Rs {formatMoney(c.closing_balance || 0)}
                                    </span>
                                    <span className="dirHintPill">Open</span>
                                    <span>→</span>
                                  </div>
                                </button>
                              ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
            </div>
          )}

          {dirSort !== "name_asc" && (
            <div className="dirSection">
              <div className="dirSectionHead">
                <div className="dirLetter">Sorted by balance</div>
                <div className="dirCount">{sortedDirectory.length}</div>
              </div>

              <div className="dirList">
                {sortedDirectory.map((c) => (
                  <button
                    key={c.id}
                    className="dirRow"
                    onClick={() => loadWorkspace(c.id)}
                  >
                    <div className="dirLeft">
                      <div className="dirAvatar">
                        {(c.name || "?").trim().charAt(0).toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="dirName">{c.name}</div>
                        <div className="dirMeta">
                          {c.phone || "-"} {c.address ? `• ${c.address}` : ""}
                        </div>
                      </div>
                    </div>

                    <div className="dirRight">
                      <span
                        className="dirHintPill"
                        style={{
                          color:
                            Number(c.closing_balance || 0) > 0
                              ? "var(--debit)"
                              : "var(--credit)",
                          fontWeight: 900,
                        }}
                      >
                        Rs {formatMoney(c.closing_balance || 0)}
                      </span>
                      <span className="dirHintPill">Open</span>
                      <span>→</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && <div className="sectionHint">Loading workspace…</div>}

          {workspaceError && <div className="alertError">{workspaceError}</div>}

          {workspace && (
            <>
              <div style={{ margin: 12, width: "100%" }}></div>

              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <button
                  className="btn"
                  style={{
                    background: "#54a54d",
                    marginBottom: 5,
                    color: "white",
                  }}
                  onClick={() =>
                    window.open(
                      `/api/workspace/customer/${workspace.customer.id}/export`,
                      "_blank",
                    )
                  }
                >
                  Export (CSV)
                </button>

                <button
                  className="btn"
                  style={{
                    background: "#2b6adf",
                    marginBottom: 5,
                    color: "white",
                  }}
                  onClick={() =>
                    printLedger({
                      title: "Customer Ledger",
                      subtitle: workspace.customer.name,
                      rows: workspace.ledger || [],
                      closing: workspace.closing_balance,
                    })
                  }
                >
                  Print
                </button>

                <button
                  className="btn btnDanger"
                  style={{
                    background: "#e94343",
                    marginBottom: 5,
                    color: "white",
                  }}
                  onClick={() => {
                    setDeleteErr("");
                    setDeleteOpen(true);
                  }}
                >
                  Delete Ledger
                </button>
              </div>
              <WorkspaceHeader
                customer={workspace.customer}
                closing={workspace.closing_balance}
                ledger={workspace.ledger || []}
              />

              <div
                style={{
                  display: "flex",
                  alignContent: "end",
                  gap: 16,
                  flexWrap: "wrap",
                  marginTop: 14,
                }}
              >
                <div style={{ flex: "1 1 380px" }}>
                  <PaymentCard onSubmit={addPayment} />
                </div>
                <div style={{ flex: "1 1 380px" }}>
                  <ServiceCard onSubmit={addService} />
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <TransactionItemsCard
                  mode="sale"
                  items={workspace.items || []}
                  onSubmit={addSale}
                />
              </div>

              <div style={{ marginTop: 16 }}>
                <LedgerTable
                  rows={workspace.ledger}
                  items={workspace.items}
                  scope="customer"
                  ownerId={workspace.customer.id}
                  onWorkspaceUpdate={(ws) => setWorkspace(ws)}
                />
              </div>
            </>
          )}

          {editOpen && (
            <div className="modalBack">
              <div className="modal">
                <h3>Edit Transaction</h3>
                <p style={{ opacity: 0.8 }}>
                  Type: <b>{activeTx?.type}</b>
                  {activeTx?.type === "SALE" &&
                    " (Sale amount is item-wise, so only date/notes here)"}
                </p>

                <label>Date</label>
                <input
                  type="date"
                  value={editForm.date}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, date: e.target.value }))
                  }
                />

                <label>Notes</label>
                <input
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, notes: e.target.value }))
                  }
                />

                {activeTx?.type !== "SALE" && (
                  <>
                    <label>Amount</label>
                    <input
                      type="number"
                      value={editForm.amount}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, amount: e.target.value }))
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
                  <button onClick={() => setEditOpen(false)}>Cancel</button>
                  <button onClick={submitEdit}>Save</button>
                </div>
              </div>
            </div>
          )}

          {voidOpen && (
            <div className="modalBack">
              <div className="modal">
                <h3>Void Transaction</h3>
                <p style={{ opacity: 0.8 }}>
                  This removes it from the ledger but keeps it in history.
                </p>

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
                  <button onClick={() => setVoidOpen(false)}>Cancel</button>
                  <button
                    onClick={submitVoid}
                    style={{ background: "#b00020", color: "white" }}
                  >
                    Void
                  </button>
                </div>
              </div>
            </div>
          )}

          {deleteOpen && (
            <div className="modalBack">
              <div className="modal">
                <h3 style={{ marginTop: 0 }}>Delete Customer Ledger</h3>

                <div className="muted" style={{ marginBottom: 10 }}>
                  This will void ALL transactions for this customer
                  (audit-safe). Continue only if you are sure.
                </div>

                {deleteErr && <div className="alertError">{deleteErr}</div>}

                <label>Confirm Password</label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter delete password"
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 8,
                    marginTop: 12,
                  }}
                >
                  <button
                    className="btn"
                    onClick={() => setDeleteOpen(false)}
                    disabled={deleteBusy}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn btnDanger"
                    onClick={deleteLedger}
                    disabled={deleteBusy}
                  >
                    {deleteBusy ? "Deleting…" : "Confirm Delete"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
