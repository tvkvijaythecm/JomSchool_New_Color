export function createTabung(openedAt = null) {
  return { openedAt, balance: 0, withdrawals: [] };
}

export function tabungUnlocksAt(tabung) {
  const lastApproval = tabung.withdrawals.find(request => request.status === "approved");
  const start = lastApproval?.decidedAt ?? tabung.openedAt;
  if (!start) return null;

  const date = new Date(start);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 3);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

function toCents(amount) {
  return Math.round(amount * 100);
}

export function tabungAmount(value) {
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(value) || !Number.isSafeInteger(toCents(Number(value))) || Number(value) <= 0) {
    throw Error("Enter a positive amount with up to two decimal places.");
  }
  return toCents(Number(value)) / 100;
}

export function saveToTabung(child, amount, now = new Date()) {
  if (toCents(amount) > toCents(child.balance)) throw Error("The child’s pocket-money balance is too low.");
  child.tabung.openedAt ??= now.toISOString();
  child.balance = (toCents(child.balance) - toCents(amount)) / 100;
  child.tabung.balance = (toCents(child.tabung.balance) + toCents(amount)) / 100;
}

export function tabungWithdrawalBlock(tabung, now = new Date()) {
  if (tabung.withdrawals.some(request => request.status === "pending")) return "A withdrawal is already pending.";
  if (!tabung.openedAt || now < tabungUnlocksAt(tabung)) return "The three-month savings period is still active.";
  if (tabung.balance <= 0) return "There are no points available to withdraw.";
  return "";
}

export function requestTabungWithdrawal(tabung, amount, bank, now = new Date()) {
  const blocked = tabungWithdrawalBlock(tabung, now);
  if (blocked) throw Error(blocked);
  if (toCents(amount) > toCents(tabung.balance)) throw Error("The Tabung balance is too low.");
  if (!bank.name || bank.name.length > 80 || !bank.holder || bank.holder.length > 100 ||
      !/^\d{6,20}$/.test(bank.account)) {
    throw Error("Enter a bank name, account holder, and a 6–20 digit account number.");
  }

  tabung.balance = (toCents(tabung.balance) - toCents(amount)) / 100;
  tabung.withdrawals.unshift({
    id: crypto.randomUUID(), amount, status: "pending", requestedAt: now.toISOString(), bank
  });
}

export function decideTabungWithdrawal(tabung, requestId, status, now = new Date()) {
  const request = tabung?.withdrawals.find(item => item.id === requestId);
  if (request?.status !== "pending" || !["approved", "rejected"].includes(status)) {
    throw Error("This withdrawal is no longer pending.");
  }
  if (status === "rejected") {
    tabung.balance = (toCents(tabung.balance) + toCents(request.amount)) / 100;
  }
  request.status = status;
  request.decidedAt = now.toISOString();
  delete request.bank;
}
