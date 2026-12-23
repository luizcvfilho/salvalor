import type { Goal, Resource } from "../components/preview/goal-actions";

export function goalLiquidity(goal: Goal, resources: Resource[], asOf: string) {
  const days = goal.targetDate === null ? null : Math.floor((Date.parse(`${goal.targetDate}T00:00:00Z`) - Date.parse(`${asOf}T00:00:00Z`)) / 86_400_000);
  return goal.allocations.map(allocation => {
    const resource = resources.find(item => item.id === allocation.resourceId);
    const status = !allocation.available || !resource || resource.stale || !resource.valuedOn ? "unavailable"
      : allocation.liquidityDays === null ? "missing"
      : days === null ? "no_date"
      : allocation.liquidityDays <= days ? "on_time" : "late";
    return { allocation, resource, status } as const;
  });
}
