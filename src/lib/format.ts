export function formatRp(amount: number, showSign = false): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = "Rp " + abs.toLocaleString("id-ID");
  if (!showSign) return formatted;
  return (amount < 0 ? "-" : "+") + formatted;
}

export function formatDateTime(ts: number, lang = "id"): string {
  return new Date(ts).toLocaleString(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(ts: number, lang = "id"): string {
  return new Date(ts).toLocaleString(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function txTypeLabel(type: string, lang = "id"): string {
  const idMap: Record<string, string> = {
    topup: "Top Up Saldo",
    withdraw: "Tarik Dana",
    transfer_in: "Transfer Masuk",
    transfer_out: "Transfer Keluar",
    qris_in: "QRIS Masuk",
    qris_out: "Bayar QRIS",
    bill: "Bayar Tagihan",
    savings_in: "Setor Tabungan",
    savings_out: "Tarik Tabungan",
    stake_in: "Stake Kripto",
    stake_out: "Unstake Kripto",
    fx_buy: "Beli Valas",
    fx_sell: "Jual Valas",
  };
  const enMap: Record<string, string> = {
    topup: "Top Up",
    withdraw: "Withdraw",
    transfer_in: "Incoming Transfer",
    transfer_out: "Outgoing Transfer",
    qris_in: "QRIS Received",
    qris_out: "QRIS Payment",
    bill: "Bill Payment",
    savings_in: "Savings Deposit",
    savings_out: "Savings Withdrawal",
    stake_in: "Crypto Stake",
    stake_out: "Crypto Unstake",
    fx_buy: "FX Buy",
    fx_sell: "FX Sell",
  };
  return (lang === "en" ? enMap[type] : idMap[type]) || type;
}
