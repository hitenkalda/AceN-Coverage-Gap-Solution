import { Delaunay } from "d3-delaunay";

export type Pt = [number, number]; // [lat, lng]

export interface ZoneSeed {
  officer_id: string;
  color_idx: number;
  name: string;
  count: number;
  centroid: [number, number]; // [lat, lng]
}

export interface ZoneCell extends ZoneSeed {
  polygon: Pt[]; // [lat, lng][]
}

/**
 * Build a Voronoi partition from officer zone centroids — the "Zone Mosaic"
 * (UI/UX §2): compact, non-overlapping, gap-free territory cells. Working in
 * (x=lng, y=lat) space over a padded bounding box of all zone centroids.
 */
export function voronoiCells(seeds: ZoneSeed[], pad = 0.35): ZoneCell[] {
  if (seeds.length === 0) return [];
  if (seeds.length === 1) return []; // single seed → no meaningful partition

  const xs = seeds.map((s) => s.centroid[1]);
  const ys = seeds.map((s) => s.centroid[0]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const dx = (maxX - minX) || 0.05;
  const dy = (maxY - minY) || 0.05;
  const bounds: [number, number, number, number] = [
    minX - dx * pad, minY - dy * pad, maxX + dx * pad, maxY + dy * pad,
  ];

  const delaunay = Delaunay.from(
    seeds,
    (s) => s.centroid[1], // x = lng
    (s) => s.centroid[0], // y = lat
  );
  const vor = delaunay.voronoi(bounds);

  const cells: ZoneCell[] = [];
  seeds.forEach((s, i) => {
    const poly = vor.cellPolygon(i);
    if (!poly) return;
    const polygon = poly.map(([x, y]) => [y, x] as Pt); // back to [lat, lng]
    cells.push({ ...s, polygon });
  });
  return cells;
}
