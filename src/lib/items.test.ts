import { describe, expect, test } from "vitest"
import { messages } from "../i18n"
import {
  countByTag,
  DECADES,
  decadeOf,
  filterByDecade,
  filterByRegion,
  filterByTag,
  type Item,
  items,
  searchByKeyword,
  sortByDate,
} from "./items"
import { COUNTRIES, countryOf, REGION_KEYS } from "./regions"

const sample: Item[] = [
  {
    date: "2022-11-30",
    name: "ChatGPT",
    type: ["AI", "アメリカ", "令和"],
    img: "chatgpt.svg",
    nationality: "United-States-of-America",
    description: "AIチャットボット",
    description_en: "AI chatbot",
  },
  {
    date: "1976-04-01",
    name: "Apple",
    type: ["hardware", "アメリカ", "昭和"],
    img: "apple.png",
    nationality: "United-States-of-America",
    description: "ハードウェア製品の老舗",
    description_en: "Hardware company",
  },
  {
    date: "1996-01-31",
    name: "Yahoo Japan",
    type: ["portal site", "日本", "平成"],
    img: "yahoojapan.png",
    nationality: "Japan",
    description: "ポータルサイト",
    description_en: "Portal",
  },
]

describe("searchByKeyword", () => {
  test("returns all items when keyword is empty", () => {
    expect(searchByKeyword(sample, "")).toHaveLength(3)
  })
  test("matches name", () => {
    expect(searchByKeyword(sample, "Apple").map((i) => i.name)).toEqual(["Apple"])
  })
  test("matches English description case-insensitively", () => {
    expect(searchByKeyword(sample, "ai chatbot").map((i) => i.name)).toEqual(["ChatGPT"])
  })
  test("matches Japanese description", () => {
    expect(searchByKeyword(sample, "ハードウェア").map((i) => i.name)).toEqual(["Apple"])
  })
  test("matches Latin words inside Japanese descriptions case-insensitively", () => {
    const cards: Item[] = [
      {
        date: "2024-01-01",
        name: "Mixed",
        type: ["service", "アメリカ", "令和"],
        img: "x.svg",
        nationality: "United-States-of-America",
        description: "Googleの検索を使ったAIサービス",
        description_en: "AI service using Google search",
      },
    ]
    expect(searchByKeyword(cards, "google")).toHaveLength(1)
  })
  test("matches an incident inside a card", () => {
    const [chatgpt, ...rest] = sample
    const incident = {
      date: "2026-10-29",
      name: "盗難",
      name_en: "Theft",
      description: "流出",
      description_en: "A heist",
    }
    const cards = [{ ...chatgpt, incidents: [incident] }, ...rest] as Item[]
    for (const word of ["theft", "heist", "盗難", "流出"]) {
      expect(searchByKeyword(cards, word).map((i) => i.name)).toEqual(["ChatGPT"])
    }
  })
  test("returns empty array when no match", () => {
    expect(searchByKeyword(sample, "zzzzz")).toEqual([])
  })
  test("does not mutate input", () => {
    const original = [...sample]
    searchByKeyword(sample, "Apple")
    expect(sample).toEqual(original)
  })
})

describe("filterByTag", () => {
  test("All returns everything", () => {
    expect(filterByTag(sample, "All")).toHaveLength(3)
  })
  test("empty tag returns everything", () => {
    expect(filterByTag(sample, "")).toHaveLength(3)
  })
  test("filters by category exactly", () => {
    expect(filterByTag(sample, "AI").map((i) => i.name)).toEqual(["ChatGPT"])
  })
  test("filters by Japanese nationality", () => {
    expect(filterByTag(sample, "アメリカ").map((i) => i.name)).toEqual(["ChatGPT", "Apple"])
  })
  test("filters by era", () => {
    expect(filterByTag(sample, "令和").map((i) => i.name)).toEqual(["ChatGPT"])
  })
  test("does not match substrings (regression for previous indexOf bug)", () => {
    const cards: Item[] = [
      {
        date: "2010-01-01",
        name: "Substring trap",
        type: ["AIRBNB-fake-tag", "アメリカ", "平成"],
        img: "x.svg",
        nationality: "United-States-of-America",
        description: "x",
        description_en: "x",
      },
    ]
    expect(filterByTag(cards, "AI")).toEqual([])
  })
})

describe("sortByDate", () => {
  test("ascending order", () => {
    const sorted = sortByDate(sample)
    expect(sorted.map((i) => i.date)).toEqual(["1976-04-01", "1996-01-31", "2022-11-30"])
  })
  test("does not mutate input", () => {
    const original = [...sample]
    sortByDate(sample)
    expect(sample).toEqual(original)
  })
})

describe("countByTag", () => {
  test("All returns total length", () => {
    expect(countByTag(sample, "All")).toBe(3)
  })
  test("counts tag occurrences", () => {
    expect(countByTag(sample, "アメリカ")).toBe(2)
  })
  test("returns 0 for unknown tag", () => {
    expect(countByTag(sample, "nonexistent")).toBe(0)
  })
})

describe("decades", () => {
  test("by calendar decade, partial dates included", () => {
    expect(decadeOf("1999-12-31")).toBe("1990s")
    expect(decadeOf("2000-01-01")).toBe("2000s")
    expect(decadeOf("1989")).toBe("1980s")
    expect(decadeOf("1949-12-31")).toBe("pre1950")
    expect(decadeOf("1865-05-12")).toBe("pre1950")
  })
  test("filters", () => {
    expect(filterByDecade(sample, "1990s").map((i) => i.name)).toEqual(["Yahoo Japan"])
  })
  test("every card is in exactly one decade", () => {
    const sum = DECADES.reduce((acc, d) => acc + filterByDecade(items, d).length, 0)
    expect(sum).toBe(items.length)
  })
})

describe("regions", () => {
  test("filters by any country of the region", () => {
    expect(filterByRegion(sample, "northAmerica").map((i) => i.name)).toEqual(["ChatGPT", "Apple"])
    expect(filterByRegion(sample, "eastAsia").map((i) => i.name)).toEqual(["Yahoo Japan"])
  })
  test("every card has exactly one country, in exactly one region", () => {
    const tags = (x: Item) => x.type.filter((t) => (COUNTRIES as readonly string[]).includes(t))
    expect(items.filter((x) => tags(x).length !== 1).map((x) => x.name)).toEqual([])
    expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length)
  })
  test("country tag and flag agree one to one", () => {
    const pairs = new Set(items.map((x) => `${countryOf(x)}|${x.nationality}`))
    expect(pairs.size).toBe(COUNTRIES.length)
    expect(new Set(items.map((x) => x.nationality)).size).toBe(COUNTRIES.length)
  })
  test("no country without cards", () => {
    expect(COUNTRIES.filter((c) => countByTag(items, c) === 0)).toEqual([])
  })
  test("no empty region", () => {
    expect(REGION_KEYS.filter((r) => filterByRegion(items, r).length === 0)).toEqual([])
  })
})

describe("filters cover the data", () => {
  test.each(Object.entries(messages))("%s labels match the filters", (_, { filters }) => {
    expect(Object.keys(filters.regions).sort()).toEqual([...REGION_KEYS].sort())
    expect(Object.keys(filters.nationalities).sort()).toEqual([...COUNTRIES].sort())
    expect(Object.keys(filters.decades).sort()).toEqual([...DECADES].sort())
    const known = [filters.types, filters.nationalities, filters.eras].flatMap(Object.keys)
    expect(items.flatMap((x) => x.type).filter((t) => !known.includes(t))).toEqual([])
  })
  test("only cards from before 1950 fall back to pre1950", () => {
    expect(items.filter((x) => decadeOf(x.date) === "pre1950" && x.date >= "1950")).toEqual([])
  })
  test("a region covers all of its countries", () => {
    const africa = filterByRegion(items, "africa").map((x) => x.name)
    expect(africa).toEqual(expect.arrayContaining(["M-Pesa", "Jumia", "Fawry", "Thawte"]))
  })
  test("era tags match the dates", () => {
    // Year-only dates count as the era that covers the end of that year. Before Meiji there is no tag.
    const starts = [
      ["令和", "2019-05-01"],
      ["平成", "1989-01-08"],
      ["昭和", "1926-12-25"],
      ["大正", "1912-07-30"],
      ["明治", "1868-01-25"],
    ] as const
    const eraOf = (date: string) =>
      starts.find(([, start]) => `${date}-12-31`.slice(0, 10) >= start)?.[0]
    const eras = Object.keys(messages.en.filters.eras)
    const wrong = items.filter((x) => {
      const tags = x.type.filter((t) => eras.includes(t))
      return tags.join() !== (eraOf(x.date) ?? "")
    })
    expect(wrong.map((x) => `${x.name} ${x.date}`)).toEqual([])
  })
})
