import { expect, test } from "@playwright/test";
import { buildReports } from "../src/data/financial-reports";
import {
  bankBalanceImpact,
  bankTransfersAfterMonth,
  categoryBreakdown,
  comparisonMonths,
  expensesWithRefunds,
  ledgerBalanceImpact,
  matchesTransactionTags,
  spendingByMonth,
  spendingPace,
  summarizeBalances,
  summarizeCards,
  transactionCategoryKey,
  transactionTotals,
} from "../src/lib/finance";

test("counts each tagged transaction once in the period and preserves monthly net spending", () => {
  const transactions = [
    { id: "flight", name: "Flight", kind: "expense", date: "2026-11-01", amountCents: 10001, tagIds: ["trip", "event"] },
    { id: "meal", name: "Meal", kind: "expense", date: "2026-11-30", amountCents: 2501, tagIds: ["event"] },
    { id: "credit", name: "Credit", kind: "income", date: "2026-11-10", amountCents: 700, tagIds: ["trip"] },
    { id: "book", name: "Book", kind: "expense", date: "2026-11-05", amountCents: 5000 },
    { id: "old", name: "Old purchase", kind: "expense", date: "2026-10-31", amountCents: 3000, tagIds: ["trip"] },
    { id: "refund", name: "Refund", kind: "refund", expenseId: "flight", date: "2026-12-01", amountCents: 1000 },
  ] as const;
  const selected = new Set(["event", "trip"]);
  const matches = transactions.filter(transaction => transaction.date >= "2026-11-01" && transaction.date <= "2026-11-30"
    && matchesTransactionTags(transaction, selected));
  expect(matches.map(transaction => transaction.id)).toEqual(["flight", "meal", "credit"]);
  expect(transactionTotals(matches)).toEqual({ incomingCents: 700, outgoingCents: 12502, netCents: -11802 });
  expect(matchesTransactionTags(transactions[3], new Set())).toBe(true);

  const spending = spendingByMonth(transactions, "2026-12-02", selected);
  expect(categoryBreakdown(spending, "2026-11").totalCents).toBe(11502);
  expect(spendingPace(transactions, "2026-11-30", [], selected).at(-1)?.currentCents).toBe(12502);
});

test("consolidates accounts by bank and totals card usage and limits separately", () => {
  expect(summarizeBalances([
    { bank: "A", balanceCents: 100001 },
    { bank: "B", balanceCents: 30000 },
    { bank: "A", balanceCents: -1599 },
  ])).toEqual({
    totalCents: 128402,
    banks: [{ bank: "A", balanceCents: 98402 }, { bank: "B", balanceCents: 30000 }],
  });
  expect(summarizeCards([
    { bank: "A", lastFour: "1234", usedCents: 250001, limitCents: 300000 },
    { bank: "A", lastFour: "5678", usedCents: 230002, limitCents: 900000 },
  ])).toEqual({ usedCents: 480003, limitCents: 1200000 });
});

test("shows a manual transfer in each statement without counting it as income or expense", () => {
  const inflow = { id: "income", name: "Income", kind: "income", date: "2026-11-01", amountCents: 5001 } as const;
  const purchase = { id: "purchase", name: "Card purchase", kind: "expense", date: "2026-11-02", amountCents: 2001 } as const;
  const outgoing = { id: "debit", manualId: "debit", name: "Card payment", kind: "transfer", direction: "out",
    accountId: "wallet", date: "2026-11-08", amountCents: 2001 } as const;
  const incoming = { ...outgoing, id: "credit", direction: "in", accountId: undefined, cardId: "card" } as const;
  expect(bankBalanceImpact(outgoing)).toBe(-2001);
  expect(transactionTotals([inflow, purchase, outgoing, incoming])).toEqual({ incomingCents: 5001, outgoingCents: 2001, netCents: 3000 });
  expect(categoryBreakdown(spendingByMonth([purchase, outgoing, incoming], "2026-11-08"), "2026-11").totalCents).toBe(2001);
});

test("applies linked manual reimbursements to spending while retaining the income", () => {
  const expense = { id: "expense", manualId: "expense", name: "Lunch", kind: "expense", date: "2026-11-02",
    amountCents: 10001, receivableEligible: true, tagIds: ["trip"] } as const;
  const income = { id: "income", manualId: "income", name: "Reimbursement", kind: "income", date: "2026-11-03",
    amountCents: 4001, receivableEligible: true } as const;
  const groups = [{ expenseId: "expense", expectations: [], receipts: [{ creditId: "income", expectationId: null, amountCents: 4001 }] }];
  expect(expensesWithRefunds([expense, income], "2026-11-03", groups, true)[0].netCents).toBe(6000);
  expect(categoryBreakdown(spendingByMonth([expense, income], "2026-11-03", new Set(["trip"]), groups, true), "2026-11").totalCents).toBe(6000);
  expect(transactionTotals([expense, income]).incomingCents).toBe(4001);
});

test("keeps individual bank movements and removes paired transfers from consolidated month-end changes", () => {
  const sent = {
    id: "sent", name: "Pix sent", kind: "transfer", direction: "out", internalTransfer: "account", reconciliation: "automatic",
    accountId: "bank-a", transferAccountId: "bank-b", date: "2026-10-31", amountCents: 50000, balanceImpactCents: -50000,
  } as const;
  const received = {
    id: "received", name: "Pix received", kind: "transfer", direction: "in", internalTransfer: "account", reconciliation: "automatic",
    accountId: "bank-b", transferAccountId: "bank-a", date: "2026-11-01", amountCents: 50000, balanceImpactCents: 50000,
  } as const;
  const other = { ...received, id: "other", internalTransfer: "investment", transferAccountId: undefined } as const;
  const movements = [sent, received, other];
  const bothBanks = new Set(["bank-a", "bank-b"]);
  expect(bankBalanceImpact(sent)).toBe(-50000);
  expect(ledgerBalanceImpact(sent)).toBe(0);
  expect(ledgerBalanceImpact(other)).toBe(0);
  expect(bankBalanceImpact(other)).toBe(50000);
  expect(bankTransfersAfterMonth(movements, bothBanks, "2026-09")).toBe(0);
  expect(bankTransfersAfterMonth(movements, bothBanks, "2026-10")).toBe(50000);
  expect(bankTransfersAfterMonth(movements, bothBanks, "2026-11")).toBe(0);
  expect(bankTransfersAfterMonth(movements, new Set(["bank-b"]), "2026-10")).toBe(0);
});

test("reconciles an investment redemption across month-end while preserving its tax difference", () => {
  const redemption = {
    id: "redemption", name: "Redemption", kind: "transfer", direction: "out", investmentId: "fund",
    transferAccountId: "bank", date: "2026-10-31", amountCents: 10200, balanceImpactCents: -10200,
    transferCashCents: -10000, reconciliation: "automatic",
  } as const;
  const bankCredit = {
    id: "credit", name: "Credit", kind: "transfer", direction: "in", accountId: "bank",
    transferAccountId: "fund", date: "2026-11-01", amountCents: 10000, balanceImpactCents: 10000,
    transferCashCents: 10000, reconciliation: "automatic",
  } as const;
  const movements = [redemption, bankCredit];
  expect(movements.reduce((sum, movement) => sum + bankBalanceImpact(movement), 0)).toBe(-200);
  expect(bankTransfersAfterMonth(movements, new Set(["bank", "fund"]), "2026-10")).toBe(10000);
  expect(bankTransfersAfterMonth(movements, new Set(["bank", "fund"]), "2026-09")).toBe(0);
});

test("shares the net spend with refund tracking and counts only credits received as of the report date", () => {
  const transactions = [
    { id: "stay", name: "Stay", kind: "expense", expectsRefund: true, date: "2026-10-10", amountCents: 10001 },
    { id: "first", name: "Refund", kind: "refund", date: "2026-10-14", expenseId: "stay", amountCents: 3000 },
    { id: "second", name: "Refund", kind: "refund", date: "2026-11-08", expenseId: "stay", amountCents: 4501 },
    { id: "last", name: "Refund", kind: "refund", date: "2026-11-20", expenseId: "stay", amountCents: 2600 },
  ] as const;
  expect(expensesWithRefunds(transactions, "2026-10-13")[0]).toMatchObject({ status: "pending", receivedCents: 0, netCents: 10001 });
  expect(expensesWithRefunds(transactions, "2026-11-14")[0]).toMatchObject({ status: "partial", receivedCents: 7501, netCents: 2500 });
  expect(expensesWithRefunds(transactions, "2026-11-20")[0]).toMatchObject({ status: "completed", receivedCents: 10101, netCents: 0 });
  expect(categoryBreakdown(spendingByMonth(transactions, "2026-11-14"), "2026-10").totalCents).toBe(2500);
});

test("combines bank and card expenses by category and excludes transfers and future entries", () => {
  const spending = spendingByMonth([
    { id: "hotel", name: "Hotel", kind: "expense", merchantType: "hotel", date: "2026-10-05", amountCents: 85000 },
    { id: "refund", name: "Refund", kind: "refund", expenseId: "hotel", date: "2026-11-02", amountCents: 60000 },
    { id: "late-refund", name: "Refund", kind: "refund", expenseId: "hotel", date: "2026-11-20", amountCents: 25000 },
    { id: "market", name: "Market", kind: "expense", merchantType: "groceries", accountId: "checking", date: "2026-10-10", amountCents: 28500 },
    { id: "restaurant", name: "Restaurant", kind: "expense", category: "Alimentação", cardId: "card", date: "2026-10-12", amountCents: 14501 },
    { id: "other", name: "Other", kind: "expense", merchantType: "unknown", date: "2026-10-12", amountCents: 1000 },
    { id: "payment", name: "Card payment", kind: "transfer", date: "2026-10-13", amountCents: 150000 },
    { id: "self-transfer", name: "Pix between own accounts", kind: "transfer", direction: "out", date: "2026-10-13", amountCents: 30000 },
    { id: "investment", name: "BB Rende Fácil", kind: "transfer", direction: "out", date: "2026-10-13", amountCents: 50000 },
    { id: "salary", name: "Salary", kind: "income", date: "2026-10-14", amountCents: 700000 },
    { id: "future", name: "Market", kind: "expense", merchantType: "groceries", date: "2026-11-20", amountCents: 5000 },
  ], "2026-11-14");

  expect(categoryBreakdown(spending, "2026-10")).toEqual({
    month: "2026-10",
    totalCents: 69001,
    installmentCents: 0,
    categories: [
      { key: "food", name: "Alimentação", cents: 43001 },
      { key: "travel", name: "Viagem", cents: 25000 },
      { key: "uncategorized", name: "Sem categoria", cents: 1000 },
    ],
  });
  expect(categoryBreakdown(spending, "2026-11")).toEqual({
    month: "2026-11", totalCents: 0, installmentCents: 0, categories: [],
  });
});

test("counts only installments dated in the selected month in its net installment subtotal", () => {
  const transactions = [
    { id: "purchase-1", name: "Purchase", kind: "expense", category: "Compras", date: "2026-10-10", amountCents: 2001, installment: { number: 1, count: 3 } },
    { id: "final", name: "Completed purchase", kind: "expense", category: "Compras", date: "2026-10-27", amountCents: 1700, installment: { number: 6, count: 6 } },
    { id: "purchase-2", name: "Purchase", kind: "expense", category: "Compras", date: "2026-11-10", amountCents: 2000, installment: { number: 2, count: 3 } },
    { id: "purchase-3", name: "Purchase", kind: "expense", category: "Compras", date: "2026-12-13", amountCents: 2000, installment: { number: 3, count: 3 } },
    { id: "refund", name: "Refund", kind: "refund", expenseId: "purchase-2", date: "2026-11-12", amountCents: 300 },
    { id: "other", name: "Other", kind: "expense", category: "Compras", date: "2026-11-11", amountCents: 5000 },
    { id: "bill", name: "Bill payment", kind: "transfer", date: "2026-11-13", amountCents: 7000 },
  ] as const;
  const spending = spendingByMonth(transactions, "2026-11-14");

  expect(categoryBreakdown(spending, "2026-10").installmentCents).toBe(3701);
  expect(categoryBreakdown(spending, "2026-11")).toEqual({
    month: "2026-11", totalCents: 6700, installmentCents: 1700,
    categories: [{ key: "shopping", name: "Compras", cents: 6700 }],
  });
  expect(categoryBreakdown(spending, "2026-12").installmentCents).toBe(0);
  expect(spendingPace(transactions, "2026-10-31", [])[26].currentCents).toBe(3701);
});

test("keeps category identity on rename and preserves net spend and balances when reclassified", () => {
  const original = {
    id: "purchase", name: "Equipment", kind: "expense", category: "Compras", categoryKey: "shopping",
    accountId: "account", date: "2026-11-10", amountCents: 10001,
  } as const;
  const renamed = { ...original, category: "Aquisições" };
  expect(transactionCategoryKey(renamed)).toBe(transactionCategoryKey(original));
  const refund = { id: "refund", name: "Refund", kind: "refund", expenseId: "purchase", date: "2026-11-12", amountCents: 3000 } as const;
  const changed = { ...original, category: "Escritório", categoryKey: "custom:office" };
  const before = categoryBreakdown(spendingByMonth([original, refund], "2026-11-20"), "2026-11");
  const after = categoryBreakdown(spendingByMonth([changed, refund], "2026-11-20"), "2026-11");
  expect(before.totalCents).toBe(7001);
  expect(after.totalCents).toBe(before.totalCents);
  expect(after.categories).toEqual([{ key: "custom:office", name: "Escritório", cents: 7001 }]);
  expect(bankBalanceImpact(changed)).toBe(bankBalanceImpact(original));
});

test("compares the same calendar day across a year boundary and stops actuals at the reporting date", () => {
  const transactions = [
    { id: "oct", name: "Rent", kind: "expense", date: "2025-10-10", amountCents: 30000 },
    { id: "nov", name: "Rent", kind: "expense", date: "2025-11-10", amountCents: 60001 },
    { id: "dec", name: "Rent", kind: "expense", date: "2025-12-10", amountCents: 90000 },
    { id: "dec-end", name: "Market", kind: "expense", date: "2025-12-31", amountCents: 30002 },
    { id: "jan", name: "Rent", kind: "expense", date: "2026-01-11", amountCents: 20000 },
  ] as const;

  const points = spendingPace(transactions, "2026-01-14", ["2025-10", "2025-11", "2025-12"]);
  expect(points).toHaveLength(31);
  expect(points[8]).toMatchObject({ day: 9, currentCents: 0, previousCents: 0, averageCents: 0 });
  expect(points[9]).toMatchObject({ day: 10, currentCents: 0, previousCents: 90000, averageCents: 60000 });
  expect(points[13]).toMatchObject({ day: 14, currentCents: 20000, previousCents: 90000, averageCents: 60000 });
  expect(points[14]).toMatchObject({ day: 15, currentCents: null, previousCents: 90000, averageCents: 60000 });
  expect(points[30]).toMatchObject({ day: 31, currentCents: null, previousCents: 120002, averageCents: 70001 });
});

test("uses only the six most recent complete months, including covered months with no spending", () => {
  const complete = ["2025-05", "2025-06", "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12"];
  expect(comparisonMonths("2026-01-12", complete)).toEqual(["2025-12", "2025-11", "2025-10", "2025-09", "2025-08", "2025-07"]);
  const transactions = [
    { id: "old", name: "Old", kind: "expense", date: "2025-06-02", amountCents: 100000 },
    { id: "dec", name: "December", kind: "expense", date: "2025-12-12", amountCents: 6000 },
    { id: "after", name: "After cutoff", kind: "expense", date: "2025-12-13", amountCents: 2000 },
    { id: "jan", name: "January", kind: "expense", date: "2026-01-12", amountCents: 3000 },
  ] as const;
  expect(spendingPace(transactions, "2026-01-12", complete)[11]).toMatchObject({ currentCents: 3000, previousCents: 6000, averageCents: 1000 });
  expect(spendingPace(transactions, "2026-01-12", ["2025-12", "2025-10"])[11]).toMatchObject({ previousCents: 6000, averageCents: 3000 });
  expect(spendingPace(transactions, "2026-01-12", [])[11]).toMatchObject({ currentCents: 3000, previousCents: null, averageCents: null });
  expect(spendingPace(transactions, "2026-01-12", ["2025-10"])[11]).toMatchObject({ previousCents: null, averageCents: 0 });
});

test("compares observed live history without claiming missing months are complete", () => {
  const data = {
    asOf: "2026-04-12", accounts: [], cards: [], balanceSnapshots: [], connectionCount: 1, failedConnections: 0,
    transactions: [
      { id: "old", name: "Old", kind: "expense", date: "2026-01-20", amountCents: 1000 },
      { id: "feb", name: "February", kind: "expense", date: "2026-02-10", amountCents: 2000 },
      { id: "apr", name: "April", kind: "expense", date: "2026-04-10", amountCents: 3000 },
      { id: "future", name: "Future", kind: "expense", date: "2026-05-01", amountCents: 9000 },
    ] as const,
  };
  const reports = buildReports({ ...data, transactions: [...data.transactions] }, true);
  expect(reports.estimatedSpendingCoverage).toBe(true);
  expect(reports.comparisonMonths("2026-04")).toEqual(["2026-02", "2026-01"]);
  expect(reports.paceChartPoints("2026-04")[11].values).toEqual([3000, null, 1000]);
  const march = { id: "mar", name: "March", kind: "expense", date: "2026-03-10", amountCents: 4000 } as const;
  const withPrevious = buildReports({ ...data, transactions: [...data.transactions, march] }, true);
  expect(withPrevious.paceChartPoints("2026-04")[11].values).toEqual([3000, 4000, 2000]);
  const singleMonth = buildReports({ ...data, transactions: [march] }, true);
  expect(singleMonth.paceChartPoints("2026-04")[11].values).toEqual([0, 4000, 4000]);
  const confirmed = buildReports({ ...data, transactions: [...data.transactions], completeSpendingMonths: [] }, true);
  expect(confirmed.estimatedSpendingCoverage).toBe(false);
  expect(confirmed.paceChartPoints("2026-04")[11].values).toEqual([3000, null, null]);
});

test("clamps February to its last real day in leap and non-leap years", () => {
  for (const [year, lastDay] of [[2024, 29], [2025, 28]] as const) {
    const transactions = [
      { id: "feb", name: "February", kind: "expense", date: `${year}-02-${lastDay}`, amountCents: 1200 },
      { id: "march", name: "March", kind: "expense", date: `${year}-03-31`, amountCents: 500 },
    ] as const;
    const points = spendingPace(transactions, `${year}-03-31`, [`${year}-02`]);
    expect(points[lastDay - 2]).toMatchObject({ previousCents: 0, averageCents: 0 });
    expect(points[30]).toMatchObject({ currentCents: 500, previousCents: 1200, averageCents: 1200 });
  }
});

test("applies filters and cross-month refunds to each comparison as of the report date", () => {
  const transactions = [
    { id: "jan", name: "January", kind: "expense", date: "2026-01-10", amountCents: 10000, category: "Alimentação", tagIds: ["trip"] },
    { id: "refund", name: "Refund", kind: "refund", expenseId: "jan", date: "2026-02-05", amountCents: 3000 },
    { id: "feb", name: "February", kind: "expense", date: "2026-02-10", amountCents: 6000, category: "Alimentação", tagIds: ["trip"] },
    { id: "other", name: "Other category", kind: "expense", date: "2026-02-10", amountCents: 4000, category: "Compras", tagIds: ["trip"] },
    { id: "untagged", name: "Untagged", kind: "expense", date: "2026-02-10", amountCents: 5000, category: "Alimentação" },
    { id: "march", name: "March", kind: "expense", date: "2026-03-10", amountCents: 8000, category: "Alimentação", tagIds: ["trip"] },
  ] as const;
  const points = spendingPace(transactions, "2026-03-12", ["2026-01", "2026-02"], new Set(["trip"]), [], false, "net", false, new Set(["food"]));
  expect(points[11]).toMatchObject({ currentCents: 8000, previousCents: 6000, averageCents: 6500 });
});

test("allocates targeted and pooled receipts while preserving the personal share and cash flow", async () => {
  const { deriveReceivables } = await import("../src/lib/receivables");
  const transactions = [
    { id: "expense", name: "Dinner", kind: "expense", date: "2026-10-01", amountCents: 10000, tagIds: ["trip"] },
    { id: "first", name: "First", kind: "credit", date: "2026-10-02", amountCents: 4000 },
    { id: "second", name: "Second", kind: "income", date: "2026-11-02", amountCents: 3000 },
  ] as const;
  const groups = [{ expenseId: "expense", expectations: [
    { id: "a", name: "A", amountCents: 3333 }, { id: "b", name: "B", amountCents: 3333 },
  ], receipts: [
    { creditId: "first", expectationId: "a", amountCents: 4000 },
    { creditId: "second", expectationId: null, amountCents: 3000 },
    { creditId: "missing", expectationId: null, amountCents: 500 },
  ] }];
  const [group] = deriveReceivables(groups, transactions, "2026-11-10");
  expect(group).toMatchObject({ grossCents: 10000, receivedCents: 7000, appliedCents: 6666, pendingCents: 0, surplusCents: 334, netCents: 3334 });
  expect(group.expectations.map(item => item.receivedCents)).toEqual([3333, 3333]);
  expect(group.receipts[0].coverages).toEqual([{ expectationId: "a", amountCents: 3333 }, { expectationId: "b", amountCents: 667 }]);
  expect(group.receipts[2].incomplete).toBe(true);
  expect(deriveReceivables(groups, transactions, "2026-10-31")[0].appliedCents).toBe(4000);
  expect(categoryBreakdown(spendingByMonth(transactions, "2026-11-10", new Set(["trip"]), groups), "2026-10").totalCents).toBe(3334);
  expect(categoryBreakdown(spendingByMonth(transactions, "2026-11-10", undefined, groups, false, "gross"), "2026-10").totalCents).toBe(10000);
  expect(transactionTotals(transactions)).toEqual({ incomingCents: 7000, outgoingCents: 10000, netCents: -3000 });
});

test("caps stale allocations and reserves targeted payments before pooling", async () => {
  const { deriveReceivables } = await import("../src/lib/receivables");
  const transactions = [
    { id: "expense", name: "Dinner", kind: "expense", date: "2026-10-01", amountCents: 10000, receivableEligible: true },
    { id: "pool", name: "Pool", kind: "credit", date: "2026-10-02", amountCents: 2000, receivableEligible: true },
    { id: "target", name: "Target", kind: "credit", date: "2026-10-03", amountCents: 2000, receivableEligible: true },
  ] as const;
  const groups = [{ expenseId: "expense", expectations: [
    { id: "a", name: "A", amountCents: 2000 }, { id: "b", name: "B", amountCents: 2000 },
  ], receipts: [
    { creditId: "pool", expectationId: null, amountCents: 3000 },
    { creditId: "target", expectationId: "a", amountCents: 2000 },
  ] }];
  const [group] = deriveReceivables(groups, transactions, "2026-10-31", true);
  expect(group.receipts[0]).toMatchObject({ eligibleCents: 2000, incomplete: true, coverages: [{ expectationId: "b", amountCents: 2000 }] });
  expect(group.receipts[1].coverages).toEqual([{ expectationId: "a", amountCents: 2000 }]);
  expect(deriveReceivables(groups, transactions.map(t => ({ ...t, receivableEligible: false })), "2026-10-31", true)[0].appliedCents).toBe(0);
});

test("balance history includes manual investments only for months with reference values", () => {
  const data = {
    asOf: "2026-12-15", accounts: [], cards: [], transactions: [], connectionCount: 1, failedConnections: 0,
    investments: [
      { id: "provider", bank: "Banco", name: "Fundo", balanceCents: 20000, asOf: "2026-12-14" },
      { id: "manual", bank: "Manual", name: "Título", balanceCents: 10000, asOf: "2026-12-14", manualInvestment: true },
    ],
    balanceSnapshots: [
      { month: "2026-09", accounts: [{ id: "provider", bank: "Banco", balanceCents: 15000 }] },
      { month: "2026-10", accounts: [{ id: "provider", bank: "Banco", balanceCents: 17000 }] },
      { month: "2026-11", accounts: [{ id: "provider", bank: "Banco", balanceCents: 20000 }] },
    ],
    manualBalanceSnapshots: [
      { month: "2026-10", accounts: [{ id: "manual", bank: "Manual", balanceCents: 9000 }] },
      { month: "2026-11", accounts: [{ id: "manual", bank: "Manual", balanceCents: 10000 }] },
    ],
  };
  const history = buildReports(data, true).balanceHistory();
  expect(history.points.map(({ month, cents }) => [month, cents])).toEqual([["2026-10", 26000], ["2026-11", 30000]]);
  expect(history.partial).toBe(false);
  expect(history.description).toContain("preços de referência");
  const missing = buildReports({ ...data, manualBalanceSnapshots: [] }, true).balanceHistory();
  expect(missing.partial).toBe(true);
  expect(missing.description).toContain("1 de 2 posições");
  expect(missing.points.map(({ cents }) => cents)).toEqual([15000, 17000, 20000]);
});

test("withholds consolidated history for a possible automatic investment overlap", () => {
  const data = {
    asOf: "2026-12-15", cards: [], transactions: [], connectionCount: 1, failedConnections: 0,
    accounts: [{ id: "account", bank: "Banco", name: "Conta", balanceCents: 10000 }],
    investments: [{ id: "fund", bank: "Banco", name: "Fundo", balanceCents: 9000, asOf: "2026-12-14", possibleIncludedAccountIds: ["account"] }],
    balanceSnapshots: [{ month: "2026-11", accounts: [{ id: "account", bank: "Banco", balanceCents: 10000 }, { id: "fund", bank: "Banco", balanceCents: 9000 }] }],
  };
  const reports = buildReports(data, true);
  expect(reports.pendingInvestmentOverlaps).toHaveLength(1);
  expect(reports.balanceHistory().points).toEqual([]);
  expect(reports.balanceHistory().emptyMessage).toContain("Confirme");
  expect(reports.balanceHistory(new Set(["Outro"])).emptyMessage).not.toContain("Confirme");
});
