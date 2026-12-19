import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../api/client";
import "../styles/workspace.css";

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

  // Customer search
  const [searchText, setSearchText] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  // Customer creation
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  // Customer directory
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState("");
  const [directoryCustomers, setDirectoryCustomers] = useState([]);
  const [dirSort, setDirSort] = useState("name_asc");

  // Delete ledger
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  // Load customer directory
  async function loadCustomerDirectory() {
    setDirectoryError("");
    setDirectoryLoading(true);

    try {
      const data = await apiGet("/api/customers?include_balance=1");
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

  // Load individual customer workspace
  async function loadWorkspace(customerId) {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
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

  // Search customers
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

  // Create customer
  async function createCustomer({ name, phone, address }) {
    setCreateError("");
    setCreateLoading(true);

    try {
      const data = await apiPost("/api/workspace/customer", {
        name,
        phone: phone || null,
        address: address || null,
      });

      await loadWorkspace(data.customer.id);

      setSearchText("");
      setSearchResults([]);

      await loadCustomerDirectory();
    } catch (e) {
      setCreateError(e.message);
    } finally {
      setCreateLoading(false);
    }
  }

  // Add customer payment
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
    await loadCustomerDirectory();
  }

  // Add customer service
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
    await loadCustomerDirectory();
  }

  // Add customer sale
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
    await loadCustomerDirectory();
  }

  // Delete customer ledger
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

      if (!data.ok) {
        throw new Error(data.error || "Delete failed");
      }

      setDeleteOpen(false);
      setDeletePassword("");

      await loadWorkspace(customerId);
      await loadCustomerDirectory();
    } catch (e) {
      setDeleteErr(e.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  // Close customer workspace
  function closeWorkspace() {
    setWorkspace(null);
    setWorkspaceError("");
    setLoading(false);

    setSearchText("");
    setSearchResults([]);
    setSearchError("");

    loadCustomerDirectory();
  }

  // Sort customer directory
  const sortedDirectory = useMemo(() => {
    return [...directoryCustomers].sort((a, b) => {
      const balanceA = Number(a.closing_balance || 0);
      const balanceB = Number(b.closing_balance || 0);

      if (dirSort === "balance_desc") {
        return balanceB - balanceA;
      }

      if (dirSort === "balance_asc") {
        return balanceA - balanceB;
      }

      return (a.name || "").localeCompare(b.name || "");
    });
  }, [directoryCustomers, dirSort]);

  // Group customers alphabetically
  const groupedByLetter = useMemo(() => {
    if (dirSort !== "name_asc") return {};

    return sortedDirectory.reduce((acc, customer) => {
      const letter =
        (customer.name || "?").trim().charAt(0).toUpperCase() || "?";

      if (!acc[letter]) acc[letter] = [];
      acc[letter].push(customer);

      return acc;
    }, {});
  }, [sortedDirectory, dirSort]);

  return (
    <div
      className={`customerWorkspacePage ${
        workspace ? "customerWorkspacePageFull" : ""
      }`}
    >
      {!workspace && (
        <LeftPanel
          selectedCustomer={workspace?.customer || null}
          onCloseLedger={closeWorkspace}
          searchText={searchText}
          searchLoading={searchLoading}
          searchError={searchError}
          searchResults={searchResults}
          onSearch={(value) => {
            setSearchText(value);
            searchCustomers(value);
          }}
          onSelectCustomer={(id) => {
            loadWorkspace(id);
            setSearchText("");
            setSearchResults([]);
          }}
          onCreateCustomer={createCustomer}
          createLoading={createLoading}
          createError={createError}
        />
      )}

      <main className="customerMain">
        {!workspace && !loading && (
          <section className="customerDirectory">
            <div className="customerPageHeading">
              <div>
                <span className="customerEyebrow">CUSTOMER MANAGEMENT</span>
                <h2>Customer Directory</h2>
                <p>
                  Browse customer accounts and keep track of outstanding
                  balances.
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
                  onClick={loadCustomerDirectory}
                  disabled={directoryLoading}
                >
                  {directoryLoading ? "Refreshing…" : "↻ Refresh"}
                </button>
              </div>
            </div>

            <div className="customerDirectorySummary">
              <div className="directorySummaryItem">
                <span className="directorySummaryLabel">Total Customers</span>
                <strong>{directoryCustomers.length}</strong>
              </div>

              <div className="directorySummaryItem">
                <span className="directorySummaryLabel">
                  Outstanding Receivables
                </span>
                <strong>
                  Rs{" "}
                  {formatMoney(
                    directoryCustomers.reduce(
                      (total, customer) =>
                        total +
                        Math.max(0, Number(customer.closing_balance || 0)),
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
                <strong>Loading customers</strong>
                <p>Please wait while we fetch your customer directory.</p>
              </div>
            )}

            {!directoryLoading && directoryCustomers.length === 0 && (
              <div className="customerEmptyState">
                <div className="customerEmptyIcon">♙</div>
                <strong>No customers yet</strong>
                <p>
                  Search for an existing customer or create a new account using
                  the panel on the left.
                </p>
              </div>
            )}

            {!directoryLoading && directoryCustomers.length > 0 && (
              <div className="customerDirectoryList">
                {dirSort === "name_asc" ? (
                  Object.entries(groupedByLetter).map(([letter, customers]) => (
                    <div className="dirSection" key={letter}>
                      <div className="dirSectionHead">
                        <span className="dirLetter">{letter}</span>
                        <span className="dirCount">
                          {customers.length} customers
                        </span>
                      </div>

                      <div className="dirList">
                        {customers.map((customer) => (
                          <button
                            key={customer.id}
                            className="dirRow"
                            onClick={() => loadWorkspace(customer.id)}
                          >
                            <div className="dirLeft">
                              <div className="dirAvatar">
                                {(customer.name || "?")
                                  .trim()
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div className="customerDirectoryInfo">
                                <div className="dirName">{customer.name}</div>
                                <div className="dirMeta">
                                  {customer.phone || "No phone"}
                                  {customer.address
                                    ? ` · ${customer.address}`
                                    : ""}
                                </div>
                              </div>
                            </div>

                            <div className="dirRight">
                              <span
                                className={`dirHintPill ${
                                  Number(customer.closing_balance || 0) > 0
                                    ? "customerBalanceDue"
                                    : Number(customer.closing_balance || 0) < 0
                                      ? "customerBalanceAdvance"
                                      : "customerBalanceClear"
                                }`}
                              >
                                Rs {formatMoney(customer.closing_balance || 0)}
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
                        {sortedDirectory.length} customers
                      </span>
                    </div>

                    <div className="dirList">
                      {sortedDirectory.map((customer) => (
                        <button
                          key={customer.id}
                          className="dirRow"
                          onClick={() => loadWorkspace(customer.id)}
                        >
                          <div className="dirLeft">
                            <div className="dirAvatar">
                              {(customer.name || "?")
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div className="customerDirectoryInfo">
                              <div className="dirName">{customer.name}</div>
                              <div className="dirMeta">
                                {customer.phone || "No phone"}
                                {customer.address
                                  ? ` · ${customer.address}`
                                  : ""}
                              </div>
                            </div>
                          </div>

                          <div className="dirRight">
                            <span
                              className={`dirHintPill ${
                                Number(customer.closing_balance || 0) > 0
                                  ? "customerBalanceDue"
                                  : "customerBalanceClear"
                              }`}
                            >
                              Rs {formatMoney(customer.closing_balance || 0)}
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
        )}

        {loading && (
          <div className="customerLoadingState">
            <div className="customerLoadingIcon">↻</div>
            <strong>Opening customer ledger…</strong>
            <p>Fetching account details and transaction history.</p>
          </div>
        )}

        {workspaceError && (
          <div className="alertError customerError">{workspaceError}</div>
        )}

        {workspace && (
          <div className="customerLedgerPage">
            <button className="customerBackButton" onClick={closeWorkspace}>
              ← Back to Customer Directory
            </button>
            <div className="customerLedgerTop">
              <div>
                <span className="customerEyebrow">
                  CUSTOMER ACCOUNT / LEDGER
                </span>
                <h2>{workspace.customer.name}</h2>
                <p>
                  Manage payments, services, sales and account transactions.
                </p>
              </div>

              <div className="customerLedgerActions">
                <button
                  className="btn customerExportButton"
                  onClick={() =>
                    window.open(
                      `/api/workspace/customer/${workspace.customer.id}/export`,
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
                      title: "Customer Ledger",
                      subtitle: workspace.customer.name,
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

            <WorkspaceHeader
              customer={workspace.customer}
              closing={workspace.closing_balance}
              ledger={workspace.ledger || []}
            />

            <div className="customerEntryGrid">
              <div className="customerEntryCard">
                <PaymentCard onSubmit={addPayment} />
              </div>

              <div className="customerEntryCard">
                <ServiceCard onSubmit={addService} />
              </div>
            </div>

            <div className="customerSaleSection">
              <TransactionItemsCard
                mode="sale"
                items={workspace.items || []}
                onSubmit={addSale}
              />
            </div>

            <div className="customerLedgerTable">
              <LedgerTable
                rows={workspace.ledger || []}
                items={workspace.items || []}
                scope="customer"
                ownerId={workspace.customer.id}
                onWorkspaceUpdate={(updatedWorkspace) => {
                  setWorkspace(updatedWorkspace);
                  loadCustomerDirectory();
                }}
              />
            </div>
          </div>
        )}
      </main>

      {deleteOpen && (
        <div className="modalBack">
          <div className="modal customerDeleteModal">
            <div className="customerDeleteHeading">
              <div className="customerDeleteIcon">!</div>
              <div>
                <h3>Delete Customer Ledger</h3>
                <p>This action requires password confirmation.</p>
              </div>
            </div>

            <div className="customerDeleteWarning">
              This will void all transactions belonging to{" "}
              <strong>{workspace?.customer?.name}</strong>. The audit history
              will be retained, but the transactions will no longer affect the
              ledger balance.
            </div>

            {deleteErr && <div className="alertError">{deleteErr}</div>}

            <label>Confirm Owner Password</label>
            <input
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
            />

            <div className="customerDeleteActions">
              <button
                className="btn"
                onClick={() => {
                  setDeleteOpen(false);
                  setDeletePassword("");
                  setDeleteErr("");
                }}
                disabled={deleteBusy}
              >
                Cancel
              </button>

              <button
                className="btn btnDanger"
                onClick={deleteLedger}
                disabled={deleteBusy || !deletePassword}
              >
                {deleteBusy ? "Deleting…" : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
