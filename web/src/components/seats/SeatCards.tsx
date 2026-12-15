import {
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Scale,
  Vote,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPartyFillColor } from "@/lib/partyColorUtils";
import { getPartyFlagUrl } from "@/lib/partyFlagUtils";
import { shortAssets } from "@/lib/districtPages";
import { seatPath, type BoothSummary, type SeatResult } from "@/lib/seatPages";
import type { TnMlaCandidateSummary } from "@/lib/tamilNaduMlaFeed";
import type { TnConstituency } from "@/types/models";

const inr = new Intl.NumberFormat("en-IN");
const pct = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export function SectionCard({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="size-4 text-teal-600 dark:text-teal-400" aria-hidden />
          {title}
        </CardTitle>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function PartyBadge({ code }: { code: string }) {
  const flag = getPartyFlagUrl(code);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {flag ? (
        <img src={flag} alt="" className="h-3.5 w-5 rounded-[2px] object-cover" />
      ) : (
        <span
          aria-hidden
          className="inline-block size-2.5 rounded-full"
          style={{ backgroundColor: getPartyFillColor(code) }}
        />
      )}
      {code}
    </span>
  );
}

/** Every candidate's votes and share, with the winning margin. */
export function SeatResultCard({
  title,
  result,
  closeness,
  loading,
  error,
  footer,
}: {
  title: string;
  result: SeatResult | null;
  closeness?: { rank: number; of: number } | null;
  loading?: boolean;
  error?: string | null;
  footer?: ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  if (loading) {
    return (
      <SectionCard icon={Vote} title={title}>
        <p className="text-sm text-muted-foreground">Loading results…</p>
      </SectionCard>
    );
  }
  if (error || !result) {
    return (
      <SectionCard icon={Vote} title={title}>
        <p className="text-sm text-muted-foreground">{error ?? "No result for this seat."}</p>
      </SectionCard>
    );
  }
  const shown = showAll ? result.candidates : result.candidates.slice(0, 5);
  const top = result.candidates[0].share || 1;
  return (
    <SectionCard
      icon={Vote}
      title={title}
      note={
        <>
          Won by <strong className="text-foreground">{result.winner.name}</strong> ({result.winner.code}) by{" "}
          <strong className="text-foreground">{inr.format(result.margin)}</strong> votes (
          {pct.format(result.marginShare)}%)
          {result.runnerUp ? ` over ${result.runnerUp.name} (${result.runnerUp.code})` : ""}.
          {closeness
            ? ` The ${ordinal(closeness.rank)} closest of ${closeness.of} seats.`
            : ""}
        </>
      }
    >
      <ul className="space-y-2">
        {shown.map((c, i) => (
          <li key={`${c.name}-${c.party}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span className={i === 0 ? "font-semibold text-foreground" : "text-foreground"}>
                  {c.name}
                </span>{" "}
                <span className="text-xs text-muted-foreground">
                  <PartyBadge code={c.code} />
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {inr.format(c.votes)} · {pct.format(c.share)}%
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-muted">
              <div
                className="h-1.5 rounded-full"
                style={{
                  width: `${Math.max(1, (c.share / top) * 100)}%`,
                  backgroundColor: getPartyFillColor(c.code),
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {result.candidates.length > 5 ? (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          {showAll ? "Show top 5" : `Show all ${result.candidates.length} candidates`}
        </button>
      ) : null}
      <p className="mt-3 text-xs text-muted-foreground">
        {inr.format(result.totalVotes)} votes counted (ECI final round, EVM count).
        {footer ? <> {footer}</> : null}
      </p>
    </SectionCard>
  );
}

/** Where each candidate came first, from the booth-level Form 20. */
/** Party code per candidate name, matched loosely (Form 20 and result names share spelling). */
function partyByName(result: SeatResult | null | undefined): (name: string) => string | null {
  const key = (n: string) => n.toUpperCase().replace(/[^A-Z]/g, "");
  const map = new Map((result?.candidates ?? []).map((c) => [key(c.name), c.code]));
  return (name) => map.get(key(name)) ?? null;
}

/**
 * One square per polling station in serial order, coloured by the party that came
 * first there. Serials roughly follow the ground, so blocks of colour show where a
 * party was strong. Form 20 has no booth coordinates, so this is a grid, not a map.
 */
function BoothGrid({ booths, result }: { booths: BoothSummary; result?: SeatResult | null }) {
  const party = partyByName(result);
  const parties = new Map<string, number>();
  for (const b of booths.grid) {
    const code = b.winner ? (party(b.winner) ?? "Other") : "None";
    parties.set(code, (parties.get(code) ?? 0) + 1);
  }
  const colour = (code: string) =>
    code === "None" ? "var(--color-muted)" : code === "Other" ? "#94a3b8" : getPartyFillColor(code);
  return (
    <div className="mt-4">
      <p className="text-xs font-medium text-muted-foreground">Who led each booth, in polling-station order</p>
      <ul className="mt-2 flex flex-wrap gap-[3px]" aria-label="Booth winners">
        {booths.grid.map((b) => {
          const code = b.winner ? (party(b.winner) ?? "Other") : "None";
          const label = b.winner
            ? `Booth ${b.serial}: ${b.winner} (${code}), ahead by ${inr.format(b.margin)} of ${inr.format(b.votes)} votes`
            : `Booth ${b.serial}: no votes recorded`;
          return (
            <li
              key={b.serial}
              title={label}
              aria-label={label}
              className="size-2.5 rounded-[2px]"
              style={{ backgroundColor: colour(code), opacity: b.winner && b.votes > 0 && b.margin / b.votes < 0.05 ? 0.45 : 1 }}
            />
          );
        })}
      </ul>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {[...parties.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([code, count]) => (
            <li key={code} className="inline-flex items-center gap-1">
              <span aria-hidden className="inline-block size-2.5 rounded-[2px]" style={{ backgroundColor: colour(code) }} />
              {code === "None" ? "No votes" : code} {inr.format(count)}
            </li>
          ))}
        <li>Faded: lead under 5%</li>
      </ul>
    </div>
  );
}

export function BoothCard({
  booths,
  election,
  unreliable = false,
  result,
}: {
  booths: BoothSummary | null;
  election: string;
  unreliable?: boolean;
  /** The election's result, to colour booths by party. */
  result?: SeatResult | null;
}) {
  if (!booths) {
    return unreliable ? (
      <SectionCard
        icon={MapPin}
        title="Booth by booth"
        note="This seat's Form 20 return could not be read reliably (its booth totals don't match the official count), so booth results aren't shown."
      >
        <Link to="/election-results" className="text-sm text-teal-700 hover:underline dark:text-teal-400">
          Round-by-round counting →
        </Link>
      </SectionCard>
    ) : null;
  }
  const max = booths.led[0]?.booths || 1;
  return (
    <SectionCard
      icon={MapPin}
      title="Booth by booth"
      note={
        `Polling stations each candidate won, from the Form 20 return for the ${election}.` +
        (booths.fromScan
          ? ` The return is a scanned sheet read by OCR; the ${booths.booths} booths whose figures could be checked against their totals are shown.`
          : "")
      }
    >
      <ul className="space-y-2">
        {booths.led.map((c) => (
          <li key={c.name}>
            <div className="flex justify-between gap-3 text-sm">
              <span className="truncate">{c.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {inr.format(c.booths)} of {inr.format(booths.booths)}
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-muted">
              <div
                className="h-1.5 rounded-full bg-teal-500"
                style={{ width: `${(c.booths / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {booths.grid.length > 0 && <BoothGrid booths={booths} result={result} />}
      <p className="mt-3 text-xs text-muted-foreground">
        {inr.format(booths.booths)} polling stations · NOTA {inr.format(booths.nota)} · rejected{" "}
        {inr.format(booths.rejected)}.{" "}
        <Link to="/election-results" className="text-teal-700 hover:underline dark:text-teal-400">
          Round-by-round and booth details →
        </Link>
      </p>
    </SectionCard>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** Assets, liabilities, cases and education from the MLA's election affidavit. */
export function AffidavitCard({ mla }: { mla: TnMlaCandidateSummary | null }) {
  return (
    <SectionCard
      icon={Scale}
      title="Election affidavit"
      note={
        mla ? (
          <>
            Declared by the candidate before the May 2026 election, as summarised by{" "}
            <a
              href={mla.candidate_url}
              target="_blank"
              rel="noreferrer"
              className="text-teal-700 hover:underline dark:text-teal-400"
            >
              myneta.info
            </a>
            .
          </>
        ) : undefined
      }
    >
      {mla ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          <Detail label="Assets">
            <span className="font-semibold">{shortAssets(mla.total_assets)}</span>
            <div className="text-xs text-muted-foreground">{mla.total_assets.split("~")[0].trim()}</div>
          </Detail>
          <Detail label="Liabilities">
            <span className="font-semibold">{shortAssets(mla.liabilities)}</span>
            <div className="text-xs text-muted-foreground">{mla.liabilities.split("~")[0].trim()}</div>
          </Detail>
          <Detail label="Criminal cases">
            <span className="font-semibold">{mla.criminal_case || "0"}</span>
          </Detail>
          <Detail label="Education">
            <span className="font-semibold">{mla.education_category || "—"}</span>
            {mla.education && mla.education !== mla.education_category ? (
              <div className="text-xs text-muted-foreground">{mla.education}</div>
            ) : null}
          </Detail>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">No MyNeta affidavit summary matches this MLA.</p>
      )}
    </SectionCard>
  );
}

/** The MLA's contact details from the Assembly. */
export function ContactCard({ seat }: { seat: TnConstituency }) {
  const rows: { icon: LucideIcon; label: string; value: ReactNode }[] = [];
  if (seat.phone) rows.push({ icon: Phone, label: "Phone", value: <a href={`tel:${seat.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{seat.phone}</a> });
  if (seat.email) rows.push({ icon: Mail, label: "Email", value: <a href={`mailto:${seat.email}`} className="break-all hover:underline">{seat.email}</a> });
  if (seat.address) rows.push({ icon: MapPin, label: "Address", value: seat.address });
  return (
    <SectionCard
      icon={Phone}
      title="Contact"
      note={
        <>
          From the{" "}
          <a href={seat.profile_url} target="_blank" rel="noreferrer" className="text-teal-700 hover:underline dark:text-teal-400">
            Legislative Assembly profile
          </a>
          .
        </>
      }
    >
      {rows.length ? (
        <dl className="space-y-2">
          {rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex gap-2 text-sm">
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <dt className="sr-only">{label}</dt>
                <dd className="text-foreground">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">No contact details published.</p>
      )}
    </SectionCard>
  );
}

/** Links to the other seats of the district. */
export function SeatChips({ seats, current }: { seats: TnConstituency[]; current: number }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {seats.map((s) =>
        s.ac_number === current ? (
          <span
            key={s.ac_number}
            className="rounded-full bg-teal-600 px-2.5 py-1 text-xs font-medium text-white"
            aria-current="page"
          >
            {s.name}
          </span>
        ) : (
          <Link
            key={s.ac_number}
            to={seatPath(s)}
            className="rounded-full border border-border px-2.5 py-1 text-xs text-foreground hover:border-teal-500/60 hover:bg-teal-500/5"
          >
            {s.name}
          </Link>
        ),
      )}
    </div>
  );
}

export function ExternalSourceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm text-teal-700 hover:underline dark:text-teal-400"
    >
      {children} <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}
