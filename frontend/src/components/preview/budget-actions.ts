"use server";

import { revalidatePath } from "next/cache";
import { financialRequest } from "../../data/session";

export type Budget = { categoryId: string; month: string; limitCents: number };
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export async function loadBudgets(month: string): Promise<{ ok: true; budgets: Budget[] } | { ok: false }> {
  if (!monthPattern.test(month)) return { ok: false };
  const response = await financialRequest(`budgets?month=${month}`);
  if (!response?.ok) return { ok: false };
  const data: { budgets: Budget[] } = await response.json();
  return { ok: true, budgets: data.budgets };
}

export async function saveBudget(viewKey: string | null, budget: Budget): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!uuidPattern.test(budget.categoryId) || !monthPattern.test(budget.month) || !Number.isSafeInteger(budget.limitCents) || budget.limitCents < 0) {
    return { ok: false, message: "Verifique a categoria, o mês e o valor informado." };
  }
  const response = await financialRequest("budgets", viewKey, budget);
  if (!response?.ok) return { ok: false, message: response?.status === 412 ? "Sua sessão mudou. Recarregue a página e tente novamente." : "Não foi possível salvar o orçamento. Verifique os dados e tente novamente." };
  revalidatePath("/orcamentos");
  return { ok: true };
}

export async function removeBudget(viewKey: string | null, key: { categoryId: string; month: string }): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!uuidPattern.test(key.categoryId) || !monthPattern.test(key.month)) return { ok: false, message: "Verifique os dados e tente novamente." };
  const response = await financialRequest("budgets/remove", viewKey, key);
  if (!response?.ok) return { ok: false, message: response?.status === 412 ? "Sua sessão mudou. Recarregue a página e tente novamente." : "Não foi possível remover o orçamento. Atualize a página e tente novamente." };
  revalidatePath("/orcamentos");
  return { ok: true };
}
