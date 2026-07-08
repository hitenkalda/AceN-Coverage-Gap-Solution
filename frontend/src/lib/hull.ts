// Andrew's monotone-chain convex hull + a small outward pad, so each officer's
// assigned leads render as a filled "Zone Mosaic" polygon (UI/UX §2 signature).

export type Pt = [number, number]; // [lat, lng]

export function convexHull(points: Pt[]): Pt[] {
  const pts = points
    .map((p) => [p[1], p[0]] as [number, number]) // work in (x=lng, y=lat)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length <= 2) return points;

  const cross = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: number[][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: number[][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  const hull = lower.concat(upper); // (x=lng, y=lat)
  return padHull(hull).map((p) => [p[1], p[0]] as Pt); // back to [lat, lng]
}

// Push each hull vertex slightly outward from the centroid so adjacent zones
// meet/slightly overlap visually into a continuous mosaic instead of leaving gaps.
function padHull(hull: number[][], factor = 0.14): number[][] {
  const cx = hull.reduce((s, p) => s + p[0], 0) / hull.length;
  const cy = hull.reduce((s, p) => s + p[1], 0) / hull.length;
  return hull.map(([x, y]) => [cx + (x - cx) * (1 + factor), cy + (y - cy) * (1 + factor)]);
}
