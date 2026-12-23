"use server";

import { financialRequest } from "../../data/session";

export type NetWorthComponent = { id: string; name: string; kind: "asset" | "liability"; source: string; amountCents: number | null; valuedOn: string | null; stale: boolean; includedIn: string | null; duplicateOf: string | null; estimated: boolean; excluded: boolean; available: boolean };
export type OverlapCandidate = { manualId: string; manualName: string; providerId: string; providerName: string; decision: "unknown" | "distinct" | "duplicate" };
export type NetWorthReport = { asOf: string; capturedOn: string | null; assetsCents: number; liabilitiesCents: number; netWorthCents: number | null; complete: boolean; components: NetWorthComponent[]; overlapCandidates: OverlapCandidate[] };
export type NetWorthValuation = { id: string; name: string; kind: "asset" | "liability"; valuedOn: string; amountCents: number };
export type NetWorthData = { report: NetWorthReport; history: NetWorthReport[]; valuations: NetWorthValuation[] };

export async function loadNetWorth(day: string): Promise<NetWorthData | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const response = await financialRequest(`net-worth?asOf=${day}`);
  return response?.ok ? await response.json() as NetWorthData : null;
}

export async function saveNetWorth(viewKey: string | null, valuation: NetWorthValuation) {
  const response = await financialRequest("net-worth/valuation", viewKey, valuation);
  return !!response?.ok;
}

export async function removeNetWorth(viewKey: string | null, id: string) {
  const response = await financialRequest("net-worth/remove", viewKey, { id });
  return !!response?.ok;
}

export async function saveOverlap(viewKey: string | null, manualId: string, providerId: string, decision: OverlapCandidate["decision"]) {
  const response = await financialRequest("net-worth/overlap", viewKey, { manualId, providerId, decision });
  return !!response?.ok;
}

export async function saveCardDebt(viewKey: string | null, cardId: string, valuedOn: string, amountCents: number | null) {
  const response = await financialRequest("net-worth/card-debt", viewKey, { cardId, valuedOn, amountCents });
  return !!response?.ok;
}
