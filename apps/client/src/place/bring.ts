// The town somebody picked on the way to a mate's race, so the race's page knows to join and queue it.

const BRINGING = "beagle-kart:bringing";

/** `town` is its id on our shelf, or null for just joining. */
export function bring(code: string, town: string | null): void {
  try {
    sessionStorage.setItem(BRINGING, JSON.stringify({ code, town }));
  } catch {
    // Private window: they tap once more to join, and don't get a pick.
  }
}

/** What we came with, if we're here for this race. Only there once. */
export function brought(code: string): { town: string | null } | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(BRINGING) ?? "null") as { code: string; town: string | null } | null;
    sessionStorage.removeItem(BRINGING);
    return kept?.code === code ? { town: kept.town } : null;
  } catch {
    return null;
  }
}
