/** Fictional country pet courts. [country, demonym used in "{X} Pet Court"] */
export const COURTS: Array<[string, string, string]> = [
  ["PH", "Philippines", "Philippine"],
  ["AR", "Argentina", "Argentine"],
  ["AU", "Australia", "Australian"],
  ["AT", "Austria", "Austrian"],
  ["BE", "Belgium", "Belgian"],
  ["BR", "Brazil", "Brazilian"],
  ["CA", "Canada", "Canadian"],
  ["CL", "Chile", "Chilean"],
  ["DK", "Denmark", "Danish"],
  ["FI", "Finland", "Finnish"],
  ["FR", "France", "French"],
  ["DE", "Germany", "German"],
  ["GR", "Greece", "Greek"],
  ["HK", "Hong Kong", "Hong Kong"],
  ["IN", "India", "Indian"],
  ["ID", "Indonesia", "Indonesian"],
  ["IE", "Ireland", "Irish"],
  ["IT", "Italy", "Italian"],
  ["JP", "Japan", "Japanese"],
  ["KE", "Kenya", "Kenyan"],
  ["MY", "Malaysia", "Malaysian"],
  ["MX", "Mexico", "Mexican"],
  ["NL", "Netherlands", "Dutch"],
  ["NZ", "New Zealand", "New Zealand"],
  ["NG", "Nigeria", "Nigerian"],
  ["NO", "Norway", "Norwegian"],
  ["PL", "Poland", "Polish"],
  ["PT", "Portugal", "Portuguese"],
  ["SG", "Singapore", "Singaporean"],
  ["ZA", "South Africa", "South African"],
  ["KR", "South Korea", "Korean"],
  ["ES", "Spain", "Spanish"],
  ["SE", "Sweden", "Swedish"],
  ["CH", "Switzerland", "Swiss"],
  ["TW", "Taiwan", "Taiwanese"],
  ["TH", "Thailand", "Thai"],
  ["AE", "United Arab Emirates", "Emirati"],
  ["GB", "United Kingdom", "British"],
  ["US", "United States", "American"],
  ["VN", "Vietnam", "Vietnamese"],
];

export const COUNTRY_NAMES = COURTS.map((c) => c[1]).sort((a, b) =>
  a === "Philippines" ? -1 : b === "Philippines" ? 1 : a.localeCompare(b),
);

export function courtName(country: string | null | undefined) {
  const row = COURTS.find((c) => c[1] === country);
  return `${row ? row[2] : country ?? "North Pole"} Pet Court`;
}

export function isCountry(s: unknown): s is string {
  return typeof s === "string" && COURTS.some((c) => c[1] === s);
}

/** Best guess from CDN geo headers; falls back to the Philippines (launch market). */
export function guessCountry(h: Headers) {
  const code = (h.get("x-vercel-ip-country") || h.get("cf-ipcountry") || h.get("x-country-code") || "").toUpperCase();
  return COURTS.find((c) => c[0] === code)?.[1] ?? "Philippines";
}
