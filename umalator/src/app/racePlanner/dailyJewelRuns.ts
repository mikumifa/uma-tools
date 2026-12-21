import type { ScheduleResult } from "./raceScheduleOptimizer";

export const DAILY_DROP_LIMIT = 20;

// Each race is a Bernoulli trial. Only counts below the daily threshold
// need to be stored: any larger outcome has no remaining runs to pay for.
export function expectedRunsToLimit(
  probabilities: readonly number[],
  limit = DAILY_DROP_LIMIT,
): number {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError("Invalid drop limit");
  if (limit === 0) return 0;
  const mass = new Float64Array(limit);
  mass[0] = 1;
  let anyDrop = 0;
  for (const p of probabilities) {
    if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError("Invalid drop probability");
    if (!p) continue;
    for (let k = limit - 1; k > 0; k--) {
      mass[k] = mass[k] * (1 - p) + mass[k - 1] * p;
    }
    mass[0] *= 1 - p;
    anyDrop += (1 - anyDrop) * p;
  }
  if (!anyDrop) return Infinity;

  // T(r) = 1 + P(0)T(r) + sum_{0 < k < r} P(k)T(r-k).
  // The last run counts once even if its drops exceed the remaining quota.
  const runs = new Float64Array(limit + 1);
  for (let remaining = 1; remaining <= limit; remaining++) {
    let cost = 1;
    for (let k = 1; k < remaining; k++) cost += mass[k] * runs[remaining - k];
    runs[remaining] = cost / anyDrop;
  }
  return runs[limit];
}

export function dailyJewelRuns(schedule: Pick<ScheduleResult, "steps" | "automaticRaces">) {
  return expectedRunsToLimit([
    ...schedule.steps.map((step) => step.expectedDrops),
    ...schedule.automaticRaces.map((race) => race.expectedDrops),
  ]);
}
