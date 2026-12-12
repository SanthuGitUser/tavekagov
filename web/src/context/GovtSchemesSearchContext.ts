import { createContext, useContext } from "react";

export type GovtSchemeSectionFilter = "state" | "housing" | "scholarships";

export type GovtSchemesSearchContextValue = {
  search: string;
  setSearch: (value: string) => void;
  sectionFilter: GovtSchemeSectionFilter;
  setSectionFilter: (value: GovtSchemeSectionFilter) => void;
  categoryFilter: string;
  setCategoryFilter: (value: string) => void;
};

/** Provided by GovtSchemesSearchProvider (GovtSchemesSearchProvider.tsx). */
export const GovtSchemesSearchContext =
  createContext<GovtSchemesSearchContextValue | null>(null);

export function useGovtSchemesSearch() {
  return useContext(GovtSchemesSearchContext);
}
