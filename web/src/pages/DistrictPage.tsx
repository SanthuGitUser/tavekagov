import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import mentions from "virtual:district-mentions";

import { DistrictEconomyCard } from "@/components/districts/DistrictEconomyCard";
import { DistrictElectionCard } from "@/components/districts/DistrictElectionCard";
import { DistrictWeatherIcon } from "@/components/districts/DistrictWeatherIcon";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDistrictWeather } from "@/hooks/useDistrictWeather";
import { getDistrictImageUrl } from "@/lib/districtImageUtils";
import {
  districtSeats,
  districtPath,
  findDistrictBySlug,
  neighbouringDistricts,
  shortAssets,
} from "@/lib/districtPages";
import {
  europeanAqiToColor,
  formatTemperature,
} from "@/lib/districtWeatherUtils";
import { getDistrictConstituencyCount } from "@/lib/tamilNaduConstituencies";
import { NotFoundPage } from "@/pages/NotFoundPage";
import type { TnMlaCandidateSummary } from "@/lib/tamilNaduMlaFeed";
import type { TnConstituency, TnDistrict } from "@/types/models";

type MentionSource = "dipr" | "gov" | "dvac";

const SOURCE: Record<MentionSource, { label: string; icon: LucideIcon; to: string; className: string }> = {
  dipr: {
    label: "DIPR",
    icon: FileText,
    to: "/press-releases",
    className: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  gov: {
    label: "tn.gov.in",
    icon: ImageIcon,
    to: "/gov-press-releases",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  dvac: {
    label: "DVAC",
    icon: ShieldCheck,
    to: "/dvac-press-releases",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
};

function formatDay(iso: string): string {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function Fact({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums text-foreground">{value ?? "—"}</dd>
    </div>
  );
}

function DistrictHero({ district }: { district: TnDistrict }) {
  const { name } = district;
  const [imageFailed, setImageFailed] = useState(false);
  const { weatherByDistrict } = useDistrictWeather(true);
  const weather = weatherByDistrict?.get(name) ?? null;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col sm:flex-row">
        <div className="relative aspect-[5/4] w-full shrink-0 bg-muted sm:w-64">
          {!imageFailed ? (
            <img
              src={getDistrictImageUrl(name)}
              alt=""
              className="h-full w-full object-cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-primary">
              <MapPin className="size-8 opacity-60" aria-hidden />
            </div>
          )}
        </div>
        <CardContent className="flex flex-1 flex-col gap-3 p-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
            <FreshnessLine source="districts" className="mt-0.5" />
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
            <Fact label="Population" value={district.population} />
            <Fact label="Area" value={district.area_size} />
            <Fact label="Assembly seats" value={getDistrictConstituencyCount(name)} />
            <div>
              <dt className="text-xs text-muted-foreground">Weather now</dt>
              <dd className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                {weather ? (
                  <>
                    <DistrictWeatherIcon
                      kind={weather.weatherIcon}
                      size={18}
                      color={europeanAqiToColor(weather.europeanAqi)}
                    />
                    {formatTemperature(weather.temperatureC)}
                    <span className="font-normal text-muted-foreground">
                      {weather.weatherLabel}
                      {weather.aqiLabel ? ` · AQI ${weather.aqiLabel}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="font-normal text-muted-foreground">Loading…</span>
                )}
              </dd>
            </div>
          </dl>
          {district.website_url ? (
            <a
              href={district.website_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-fit items-center gap-1 text-sm text-teal-700 hover:underline dark:text-teal-400"
            >
              District website <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </CardContent>
      </div>
    </Card>
  );
}

/** MyNeta's name for the MLA, else the Assembly's without its "(Party) (Seat)" notes. */
function memberName(seat: TnConstituency, mla: TnMlaCandidateSummary | null): string {
  if (mla?.candidate_name) return mla.candidate_name;
  const display = (seat.member_display_name ?? "").replace(/(\s*\((?:[^()]|\([^()]*\))*\))+\s*$/, "").trim();
  return display || seat.member_name;
}

function MlaCard({ name }: { name: string }) {
  const seats = districtSeats(name);
  if (seats.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="size-4 text-teal-600 dark:text-teal-400" aria-hidden />
          {seats.length} Assembly seats and their MLAs
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Seats and members from the Legislative Assembly. Declared assets, criminal cases and
          education from the 2026 candidates' affidavits on{" "}
          <a
            href="https://myneta.info/tamilnadu2026/"
            target="_blank"
            rel="noreferrer"
            className="text-teal-700 hover:underline dark:text-teal-400"
          >
            myneta.info
          </a>
          .{" "}
          <Link
            to={`/constituencies?district=${encodeURIComponent(name)}`}
            className="text-teal-700 hover:underline dark:text-teal-400"
          >
            Constituency contacts →
          </Link>
        </p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">MLAs from {name}</caption>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="pb-2 pr-3 font-medium">Constituency</th>
              <th scope="col" className="pb-2 pr-3 font-medium">MLA</th>
              <th scope="col" className="pb-2 pr-3 font-medium">Party</th>
              <th scope="col" className="pb-2 pr-3 text-right font-medium">Assets</th>
              <th scope="col" className="pb-2 pr-3 text-right font-medium">Cases</th>
              <th scope="col" className="pb-2 font-medium">Education</th>
            </tr>
          </thead>
          <tbody>
            {seats.map(({ seat, mla }) => (
              <tr key={seat.ac_number} className="border-t border-border align-top">
                <td className="py-2 pr-3">{seat.name}</td>
                <td className="py-2 pr-3">
                  {mla ? (
                    <a
                      href={mla.candidate_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-foreground hover:underline"
                    >
                      {memberName(seat, mla)}
                    </a>
                  ) : (
                    <span className="font-medium text-foreground">
                      {memberName(seat, mla)}
                    </span>
                  )}
                  {seat.is_minister ? (
                    <span className="ml-1.5 rounded-full bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                      Minister
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3">{seat.party ?? mla?.party ?? "—"}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">
                  {mla ? shortAssets(mla.total_assets) : "—"}
                </td>
                <td className="py-2 pr-3 text-right tabular-nums">{mla?.criminal_case || "—"}</td>
                <td className="py-2 text-muted-foreground">
                  {mla ? mla.education_category || mla.education || "—" : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function NewsCard({ name }: { name: string }) {
  const entry = mentions[name];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="size-4 text-teal-600 dark:text-teal-400" aria-hidden />
          Press releases naming {name}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {entry && entry.total > 0
            ? `${entry.total} release${entry.total === 1 ? "" : "s"} name the district in their title; the latest ${Math.min(entry.total, entry.latest.length)} are shown.`
            : "No recent press release names this district in its title."}
        </p>
      </CardHeader>
      {entry && entry.latest.length > 0 ? (
        <CardContent>
          <ul className="divide-y divide-border">
            {entry.latest.map((item) => {
              const source = SOURCE[item.source];
              const Icon = source.icon;
              return (
                <li key={`${item.source}-${item.href || item.title}`} className="flex gap-3 py-2">
                  <span
                    className={`mt-0.5 inline-flex h-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${source.className}`}
                  >
                    <Icon className="size-3" aria-hidden />
                    {source.label}
                  </span>
                  <div className="min-w-0">
                    {item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className="line-clamp-2 text-sm text-foreground hover:underline"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <span className="line-clamp-2 text-sm">{item.title}</span>
                    )}
                    <div className="text-xs text-muted-foreground">{formatDay(item.date)}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      ) : null}
    </Card>
  );
}

export function DistrictPage() {
  const { slug } = useParams();
  const district = findDistrictBySlug(slug);
  if (!district) return <NotFoundPage />;
  const { name } = district;
  const around = neighbouringDistricts(name);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 pb-6">
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm" aria-label="Districts">
        <Link
          to="/districts"
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> All districts
        </Link>
        {around ? (
          <div className="flex items-center gap-3 text-muted-foreground">
            <Link
              to={districtPath(around.previous.name)}
              className="inline-flex items-center gap-0.5 hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden /> {around.previous.name}
            </Link>
            <Link
              to={districtPath(around.next.name)}
              className="inline-flex items-center gap-0.5 hover:text-foreground"
            >
              {around.next.name} <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : null}
      </nav>

      <DistrictHero district={district} />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <DistrictEconomyCard name={name} />
          <FreshnessLine source="district-income" showLabel />
          <FreshnessLine source="district-inflation" showLabel />
        </div>
        <div className="min-w-0 space-y-4">
          <DistrictElectionCard name={name} />
          <NewsCard name={name} />
        </div>
      </div>

      <MlaCard name={name} />
    </div>
  );
}
