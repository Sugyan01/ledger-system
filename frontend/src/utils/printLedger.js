import { formatMoney } from "./format";

export function printLedger({ title, subtitle, rows, closing }) {
  const html = `
  <html>
    <head>
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { margin: 0; font-size: 18px; }
        .sub { margin: 6px 0 14px; color: #555; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #ddd; padding: 8px; }
        th { background: #f5f5f5; text-align: left; }
        .num { text-align: right; white-space: nowrap; }
        .foot { margin-top: 12px; font-weight: 700; }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      <div class="sub">${subtitle || ""}</div>

      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Description</th>
            <th class="num">Debit</th>
            <th class="num">Credit</th>
            <th class="num">Balance</th>
          </tr>
        </thead>
        <tbody>
          ${
            (rows || [])
              .map(
                (r) => `
              <tr>
                <td>${new Date(r.created_at).toLocaleString()}</td>
                <td>${r.type}</td>
                <td>${(r.description || "").replace(/</g, "&lt;")}</td>
                <td class="num">${r.debit ? "Rs " + formatMoney(r.debit) : "-"}</td>
                <td class="num">${r.credit ? "Rs " + formatMoney(r.credit) : "-"}</td>
                <td class="num">Rs ${formatMoney(r.balance || 0)}</td>
              </tr>
            `
              )
              .join("")
          }
        </tbody>
      </table>

      <div class="foot">Closing Balance: Rs ${formatMoney(closing || 0)}</div>
    </body>
  </html>
  `;

  const w = window.open("", "_blank");
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}