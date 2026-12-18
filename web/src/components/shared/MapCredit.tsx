/** Credit for the district borders (TN-Map/tamil-nadu-districts.geojson), required by OpenStreetMap's licence. */
export function MapCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11px] text-muted-foreground ${className}`}>
      District borders ©{" "}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="text-primary hover:underline"
      >
        OpenStreetMap contributors
      </a>
    </p>
  );
}
