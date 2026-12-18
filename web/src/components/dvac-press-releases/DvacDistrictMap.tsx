import { geoMercator, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { Count } from "@/lib/dvacTracker";
import { districtPath } from "@/lib/districtPages";
import { MapCredit } from "@/components/shared/MapCredit";
import { geoDistrictNameToManifest, tamilNaduMapFeed } from "@/lib/tamilNaduMapFeed";

const WIDTH = 360;
const HEIGHT = 420;
/** Light to dark amber, for 1 case up to the most in any district. */
const STEPS = ["#fef3c7", "#fde68a", "#fcd34d", "#f59e0b", "#d97706", "#b45309"];
const EMPTY = "#f4f4f5";

const inr = new Intl.NumberFormat("en-IN");

/** Trap cases per district, shaded on a map of Tamil Nadu. Click a district to open its page. */
export function DvacDistrictMap({ rows }: { rows: Count[] }) {
  const navigate = useNavigate();
  const [hover, setHover] = useState<string | null>(null);
  const byName = useMemo(() => new Map(rows.map((r) => [r.name, r])), [rows]);
  const max = Math.max(1, ...rows.map((r) => r.cases));

  const shapes = useMemo(() => {
    const collection = tamilNaduMapFeed as unknown as FeatureCollection;
    const path = geoPath(geoMercator().fitSize([WIDTH, HEIGHT], collection));
    return tamilNaduMapFeed.features.map((feature) => ({
      name: geoDistrictNameToManifest(feature.properties.district),
      d: path(feature as unknown as FeatureCollection["features"][number]) ?? "",
    }));
  }, []);

  const fill = (cases: number) =>
    cases === 0 ? EMPTY : STEPS[Math.max(0, Math.ceil((cases / max) * STEPS.length) - 1)];

  const hovered = hover ? byName.get(hover) : null;

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="h-5 text-sm text-muted-foreground" aria-live="polite">
        {hover
          ? `${hover}: ${hovered ? `${inr.format(hovered.cases)} trap case${hovered.cases === 1 ? "" : "s"}` : "no trap cases"}`
          : "Hover a district for its count; click to open it."}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full max-w-sm"
        role="img"
        aria-label="Map of trap cases by district"
      >
        {shapes.map((s) => {
          const cases = byName.get(s.name)?.cases ?? 0;
          return (
            <path
              key={s.name + s.d.length}
              d={s.d}
              fill={fill(cases)}
              stroke={hover === s.name ? "#78350f" : "#a1a1aa"}
              strokeWidth={hover === s.name ? 1.5 : 0.5}
              className="cursor-pointer"
              onMouseEnter={() => setHover(s.name)}
              onMouseLeave={() => setHover(null)}
              onClick={() => navigate(districtPath(s.name))}
            >
              <title>{`${s.name}: ${inr.format(cases)} trap case${cases === 1 ? "" : "s"}`}</title>
            </path>
          );
        })}
      </svg>
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span>0</span>
        <span className="h-3 w-4 rounded-sm border border-border" style={{ background: EMPTY }} />
        {STEPS.map((c) => (
          <span key={c} className="h-3 w-4 rounded-sm" style={{ background: c }} />
        ))}
        <span>{max}</span>
      </div>
      <MapCredit />
    </div>
  );
}
