
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

export async function apiGet(path) {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: "include",
  });

  return handleResponse(res);
}

export async function apiPost(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return handleResponse(res);
}

export async function apiPatch(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return handleResponse(res);
}

export async function editCustomerTransaction({
  id,
  customerId,
  date,
  notes,
  amount,
}) {
  const res = await fetch(`${BASE_URL}/api/workspace/transactions/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId, date, notes, amount }),
  });

  return handleResponse(res);
}

export async function voidCustomerTransaction({ id, customerId, reason }) {
  const res = await fetch(`${BASE_URL}/api/workspace/transactions/${id}/void`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerId, reason }),
  });

  return handleResponse(res);
}

export async function editDealerTransaction({
  id,
  dealerId,
  date,
  notes,
  amount,
}) {
  const res = await fetch(`${BASE_URL}/api/dealer-workspace/transactions/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dealerId, date, notes, amount }),
  });

  return handleResponse(res);
}

export async function voidDealerTransaction({ id, dealerId, reason }) {
  const res = await fetch(`${BASE_URL}/api/dealer-workspace/transactions/${id}/void`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dealerId, reason }),
  });

  return handleResponse(res);
}
