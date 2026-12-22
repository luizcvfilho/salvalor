import type { Budget } from "../components/preview/budget-actions";
import type { LocalCategory } from "../data/financial-data";
import type { spendingByMonth } from "./finance";

export function budgetRows(budgets: Budget[], categories: LocalCategory[], period: ReturnType<typeof spendingByMonth> extends Map<string, infer T> ? T | undefined : never) {
  const keys = new Set<string>();
  const rows = budgets.map(budget => {
    const category = categories.find(item => item.id === budget.categoryId);
    const key = category && (category.code ?? `custom:${category.id}`);
    if (key) keys.add(key);
    const spentCents = key ? period?.categoryCents.get(key) ?? 0 : 0;
    return { budget, category, spentCents, remainingCents: budget.limitCents - spentCents };
  });
  return { rows, unbudgeted: [...(period?.categoryCents ?? [])].filter(([key]) => !keys.has(key)) };
}
