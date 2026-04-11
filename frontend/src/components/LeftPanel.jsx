import { useState } from "react";

export default function LeftPanel({
  selectedCustomer,
  onCloseLedger,
  searchText,
  onSearch,
  searchLoading,
  searchError,
  searchResults,
  onSelectCustomer,
  onCreateCustomer,
  createLoading,
  createError,
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  return (
    <aside className="card">
      <div className="cardHead">
        <div>
          <h3 className="cardTitle">Customers</h3>
          <p className="cardSub">Search by name/phone or create instantly</p>
        </div>
        <span className="pill">Workspace</span>
      </div>

      <div className="cardBody">
        {/* Selected customer bar OR Search + Create */}
        {selectedCustomer ? (
          <>
            <div
              style={{
                border: "1px solid var(--border)",
                background: "var(--primary-soft)",
                borderRadius: 14,
                padding: 12,
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <div className="muted">Opened ledger</div>
                <div style={{ fontWeight: 900, marginTop: 2 }}>
                  {selectedCustomer.name}
                </div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {selectedCustomer.phone || "-"}{" "}
                  {selectedCustomer.address
                    ? `• ${selectedCustomer.address}`
                    : ""}
                </div>
              </div>

              <button
                className="btn btnDanger"
                onClick={onCloseLedger}
                style={{ padding: "8px 10px", borderRadius: 12 }}
                title="Close ledger"
              >
                Close
              </button>
            </div>

            <div style={{ marginTop: 12 }} className="muted">
              Tip: Close this ledger to search or create another customer.
            </div>
          </>
        ) : (
          <>
            {/* Search */}
            <div>
              <div className="label">Search</div>
              <input
                className="input"
                value={searchText}
                onChange={(e) => onSearch(e.target.value)}
                placeholder="Type name or phone…"
              />

              {searchLoading && (
                <div className="muted" style={{ marginTop: 10 }}>
                  Searching…
                </div>
              )}

              {searchError && <div className="alertError">{searchError}</div>}

              {searchResults.length > 0 && (
                <div
                  style={{
                    marginTop: 12,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div className="muted">Results ({searchResults.length})</div>

                  {searchResults.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectCustomer(c.id)}
                      className="btn"
                      style={{
                        textAlign: "left",
                        padding: 12,
                        borderRadius: 14,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, color: "var(--text)" }}>
                          {c.name}
                        </div>
                        <div className="muted" style={{ marginTop: 4 }}>
                          {c.phone || "-"} {c.address ? `• ${c.address}` : ""}
                        </div>
                      </div>

                      <span className="pill" style={{ marginTop: 2 }}>
                        Open
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchText.trim() &&
                !searchLoading &&
                searchResults.length === 0 &&
                !searchError && (
                  <div className="muted" style={{ marginTop: 10 }}>
                    No customers found.
                  </div>
                )}
            </div>

            <div style={{ height: 16 }} />

            {/* Divider */}
            <div
              style={{
                height: 1,
                background: "var(--border)",
                margin: "6px 0 14px",
              }}
            />

            {/* Create */}
            <div>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>
                Create customer
              </h4>
              <p className="muted" style={{ marginTop: 6 }}>
                Tip: enter phone to avoid duplicates.
              </p>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  marginTop: 10,
                }}
              >
                <div>
                  <div className="label">Name *</div>
                  <input
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Customer name"
                  />
                </div>

                <div>
                  <div className="label">Phone (optional)</div>
                  <input
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98xxxxxxxx"
                  />
                </div>

                <div>
                  <div className="label">Address (optional)</div>
                  <input
                    className="input"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Location / street"
                  />
                </div>

                {createError && <div className="alertError">{createError}</div>}

                <div className="row">
                  <button
                    className="btn btnPrimary"
                    disabled={createLoading}
                    onClick={() => {
                      const n = name.trim();
                      if (!n) return;

                      onCreateCustomer({
                        name: n,
                        phone: phone.trim(),
                        address: address.trim(),
                      });

                      setName("");
                      setPhone("");
                      setAddress("");
                    }}
                    style={{ flex: 1 }}
                  >
                    {createLoading ? "Creating…" : "Create & Open"}
                  </button>

                  <button
                    className="btn"
                    disabled={createLoading}
                    onClick={() => {
                      setName("");
                      setPhone("");
                      setAddress("");
                    }}
                    style={{ width: 120 }}
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
