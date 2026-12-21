import type { ScheduleResult } from "./raceScheduleOptimizer";

export const DAILY_DROP_LIMIT = 20;

// Convolve the individual race probabilities into a full-run distribution.
// The last bin collects every outcome at or above the daily limit.
export function expectedRunsToLimit(
  probabilities: readonly number[],
  limit = DAILY_DROP_LIMIT,
): number {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError("Invalid drop limit");
  if (limit === 0) return 0;
  const mass = new Float64Array(limit + 1);
  mass[0] = 1;
  let anyDrop = 0;
  // Identical sets of races must tie even if run in a different order.
  for (const p of [...probabilities].sort((a, b) => a - b)) {
    if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError("Invalid drop probability");
    if (!p) continue;
    mass[limit] += mass[limit - 1] * p;
    for (let k = limit - 1; k > 0; k--) {
      mass[k] = mass[k] * (1 - p) + mass[k - 1] * p;
    }
    mass[0] *= 1 - p;
    anyDrop += (1 - anyDrop) * p;
  }
  if (!anyDrop) return Infinity;

  // Sum n * P(first reaching the limit on run n). Group zero-drop runs
  // analytically: the m-th nonempty run occurs on average at m / P(X > 0).
  // This includes all zero-drop runs without truncating an infinite tail.
  for (let k = 1; k <= limit; k++) mass[k] /= anyDrop;
  const unfinished = new Float64Array(limit);
  unfinished[0] = 1;
  let expected = 0;
  for (let m = 1; m <= limit; m++) {
    let firstHit = 0;
    // Descending order keeps the newly advanced states for the next run.
    for (let total = limit - 1; total >= m - 1; total--) {
      const before = unfinished[total];
      if (!before) continue;
      unfinished[total] = 0;
      for (let k = 1; k <= limit; k++) {
        if (total + k >= limit) firstHit += before * mass[k];
        else unfinished[total + k] += before * mass[k];
      }
    }
    expected += m * firstHit;
  }
  return expected / anyDrop;
}

export function dailyJewelRuns(schedule: Pick<ScheduleResult, "steps" | "automaticRaces">) {
  return expectedRunsToLimit([
    ...schedule.steps.map((step) => step.expectedDrops),
    ...schedule.automaticRaces.map((race) => race.expectedDrops),
  ]);
}
