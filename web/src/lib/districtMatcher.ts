/**
 * Finding Tamil Nadu districts in press release titles. Shared by the build
 * (build/districtMentions.ts) and the browser, so no imports here.
 */

/** Other spellings used in press release titles, by the district's name on tn.gov.in. */
export const DISTRICT_ALIASES: Record<string, string[]> = {
  Kancheepuram: ["Kanchipuram"],
  Kanniyakumari: ["Kanyakumari", "Kanya Kumari"],
  "The Nilgiris": ["Nilgiris", "Ooty", "Udhagamandalam"],
  Thoothukudi: ["Tuticorin", "Thoothukkudi"],
  Tiruchirappalli: ["Trichy", "Tiruchi", "Tiruchirapalli"],
  Tiruvallur: ["Thiruvallur"],
  Tirupathur: ["Thirupathur", "Thirupattur", "Tirupattur"],
  Tiruppur: ["Thiruppur"],
  Chengalpattu: ["Chengalpet", "Chengalpat"],
  Virudhunagar: ["Viruthunagar"],
  Tiruvarur: ["Thiruvarur"],
  Viluppuram: ["Villupuram", "Villuppuram"],
  Tirunelveli: ["Thirunelveli"],
  Tiruvannamalai: ["Thiruvannamalai"],
  Pudukkottai: ["Pudukottai"],
  Sivaganga: ["Sivagangai"],
  Ramanathapuram: ["Ramnad"],
};

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A whole-word, case-insensitive matcher for a district and its other spellings. */
export function districtMatcher(name: string): RegExp {
  const names = [name, ...(DISTRICT_ALIASES[name] ?? [])].map(escape);
  return new RegExp(`(^|[^A-Za-z])(${names.join("|")})(?=$|[^A-Za-z])`, "i");
}
