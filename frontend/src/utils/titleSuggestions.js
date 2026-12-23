const RECENT_WINDOW_MS = 30 * 86_400_000

/**
 * Picks up to `limit` expense title suggestions strictly from the user's own
 * loaded transactions (no hardcoded presets).
 *
 * Ranks titles by frequency + 30-day recency, preserving the most recent
 * capitalization. Keeps the base top list stable when `query` already equals
 * one of the base chips so tapping a chip highlights it in-place without
 * layout jumps.
 */
export function pickTitleSuggestions(transactions, query = '', limit = 4, now = Date.now()) {
  if (!Array.isArray(transactions) || limit <= 0) return []

  const since = now - RECENT_WINDOW_MS
  const groups = new Map()

  for (const t of transactions) {
    const raw = typeof t?.description === 'string' ? t.description : t?.title
    const title = String(raw ?? '').trim()
    if (!title || title === 'Untitled') continue

    const ts = t.ts instanceof Date
      ? t.ts.getTime()
      : Number.isFinite(Number(t.ts))
        ? Number(t.ts)
        : Date.parse(t.spent_at ?? t.created_at ?? '') || 0
    const key = title.toLowerCase()
    const recent = ts >= since ? 1 : 0
    const existing = groups.get(key)

    if (existing) {
      existing.count += 1
      existing.recentCount += recent
      if (ts > existing.latestTs) {
        existing.latestTs = ts
        existing.title = title
      }
    } else {
      groups.set(key, { key, title, latestTs: ts, count: 1, recentCount: recent })
    }
  }

  if (groups.size === 0) return []

  const ranked = [...groups.values()].sort((a, b) => {
    const scoreDiff = (b.count + b.recentCount) - (a.count + a.recentCount)
    if (scoreDiff !== 0) return scoreDiff
    return b.latestTs - a.latestTs
  })

  const base = ranked.slice(0, limit).map(g => g.title)
  const q = String(query ?? '').trim().toLowerCase()

  if (!q || base.some(title => title.toLowerCase() === q)) {
    return base
  }

  const prefix = []
  const substring = []
  for (const g of ranked) {
    if (g.key.startsWith(q)) prefix.push(g.title)
    else if (g.key.includes(q)) substring.push(g.title)
  }

  return [...prefix, ...substring].slice(0, limit)
}
