import { MapCredit } from "@/components/shared/MapCredit";
import { geoMercator, geoPath } from "d3-geo";
import { useMemo, useRef, useState } from "react";

import {
  geoDistrictNameToManifest,
  getDistrictFeatures,
} from "@/lib/tamilNaduMapFeed";
import { cn } from "@/lib/utils";

const WIDTH = 400;
const HEIGHT = 440;

/**
 * Five-step sequential blue (dataviz reference ramp, steps 100/250/400/550/700). In dark mode the
 * ramp runs the other way, so small values recede into the dark surface instead of glowing.
 */
const STEPS = [
  "fill-[#cce3fd] dark:fill-[#0f4a96]",
  "fill-[#84b9f3] dark:fill-[#1b64be]",
  "fill-[#338ced] dark:fill-[#338ced]",
  "fill-[#1b64be] dark:fill-[#84b9f3]",
  "fill-[#0e3d7e] dark:fill-[#cce3fd]",
];
const SWATCHES = [
  "bg-[#cce3fd] dark:bg-[#0f4a96]",
  "bg-[#84b9f3] dark:bg-[#1b64be]",
  "bg-[#338ced] dark:bg-[#338ced]",
  "bg-[#1b64be] dark:bg-[#84b9f3]",
  "bg-[#0e3d7e] dark:bg-[#cce3fd]",
];

/** Neutral gray for districts without a value, visible on both surfaces and off the blue ramp. */
const MISSING = "fill-zinc-300 dark:fill-zinc-600";
const MISSING_SWATCH = "bg-zinc-300 dark:bg-zinc-600";

type Shape = { name: string; path: string };

function useShapes(): Shape[] {
  return useMemo(() => {
    const features = getDistrictFeatures();
    const collection = {
      type: "FeatureCollection" as const,
      features,
    } as unknown as GeoJSON.FeatureCollection;
    const path = geoPath(geoMercator().fitSize([WIDTH, HEIGHT], collection));
    return features.map((f) => ({
      name: geoDistrictNameToManifest(f.properties.district),
      path: path(f as unknown as GeoJSON.Feature) ?? "",
    }));
  }, []);
}

/** Quintile breaks: each colour holds about a fifth of the districts. */
function breaks(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  return [1, 2, 3, 4].map((q) => sorted[Math.floor((q * sorted.length) / 5)]);
}

type Props = {
  label: string;
  values: Map<string, number | null>;
  format: (v: number) => string;
  selected: string | null;
  onSelect: (district: string) => void;
  /** Tooltip text for districts without a value. */
  missingLabel?: string;
};

/** Districts shaded by one measure; hover for the value, click to pick a district. */
export function DistrictMap({
  label,
  values,
  format,
  selected,
  onSelect,
  missingLabel = "no data",
}: Props) {
  const shapes = useShapes();
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{
    name: string;
    x: number;
    y: number;
  } | null>(null);
  const known = [...values.values()].filter((v): v is number => v !== null);
  const cuts = breaks(known);
  const step = (v: number) => cuts.filter((c) => v >= c).length;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const bounds = [min, ...cuts, max];

  const show = (name: string, event: React.PointerEvent | React.FocusEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    if ("clientX" in event)
      setHover({
        name,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    else {
      const target = (event.target as SVGPathElement).getBoundingClientRect();
      setHover({
        name,
        x: target.left + target.width / 2 - rect.left,
        y: target.top - rect.top,
      });
    }
  };
  const hovered = hover ? values.get(hover.name) : null;

  return (
    <figure aria-label={label} className="space-y-3">
      <div ref={box} className="relative mx-auto max-w-md">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          onPointerLeave={() => setHover(null)}
        >
          {shapes.map(({ name, path }) => {
            const v = values.get(name) ?? null;
            const isSelected = name === selected;
            return (
              <path
                key={name}
                d={path}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
                aria-label={`${name}: ${v === null ? missingLabel : format(v)}`}
                onPointerMove={(e) => show(name, e)}
                onFocus={(e) => show(name, e)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect(name)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(name);
                  }
                }}
                className={cn(
                  "cursor-pointer stroke-card outline-none transition-opacity [stroke-width:1]",
                  v === null ? MISSING : STEPS[step(v)],
                  hover && hover.name !== name && "opacity-80",
                  isSelected && "stroke-foreground [stroke-width:2.5]",
                  "focus-visible:stroke-teal-500 focus-visible:[stroke-width:2.5]",
                )}
              />
            );
          })}
          {/* Draw the selected outline on top so neighbours don't cover it. */}
          {selected && (
            <path
              d={shapes.find((s) => s.name === selected)?.path}
              className="pointer-events-none fill-none stroke-foreground [stroke-width:2.5]"
            />
          )}
        </svg>
        {hover && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
            style={{ left: hover.x, top: hover.y - 8 }}
          >
            <span className="font-medium">{hover.name}</span>{" "}
            <span className="tabular-nums">
              {hovered == null ? missingLabel : format(hovered)}
            </span>
          </div>
        )}
      </div>
      <figcaption>
        <ul
          className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
          aria-label="Legend"
        >
          {SWATCHES.map((swatch, i) => (
            <li key={swatch} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-3 rounded-sm", swatch)} />
              <span className="tabular-nums">
                {format(bounds[i])}–{format(bounds[i + 1])}
              </span>
            </li>
          ))}
          {shapes.some((sh) => (values.get(sh.name) ?? null) === null) && (
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn("size-3 rounded-sm", MISSING_SWATCH)}
              />
              <span>No figure</span>
            </li>
          )}
        </ul>
      </figcaption>
      <MapCredit className="text-center" />
    </figure>
  );
}
