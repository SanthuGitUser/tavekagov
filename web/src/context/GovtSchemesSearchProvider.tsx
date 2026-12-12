import { useMemo, useState, type ReactNode } from "react";

import {
  GovtSchemesSearchContext,
  type GovtSchemeSectionFilter,
} from "@/context/GovtSchemesSearchContext";

export function GovtSchemesSearchProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] =
    useState<GovtSchemeSectionFilter>("state");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const value = useMemo(
    () => ({
      search,
      setSearch,
      sectionFilter,
      setSectionFilter: (value: GovtSchemeSectionFilter) => {
        setSectionFilter(value);
        setCategoryFilter("all");
      },
      categoryFilter,
      setCategoryFilter,
    }),
    [search, sectionFilter, categoryFilter],
  );

  return (
    <GovtSchemesSearchContext.Provider value={value}>
      {children}
    </GovtSchemesSearchContext.Provider>
  );
}
