// Team key derivation — pure and dependency-free on purpose: the create-team
// form previews the key client-side, and the bootstrap hook uses the same
// logic server-side. One implementation, no drift.
//
// Keys are identifiers, not names: stable, uppercase, 1–7 chars matching the
// team_settings check constraint ^[A-Z][A-Z0-9]{0,6}$. They can be renamed
// later without touching history because ENG-123 is computed, never stored.

/**
 * Derives a key from a team name: initials for multi-word names ("Prism
 * Test" → PT), the first three letters for single words ("Engineering" →
 * ENG). Non-latin input that yields nothing falls back to "TEAM".
 */
export function deriveTeamKey(name: string): string {
  const cleaned = name.toUpperCase().replace(/[^A-Z0-9\s]/g, "");
  const words = cleaned.split(/\s+/).filter(Boolean);
  let key: string;
  if (words.length >= 2) {
    key = words.map((word) => word[0]).join("");
  } else if (words.length === 1) {
    key = (words[0] ?? "").slice(0, 3);
  } else {
    key = "";
  }
  // Keys must start with a letter — strip leading digits.
  key = key.replace(/^[0-9]+/, "");
  key = key.slice(0, 7);
  return key.length > 0 ? key : "TEAM";
}

/**
 * The collision ladder for a taken key: ENG, ENG2, ENG3 … The suffix eats
 * into the 7-char budget so a collision on a long base key still produces
 * a valid candidate. Bootstrap attempts are bounded, so the ladder never
 * needs to be infinite.
 */
export function teamKeyCandidate(base: string, attempt: number): string {
  if (attempt === 0) {
    return base;
  }
  const suffix = String(attempt + 1);
  return `${base.slice(0, 7 - suffix.length)}${suffix}`;
}
