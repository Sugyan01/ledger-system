import { useState } from "react";

export default function ServiceCard({ onSubmit }) {
  const [serviceType, setServiceType] = useState("TRACTOR");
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
      await onSubmit({
        service_type: serviceType,
        amount: a,
        notes: notes.trim(),
      });
      setServiceType("TRACTOR");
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
          <h3 className="cardTitle">Add Service</h3>
          <p className="cardSub">Debit entry (increases balance)</p>
        </div>
        <span className="pill pillDebit">DEBIT</span>
      </div>

      <div className="cardBody">
        <div className="row">
          <div style={{ flex: 1, minWidth: 160 }}>
            <div className="label">Service Type</div>
            <select
              className="select"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
            >
              <option value="TRACTOR">TRACTOR</option>
              <option value="JCB">JCB</option>
            </select>
          </div>

          <div style={{ flex: 1, minWidth: 160 }}>
            <div className="label">Amount</div>
            <input
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 1500"
            />
          </div>

          <div style={{ flex: 2, minWidth: 220 }}>
            <div className="label">Notes (optional)</div>
            <input
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sand / digging / delivery..."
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
            {loading ? "Saving…" : "Save Service"}
          </button>
        </div>
      </div>
    </div>
  );
}
