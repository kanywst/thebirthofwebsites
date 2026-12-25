import data from "../../info.json"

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

export function filterEnded(items: readonly Item[]): Item[] {
  return items.filter((item) => item.ended != null)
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
