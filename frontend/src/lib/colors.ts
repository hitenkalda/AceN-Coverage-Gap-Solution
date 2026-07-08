// Officer Zone Mosaic palette (UI/UX §2.1) — up to 12 distinguishable hues.
export const ZONE_PALETTE = [
  "#3B82F6", "#14B8A6", "#8B5CF6", "#F59E0B", "#EC4899", "#22C55E",
  "#6366F1", "#F97316", "#06B6D4", "#A855F7", "#84CC16", "#EF4444",
];

export function zoneColor(colorIdx: number): string {
  return ZONE_PALETTE[colorIdx % ZONE_PALETTE.length];
}

export type CoverageTier = "low" | "medium" | "high";

// PRD thresholds: red <70, amber 70-85, green >85
export function tierColor(tier: CoverageTier): string {
  return { low: "#DC2626", medium: "#D97706", high: "#0F9D6C" }[tier];
}

export function tierLabel(tier: CoverageTier): string {
  return { low: "Low", medium: "Medium", high: "High" }[tier];
}

// Priority dot color (Allocation Table / My Day)
export function priorityColor(p: number): string {
  if (p >= 0.66) return "#DC2626"; // high
  if (p >= 0.33) return "#D97706"; // medium
  return "#94A3B8"; // low (slate)
}

export function priorityLabel(p: number): string {
  if (p >= 0.66) return "High";
  if (p >= 0.33) return "Medium";
  return "Low";
}
