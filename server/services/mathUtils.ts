// Shared deterministic text, clamping, and weighted-score utilities

export function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// Compute a 0-100 rounded total from weighted { weight, value } pairs
export function computeWeightedScore(
  items: { weight: number; value: number }[]
): number {
  const total = items.reduce((sum, item) => sum + item.weight * item.value, 0);
  return clampPercent(total);
}

// Parse an average numeric hours value from strings like "6-8 hrs/week" or "10 hrs"
export function parseHoursValue(hoursText: string, fallback = 6): number {
  const matches = hoursText.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return fallback;
  const nums = matches.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return fallback;
  if (nums.length === 1) return nums[0];
  return (nums[0] + nums[1]) / 2;
}
