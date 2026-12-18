# TN-Map

District boundary GeoJSON for the interactive Tamil Nadu map in the web dashboard.

## Files

| File | Purpose |
|------|---------|
| `tamil-nadu-districts.geojson` | Polygon boundaries (38 districts) |
| `tamil-nadu-constituencies.geojson` | Assembly constituency boundaries (234 ACs) |
| `district-name-aliases.json` | Maps GeoJSON `properties.district` names to tn.gov.in names |
| `district-constituencies.json` | Assembly constituency count per district (234 total) |
| `constituency-boundaries-manifest.json` | DataMeet boundary source metadata |
| `manifest.json` | District boundary source metadata |
| `fetch_boundaries.py` | Build the district file from OpenStreetMap |
| `build_constituency_counts.py` | Regenerate `district-constituencies.json` |
| `fetch_constituency_boundaries.py` | Download DataMeet AC shapefile and build TN GeoJSON |

## Source

- District borders: [OpenStreetMap](https://www.openstreetmap.org/copyright), through the Overpass API. © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/): `tamil-nadu-districts.geojson` stays under that licence, and every map drawn from it must show the credit (`MapCredit.tsx`).
- Constituency borders: [DataMeet](https://projects.datameet.org/maps/assembly-constituencies/), CC BY 2.5 India.

To refresh:

```powershell
python TN-Map/fetch_boundaries.py
python TN-Map/fetch_constituency_boundaries.py
python TN-Map/build_constituency_counts.py
```

## Usage in the web app

The React dashboard imports district GeoJSON via `web/src/lib/tamilNaduMapFeed.ts` on **`/districts`**, and constituency GeoJSON via `web/src/lib/tamilNaduConstituencyMapFeed.ts` on **`/constituencies`**.

Features wired to this data:

- Constituency counts on hover/selection from `district-constituencies.json` via `web/src/lib/tamilNaduConstituencies.ts`
- Live district weather and AQI badges from Open-Meteo via `web/src/hooks/useDistrictWeather.ts`
- Name alignment between GeoJSON and tn.gov.in manifests via `district-name-aliases.json`
