// Season labels look like "2026-2027", so sorting them as strings puts them in time order.

// Parses the ?seasons= query value ("2025-2026,2026-2027") into a list of labels.
// An empty or missing value means "all seasons" and returns null.
export function parseSeasonsParam(raw: unknown): string[] | null {
  const values = Array.isArray(raw) ? raw : [raw]
  const seasons = values
    .filter((v): v is string => typeof v === 'string')
    .flatMap(v => v.split(','))
    .map(s => s.trim())
    .filter(Boolean)
  return seasons.length > 0 ? Array.from(new Set(seasons)) : null
}

// Newest first.
export function sortSeasonsDesc(seasons: (string | null | undefined)[]): string[] {
  return Array.from(new Set(seasons.filter((s): s is string => !!s))).sort().reverse()
}

// The season the leaderboard opens on: the newest current season among the user's gangs,
// falling back to the newest season that has any events.
export function pickCurrentSeason(gangCurrentSeasons: (string | null | undefined)[], eventSeasons: string[]): string | null {
  return sortSeasonsDesc(gangCurrentSeasons)[0] ?? sortSeasonsDesc(eventSeasons)[0] ?? null
}
