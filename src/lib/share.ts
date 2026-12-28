// Pure helpers for the shareable views: birth-year comparison, the graveyard
// and per-card permalinks. No Vite-only imports here: scripts/build-pages.mjs
// and scripts/build-og.mjs import this file directly under Node's type
// stripping, so keep it to type-only imports and plain TypeScript.
import type { Item } from "./items"

export const MIN_BORN_YEAR = 1930
export const MAX_BORN_YEAR = 2020

// Names a general reader knows at a glance. Used to pick the punchline
// examples for "younger than you" and the graveyard preview.
export const FAMOUS = [
  "Google",
  "YouTube",
  "iPhone",
  "Amazon",
  "Wikipedia",
  "Facebook",
  "Twitter",
  "Instagram",
  "ChatGPT",
  "Windows",
  "Linux",
  "NETFLIX",
  "TikTok",
  "Bitcoin",
  "PlayStation",
  "World Wide Web",
  "Gmail",
  "Google Chrome",
  "Python",
  "Java",
  "GitHub",
  "Nintendo",
  "Apple",
  "Microsoft",
  "Yahoo",
  "Android",
  "LINE",
  "Spotify",
  "Discord",
  "Zoom",
  "Email",
  "Tetris",
  "Minecraft",
  "Google Maps",
  "WhatsApp",
  "Wi-Fi",
] as const

export type Route =
  | { kind: "home" }
  | { kind: "born"; year: number }
  | { kind: "graveyard" }
  | { kind: "card"; slug: string }

/** URL-safe, stable identifier for a card. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function yearOf(date: string): number {
  return Number.parseInt(date.slice(0, 4), 10)
}

/** Parses "YYYY", "YYYY-MM" or "YYYY-MM-DD" as UTC, missing parts = 1. */
function toTime(date: string): number {
  const [y, m = "1", d = "1"] = date.split("-")
  return Date.UTC(Number(y), Number(m) - 1, Number(d))
}

/** Whole years between birth and shutdown, or null for a living service. */
export function lifespanYears(item: Pick<Item, "date" | "ended">): number | null {
  if (item.ended == null) return null
  const days = (toTime(item.ended) - toTime(item.date)) / 86_400_000
  return Math.max(0, Math.floor(days / 365.2425))
}

/** Items born in a later calendar year than `year`. */
export function youngerThan(items: readonly Item[], year: number): Item[] {
  return items.filter((item) => yearOf(item.date) > year)
}

/** Up to `n` well-known items born after `year`, oldest first. */
export function famousYounger(items: readonly Item[], year: number, n = 3): Item[] {
  const famous = new Set<string>(FAMOUS)
  return youngerThan(items, year)
    .filter((item) => famous.has(item.name))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, n)
}

/** Discontinued items, most recently ended first. */
export function graveyard(items: readonly Item[]): Item[] {
  return items
    .filter((item) => item.ended != null)
    .sort((a, b) => (b.ended ?? "").localeCompare(a.ended ?? ""))
}

export function isBornYear(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_BORN_YEAR && year <= MAX_BORN_YEAR
}

/** Path below the site base, e.g. "born/1995/". Empty for home. */
export function routePath(route: Route): string {
  switch (route.kind) {
    case "home":
      return ""
    case "born":
      return `born/${route.year}/`
    case "graveyard":
      return "graveyard/"
    case "card":
      return `c/${route.slug}/`
  }
}

/** Inverse of routePath. Unknown paths fall back to home. */
export function parseRoute(path: string, slugs: ReadonlySet<string>): Route {
  const [head, arg, ...rest] = path.split("/").filter(Boolean)
  if (rest.length > 0) return { kind: "home" }
  if (head === "born" && arg !== undefined && /^\d{4}$/.test(arg)) {
    const year = Number(arg)
    if (isBornYear(year)) return { kind: "born", year }
  }
  if (head === "graveyard" && arg === undefined) return { kind: "graveyard" }
  if (head === "c" && arg !== undefined && slugs.has(arg)) return { kind: "card", slug: arg }
  return { kind: "home" }
}

export const SITE_TITLE = "The Birth of websites"

/** Page title for a route. Shared by the static route pages and the SPA. */
export function pageTitle(route: Route, items: readonly Item[]): string {
  switch (route.kind) {
    case "home":
      return SITE_TITLE
    case "born":
      return `Born in ${route.year}? ${youngerThan(items, route.year).length} of ${items.length} IT services are younger than you`
    case "graveyard":
      return `${graveyard(items).length} services that died, and how long they lived | The Birth of Websites`
    case "card": {
      const item = items.find((x) => slugify(x.name) === route.slug)
      if (item == null) return SITE_TITLE
      const life = `born ${item.date}${item.ended ? `, died ${item.ended}` : ""}`
      return `${item.name}: ${life} | The Birth of Websites`
    }
  }
}

// Shutdowns a general reader remembers, on top of FAMOUS, for the graveyard preview.
const FAMOUS_DEAD = [
  "Vine",
  "Skype",
  "GeoCities",
  "Internet Explorer",
  "Napster",
  "Google+",
  "Stadia",
]

/** The well-known shutdowns shown in the graveyard preview image. */
export function graveyardPicks(items: readonly Item[], n = 6): Item[] {
  const famous = new Set<string>([...FAMOUS, ...FAMOUS_DEAD])
  return graveyard(items)
    .filter((item) => famous.has(item.name))
    .slice(0, n)
}

/**
 * Every OG image path (without .png) mapped to the data it is drawn from.
 * scripts/build-og.mjs stores these in public/og/manifest.json next to the
 * images, and a test compares them with the current data, so an edited card
 * whose image was not regenerated fails CI instead of going stale.
 */
export function ogFingerprints(items: readonly Item[]): Map<string, string> {
  const out = new Map<string, string>()
  const total = items.length
  const years = items.map((x) => yearOf(x.date))
  const countries = new Set(items.map((x) => x.nationality)).size
  out.set("site", `${total}|${Math.min(...years)}|${Math.max(...years)}|${countries}`)
  const dead = graveyard(items)
  out.set(
    "graveyard",
    `${dead.length}|${graveyardPicks(items)
      .map((x) => `${x.name}:${x.img}:${lifespanYears(x)}`)
      .join(",")}`,
  )
  for (let y = MIN_BORN_YEAR; y <= MAX_BORN_YEAR; y++) {
    const younger = youngerThan(items, y).length
    const names = famousYounger(items, y, 4).map((x) => `${x.name}:${x.img}`)
    out.set(`born/${y}`, `${total}|${younger}|${names.join(",")}`)
  }
  for (const x of items) {
    out.set(
      `c/${slugify(x.name)}`,
      `${x.name}|${x.date}|${x.ended ?? ""}|${x.img}|${x.nationality}`,
    )
  }
  return out
}
