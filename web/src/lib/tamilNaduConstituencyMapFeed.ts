import constituenciesGeoUrl from "../../../TN-Map/tamil-nadu-constituencies.geojson?json-asset";

import type { TnConstituency } from "@/types/models";

export type ConstituencyGeoProperties = {
  ac_number: number;
  ac_name: string;
  district: string;
  AC_NO?: number;
  AC_NAME?: string;
  DIST_NAME?: string;
  ST_CODE?: string;
  ST_NAME?: string;
  PC_NO?: number;
  PC_NAME?: string;
};

export type ConstituencyGeoFeature = {
  type: "Feature";
  properties: ConstituencyGeoProperties;
  geometry: {
    type: string;
    coordinates: unknown;
  };
};

export type ConstituencyGeoCollection = {
  type: "FeatureCollection";
  features: ConstituencyGeoFeature[];
};

// GeoJSON is shipped as a separate asset and fetched on demand (see vite.config.ts).
// This keeps the ~900 KB GeoJSON out of the initial JavaScript bundle.
let cachedGeo: ConstituencyGeoCollection | null = null;
let loadGeoPromise: Promise<ConstituencyGeoCollection> | null = null;

export async function loadConstituencyMapFeed(): Promise<ConstituencyGeoCollection> {
  if (cachedGeo) return cachedGeo;
  if (loadGeoPromise) return loadGeoPromise;

  loadGeoPromise = fetch(constituenciesGeoUrl)
    .then((response) => {
      if (!response.ok) {
        throw new Error(
          `Failed to load constituency boundaries (${response.status})`,
        );
      }
      return response.json() as Promise<ConstituencyGeoCollection>;
    })
    .then((geo) => {
      cachedGeo = geo;
      return cachedGeo;
    });
  loadGeoPromise.catch(() => {
    loadGeoPromise = null;
  });

  return loadGeoPromise;
}

export function getConstituencyFeatures(): ConstituencyGeoFeature[] {
  if (!cachedGeo) return [];
  return cachedGeo.features;
}

export function buildConstituencyByAcNumber(
  constituencies: TnConstituency[],
): Map<number, TnConstituency> {
  return new Map(constituencies.map((row) => [row.ac_number, row]));
}
