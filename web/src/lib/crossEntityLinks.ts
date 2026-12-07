import type { TnDept, TnGoDept, TnMinister } from "@/types/models";

/**
 * Cross-entity linking for Tamil Nadu government data.
 *
 * Builds lookups from the departments and ministers manifests so that related
 * entities can be linked across feeds:
 *
 *   * Government orders → department (via dep_id_encoded)
 *   * Government orders → minister (via department's minister_name)
 *   * Departments → minister (via minister_name)
 *
 * These links let the UI render department/minister names as clickable links
 * instead of plain text.
 */

/** Normalize a name for fuzzy matching: lowercase, collapse whitespace/punct. */
function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Build a map of dep_id_encoded → department from the departments feed.
 */
export function buildDepartmentsByEncoded(
  departments: TnDept[],
): Record<string, TnDept> {
  return Object.fromEntries(
    departments.map((dept) => [dept.dep_id_encoded, dept]),
  );
}

/**
 * Build a map of normalized minister name → minister from the ministers feed.
 * Includes both exact keys and substring keys so partial name matches resolve.
 */
export function buildMinistersByKey(
  ministers: TnMinister[],
): Record<string, TnMinister> {
  const byExact: Record<string, TnMinister> = {};
  for (const minister of ministers) {
    byExact[normalizeKey(minister.name)] = minister;
    // Also index each portfolio word so portfolio mentions can resolve.
    for (const portfolio of minister.portfolios) {
      const key = normalizeKey(portfolio);
      if (key && !byExact[key]) byExact[key] = minister;
    }
  }
  return byExact;
}

/**
 * Resolve a minister name to a minister record, trying exact then substring match.
 */
export function resolveMinister(
  ministerName: string | null | undefined,
  ministersByKey: Record<string, TnMinister>,
): TnMinister | null {
  if (!ministerName) return null;

  const exact = ministersByKey[normalizeKey(ministerName)];
  if (exact) return exact;

  const target = normalizeKey(ministerName);
  const keys = Object.keys(ministersByKey);
  const partial = keys.find(
    (key) => key.includes(target) || target.includes(key),
  );
  return partial ? ministersByKey[partial] : null;
}

/**
 * Enrich government orders with cross-entity link fields.
 *
 * For each order, looks up the department by dep_id_encoded and then the
 * minister by the department's minister_name. Orders that can't be linked
 * keep their original values with null link fields.
 */
export function enrichOrdersWithLinks(
  orders: TnGoDept[],
  departmentsByEncoded: Record<string, TnDept>,
  ministersByKey: Record<string, TnMinister>,
): TnGoDept[] {
  return orders.map((order) => {
    const dept =
      departmentsByEncoded[order.dep_id_encoded] ??
      Object.values(departmentsByEncoded).find(
        (d) => d.name === order.department_name,
      );

    let ministerId: number | null = null;
    let departmentId: number | null = null;

    if (dept) {
      departmentId = dept.id;
      const minister = resolveMinister(dept.minister_name, ministersByKey);
      if (minister) ministerId = minister.id;
    }

    return {
      ...order,
      department_id: departmentId,
      minister_id: ministerId,
    };
  });
}

/**
 * Enrich departments with minister link fields.
 *
 * For each department, looks up the minister by minister_name.
 */
export function enrichDepartmentsWithLinks(
  departments: TnDept[],
  ministersByKey: Record<string, TnMinister>,
): TnDept[] {
  return departments.map((dept) => {
    const minister = resolveMinister(dept.minister_name, ministersByKey);
    return {
      ...dept,
      minister_id: minister ? minister.id : null,
    };
  });
}
