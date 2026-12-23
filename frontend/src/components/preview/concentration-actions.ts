"use server";

import { financialRequest } from "../../data/session";

export type ConcentrationPreferences = { enabled: boolean; threshold: number; excluded: string[] };

export async function saveConcentration(viewKey: string | null, preferences: ConcentrationPreferences) {
  const response = await financialRequest("investments/concentration", viewKey, preferences);
  return !!response?.ok;
}
