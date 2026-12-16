import { expect, test } from "@playwright/test";
import { categoryBreakdown, expensesWithRefunds, spendingByMonth, transactionCategoryKey, transactionTotals } from "../src/lib/finance";

test("category totals and purchase rows agree for tagged gross and net spending at the report cutoff", () => {
  const transactions = [
    { id: "hotel", name: "Hotel", kind: "expense", date: "2026-10-01", amountCents: 10001, category: "Viagem", tagIds: ["trip", "work"], receivableEligible: true },
    { id: "meal", name: "Meal", kind: "expense", date: "2026-10-02", amountCents: 2500, category: "Alimentação", tagIds: ["work"] },
    { id: "other", name: "Other", kind: "expense", date: "2026-10-03", amountCents: 500, category: "Viagem" },
    { id: "receipt", name: "Receipt", kind: "income", date: "2026-11-02", amountCents: 4001, receivableEligible: true },
    { id: "later", name: "Later receipt", kind: "income", date: "2026-11-20", amountCents: 2000, receivableEligible: true },
    { id: "payment", name: "Card payment", kind: "transfer", date: "2026-10-04", amountCents: 10001 },
  ] as const;
  const groups = [{ expenseId: "hotel", expectations: [], receipts: [
    { creditId: "receipt", expectationId: null, amountCents: 4001 },
    { creditId: "later", expectationId: null, amountCents: 2000 },
  ] }];
  const asOf = "2026-11-14";
  const selected = new Set(["trip", "work"]);
  const rows = expensesWithRefunds(transactions, asOf, groups, true)
    .filter(({ expense }) => expense.tagIds?.some(tag => selected.has(tag)));

  expect(rows.map(({ expense, netCents }) => [expense.id, netCents])).toEqual([["hotel", 6000], ["meal", 2500]]);
  for (const mode of ["net", "gross"] as const) {
    const breakdown = categoryBreakdown(spendingByMonth(transactions, asOf, selected, groups, true, mode), "2026-10");
    const rowTotal = rows.reduce((sum, row) => sum + (mode === "gross" ? row.expense.amountCents : row.netCents), 0);
    expect(breakdown.totalCents).toBe(rowTotal);
    expect(breakdown.categories.find(category => category.name === "Viagem")?.cents).toBe(mode === "gross" ? 10001 : 6000);
    const travel = categoryBreakdown(spendingByMonth(transactions, asOf, selected, groups, true, mode, false, new Set(["travel"])), "2026-10");
    expect(travel.totalCents).toBe(mode === "gross" ? 10001 : 6000);
  }
});

test("excludes imported transfers from summary totals and retains income categories", () => {
  const income = { id: "income", name: "Salary", kind: "income", date: "2026-10-01", amountCents: 5000, category: "Salário", categoryKey: "custom:salary" } as const;
  const payment = { id: "payment", name: "Card payment", kind: "transfer", direction: "out", date: "2026-10-02", amountCents: 2000 } as const;
  const purchase = { id: "purchase", name: "Purchase", kind: "expense", date: "2026-10-01", amountCents: 2000 } as const;
  expect(transactionTotals([income, payment, purchase])).toEqual({ incomingCents: 5000, outgoingCents: 2000, netCents: 3000 });
  expect(transactionCategoryKey(income)).toBe("custom:salary");
});
