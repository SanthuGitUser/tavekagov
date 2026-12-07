import type { TnDept } from "@/types/models";

import departmentsManifest from "../../../TN-GOV_Departments/manifests/tn_departments.json";
import ministersManifest from "../../../TN-GOV_Council-Of-Ministers/manifests/tn_ministers.json";
import { buildMinistersByKey, enrichDepartmentsWithLinks } from "@/lib/crossEntityLinks";

type DepartmentsManifest = {
  source_url?: string;
  count?: number;
  departments: TnDept[];
};

type MinistersManifest = {
  source_url?: string;
  count?: number;
  ministers: { id: number; name: string; portfolios?: string[] }[];
};

const manifest = departmentsManifest as DepartmentsManifest;
const ministersManifestData = ministersManifest as MinistersManifest;
const ministersByKey = buildMinistersByKey(
  ministersManifestData.ministers.map((m) => ({
    id: m.id,
    name: m.name,
    portfolios: m.portfolios ?? [],
    designation: "",
    photo_url: null,
    display_order: 0,
    is_chief_minister: false,
  })),
);

export const tamilNaduDepartmentsFeed = {
  sourceUrl: manifest.source_url ?? "https://www.tn.gov.in/department_list.php",
  totalResults: manifest.count ?? manifest.departments.length,
  departments: enrichDepartmentsWithLinks(
    [...manifest.departments].sort(
      (left, right) => left.display_order - right.display_order,
    ),
    ministersByKey,
  ),
};

export function getDepartmentsById(): Map<number, TnDept> {
  return new Map(
    tamilNaduDepartmentsFeed.departments.map((dept) => [dept.id, dept]),
  );
}

export function getDepartmentsByEncoded(): Record<string, TnDept> {
  return Object.fromEntries(
    tamilNaduDepartmentsFeed.departments.map((dept) => [
      dept.dep_id_encoded,
      dept,
    ]),
  );
}
