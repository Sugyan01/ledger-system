const BASE_URL = "http://localhost:5000";

export async function apiGet(path) {
  const res = await fetch(`${BASE_URL}${path}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Request failed");
  }
  return data;
}

export async function apiPost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export async function apiPatch(url, body) {
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
export async function editCustomerTransaction({ id, customerId, date, notes, amount }) {
  const res = await fetch(`/api/workspace/transactions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId, date, notes, amount }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "Failed to edit transaction");
  return res.json();
}

export async function voidCustomerTransaction({ id, customerId, reason }) {
  const res = await fetch(`/api/workspace/transactions/${id}/void`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId, reason }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "Failed to void transaction");
  return res.json();
}

export async function editDealerTransaction({ id, dealerId, date, notes, amount }) {
  const res = await fetch(`/api/dealer/transactions/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dealerId, date, notes, amount }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "Failed to edit transaction");
  return res.json();
}

export async function voidDealerTransaction({ id, dealerId, reason }) {
  const res = await fetch(`/api/dealer/transactions/${id}/void`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dealerId, reason }),
  });
  if (!res.ok) throw new Error((await res.json()).error || "Failed to void transaction");
  return res.json();
}

