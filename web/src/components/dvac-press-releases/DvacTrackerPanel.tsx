import { DvacDistrictMap } from "@/components/dvac-press-releases/DvacDistrictMap";
import { Building2, Gavel, Handshake, MapPin } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { SectionCard } from "@/components/seats/SeatCards";
import { districtPath } from "@/lib/districtPages";
import { buildDvacTracker, KIND_LABELS, type Count, type DvacCase, type DvacKind } from "@/lib/dvacTracker";
import type { DvacPressRelease } from "@/types/models";

const inr = new Intl.NumberFormat("en-IN");
const rs = (n: number) => `₹${inr.format(n)}`;
/** One hue for every bar: these charts have a single series each. */
const BAR = "bg-orange-500 dark:bg-orange-400";

function formatDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function monthLabel(month: string): string {
  return new Date(`${month}-15T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4 shadow-card">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-foreground">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

/** Trap cases per month: one series, so no legend; the count sits on each bar. */
function MonthChart({ months }: { months: { month: string; cases: number; bribes: number }[] }) {
  const max = Math.max(1, ...months.map((m) => m.cases));
  return (
    <figure>
      <div className="flex h-44 items-end gap-1.5 border-b border-border" role="list">
        {months.map((m) => (
          <div
            key={m.month}
            role="listitem"
            className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            title={`${monthLabel(m.month)}: ${m.cases} trap case${m.cases === 1 ? "" : "s"}, bribes ${rs(m.bribes)}`}
          >
            <span className="mb-1 text-xs tabular-nums text-muted-foreground">{m.cases || ""}</span>
            <div
              className={`w-full max-w-10 rounded-t ${BAR} transition-opacity group-hover:opacity-80`}
              style={{ height: `${(m.cases / max) * 100}%`, minHeight: m.cases ? 4 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {months.map((m) => (
          <span key={m.month} className="min-w-0 flex-1 truncate text-center text-[11px] text-muted-foreground">
            {monthLabel(m.month)}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">
        {months.map((m) => `${monthLabel(m.month)}: ${m.cases}`).join("; ")}
      </figcaption>
    </figure>
  );
}

/** Ranked horizontal bars of cases, with the bribe total as a label. */
function RankBars({ rows, link, limit = 10 }: { rows: Count[]; link?: (name: string) => string | null; limit?: number }) {
  const shown = rows.slice(0, limit);
  const max = Math.max(1, ...shown.map((r) => r.cases));
  return (
    <ul className="space-y-1.5 text-sm">
      {shown.map((r) => {
        const to = r.name !== "Not stated" ? link?.(r.name) : null;
        return (
          <li key={r.name} className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-center gap-2" title={`${r.name}: ${r.cases} cases, bribes ${rs(r.bribes)}`}>
            <span className="truncate">
              {to ? (
                <Link to={to} className="text-teal-700 hover:underline dark:text-teal-400">
                  {r.name}
                </Link>
              ) : (
                <span className={r.name === "Not stated" ? "text-muted-foreground" : undefined}>{r.name}</span>
              )}
            </span>
            <span className="h-3">
              <span className={`block h-full rounded-r ${BAR}`} style={{ width: `${(r.cases / max) * 100}%` }} />
            </span>
            <span className="w-28 text-right text-xs tabular-nums text-muted-foreground">
              {r.cases} · {rs(r.bribes)}
            </span>
          </li>
        );
      })}
      {rows.length > limit ? <li className="text-xs text-muted-foreground">and {rows.length - limit} more</li> : null}
    </ul>
  );
}

function CaseRow({ c, value }: { c: DvacCase; value: ReactNode }) {
  return (
    <tr className="border-b border-border/60 align-top last:border-0">
      <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-muted-foreground">{formatDate(c.date)}</td>
      <td className="py-2 pr-3">
        <a href={c.href} target="_blank" rel="noreferrer" className="hover:underline">
          {c.summary}
        </a>
      </td>
      <td className="whitespace-nowrap py-2 text-right tabular-nums font-medium">{value}</td>
    </tr>
  );
}

export function DvacTrackerPanel({ releases }: { releases: DvacPressRelease[] }) {
  const t = useMemo(() => buildDvacTracker(releases), [releases]);
  const kinds = (Object.keys(KIND_LABELS) as DvacKind[]).filter((k) => t.kinds[k] > 0);

  return (
    <div className="relative min-h-0 flex-1 space-y-4 overflow-y-auto pb-6 pr-1">
      <p className="text-sm text-muted-foreground">
        Read from the titles of {inr.format(t.cases.length)} DVAC press releases, {formatDate(t.firstDate)} to {formatDate(t.lastDate)}:{" "}
        {kinds.map((k, i) => (
          <span key={k}>
            {i ? ", " : ""}
            {t.kinds[k]} {KIND_LABELS[k].toLowerCase()}
          </span>
        ))}
        . Arrests are allegations; only judgements are convictions. Trap cases aren't linked to judgements: this
        year's judgements are for traps from years before these records begin.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Trap cases" value={inr.format(t.traps.count)} note="officials caught taking a bribe" />
        <Stat label="Bribes in trap cases" value={rs(t.traps.total)} note={`in ${t.traps.withAmount} cases`} />
        <Stat label="Typical bribe" value={t.traps.median ? rs(t.traps.median) : "–"} note="median" />
        <Stat label="Judgements" value={inr.format(t.judgements.count)} note="convictions announced" />
        <Stat
          label="Typical sentence"
          value={t.judgements.medianYears ? `${t.judgements.medianYears} years` : "–"}
          note={t.judgements.medianFine ? `median fine ${rs(t.judgements.medianFine)}` : undefined}
        />
      </div>

      <SectionCard icon={Handshake} title="Trap cases by month" note="Hover a bar for the bribe total that month.">
        <MonthChart months={t.traps.byMonth} />
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard icon={MapPin} title="Trap cases by district" note="Cases · bribes. The district is read from the title.">
          <DvacDistrictMap rows={t.traps.byDistrict} />
          <div className="mt-4">
            <RankBars rows={t.traps.byDistrict} link={districtPath} />
          </div>
        </SectionCard>
        <SectionCard
          icon={Building2}
          title="Trap cases by department"
          note="Judged from the official's post (a VAO is Revenue, a lineman is Energy)."
        >
          <RankBars rows={t.traps.byDepartment} />
        </SectionCard>
      </div>

      <SectionCard icon={Handshake} title="Largest bribes">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <tbody>
              {t.traps.largest.map((c) => (
                <CaseRow key={c.href || c.title} c={c} value={rs(c.bribe!)} />
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard icon={Gavel} title="Judgements" note="Longest prison term and fine named in each judgement.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <tbody>
              {t.judgements.list.map((c) => (
                <CaseRow
                  key={c.href || c.title}
                  c={c}
                  value={[c.sentenceYears ? `${c.sentenceYears} yr` : null, c.fine ? rs(c.fine) : null].filter(Boolean).join(" · ") || "–"}
                />
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
