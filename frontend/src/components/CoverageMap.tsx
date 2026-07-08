"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Polygon, Tooltip, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.heat";
import { zoneColor } from "@/lib/colors";
import { voronoiCells, type ZoneSeed } from "@/lib/voronoi";

export interface MapZone {
  officer_id: string;
  name: string;
  color_idx: number;
  points: [number, number][]; // [lat, lng][]
}

interface Props {
  center: [number, number];
  view: "before" | "after";
  heat: [number, number, number][];
  zones: MapZone[];
  revealKey: number; // bump to replay the staggered reveal
}

// --- leaflet.heat wrapper --------------------------------------------------- //
function HeatLayer({ points, show }: { points: [number, number, number][]; show: boolean }) {
  const map = useMap();
  const layerRef = useRef<L.Layer | null>(null);
  useEffect(() => {
    if (layerRef.current) {
      map.removeLayer(layerRef.current);
      layerRef.current = null;
    }
    if (show && points.length) {
      // @ts-expect-error leaflet.heat augments L at runtime
      layerRef.current = L.heatLayer(points, {
        radius: 26,
        blur: 20,
        maxZoom: 15,
        max: 1.0,
        gradient: { 0.2: "#2563EB", 0.4: "#F59E0B", 0.7: "#DC2626", 1.0: "#DC2626" },
      }).addTo(map);
    }
    return () => {
      if (layerRef.current) map.removeLayer(layerRef.current);
    };
  }, [map, points, show]);
  return null;
}

function centroid(points: [number, number][]): [number, number] {
  const n = points.length;
  const lat = points.reduce((s, p) => s + p[0], 0) / n;
  const lng = points.reduce((s, p) => s + p[1], 0) / n;
  return [lat, lng];
}

// --- staggered reveal of Voronoi zone cells --------------------------------- //
function ZoneMosaic({ zones, revealKey }: { zones: MapZone[]; revealKey: number }) {
  const [revealed, setRevealed] = useState(0);
  const [hover, setHover] = useState<string | null>(null);

  const cells = useMemo(() => {
    const seeds: ZoneSeed[] = zones.map((z) => ({
      officer_id: z.officer_id,
      name: z.name,
      color_idx: z.color_idx,
      count: z.points.length,
      centroid: centroid(z.points),
    }));
    return voronoiCells(seeds);
  }, [zones]);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setRevealed(cells.length);
      return;
    }
    setRevealed(0);
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setRevealed(i);
      if (i >= cells.length) clearInterval(t);
    }, 40); // 40ms stagger per zone (UI/UX §2.4)
    return () => clearInterval(t);
  }, [cells, revealKey]);

  return (
    <>
      {cells.slice(0, revealed).map((c) => {
        const color = zoneColor(c.color_idx);
        const dim = hover !== null && hover !== c.officer_id;
        return (
          <Polygon
            key={`${c.officer_id}-${revealKey}`}
            positions={c.polygon}
            pathOptions={{
              color: "#FFFFFF",
              weight: 1.2,
              fillColor: color,
              fillOpacity: dim ? 0.15 : 0.62,
              opacity: dim ? 0.4 : 0.9,
              className: "zone-path",
            }}
            eventHandlers={{
              mouseover: () => setHover(c.officer_id),
              mouseout: () => setHover(null),
            }}
          >
            <Tooltip sticky className="!font-mono !text-xs">
              {c.name} · {c.count} leads
            </Tooltip>
          </Polygon>
        );
      })}
    </>
  );
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [map, center]);
  return null;
}

export default function CoverageMap({ center, view, heat, zones, revealKey }: Props) {
  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom
      zoomControl={false}
      className="h-full w-full"
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution="&copy; OpenStreetMap &copy; CARTO"
      />
      <ZoomControl position="bottomright" />
      <Recenter center={center} />
      <HeatLayer points={heat} show={view === "before"} />
      {view === "after" && <ZoneMosaic zones={zones} revealKey={revealKey} />}
    </MapContainer>
  );
}
