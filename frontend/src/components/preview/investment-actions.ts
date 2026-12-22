"use server";

import { revalidatePath } from "next/cache";
import { financialRequest } from "../../data/session";
import { parseAmount } from "../../lib/format";

type Result = { ok: true; id: string } | { ok: false; message: string };
const invalid = { ok: false, message: "Confira os dados e os valores informados." } as const;
const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const decimal = (value: string) => /^\d+(?:[,.]\d+)?$/.test(value) ? value.replace(",", ".") : undefined;

async function save(path: "investments/asset" | "investments/asset-remove" | "investments/movement" | "investments/valuation", viewKey: string | null, payload: object): Promise<Result> {
  const response = await financialRequest(path, viewKey, payload);
  if (response?.ok) {
    const result: { id: string } = await response.json();
    revalidatePath("/", "layout");
    return { ok: true, id: result.id };
  }
  if (response?.status === 412) return { ok: false, message: "Sua sessão mudou. Recarregue a página e tente novamente." };
  if (response && response.status < 500) return { ok: false, message: "Não foi possível salvar. Confira os dados, o saldo e a sequência das movimentações." };
  return { ok: false, message: "Não foi possível salvar. Tente novamente em instantes." };
}

export async function saveInvestmentAsset(viewKey: string | null, form: FormData): Promise<Result> {
  return save("investments/asset", viewKey, { id: field(form, "id"), create: field(form, "create") === "true", name: field(form, "name"), category: field(form, "category") });
}

export async function removeInvestmentAsset(viewKey: string | null, form: FormData): Promise<Result> {
  return save("investments/asset-remove", viewKey, { id: field(form, "id") });
}

export async function saveInvestmentMovement(viewKey: string | null, form: FormData): Promise<Result> {
  const quantity = decimal(field(form, "quantity"));
  const amountCents = parseAmount(field(form, "amount"));
  if (!quantity || amountCents === undefined) return invalid;
  return save("investments/movement", viewKey, { id: field(form, "id"), create: field(form, "create") === "true", assetId: field(form, "assetId"), kind: field(form, "kind"), quantity, amountCents, occurredOn: field(form, "occurredOn"), accountId: field(form, "accountId") || null });
}

export async function saveInvestmentValuation(viewKey: string | null, form: FormData): Promise<Result> {
  const price = decimal(field(form, "price"));
  if (!price) return invalid;
  return save("investments/valuation", viewKey, { id: field(form, "id"), create: field(form, "create") === "true", assetId: field(form, "assetId"), price, pricedOn: field(form, "pricedOn"), estimated: field(form, "estimated") === "true" });
}
