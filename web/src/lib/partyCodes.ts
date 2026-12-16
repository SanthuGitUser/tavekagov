/** Short party codes (TVK, DMK, AIADMK…) from ECI party names. No "@/" imports, so the build can use it. */
const PARTY_CODE_RULES: Array<{ pattern: RegExp; code: string }> = [
  { pattern: /tamilaga\s+vettri/i, code: "TVK" },
  // AIADMK before DMK: full ECI name contains "Dravida Munnetra Kazhagam" as a substring.
  { pattern: /all\s+india\s+anna\s+dravida/i, code: "AIADMK" },
  { pattern: /^dravida\s+munnetra\s+kazhagam$/i, code: "DMK" },
  { pattern: /indian\s+national\s+congress/i, code: "INC" },
  { pattern: /bharatiya\s+janata/i, code: "BJP" },
  { pattern: /pattali\s+makkal/i, code: "PMK" },
  { pattern: /naam\s+tamilar/i, code: "NTK" },
  { pattern: /viduthalai\s+chiruthaigal/i, code: "VCK" },
  { pattern: /communist\s+party\s+of\s+india\s*\(marxist\)/i, code: "CPI(M)" },
  { pattern: /communist\s+party\s+of\s+india(?!\s*\(marxist\))/i, code: "CPI" },
  { pattern: /indian\s+union\s+muslim\s+league/i, code: "IUML" },
  { pattern: /desiya\s+murpokku/i, code: "DMDK" },
  { pattern: /amma\s+makkal/i, code: "AMMK" },
];

export function partyCodeFromEciName(party: string): string {
  const trimmed = party.trim();
  if (!trimmed) return "—";
  for (const rule of PARTY_CODE_RULES) {
    if (rule.pattern.test(trimmed)) return rule.code;
  }
  if (trimmed.length <= 12 && !trimmed.includes(" ")) return trimmed;
  return trimmed.length > 28 ? `${trimmed.slice(0, 25)}…` : trimmed;
}
