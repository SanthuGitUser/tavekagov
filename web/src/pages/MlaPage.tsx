import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMlaSearch } from "@/context/MlaSearchContext";
import { filterMembers } from "@/lib/mlaList";
import { memberName, mlaPath, seatPath } from "@/lib/seatPages";
import { tamilNaduAssemblyConstituenciesFeed } from "@/lib/tamilNaduAssemblyConstituenciesFeed";

export function MlaPage() {
  const mlaSearch = useMlaSearch();
  const search = mlaSearch?.search ?? "";
  const party = mlaSearch?.partyFilter ?? "all";
  const district = mlaSearch?.districtFilter ?? "all";

  const [pageIndex, setPageIndex] = useState(0);
  const pageSize = 9;

  const rows = useMemo(
    () => filterMembers(tamilNaduAssemblyConstituenciesFeed.constituencies, { search, party, district }),
    [search, party, district],
  );

  useEffect(() => {
    setPageIndex(0);
  }, [search, party, district]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const pagedRows = useMemo(() => {
    const start = pageIndex * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, pageIndex]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-6">
      <div className="rounded-xl border border-border">
        <div className="w-full overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Constituency</TableHead>
                <TableHead>District</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.length ? (
                pagedRows.map((s) => (
                  <TableRow key={s.ac_number} className="hover:bg-muted/50">
                    <TableCell className="font-medium">
                      <Link to={mlaPath(s)} className="text-primary hover:underline">
                        {memberName(s)}
                      </Link>
                      {s.is_minister ? (
                        <span className="ml-1.5 rounded-full bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                          Minister
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Link to={seatPath(s)} className="hover:underline">
                        {s.name}
                      </Link>
                    </TableCell>
                    <TableCell>{s.district ?? "—"}</TableCell>
                    <TableCell>{s.party ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{s.phone || "—"}</TableCell>
                    <TableCell>{s.email || "—"}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                    No results.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {rows.length} member(s) • Page {Math.min(pageIndex + 1, pageCount)} of {pageCount}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            disabled={pageIndex === 0}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
            disabled={pageIndex >= pageCount - 1}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

