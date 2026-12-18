import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Landmark, MapPinned, UserRound } from "lucide-react";
import { ShareButtons, shareUrl } from "@/components/shared/ShareButtons";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import {
  BoothCard,
  PartyBadge,
  SeatChips,
  SeatResultCard,
  SectionCard,
} from "@/components/seats/SeatCards";
import { SeatSwingCard } from "@/components/seats/HistoryCards";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import { Card, CardContent } from "@/components/ui/card";
import { useSeatElection } from "@/hooks/useSeatElection";
import { districtIncomeRow, shortRupees } from "@/lib/districtIncome";
import { districtPath, seatMla } from "@/lib/districtPages";
import { findSeatByParam, memberName, mlaPath, seatPath, seatsInDistrict } from "@/lib/seatPages";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";
import { NotFoundPage } from "@/pages/NotFoundPage";
import type { TnConstituency } from "@/types/models";

function MemberCard({ seat, currentParty }: { seat: TnConstituency; currentParty: string | null }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const mla = seatMla(seat);
  return (
    <SectionCard icon={UserRound} title="Sitting MLA">
      <div className="flex gap-4">
        {seat.photo_url && !photoFailed ? (
          <img
            src={seat.photo_url}
            alt=""
            className="h-24 w-20 shrink-0 rounded-lg object-cover"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <UserRound className="size-8" aria-hidden />
          </div>
        )}
        <div className="min-w-0 space-y-1">
          <div className="text-lg font-semibold leading-tight text-foreground">{memberName(seat)}</div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <PartyBadge code={currentParty ?? seat.party ?? "—"} />
            {seat.is_minister ? (
              <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                Minister
              </span>
            ) : null}
          </div>
          {mla ? (
            <p className="text-xs text-muted-foreground">
              Declared assets {mla.total_assets.split("~")[1]?.trim() ?? mla.total_assets} ·{" "}
              {mla.criminal_case || "0"} criminal case{mla.criminal_case === "1" ? "" : "s"} ·{" "}
              {mla.education_category}
            </p>
          ) : null}
          <Link
            to={mlaPath(seat)}
            className="inline-flex items-center gap-1 pt-1 text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
          >
            Full MLA profile <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </SectionCard>
  );
}

function DistrictCard({ seat }: { seat: TnConstituency }) {
  if (!seat.district) return null;
  const income = districtIncomeRow(seat.district);
  const seats = seatsInDistrict(seat);
  return (
    <SectionCard
      icon={MapPinned}
      title={`${seat.district} district`}
      note={
        <>
          {seats.length} Assembly seats
          {income?.perCapita != null ? ` · income per person ${shortRupees(income.perCapita)}` : ""}.{" "}
          <Link to={districtPath(seat.district)} className="text-teal-700 hover:underline dark:text-teal-400">
            District page →
          </Link>
        </>
      }
    >
      <SeatChips seats={seats} current={seat.ac_number} />
    </SectionCard>
  );
}

function neighbours(seat: TnConstituency) {
  const list = [...tamilNaduAssemblyConstituenciesFeed.constituencies].sort((a, b) => a.ac_number - b.ac_number);
  const i = list.findIndex((s) => s.ac_number === seat.ac_number);
  return { previous: list[(i - 1 + list.length) % list.length], next: list[(i + 1) % list.length] };
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

export function ConstituencyPage() {
  const { seat: param } = useParams();
  const seat = findSeatByParam(param);
  const election = useSeatElection(seat?.ac_number ?? 0);
  if (!seat) return <NotFoundPage />;
  const canonical = seatPath(seat);
  if (`/constituencies/${param}` !== canonical) return <Navigate to={canonical} replace />;
  const { previous, next } = neighbours(seat);
  const latest = election.bye ?? election.may;
  const partyChanged =
    election.bye && election.may && election.bye.winner.code !== election.may.winner.code;

  return (
    <div className="mx-auto w-full max-w-[112rem] space-y-4 pb-6">
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm" aria-label="Constituencies">
        <Link to="/constituencies" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> All constituencies
        </Link>
        <div className="flex items-center gap-3 text-muted-foreground">
          <Link to={seatPath(previous)} className="inline-flex items-center gap-0.5 hover:text-foreground">
            <ChevronLeft className="size-4" aria-hidden /> {previous.name}
          </Link>
          <Link to={seatPath(next)} className="inline-flex items-center gap-0.5 hover:text-foreground">
            {next.name} <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
      </nav>

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Assembly constituency {seat.ac_number}
              {seat.reserved_category ? ` · reserved (${seat.reserved_category})` : ""}
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{seat.name}</h1>
            <div className="mt-0.5 text-sm text-muted-foreground">
              {seat.district ? (
                <>
                  <Link to={districtPath(seat.district)} className="text-teal-700 hover:underline dark:text-teal-400">
                    {seat.district} district
                  </Link>
                  {" · "}
                </>
              ) : null}
              Held by {latest ? <PartyBadge code={latest.winner.code} /> : seat.party ?? "—"}
            </div>
            <FreshnessLine source="constituencies" className="mt-1" />
          </div>
          <ShareButtons
            text={`${titleCase(seat.name)} constituency${seat.district ? `, ${seat.district}` : ""}: MLA, 2026 results and booth-level data`}
            url={shareUrl(seatPath(seat))}
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <MemberCard seat={seat} currentParty={latest?.winner.code ?? null} />
          {election.bye ? (
            <SeatResultCard
              title="October 2026 bye-election"
              result={election.bye}
              loading={election.loading}
              footer={
                partyChanged
                  ? `The seat changed from ${election.may!.winner.code} to ${election.bye.winner.code}.`
                  : undefined
              }
            />
          ) : null}
          <SeatResultCard
            title="May 2026 Assembly election"
            result={election.may}
            closeness={election.mayCloseness}
            loading={election.loading}
            error={election.error}
          />
          <SeatSwingCard ac={seat.ac_number} now={election.may} />
        </div>
        <div className="min-w-0 space-y-4">
          <BoothCard
            booths={election.booths}
            unreliable={election.boothsUnreliable}
            result={election.boothsFrom === "bye" ? election.bye : election.may}
            election={election.boothsFrom === "bye" ? "October 2026 bye-election" : "May 2026 election"}
          />
          <DistrictCard seat={seat} />
          <SectionCard icon={Landmark} title="More on this seat">
            <ul className="space-y-1 text-sm">
              <li>
                <Link to={mlaPath(seat)} className="text-teal-700 hover:underline dark:text-teal-400">
                  MLA profile: affidavit, contact and result
                </Link>
              </li>
              <li>
                <Link to="/election-results" className="text-teal-700 hover:underline dark:text-teal-400">
                  Round-by-round counting for all seats
                </Link>
              </li>
              <li>
                <a href={seat.profile_url} target="_blank" rel="noreferrer" className="text-teal-700 hover:underline dark:text-teal-400">
                  Assembly member profile
                </a>
              </li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
