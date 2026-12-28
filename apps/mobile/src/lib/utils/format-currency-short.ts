export function formatCurrencyShort(amount: number): string {
  if (amount < 0) return `-${formatCurrencyShort(-amount)}`;
  if (amount >= 1_000_000_000) return `${trimDecimal(amount / 1_000_000_000)}M`;
  if (amount >= 1_000_000) return `${trimDecimal(amount / 1_000_000)}jt`;
  if (amount >= 1_000) return `${trimDecimal(amount / 1_000)}rb`;
  return amount.toLocaleString("id-ID");
}

function trimDecimal(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "").replace(".", ",");
}

// "Rp8,6jt" / "-Rp2,3jt" untuk kartu ringkasan yang sempit.
export function formatRupiahShort(amount: number): string {
  return amount < 0 ? `-Rp${formatCurrencyShort(-amount)}` : `Rp${formatCurrencyShort(amount)}`;
}
