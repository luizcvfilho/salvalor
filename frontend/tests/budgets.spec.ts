import { expect, test } from "@playwright/test";
import { budgetRows } from "../src/lib/budgets";
import { spendingByMonth } from "../src/lib/finance";

test("budgets reconcile with net spending, categories, dates and transfers", () => {
  const categories = [
    { id: "food", code: "food", name: "Alimentação renomeada", archived: true },
    { id: "custom", code: null, name: "Personalizada", archived: false },
  ];
  const transactions = [
    { id: "meal", name: "Meal", kind: "expense", date: "2026-01-31", amountCents: 10000, categoryKey: "food", receivableEligible: true },
    { id: "custom", name: "Custom", kind: "expense", date: "2026-01-01", amountCents: 2500, categoryKey: "custom:custom" },
    { id: "other", name: "Other", kind: "expense", date: "2026-01-04", amountCents: 300, categoryKey: "pluggy:other" },
    { id: "next", name: "Next", kind: "expense", date: "2026-02-01", amountCents: 5000, categoryKey: "food" },
    { id: "refund", name: "Refund", kind: "income", date: "2026-02-03", amountCents: 4000, receivableEligible: true },
    { id: "payment", name: "Card payment", kind: "transfer", date: "2026-01-30", amountCents: 10000 },
  ] as const;
  const groups = [{ expenseId: "meal", expectations: [], receipts: [{ creditId: "refund", expectationId: null, amountCents: 4000 }] }];
  const period = spendingByMonth(transactions, "2026-02-10", undefined, groups, true).get("2026-01");
  const result = budgetRows([{ categoryId: "food", month: "2026-01", limitCents: 5000 }, { categoryId: "custom", month: "2026-01", limitCents: 0 }], categories, period);
  expect(result.rows.map(row => [row.spentCents, row.remainingCents])).toEqual([[6000, -1000], [2500, -2500]]);
  expect(result.unbudgeted).toEqual([["pluggy:other", 300]]);
});
