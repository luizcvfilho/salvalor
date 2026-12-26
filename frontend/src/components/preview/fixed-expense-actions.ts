"use server";

import { financialRequest } from "../../data/session";

export type FixedExpense = {
  id: string; name: string; referenceId: string; referenceName: string; amountCents: number;
  dueDay: number; archived: boolean; entryId: string | null;
  history: { id: string; entryId: string; action: "linked" | "unlinked"; changedAt: string }[];
};
export type FixedExpenseInput = Pick<FixedExpense, "name" | "referenceId" | "amountCents" | "dueDay" | "archived"> & { id?: string; month: string };

export async function loadFixedExpenses(month: string): Promise<{ expenses: FixedExpense[]; allocated: string[] } | null> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const response = await financialRequest(`fixed-expenses?month=${month}`);
  return response?.ok ? response.json() : null;
}

export async function saveFixedExpense(viewKey: string | null, payload: FixedExpenseInput) {
  const response = await financialRequest("fixed-expenses", viewKey, payload);
  return response?.status ?? 503;
}

export async function saveFixedMatch(viewKey: string | null, payload: { expenseId: string; month: string; entryId: string | null; previousEntryId: string | null }) {
  const response = await financialRequest("fixed-expenses/match", viewKey, payload);
  return response?.status ?? 503;
}

export async function deleteFixedExpense(viewKey: string | null, id: string) {
  const response = await financialRequest("fixed-expenses/delete", viewKey, { id });
  return response?.status ?? 503;
}
