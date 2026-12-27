import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "vitest"
import { type Item, items } from "./items"
import {
  FAMOUS,
  famousYounger,
  graveyard,
  lifespanYears,
  MAX_BORN_YEAR,
  MIN_BORN_YEAR,
  ogFingerprints,
  pageTitle,
  parseRoute,
  routePath,
  slugify,
  youngerThan,
} from "./share"

const item = (name: string, date: string, ended?: string): Item => ({
  date,
  name,
  type: [],
  img: "",
  nationality: "",
  description: "",
  description_en: "",
  ...(ended ? { ended } : {}),
})

describe("slugify", () => {
  test("lowercases and dashes", () => {
    expect(slugify("Stack Overflow")).toBe("stack-overflow")
    expect(slugify("Yahoo!Japan")).toBe("yahoo-japan")
    expect(slugify("DALL·E 2")).toBe("dall-e-2")
  })

  test("keeps C++ and C# apart from C", () => {
    expect(slugify("C++")).toBe("cplusplus")
    expect(slugify("C#")).toBe("csharp")
  })

  test("every card has a unique, non-empty slug", () => {
    const slugs = items.map((x) => slugify(x.name))
    expect(slugs.every((s) => s.length > 0)).toBe(true)
    expect(new Set(slugs).size).toBe(slugs.length)
  })
})

describe("lifespanYears", () => {
  test("null for a living service", () => {
    expect(lifespanYears(item("A", "2000-01-01"))).toBeNull()
  })

  test("whole years, partial dates count from the 1st", () => {
    expect(lifespanYears(item("Reader", "2005-10-07", "2013-07-01"))).toBe(7)
    expect(lifespanYears(item("SixDegrees", "1997", "2001"))).toBe(4)
  })
})

describe("youngerThan / famousYounger", () => {
  const sample = [
    item("Google", "1998-09-04"),
    item("Apple", "1976-04-01"),
    item("Nobody", "1999-01-01"),
    item("YouTube", "2005-02-14"),
  ]

  test("strictly later calendar year", () => {
    expect(youngerThan(sample, 1998).map((x) => x.name)).toEqual(["Nobody", "YouTube"])
  })

  test("famous only, oldest first", () => {
    expect(famousYounger(sample, 1990).map((x) => x.name)).toEqual(["Google", "YouTube"])
  })

  test("every FAMOUS name is a real card", () => {
    const names = new Set(items.map((x) => x.name))
    expect(FAMOUS.filter((n) => !names.has(n))).toEqual([])
  })
})

describe("graveyard", () => {
  test("only ended, most recent first", () => {
    const g = graveyard([
      item("A", "2000", "2010-01-01"),
      item("B", "2000"),
      item("C", "2000", "2020-01-01"),
    ])
    expect(g.map((x) => x.name)).toEqual(["C", "A"])
  })
})

describe("routes", () => {
  const slugs = new Set(["google"])

  test("round-trips", () => {
    for (const r of [
      { kind: "home" },
      { kind: "born", year: 1995 },
      { kind: "graveyard" },
      { kind: "card", slug: "google" },
    ] as const) {
      expect(parseRoute(routePath(r), slugs)).toEqual(r)
    }
  })

  test("rejects out-of-range years and unknown cards", () => {
    expect(parseRoute(`born/${MIN_BORN_YEAR - 1}/`, slugs)).toEqual({ kind: "home" })
    expect(parseRoute(`born/${MAX_BORN_YEAR + 1}/`, slugs)).toEqual({ kind: "home" })
    expect(parseRoute("born/abcd/", slugs)).toEqual({ kind: "home" })
    expect(parseRoute("c/nope/", slugs)).toEqual({ kind: "home" })
  })
})

// The OG images are generated locally by scripts/build-og.mjs and committed.
// This catches a new card or a renamed one that was not regenerated.
describe("OG images", () => {
  const og = (p: string) => existsSync(resolve(__dirname, "../../public/og", p))

  test("site, graveyard and every card", () => {
    expect(og("site.png")).toBe(true)
    expect(og("graveyard.png")).toBe(true)
    expect(items.filter((x) => !og(`c/${slugify(x.name)}.png`)).map((x) => x.name)).toEqual([])
  })

  test("drawn from the current data (re-run scripts/build-og.mjs <path>)", () => {
    const manifest = JSON.parse(
      readFileSync(resolve(__dirname, "../../public/og/manifest.json"), "utf8"),
    ) as Record<string, string>
    const stale = [...ogFingerprints(items)]
      .filter(([path, print]) => manifest[path] !== print)
      .map(([path]) => path)
    expect(stale).toEqual([])
  })

  test("every birth year", () => {
    const missing: number[] = []
    for (let y = MIN_BORN_YEAR; y <= MAX_BORN_YEAR; y++) if (!og(`born/${y}.png`)) missing.push(y)
    expect(missing).toEqual([])
  })
})

describe("pageTitle", () => {
  const sample = [item("Google Reader", "2005-10-07", "2013-07-01"), item("Google", "1998-09-04")]

  test("each route kind", () => {
    expect(pageTitle({ kind: "home" }, sample)).toBe("The Birth of websites")
    expect(pageTitle({ kind: "born", year: 2000 }, sample)).toBe(
      "Born in 2000? 1 of 2 IT services are younger than you",
    )
    expect(pageTitle({ kind: "graveyard" }, sample)).toMatch(/^1 services that died/)
    expect(pageTitle({ kind: "card", slug: "google-reader" }, sample)).toBe(
      "Google Reader: born 2005-10-07, died 2013-07-01 | The Birth of Websites",
    )
    expect(pageTitle({ kind: "card", slug: "nope" }, sample)).toBe("The Birth of websites")
  })
})

describe("card images", () => {
  test("every card has its logo and flag in public/", () => {
    const pub = (...p: string[]) => existsSync(resolve(__dirname, "../../public", ...p))
    const missing = items.flatMap((x) => [
      ...(pub("logos", x.img) ? [] : [`logos/${x.img}`]),
      ...(pub("flag", `${x.nationality}.png`) ? [] : [`flag/${x.nationality}.png`]),
    ])
    expect(missing).toEqual([])
  })
})
