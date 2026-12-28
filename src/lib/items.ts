import data from "../../info.json"
import { REGIONS, type Region } from "./regions"

export type Era = "明治" | "大正" | "昭和" | "平成" | "令和"

/** Something that happened to a company or service, shown inside its card. */
export interface Incident {
  readonly date: string
  readonly name: string
  readonly name_en: string
  readonly description: string
  readonly description_en: string
}

export interface Item {
  readonly date: string
  readonly name: string
  readonly type: readonly string[]
  readonly img: string
  readonly nationality: string
  readonly description: string
  readonly description_en: string
  readonly ended?: string
  readonly incidents?: readonly Incident[]
}

export const items: readonly Item[] = data as readonly Item[]

export function searchByKeyword(items: readonly Item[], keyword: string): Item[] {
  if (keyword === "") return [...items]
  const lower = keyword.toLowerCase()
  const hit = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(lower))
  return items.filter(
    (item) =>
      hit(item.name, item.description, item.description_en) ||
      item.incidents?.some((x) => hit(x.name, x.name_en, x.description, x.description_en)),
  )
}

export function filterByTag(items: readonly Item[], tag: string): Item[] {
  if (tag === "" || tag === "All") return [...items]
  return items.filter((item) => item.type.includes(tag))
}

export const DECADES = [
  "2020s",
  "2010s",
  "2000s",
  "1990s",
  "1980s",
  "1970s",
  "1960s",
  "1950s",
  "pre1950",
] as const

export type Decade = (typeof DECADES)[number]

/** Derived from the date, so cards carry no decade tag. */
export function decadeOf(date: string): Decade {
  const decade = `${date.slice(0, 3)}0s`
  return DECADES.find((d) => d === decade) ?? "pre1950"
}

export function filterByDecade(items: readonly Item[], decade: Decade): Item[] {
  return items.filter((item) => decadeOf(item.date) === decade)
}

export function filterByRegion(items: readonly Item[], region: Region): Item[] {
  const countries: readonly string[] = REGIONS[region]
  return items.filter((item) => item.type.some((tag) => countries.includes(tag)))
}

export function countEnded(items: readonly Item[]): number {
  return items.reduce((acc, item) => (item.ended != null ? acc + 1 : acc), 0)
}

export function sortByDate(items: readonly Item[]): Item[] {
  return [...items].sort((a, b) => a.date.localeCompare(b.date))
}

export function countByTag(items: readonly Item[], tag: string): number {
  if (tag === "All") return items.length
  return items.filter((item) => item.type.includes(tag)).length
}
