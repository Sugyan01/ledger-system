import { useState, useEffect } from "react";
import { apiGet, apiPost } from "../api/client";
import LedgerTable from "../components/LedgerTable";
import DealerWorkspaceHeader from "../components/DealerWorkspaceHeader";
import TransactionItemsCard from "../components/TransactionItemsCard";
import PaymentCard from "../components/PaymentCard";
import DealerPurchaseCard from "../components/DealerPurchaseCard";
import { printLedger } from "../utils/printLedger";
import { formatMoney } from "../utils/format";
export default function DealersWorkspace() {
  const [workspace, setWorkspace] = useState(null);

  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState([]);
  const [err, setErr] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  const [includeInactive, setIncludeInactive] = useState(false);

  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [directoryDealers, setDirectoryDealers] = useState([]);

  const [dirSort, setDirSort] = useState("name_asc");

  const sortedDirectory = [...directoryDealers].sort((a, b) => {
    const ba = Number(a.closing_balance || 0);
    const bb = Number(b.closing_balance || 0);

    if (dirSort === "balance_desc") return bb - ba;
    if (dirSort === "balance_asc") return ba - bb;
    return (a.name || "").localeCompare(b.name || "");
  });

  async function loadDealerDirectory() {
    setDirectoryError("");
    setDirectoryLoading(true);
    try {
      // empty search = all dealers
      const data = await apiGet(`/api/dealers?include_balance=1`);
      setDirectoryDealers(data.dealers || []);
    } catch (e) {
      setDirectoryError(e.message);
    } finally {
      setDirectoryLoading(false);
    }
  }

  useEffect(() => {
    loadDealerDirectory();
  }, []);

  async function searchDealers(v) {
    setErr("");
    const q = v.trim();
    if (!q) return setResults([]);

    try {
      const data = await apiGet(
        `/api/dealers?search=${encodeURIComponent(q)}&include_inactive=${includeInactive ? "1" : "0"}`,
      );
      setResults(data.dealers || []);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function loadDealer(id) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setErr("");
    try {
      const data = await apiGet(`/api/dealer-workspace/dealer/${id}`);
      setWorkspace(data.workspace);
      setSearchText("");
      setResults([]);
    } catch (e) {
      setErr(e.message);
    }
  }

  function closeDealer() {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setWorkspace(null);
    setSearchText("");
    setResults([]);
    setErr("");
    loadDealerDirectory();
  }

  async function createDealer() {
    setCreateErr("");
    const n = name.trim();
    if (!n) return setCreateErr("Name required");

    setCreating(true);
    try {
      const data = await apiPost("/api/dealers", {
        name: n,
        phone: phone.trim(),
        address: address.trim(),
      });

      setName("");
      setPhone("");
      setAddress("");
      await loadDealer(data.dealer.id);
    } catch (e) {
      setCreateErr(e.message);
    } finally {
      setCreating(false);
    }
  }

  async function addDealerPayment({ amount, notes }) {
    const id = workspace?.dealer?.id;
    if (!id) return;
    const data = await apiPost(
      `/api/dealer-workspace/dealer/${id}/payment-and-refresh`,
      { amount, notes },
    );
    setWorkspace(data.workspace);
  }

  async function addPurchase({ amount, notes }) {
    const id = workspace?.dealer?.id;
    if (!id) return;
    const data = await apiPost(
      `/api/dealer-workspace/dealer/${id}/purchase-and-refresh`,
      {
        amount,
        notes,
      },
    );
    setWorkspace(data.workspace);
  }

  async function deleteLedger() {
    const dealerId = workspace?.dealer?.id;
    if (!dealerId) return;

    setDeleteBusy(true);
    setDeleteErr("");

    try {
      const data = await apiPost(
        `/api/dealer-workspace/dealer/${dealerId}/delete-ledger`,
        {
          password: deletePassword,
          reason: "Dealer ledger deleted",
        },
      );

      if (!data.ok) throw new Error(data.error || "Delete failed");

      setDeleteOpen(false);
      setDeletePassword("");

      // reload dealer workspace
      const fresh = await apiGet(`/api/dealer-workspace/dealer/${dealerId}`);
      setWorkspace(fresh.workspace);
    } catch (e) {
      setDeleteErr(e.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div
      className={`grid dealerWorkspacePage ${workspace?.dealer ? "dealerWorkspaceFull" : ""}`}
    >
      {/* Left */}
      <aside
        className={`card dealerDirectoryPanel ${workspace?.dealer ? "dealerDirectoryHidden" : ""}`}
      >
        <div className="cardHead">
          <div>
            <h3 className="cardTitle">Dealers</h3>
            <p className="cardSub">Search or create a supplier</p>
          </div>
        </div>
        <label
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            marginTop: 10,
          }}
        >
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => {
              setIncludeInactive(e.target.checked);
              if (searchText.trim()) searchDealers(searchText);
            }}
          />
          <span className="muted">Show inactive</span>
        </label>

        <div className="cardBody">
          {workspace?.dealer ? (
            <>
              <div
                style={{
                  border: "1px solid var(--border)",
                  background: "var(--primary-soft)",
                  borderRadius: 14,
                  padding: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <div className="muted">Opened dealer ledger</div>
                  <div style={{ fontWeight: 900, marginTop: 2 }}>
                    {workspace.dealer.name}
                  </div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    {workspace.dealer.phone || "-"}{" "}
                    {workspace.dealer.address
                      ? `• ${workspace.dealer.address}`
                      : ""}
                  </div>
                </div>

                <button className="btn btnDanger" onClick={closeDealer}>
                  Close
                </button>
              </div>
              <div className="muted" style={{ marginTop: 12 }}>
                Close this to search/create another dealer.
              </div>
            </>
          ) : (
            <>
              <div className="label">Search</div>
              <input
                className="input"
                value={searchText}
                onChange={(e) => {
                  const v = e.target.value;
                  setSearchText(v);
                  searchDealers(v);
                }}
                placeholder="Dealer name or phone…"
              />

              {err && <div className="alertError">{err}</div>}

              {results.length > 0 && (
                <div
                  style={{
                    marginTop: 12,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div className="muted">Results ({results.length})</div>
                  {results.map((d) => (
                    <button
                      key={d.id}
                      className="btn"
                      style={{
                        textAlign: "left",
                        padding: 12,
                        borderRadius: 14,
                      }}
                      onClick={() => loadDealer(d.id)}
                    >
                      <div style={{ fontWeight: 800 }}>{d.name}</div>
                      <div className="muted" style={{ marginTop: 4 }}>
                        {d.phone || "-"} {d.address ? `• ${d.address}` : ""}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ height: 16 }} />
              <div
                style={{
                  height: 1,
                  background: "var(--border)",
                  margin: "6px 0 14px",
                }}
              />

              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>
                Create dealer
              </h4>
              <p className="muted" style={{ marginTop: 6 }}>
                Unit-wise purchases will be recorded in the ledger.
              </p>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  marginTop: 10,
                }}
              >
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dealer name *"
                />
                <input
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (optional)"
                />
                <input
                  className="input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Address (optional)"
                />

                {createErr && <div className="alertError">{createErr}</div>}

                <button
                  className="btn btnPrimary"
                  onClick={createDealer}
                  disabled={creating}
                >
                  {creating ? "Creating…" : "Create & Open"}
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Right */}
      <section className="card">
        <div className="cardBody">
          {!workspace ? (
            <section className="customerDirectory">
              <div className="customerPageHeading">
                <div>
                  <span className="customerEyebrow">DEALER MANAGEMENT</span>
                  <h2>Dealer Directory</h2>
                  <p>
                    Browse dealer accounts and keep track of outstanding
                    creditors.
                  </p>
                </div>

                <div className="customerDirectoryControls">
                  <select
                    className="input customerSortSelect"
                    value={dirSort}
                    onChange={(e) => setDirSort(e.target.value)}
                  >
                    <option value="name_asc">Name: A–Z</option>
                    <option value="balance_desc">Balance: High to Low</option>
                    <option value="balance_asc">Balance: Low to High</option>
                  </select>

                  <button
                    className="btn"
                    onClick={loadDealerDirectory}
                    disabled={directoryLoading}
                  >
                    {directoryLoading ? "Refreshing…" : "↻ Refresh"}
                  </button>
                </div>
              </div>

              <div className="customerDirectorySummary">
                <div className="directorySummaryItem">
                  <span className="directorySummaryLabel">Total Dealers</span>
                  <strong>{directoryDealers.length}</strong>
                </div>

                <div className="directorySummaryItem">
                  <span className="directorySummaryLabel">
                    Outstanding Creditors
                  </span>
                  <strong>
                    Rs{" "}
                    {formatMoney(
                      directoryDealers.reduce(
                        (total, dealer) =>
                          total +
                          Math.max(0, Number(dealer.closing_balance || 0)),
                        0,
                      ),
                    )}
                  </strong>
                </div>
              </div>

              {directoryError && (
                <div className="alertError customerError">{directoryError}</div>
              )}

              {directoryLoading && (
                <div className="customerEmptyState">
                  <div className="customerLoadingIcon">↻</div>
                  <strong>Loading dealers</strong>
                  <p>Please wait while we fetch your dealer directory.</p>
                </div>
              )}

              {!directoryLoading && directoryDealers.length === 0 && (
                <div className="customerEmptyState">
                  <div className="customerEmptyIcon">♙</div>
                  <strong>No dealers yet</strong>
                  <p>
                    Search for an existing dealer or create a new account using
                    the panel on the left.
                  </p>
                </div>
              )}

              {!directoryLoading && directoryDealers.length > 0 && (
                <div className="customerDirectoryList">
                  {dirSort === "name_asc" ? (
                    Object.entries(
                      directoryDealers.reduce((acc, dealer) => {
                        const letter =
                          (dealer.name || "?").trim().charAt(0).toUpperCase() ||
                          "?";
                        if (!acc[letter]) acc[letter] = [];
                        acc[letter].push(dealer);
                        return acc;
                      }, {}),
                    )
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([letter, dealers]) => (
                        <div className="dirSection" key={letter}>
                          <div className="dirSectionHead">
                            <span className="dirLetter">{letter}</span>
                            <span className="dirCount">
                              {dealers.length} dealers
                            </span>
                          </div>

                          <div className="dirList">
                            {dealers
                              .sort((a, b) =>
                                (a.name || "").localeCompare(b.name || ""),
                              )
                              .map((dealer) => (
                                <button
                                  key={dealer.id}
                                  className="dirRow"
                                  onClick={() => loadDealer(dealer.id)}
                                >
                                  <div className="dirLeft">
                                    <div className="dirAvatar">
                                      {(dealer.name || "?")
                                        .trim()
                                        .charAt(0)
                                        .toUpperCase()}
                                    </div>

                                    <div className="customerDirectoryInfo">
                                      <div className="dirName">
                                        {dealer.name}
                                      </div>
                                      <div className="dirMeta">
                                        {dealer.phone || "No phone"}
                                        {dealer.address
                                          ? ` · ${dealer.address}`
                                          : ""}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="dirRight">
                                    <span
                                      className={`dirHintPill ${
                                        Number(dealer.closing_balance || 0) > 0
                                          ? "customerBalanceDue"
                                          : Number(
                                                dealer.closing_balance || 0,
                                              ) < 0
                                            ? "customerBalanceAdvance"
                                            : "customerBalanceClear"
                                      }`}
                                    >
                                      Rs{" "}
                                      {formatMoney(dealer.closing_balance || 0)}
                                    </span>

                                    <span className="customerOpenLabel">
                                      Open account →
                                    </span>
                                  </div>
                                </button>
                              ))}
                          </div>
                        </div>
                      ))
                  ) : (
                    <div className="dirSection">
                      <div className="dirSectionHead">
                        <span className="dirLetter">
                          Sorted by outstanding balance
                        </span>
                        <span className="dirCount">
                          {sortedDirectory.length} dealers
                        </span>
                      </div>

                      <div className="dirList">
                        {sortedDirectory.map((dealer) => (
                          <button
                            key={dealer.id}
                            className="dirRow"
                            onClick={() => loadDealer(dealer.id)}
                          >
                            <div className="dirLeft">
                              <div className="dirAvatar">
                                {(dealer.name || "?")
                                  .trim()
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div className="customerDirectoryInfo">
                                <div className="dirName">{dealer.name}</div>
                                <div className="dirMeta">
                                  {dealer.phone || "No phone"}
                                  {dealer.address ? ` · ${dealer.address}` : ""}
                                </div>
                              </div>
                            </div>

                            <div className="dirRight">
                              <span
                                className={`dirHintPill ${
                                  Number(dealer.closing_balance || 0) > 0
                                    ? "customerBalanceDue"
                                    : Number(dealer.closing_balance || 0) < 0
                                      ? "customerBalanceAdvance"
                                      : "customerBalanceClear"
                                }`}
                              >
                                Rs {formatMoney(dealer.closing_balance || 0)}
                              </span>

                              <span className="customerOpenLabel">
                                Open account →
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          ) : (
            <div className="customerLedgerPage">
              <button className="customerBackButton" onClick={closeDealer}>
                ← Back to Dealer Directory
              </button>

              <div className="customerLedgerTop">
                <div>
                  <span className="customerEyebrow">
                    DEALER ACCOUNT / LEDGER
                  </span>
                  <h2>{workspace.dealer.name}</h2>
                  <p>
                    Manage dealer payments, purchases and account transactions.
                  </p>
                </div>

                <div className="customerLedgerActions">
                  <button
                    className="btn customerExportButton"
                    onClick={() =>
                      window.open(
                        `/api/dealer-workspace/dealer/${workspace.dealer.id}/export`,
                        "_blank",
                      )
                    }
                  >
                    ↓ Export CSV
                  </button>

                  <button
                    className="btn customerPrintButton"
                    onClick={() =>
                      printLedger({
                        title: "Dealer Ledger",
                        subtitle: workspace.dealer.name,
                        rows: workspace.ledger || [],
                        closing: workspace.closing_balance,
                      })
                    }
                  >
                    Print Ledger
                  </button>

                  <button
                    className="btn btnDanger customerDeleteButton"
                    onClick={() => {
                      setDeleteErr("");
                      setDeletePassword("");
                      setDeleteOpen(true);
                    }}
                  >
                    Delete Ledger
                  </button>
                </div>
              </div>

              <DealerWorkspaceHeader
                dealer={workspace.dealer}
                closing={workspace.closing_balance}
                ledger={workspace.ledger || []}
              />

              <div style={{ marginTop: 16 }}>
                <PaymentCard onSubmit={addDealerPayment} />
              </div>

              <div style={{ marginTop: 16 }}>
                <DealerPurchaseCard onSubmit={addPurchase} />
              </div>

              <div style={{ marginTop: 16 }}>
                <LedgerTable
                  rows={workspace.ledger}
                  scope="dealer"
                  ownerId={workspace.dealer.id}
                  onWorkspaceUpdate={(ws) => setWorkspace(ws)}
                />
              </div>
            </div>
          )}
        </div>
        {deleteOpen && (
          <div className="modalBack">
            <div className="modal">
              <h3 style={{ marginTop: 0 }}>Delete Dealer Ledger</h3>

              <div className="muted" style={{ marginBottom: 10 }}>
                This will void ALL transactions for this dealer (audit-safe).
                Continue only if you are sure.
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
      </section>
    </div>
  );
}
