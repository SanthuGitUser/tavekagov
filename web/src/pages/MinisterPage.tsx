import { ArrowLeft, FileText, Image as ImageIcon, Landmark, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import { SectionCard } from "@/components/seats/SeatCards";
import { MinisterBudgetCard } from "@/components/ministers/MinisterBudgetCard";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import {
  dvacMatchesMinister,
  findMinisterByParam,
  ministerDisplayName,
  ministerPath,
} from "@/lib/ministerPages";
import { ensureTamilNaduDvacPressReleaseFeedLoaded } from "@/lib/tamilNaduDvacPressReleaseFeed";
import { ensureTamilNaduGovPressReleaseFeedLoaded, getGovPressReleases } from "@/lib/tamilNaduGovPressReleaseFeed";
import { tamilNaduMinistersFeed } from "@/lib/tamilNaduMinistersFeed";
import { ensureTamilNaduPressReleaseFeedLoaded } from "@/lib/tamilNaduPressReleaseFeed";
import type { DvacPressRelease, GovPressRelease, PressRelease, TnMinister } from "@/types/models";

const inr = new Intl.NumberFormat("en-IN");
const byDateDesc = <T,>(date: (item: T) => string) => (a: T, b: T) => date(b).localeCompare(date(a));

function formatDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00+05:30`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

type Linked = {
  dipr: PressRelease[];
  images: GovPressRelease[];
  dvac: DvacPressRelease[];
  loading: boolean;
};

/** Press releases and photo releases matched to the minister, and DVAC cases in their departments. */
function useMinisterItems(minister: TnMinister | null): Linked {
  const [state, setState] = useState<Linked>({ dipr: [], images: [], dvac: [], loading: true });
  useEffect(() => {
    if (!minister) return;
    let cancelled = false;
    setState({ dipr: [], images: [], dvac: [], loading: true });
    Promise.all([
      ensureTamilNaduPressReleaseFeedLoaded(),
      ensureTamilNaduGovPressReleaseFeedLoaded(),
      ensureTamilNaduDvacPressReleaseFeedLoaded(),
    ])
      .then(([dipr, , dvac]) => {
        if (cancelled) return;
        setState({
          dipr: dipr.results.filter((r) => r.minister_id === minister.id).sort(byDateDesc((r) => r.pr_date)),
          images: getGovPressReleases().filter((r) => r.minister_id === minister.id).sort(byDateDesc((r) => r.release_date)),
          dvac: dvac.results
            .filter((r) => dvacMatchesMinister(r.title, minister))
            .sort(byDateDesc((r) => r.release_date)),
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [minister]);
  return state;
}

function Count({ n, loading }: { n: number; loading: boolean }) {
  return <span className="tabular-nums">{loading ? "…" : inr.format(n)}</span>;
}

export function MinisterPage() {
  const { minister: param } = useParams();
  const minister = findMinisterByParam(param);
  const items = useMinisterItems(minister);
  const others = useMemo(
    () => tamilNaduMinistersFeed.ministers.filter((m) => m.id !== minister?.id),
    [minister],
  );

  if (!minister) return <Navigate to="/ministers" replace />;
  const canonical = ministerPath(minister);
  if (`/ministers/${param}` !== canonical) return <Navigate to={canonical} replace />;
  const name = ministerDisplayName(minister);

  return (
    <div className="mx-auto flex w-full max-w-[112rem] flex-col gap-4 pb-6">
      <Link to="/ministers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        All ministers
      </Link>
      <section className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-card sm:flex-row sm:items-center sm:p-6">
        {minister.photo_url ? (
          <img
            src={minister.photo_url}
            alt=""
            className="h-28 w-24 shrink-0 rounded-xl border border-border object-cover object-top"
            loading="lazy"
          />
        ) : null}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">
            {minister.is_chief_minister ? "Chief Minister" : "Minister"}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{name}</h1>
          <p className="text-sm text-muted-foreground">{minister.designation}</p>
          <FreshnessLine source="ministers" />
          <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm">
            <div>
              <dt className="inline text-muted-foreground">Press releases </dt>
              <dd className="inline font-semibold">
                <Count n={items.dipr.length} loading={items.loading} />
              </dd>
            </div>
            <div>
              <dt className="inline text-muted-foreground">Photo releases </dt>
              <dd className="inline font-semibold">
                <Count n={items.images.length} loading={items.loading} />
              </dd>
            </div>
            <div>
              <dt className="inline text-muted-foreground">DVAC cases in their departments </dt>
              <dd className="inline font-semibold">
                <Count n={items.dvac.length} loading={items.loading} />
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <SectionCard icon={Landmark} title="Portfolios">
            {minister.portfolios.length ? (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {minister.portfolios.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Not listed on tn.gov.in.</p>
            )}
          </SectionCard>
          <MinisterBudgetCard minister={minister} />
          <SectionCard
            icon={FileText}
            title="Press releases"
            note="Releases whose title names this minister or their portfolio, newest first."
          >
            {items.loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : items.dipr.length === 0 ? (
              <p className="text-sm text-muted-foreground">None matched.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {items.dipr.slice(0, 12).map((r) => (
                  <li key={r.id} className="flex gap-3">
                    <span className="w-24 shrink-0 tabular-nums text-muted-foreground">{formatDate(r.pr_date)}</span>
                    <a href={r.pdf_url} target="_blank" rel="noreferrer" className="min-w-0 hover:underline">
                      {r.topic || r.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {items.dipr.length > 12 && (
              <Link to="/press-releases?view=minister" className="mt-3 inline-block text-sm text-teal-700 hover:underline dark:text-teal-400">
                All {inr.format(items.dipr.length)} in Press releases →
              </Link>
            )}
          </SectionCard>
        </div>
        <div className="min-w-0 space-y-4">
          <SectionCard icon={ImageIcon} title="Photo releases" note="Latest tn.gov.in photo releases matched to this minister.">
            {items.loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : items.images.length === 0 ? (
              <p className="text-sm text-muted-foreground">None matched.</p>
            ) : (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {items.images.slice(0, 8).map((r) => (
                  <li key={r.id}>
                    <a href={r.image_url} target="_blank" rel="noreferrer" title={r.title ?? undefined}>
                      <img
                        src={r.image_url}
                        alt={r.title ?? "Press release image"}
                        loading="lazy"
                        className="aspect-[3/4] w-full rounded-md border border-border object-cover object-top"
                      />
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{formatDate(r.release_date)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {items.images.length > 8 && (
              <Link to="/gov-press-releases?view=minister" className="mt-3 inline-block text-sm text-teal-700 hover:underline dark:text-teal-400">
                All {inr.format(items.images.length)} in Photo releases →
              </Link>
            )}
          </SectionCard>
          <SectionCard
            icon={ShieldCheck}
            title="DVAC cases in their departments"
            note="Vigilance releases whose accused official works in one of this minister's departments, judged from the post named in the title (for example a Village Administrative Officer under Revenue). These are not cases against the minister."
          >
            {items.loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : items.dvac.length === 0 ? (
              <p className="text-sm text-muted-foreground">None matched.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {items.dvac.slice(0, 10).map((r) => (
                  <li key={r.id} className="flex gap-3">
                    <span className="w-24 shrink-0 tabular-nums text-muted-foreground">{formatDate(r.release_date)}</span>
                    <a href={r.pdf_url} target="_blank" rel="noreferrer" className="min-w-0 hover:underline">
                      {r.title.replace(/^V&AC\s*-\s*Press Release-\d+\s*-\s*/i, "")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      <SectionCard icon={Landmark} title="Other ministers">
        <ul className="flex flex-wrap gap-2">
          {others.map((m) => (
            <li key={m.id}>
              <Link
                to={ministerPath(m)}
                className="inline-block rounded-full border border-border bg-background px-3 py-1 text-sm hover:border-teal-400/70"
              >
                {ministerDisplayName(m)}
              </Link>
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
