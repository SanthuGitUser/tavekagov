import { describe, expect, it } from "vitest";

import type { TnDept, TnGoDept, TnMinister } from "@/types/models";
import {
  buildDepartmentsByEncoded,
  buildMinistersByKey,
  enrichDepartmentsWithLinks,
  enrichOrdersWithLinks,
  resolveMinister,
} from "@/lib/crossEntityLinks";

const departments: TnDept[] = [
  {
    id: 1,
    name: "Finance Department",
    dep_id_encoded: "OQ==",
    minister_name: "Thiru P. T. R. Palanivel Thiagarajan",
    display_order: 1,
  },
  {
    id: 2,
    name: "Health and Family Welfare Department",
    dep_id_encoded: "MjA=",
    minister_name: "Tmt. Ma. Subramanian",
    display_order: 2,
  },
  {
    id: 3,
    name: "Education Department",
    dep_id_encoded: "MQ==",
    minister_name: null,
    display_order: 3,
  },
];

const ministers: TnMinister[] = [
  {
    id: 10,
    name: "P. T. R. Palanivel Thiagarajan",
    designation: "Minister for Finance",
    portfolios: ["Finance", "Planning"],
    photo_url: null,
    display_order: 1,
    is_chief_minister: false,
  },
  {
    id: 11,
    name: "Ma. Subramanian",
    designation: "Minister for Health",
    portfolios: ["Health and Family Welfare"],
    photo_url: null,
    display_order: 2,
    is_chief_minister: false,
  },
];

const orders: TnGoDept[] = [
  {
    id: 1,
    go_date: "2026-07-28",
    go_number: "G.O.Ms.No. 100",
    go_name: "Finance order",
    department_name: "Finance Department",
    dep_id_encoded: "OQ==",
    pdf_url: "https://example.com/go100.pdf",
  },
  {
    id: 2,
    go_date: "2026-07-28",
    go_number: "G.O.Ms.No. 101",
    go_name: "Health order",
    department_name: "Health and Family Welfare Department",
    dep_id_encoded: "MjA=",
    pdf_url: "https://example.com/go101.pdf",
  },
  {
    id: 3,
    go_date: "2026-07-28",
    go_number: "G.O.Ms.No. 102",
    go_name: "Education order",
    department_name: "Education Department",
    dep_id_encoded: "MQ==",
    pdf_url: "https://example.com/go102.pdf",
  },
];

describe("buildDepartmentsByEncoded", () => {
  it("maps dep_id_encoded to department", () => {
    const byEncoded = buildDepartmentsByEncoded(departments);
    expect(byEncoded["OQ=="].name).toBe("Finance Department");
    expect(byEncoded["MjA="].name).toBe("Health and Family Welfare Department");
  });
});

describe("buildMinistersByKey", () => {
  it("maps normalized minister name to minister", () => {
    const byKey = buildMinistersByKey(ministers);
    expect(byKey["p t r palanivel thiagarajan"].id).toBe(10);
    expect(byKey["ma subramanian"].id).toBe(11);
  });

  it("indexes portfolio words", () => {
    const byKey = buildMinistersByKey(ministers);
    expect(byKey["finance"].id).toBe(10);
    expect(byKey["health and family welfare"].id).toBe(11);
    expect(byKey["planning"].id).toBe(10);
  });
});

describe("resolveMinister", () => {
  it("resolves exact match", () => {
    const byKey = buildMinistersByKey(ministers);
    expect(resolveMinister("P. T. R. Palanivel Thiagarajan", byKey)?.id).toBe(
      10,
    );
  });

  it("resolves null/undefined to null", () => {
    const byKey = buildMinistersByKey(ministers);
    expect(resolveMinister(null, byKey)).toBeNull();
    expect(resolveMinister(undefined, byKey)).toBeNull();
    expect(resolveMinister("", byKey)).toBeNull();
  });

  it("returns null for unknown minister", () => {
    const byKey = buildMinistersByKey(ministers);
    expect(resolveMinister("Unknown Minister", byKey)).toBeNull();
  });
});

describe("enrichOrdersWithLinks", () => {
  it("adds department_id and minister_id to linked orders", () => {
    const byEncoded = buildDepartmentsByEncoded(departments);
    const byKey = buildMinistersByKey(ministers);
    const enriched = enrichOrdersWithLinks(orders, byEncoded, byKey);

    const financeOrder = enriched.find((o) => o.id === 1);
    expect(financeOrder?.department_id).toBe(1);
    expect(financeOrder?.minister_id).toBe(10);

    const healthOrder = enriched.find((o) => o.id === 2);
    expect(healthOrder?.department_id).toBe(2);
    expect(healthOrder?.minister_id).toBe(11);

    const eduOrder = enriched.find((o) => o.id === 3);
    expect(eduOrder?.department_id).toBe(3);
    expect(eduOrder?.minister_id).toBeNull();
  });

  it("does not mutate original orders", () => {
    const byEncoded = buildDepartmentsByEncoded(departments);
    const byKey = buildMinistersByKey(ministers);
    enrichOrdersWithLinks(orders, byEncoded, byKey);
    expect(orders[0].department_id).toBeUndefined();
    expect(orders[0].minister_id).toBeUndefined();
  });
});

describe("enrichDepartmentsWithLinks", () => {
  it("adds minister_id to departments", () => {
    const byKey = buildMinistersByKey(ministers);
    const enriched = enrichDepartmentsWithLinks(departments, byKey);

    const finance = enriched.find((d) => d.id === 1);
    expect(finance?.minister_id).toBe(10);

    const health = enriched.find((d) => d.id === 2);
    expect(health?.minister_id).toBe(11);

    const edu = enriched.find((d) => d.id === 3);
    expect(edu?.minister_id).toBeNull();
  });
});
