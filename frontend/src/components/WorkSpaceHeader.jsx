import { formatMoney } from "../utils/format";

export default function WorkspaceHeader({ customer, closing, ledger = [] }) {
  const closingNum = Number(closing || 0);

  const totals = ledger.reduce(
    (acc, r) => {
      acc.debit += Number(r.debit || 0);
      acc.credit += Number(r.credit || 0);
      return acc;
    },
    { debit: 0, credit: 0 },
  );

  const isSettled = closingNum === 0;
  const isDebit = closingNum > 0; // customer owes you
  const pillClass = isSettled
    ? "pill"
    : isDebit
      ? "pill pillDebit"
      : "pill pillCredit";

  return (
    <div className="card" style={{ boxShadow: "none" }}>
      <div className="cardHead">
        <div>
          <h3 className="cardTitle" style={{ fontSize: 16 }}>
            {customer.name}
          </h3>
          <p className="cardSub">
            Phone: {customer.phone || "-"} • Address: {customer.address || "-"}
          </p>
        </div>

        <span className={pillClass}>
          {isSettled ? "Settled" : isDebit ? "Debit" : "Credit"}
        </span>
      </div>

      <div className="cardBody">
        <div className="row" style={{ gap: 12 }}>
          <div className="balanceBox" style={{ flex: "1 1 240px" }}>
            <div>
              <div className="label">Total Debit</div>
              <div className="muted" style={{ marginTop: 6 }}>
                Sales + Services
              </div>
            </div>
            <div className="balanceValue" style={{ color: "var(--debit)" }}>
              Rs {formatMoney(totals.debit)}
            </div>
          </div>

          <div className="balanceBox" style={{ flex: "1 1 240px" }}>
            <div>
              <div className="label">Total Credit</div>
              <div className="muted" style={{ marginTop: 6 }}>
                Payments received
              </div>
            </div>
            <div className="balanceValue" style={{ color: "var(--credit)" }}>
              Rs {formatMoney(totals.credit)}
            </div>
          </div>

          <div className="balanceBox" style={{ flex: "1 1 260px" }}>
            <div>
              <div className="label">Closing Balance</div>
              <div className="muted" style={{ marginTop: 6 }}>
                Debit − Credit
              </div>
            </div>
            <div
              className="balanceValue"
              style={{
                color: isSettled
                  ? "var(--text)"
                  : isDebit
                    ? "var(--debit)"
                    : "var(--credit)",
              }}
            >
              Rs{" "}
              {Number.isFinite(closingNum)
                ? formatMoney(closingNum)
                : formatMoney(0)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
