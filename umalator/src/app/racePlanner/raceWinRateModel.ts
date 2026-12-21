import type { WinRates } from "./raceScheduleOptimizer";

// User-provided reference image: aptitude ranks are evaluated by their sum.
// Representatives for each total rank deficit from AA: AA, AB, AC, AD, AE,
// AF, AG, BG, CG, DG, EG, FG, GG. Swap ground/distance without changing rates.
// Preserve 110%/105% in the underlying model, then clamp actual probabilities.
export const REFERENCE_WIN_RATE_MODEL_VERSION = "aptitude-sum-streak-goal-v4";
const BASE_PERCENT_BY_DEFICIT = [110, 100, 90, 80, 70, 50, 20, 10, 0, 0, 0, 0, 0];
const STREAK_PENALTIES = [0, 5, 20, 30, 50];
const APTITUDE_RANKS = [7, 6, 5, 4, 3, 2, 1];
export const REFERENCE_WIN_RATES: WinRates = Object.fromEntries(
  APTITUDE_RANKS.flatMap((ground) =>
    APTITUDE_RANKS.map((distance) => [
      `${ground}:${distance}`,
      STREAK_PENALTIES.map(
        (penalty) => Math.max(0, BASE_PERCENT_BY_DEFICIT[14 - ground - distance] - penalty) / 100,
      ),
    ]),
  ),
);

// Lower table in the reference image, for an 18-runner field. Columns from
// CG onward are always last. Rows use the same streak buckets as win rates.
const LOSS_PLACES = [
  [1, 1, 2, 2, 3, 6, 12, 15],
  [1, 2, 2, 3, 4, 7, 14, 17],
  [2, 2, 3, 4, 6, 10, 18, 18],
  [2, 3, 4, 6, 8, 12, 18, 18],
  [4, 6, 8, 10, 12, 18, 18, 18],
];

export function estimatedLossPlace(
  ground: number,
  distance: number,
  bucket: number,
  fieldSize: number,
) {
  const deficit = 14 - Math.min(7, ground) - Math.min(7, distance);
  // The reference's first-place cells have no losses at the reference rate.
  const place = Math.max(2, LOSS_PLACES[bucket][deficit] ?? 18);
  return Math.min(place, fieldSize);
}
