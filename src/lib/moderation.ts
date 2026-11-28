/**
 * Minimal launch-grade text screening for public fields (dog name, signature word, display name).
 * Deliberately small: the report/takedown flow is the real backstop.
 */
const BLOCK = [
  "fuck", "shit", "cunt", "bitch", "nigg", "fag", "retard", "whore", "slut", "rape", "nazi", "hitler", "kill", "porn",
  "dick", "cock", "pussy", "asshole", "bastard", "kys",
];

export function isClean(s: string) {
  const t = s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  return !BLOCK.some((w) => t.includes(w));
}

export function cleanText(raw: unknown, max: number) {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function validateDogName(raw: unknown) {
  const v = cleanText(raw, 24);
  if (!v) return { error: "Give the suspect a name." };
  if (!isClean(v)) return { error: "Please choose a family-friendly name." };
  return { value: v };
}

export function validateClue(raw: unknown) {
  const v = cleanText(raw, 40).replace(/["“”]/g, "");
  if (!v) return { error: "Add one word or phrase that sums your dog up." };
  if (!isClean(v)) return { error: "Please keep it family-friendly." };
  return { value: v };
}

export function validateDisplayName(raw: unknown) {
  const v = cleanText(raw, 30);
  if (v.length < 2) return { error: "Add the name you'd like to sign with." };
  if (!/^[\p{L}\p{N} .'\-]+$/u.test(v)) return { error: "Use letters, numbers, spaces, dots, hyphens or apostrophes." };
  if (!isClean(v)) return { error: "Please choose a family-friendly name." };
  return { value: v };
}
