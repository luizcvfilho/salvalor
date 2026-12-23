"use server";

import { financialRequest } from "../../data/session";

export type Goal = { id: string; name: string; targetCents: number; targetDate: string | null; emergency: boolean; fundedCents: number | null; remainingCents: number | null; allocations: { resourceId: string; amountCents: number; liquidityDays: number | null; available: boolean }[] };
export type Resource = { id: string; name: string; amountCents: number | null; valuedOn: string | null; stale: boolean; allocatedCents: number; overallocated: boolean; source: string; eligible: boolean; excluded: boolean; referenceName: string | null; referenceType: "included" | "duplicate" | null; overlapPending: boolean };
export type GoalData = { asOf: string; goals: Goal[]; resources: Resource[]; summary: { totalCents: number | null; availableCents: number | null; stale: boolean; incomplete: boolean } };
export type GoalInput = Pick<Goal, "id" | "name" | "targetCents" | "targetDate" | "emergency">;
export type Projection = { asOf: string; targetCents: number; savedCents: number; monthlyCents: number | null; targetDate: string | null; monthlyRateBps: number };
export type ProjectionResult = { status: "ok" | "complete" | "insufficient_time" | "unreachable" | "outside_range"; months: number | null; monthlyCents: number | null; reachedOn?: string | null };

export async function loadGoals(): Promise<GoalData | null> {
  const response = await financialRequest("goals");
  return response?.ok ? await response.json() as GoalData : null;
}

export async function saveGoal(viewKey: string | null, goal: GoalInput) {
  const response = await financialRequest("goals", viewKey, goal);
  return !!response?.ok;
}

export async function saveAllocation(viewKey: string | null, allocation: { goalId: string; resourceId: string; amountCents: number; liquidityDays: number | null }) {
  const response = await financialRequest("goals/allocation", viewKey, allocation);
  return !!response?.ok;
}

export async function simulateGoal(viewKey: string | null, projection: Projection): Promise<ProjectionResult | null> {
  const response = await financialRequest("goals/simulate", viewKey, projection);
  return response?.ok ? await response.json() as ProjectionResult : null;
}
