/**
 * How the big screen lays out an award's nominees (the DVD menu in
 * Scenes.tsx): cards with a two-line description; more than eight, small
 * cards with one line; more than 24, a list of names. `fits` is about how
 * many characters of a description show in full screen at 1920x1080
 * (measured 2026-12-25 with 2025's descriptions; a smaller screen shows
 * fewer), or null when the layout shows none.
 */
export function menuLayout(nominees: number): { layout: "cards" | "small" | "list"; columns: number; fits: number | null } {
  if (nominees > 24) return { layout: "list", columns: 6, fits: null };
  if (nominees > 8) return { layout: "small", columns: 6, fits: 22 };
  const columns = nominees <= 4 ? Math.max(1, nominees) : nominees <= 6 ? 3 : 4;
  return { layout: "cards", columns, fits: [250, 125, 80, 55][columns - 1]! };
}
