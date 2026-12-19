import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPatch } from "../api/client";

export default function ItemsPage() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const [adding, setAdding] = useState(false);
  const [addErr, setAddErr] = useState("");

  const [priceEdit, setPriceEdit] = useState({});
  const [savingId, setSavingId] = useState(null);

  async function load() {
    setErr("");
    setLoading(true);

    try {
      const data = await apiGet(
        `/api/items?all=1&search=${encodeURIComponent(search.trim())}`,
      );

      setItems(data.items || []);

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

    if (!n) {
      setAddErr("Item name is required.");
      return;
    }

    let p = null;

    if (price.trim() !== "") {
      const num = Number(price);

      if (!Number.isFinite(num) || num < 0) {
        setAddErr("Please enter a valid price.");
        return;
      }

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

    if (v === "" || !Number.isFinite(num) || num < 0) {
      alert("Please enter a valid price.");
      return;
    }

    setSavingId(id);

    try {
      await apiPatch(`/api/items/${id}/price`, {
        current_price: num,
      });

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
    () => items.filter((item) => item.is_active).length,
    [items],
  );

  const inactiveCount = items.length - activeCount;

  return (
    <div className="itemsPage">
      <div className="itemsPageHeader">
        <div>
          <div className="itemsEyebrow">INVENTORY MANAGEMENT</div>
          <h1 className="itemsPageTitle">Items Catalogue</h1>
          <p className="itemsPageDescription">
            Manage your shop items, units and selling prices.
          </p>
        </div>

        <button
          className="itemsRefreshButton"
          onClick={load}
          disabled={loading}
        >
          <span
            className={
              loading ? "itemsRefreshIcon spinning" : "itemsRefreshIcon"
            }
          >
            ↻
          </span>
          Refresh
        </button>
      </div>

      <div className="itemsStatsGrid">
        <div className="itemsStatCard">
          <div className="itemsStatIcon itemsStatIconBlue">▤</div>
          <div>
            <div className="itemsStatLabel">Total Items</div>
            <div className="itemsStatValue">{items.length}</div>
            <div className="itemsStatHint">In your catalogue</div>
          </div>
        </div>

        <div className="itemsStatCard">
          <div className="itemsStatIcon itemsStatIconGreen">✓</div>
          <div>
            <div className="itemsStatLabel">Active Items</div>
            <div className="itemsStatValue">{activeCount}</div>
            <div className="itemsStatHint">Available for transactions</div>
          </div>
        </div>

        <div className="itemsStatCard">
          <div className="itemsStatIcon itemsStatIconGray">Ⅱ</div>
          <div>
            <div className="itemsStatLabel">Inactive Items</div>
            <div className="itemsStatValue">{inactiveCount}</div>
            <div className="itemsStatHint">Currently disabled</div>
          </div>
        </div>
      </div>

      <div className="itemsMainGrid">
        <section className="itemsPanel itemsAddPanel">
          <div className="itemsPanelHeader">
            <div>
              <h2 className="itemsPanelTitle">Add New Item</h2>
              <p className="itemsPanelSubtitle">
                Create a new product in your catalogue.
              </p>
            </div>
            <div className="itemsAddIcon">＋</div>
          </div>

          <div className="itemsForm">
            <div className="itemsFormField">
              <label htmlFor="item-name">
                Item Name <span>*</span>
              </label>
              <input
                id="item-name"
                className="itemsInput"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cement"
              />
            </div>

            <div className="itemsFormRow">
              <div className="itemsFormField">
                <label htmlFor="item-unit">Unit</label>
                <input
                  id="item-unit"
                  className="itemsInput"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. Bag, kg, pcs"
                />
              </div>

              <div className="itemsFormField">
                <label htmlFor="item-price">Current Price</label>
                <input
                  id="item-price"
                  className="itemsInput"
                  type="number"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Rs. 0"
                />
              </div>
            </div>

            {addErr && <div className="itemsError">{addErr}</div>}

            <div className="itemsFormActions">
              <button
                className="itemsButton itemsButtonLight"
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
                className="itemsButton itemsButtonPrimary"
                onClick={handleAdd}
                disabled={adding}
              >
                {adding ? "Adding..." : "+ Add Item"}
              </button>
            </div>
          </div>
        </section>

        <section className="itemsPanel itemsCataloguePanel">
          <div className="itemsPanelHeader itemsCatalogueHeader">
            <div>
              <h2 className="itemsPanelTitle">Your Catalogue</h2>
              <p className="itemsPanelSubtitle">
                View and manage all registered items.
              </p>
            </div>

            <span className="itemsCountBadge">{items.length} items</span>
          </div>

          <div className="itemsSearchBar">
            <div className="itemsSearchInputWrap">
              <span className="itemsSearchIcon">⌕</span>
              <input
                className="itemsSearchInput"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") load();
                }}
                placeholder="Search items by name or unit..."
              />
              {search && (
                <button
                  className="itemsClearSearch"
                  onClick={async () => {
                    setSearch("");
                    try {
                      const data = await apiGet("/api/items?all=1&search=");
                      setItems(data.items || []);

                      const map = {};
                      (data.items || []).forEach((it) => {
                        map[it.id] =
                          it.current_price == null
                            ? ""
                            : String(it.current_price);
                      });
                      setPriceEdit(map);
                    } catch (e) {
                      setErr(e.message);
                    }
                  }}
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </div>

            <button
              className="itemsButton itemsSearchButton"
              onClick={load}
              disabled={loading}
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </div>

          {err && <div className="itemsError itemsLoadError">{err}</div>}

          <div className="itemsTableWrap">
            <table className="itemsTable">
              <thead>
                <tr>
                  <th>ITEM</th>
                  <th>UNIT</th>
                  <th>PRICE</th>
                  <th>STATUS</th>
                  <th className="itemsActionsHeading">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="itemsNameCell">
                        <div className="itemsItemAvatar">
                          {item.name?.charAt(0)?.toUpperCase() || "I"}
                        </div>
                        <div>
                          <div className="itemsItemName">{item.name}</div>
                          <div className="itemsItemId">ID: #{item.id}</div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="itemsUnit">{item.unit || "—"}</span>
                    </td>

                    <td>
                      <div className="itemsPriceCell">
                        <div className="itemsPriceInputWrap">
                          <span>Rs.</span>
                          <input
                            type="number"
                            min="0"
                            className="itemsPriceInput"
                            value={priceEdit[item.id] ?? ""}
                            onChange={(e) =>
                              setPriceEdit((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="0"
                          />
                        </div>

                        <button
                          className="itemsSaveButton"
                          disabled={savingId === item.id}
                          onClick={() => savePrice(item.id)}
                        >
                          {savingId === item.id ? "Saving..." : "Save"}
                        </button>
                      </div>

                      <div className="itemsCurrentPrice">
                        Current:{" "}
                        {item.current_price == null
                          ? "Not set"
                          : `Rs. ${Number(item.current_price).toFixed(2)}`}
                      </div>
                    </td>

                    <td>
                      <span
                        className={
                          item.is_active
                            ? "itemsStatus itemsStatusActive"
                            : "itemsStatus itemsStatusInactive"
                        }
                      >
                        <span className="itemsStatusDot" />
                        {item.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <button
                        className={
                          item.is_active
                            ? "itemsToggleButton itemsDeactivateButton"
                            : "itemsToggleButton itemsActivateButton"
                        }
                        disabled={savingId === item.id}
                        onClick={() => toggleActive(item.id)}
                      >
                        {savingId === item.id
                          ? "Please wait..."
                          : item.is_active
                            ? "Deactivate"
                            : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}

                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      <div className="itemsEmptyState">
                        <div className="itemsEmptyIcon">▤</div>
                        <div className="itemsEmptyTitle">No items found</div>
                        <p>
                          {search
                            ? "Try another search term."
                            : "Add your first item using the form."}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="itemsTableFooter">
            <span>
              Showing <strong>{items.length}</strong> items
            </span>
            <span>
              <span className="itemsFooterDot" />
              Catalogue updated from your shop records
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
