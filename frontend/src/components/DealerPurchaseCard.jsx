import { useState } from "react";

export default function DealerPurchaseCard({ onSubmit }) {
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function handle() {
    setErr("");
    const a = Number(amount);

    if (!Number.isFinite(a) || a <= 0) {
      setErr("Enter a valid amount greater than 0");
      return;
    }

    setLoading(true);
    try {
      await onSubmit({ amount: a, notes: notes.trim() });
      setAmount("");
      setNotes("");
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
          <h3 className="cardTitle">Purchase (Debit)</h3>
          <p className="cardSub">
            Record a supplier bill total (no item-wise details)
          </p>
        </div>
        <span className="pill pillDebit">DEBIT</span>
      </div>

      <div className="cardBody">
        <div className="row">
          <div style={{ flex: 1, minWidth: 160 }}>
            <div className="label">Amount</div>
            <input
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 25000"
            />
          </div>

          <div style={{ flex: 2, minWidth: 220 }}>
            <div className="label">Notes</div>
            <input
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder='e.g. "pipe & fitting parts" / bill no / date'
            />
          </div>
        </div>

        {err && <div className="alertError">{err}</div>}

        <div
          style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}
        >
          <button
            className="btn btnPrimary"
            onClick={handle}
            disabled={loading}
          >
            {loading ? "Saving…" : "Save Purchase"}
          </button>
        </div>
      </div>
    </div>
  );
}
