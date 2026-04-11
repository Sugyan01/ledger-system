export function formatMoney(value) {
  const num = Number(value || 0);

  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}