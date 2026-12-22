// The TN in Numbers tabs, and the data sources whose freshness each tab shows.
import {
  BriefcaseBusiness,
  Factory,
  GraduationCap,
  HeartPulse,
  IndianRupee,
  Landmark,
  LayoutGrid,
  MapPin,
  ShoppingBasket,
  ShoppingCart,
  Sun,
  Wallet,
} from "lucide-react";
import { createContext } from "react";

export const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "economy", label: "Economy", icon: IndianRupee },
  { id: "districts", label: "Districts", icon: MapPin },
  { id: "finance", label: "Finances", icon: Landmark },
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "prices", label: "Prices", icon: ShoppingCart },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "industries", label: "Industries", icon: Factory },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "spending", label: "Spending", icon: ShoppingBasket },
  { id: "health", label: "Health", icon: HeartPulse },
  { id: "energy", label: "Energy", icon: Sun },
] as const;

export type TabId = (typeof TABS)[number]["id"];

export const ActiveTab = createContext<TabId>("overview");

/** One topic; rendered only while its tab is open. */
/** Sync sources behind each tab, for the freshness line under its heading. */
export const SECTION_FRESHNESS: Partial<Record<TabId, string[]>> = {
  economy: ["mospi"],
  prices: ["mospi"],
  jobs: ["mospi"],
  industries: ["mospi"],
  education: ["mospi"],
  spending: ["mospi"],
  health: ["mospi"],
  energy: ["mospi"],
  districts: ["district-income", "district-inflation"],
  finance: ["rbi"],
  budget: ["budget"],
};
