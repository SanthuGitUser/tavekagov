import { ArrowLeft, ArrowRight, Trophy, UserRound, Users } from "lucide-react";
import { ShareButtons, shareUrl } from "@/components/shared/ShareButtons";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import {
  AffidavitCard,
  ContactCard,
  PartyBadge,
  SectionCard,
} from "@/components/seats/SeatCards";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import { Card, CardContent } from "@/components/ui/card";
import { useSeatElection } from "@/hooks/useSeatElection";
import { districtPath, seatMla } from "@/lib/districtPages";
import { findSeatByParam, memberName, mlaPath, seatPath, seatsInDistrict, type SeatResult } from "@/lib/seatPages";
import { NotFoundPage } from "@/pages/NotFoundPage";

const inr = new Intl.NumberFormat("en-IN");
const pct = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums text-foreground">{value}</div>
      {note ? <div className="text-xs text-muted-foreground">{note}</div> : null}
    </div>
  );
}

function ResultSummary({
  title,
  result,
  closeness,
}: {
  title: string;
  result: SeatResult;
  closeness?: { rank: number; of: number } | null;
}) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-foreground">{title}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Votes" value={inr.format(result.winner.votes)} note={`${pct.format(result.winner.share)}% of votes`} />
        <Stat
          label="Winning margin"
          value={inr.format(result.margin)}
          note={closeness ? `${ordinal(closeness.rank)} closest of ${closeness.of}` : `${pct.format(result.marginShare)}% of votes`}
        />
        <Stat
          label="Runner-up"
          value={result.runnerUp?.code ?? "—"}
          note={result.runnerUp ? `${result.runnerUp.name}, ${inr.format(result.runnerUp.votes)}` : undefined}
        />
      </div>
    </div>
  );
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

export function MlaProfilePage() {
  const { seat: param } = useParams();
  const seat = findSeatByParam(param);
  const election = useSeatElection(seat?.ac_number ?? 0, false);
  const [photoFailed, setPhotoFailed] = useState(false);
  if (!seat) return <NotFoundPage />;
  if (`/mla/${param}` !== mlaPath(seat)) return <Navigate to={mlaPath(seat)} replace />;
  const mla = seatMla(seat);
  const latest = election.bye ?? election.may;
  const party = latest?.winner.code ?? seat.party ?? "—";
  const colleagues = seatsInDistrict(seat).filter((s) => s.ac_number !== seat.ac_number);

  return (
    <div className="mx-auto w-full max-w-[112rem] space-y-4 pb-6">
      <nav aria-label="MLAs">
        <Link to="/mla" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> All MLAs
        </Link>
      </nav>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          {seat.photo_url && !photoFailed ? (
            <img
              src={seat.photo_url}
              alt=""
              className="h-36 w-28 shrink-0 rounded-lg object-cover"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <div className="flex h-36 w-28 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <UserRound className="size-10" aria-hidden />
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Member of the Legislative Assembly
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{memberName(seat)}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <PartyBadge code={party} />
              {seat.is_minister ? (
                <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                  Minister
                </span>
              ) : null}
              <span>
                <Link to={seatPath(seat)} className="text-teal-700 hover:underline dark:text-teal-400">
                  {seat.name}
                </Link>
                {seat.reserved_category ? ` (${seat.reserved_category})` : ""}
                {seat.district ? (
                  <>
                    {", "}
                    <Link to={districtPath(seat.district)} className="text-teal-700 hover:underline dark:text-teal-400">
                      {seat.district}
                    </Link>
                  </>
                ) : null}
              </span>
            </div>
            <FreshnessLine source="mla" className="mt-1" />
          </div>
          <ShareButtons
            className="sm:ml-auto"
            text={`${memberName(seat)}, MLA for ${titleCase(seat.name)}: declared assets, criminal cases and education`}
            url={shareUrl(mlaPath(seat))}
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <SectionCard
            icon={Trophy}
            title="How they won"
            note={
              election.bye && election.may && election.bye.winner.code !== election.may.winner.code
                ? `Elected for ${election.may.winner.code} in May 2026, then re-elected for ${election.bye.winner.code} in the October 2026 bye-election.`
                : undefined
            }
          >
            {election.loading ? (
              <p className="text-sm text-muted-foreground">Loading results…</p>
            ) : election.error ? (
              <p className="text-sm text-muted-foreground">{election.error}</p>
            ) : (
              <div className="space-y-4">
                {election.bye ? <ResultSummary title="October 2026 bye-election" result={election.bye} /> : null}
                {election.may ? (
                  <ResultSummary title="May 2026 Assembly election" result={election.may} closeness={election.mayCloseness} />
                ) : null}
                <Link
                  to={seatPath(seat)}
                  className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
                >
                  All candidates and booth results <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            )}
          </SectionCard>
          <AffidavitCard mla={mla} />
        </div>
        <div className="min-w-0 space-y-4">
          <ContactCard seat={seat} />
          {colleagues.length > 0 && seat.district ? (
            <SectionCard icon={Users} title={`Other MLAs from ${seat.district}`}>
              <ul className="divide-y divide-border">
                {colleagues.map((s) => (
                  <li key={s.ac_number} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                    <Link to={mlaPath(s)} className="min-w-0 truncate text-foreground hover:underline">
                      {memberName(s)}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {s.name} · {s.party ?? "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
