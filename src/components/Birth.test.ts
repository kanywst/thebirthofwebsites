import { afterEach, beforeEach, expect, test } from "vitest"
import { type App, createApp, nextTick } from "vue"
import { createI18n } from "vue-i18n"
import { messages } from "../i18n"
import { filterByRegion, filterByTag, items } from "../lib/items"
import Birth from "./Birth.vue"

let app: App
let i18n: ReturnType<typeof mountBirth>

function mountBirth(locale: "en" | "ja") {
  const plugin = createI18n({ legacy: false, locale, fallbackLocale: "en", messages })
  document.body.innerHTML = '<div id="app"></div>'
  app = createApp(Birth)
  app.use(plugin).mount("#app")
  return plugin
}

const chip = (label: string) => {
  const all = [...document.querySelectorAll<HTMLButtonElement>(".filter-chip")]
  const found = all.find((b) => b.textContent?.trim().startsWith(label))
  if (!found) throw new Error(`no chip "${label}"`)
  return found
}
const click = async (label: string) => {
  chip(label).click()
  await nextTick()
}
const cards = () => document.querySelectorAll(".card").length
const pressed = () =>
  [...document.querySelectorAll('.filter-chip[aria-pressed="true"]')].map((b) =>
    b.textContent?.replace(/[\s\d]+$/, "").trim(),
  )

beforeEach(() => {
  window.history.replaceState(null, "", "/")
  i18n = mountBirth("en")
})
afterEach(() => app.unmount())

test("region, then country, then back to the region, then all", async () => {
  await click("Africa")
  expect(cards()).toBe(filterByRegion(items, "africa").length)
  expect(pressed()).toEqual(["Africa"])

  await click("Kenya")
  expect(cards()).toBe(filterByTag(items, "ケニア").length)
  expect(pressed()).toEqual(["Africa", "Kenya"])

  await click("Kenya")
  expect(cards()).toBe(filterByRegion(items, "africa").length)

  await click("Africa")
  expect(cards()).toBe(items.length)
  expect(pressed()).toEqual(["All"])
})

test("the era row is Japanese only and its filter resets on leaving Japanese", async () => {
  expect(document.body.textContent).not.toContain("Heisei")
  app.unmount()
  i18n = mountBirth("ja")
  await click("平成")
  expect(cards()).toBe(filterByTag(items, "平成").length)

  i18n.global.locale.value = "en"
  await nextTick()
  await nextTick()
  expect(cards()).toBe(items.length)
})

test("no filter chip stays pressed in the graveyard", async () => {
  await click("Hardware")
  await click(messages.en.filters.types.OS)
  await click("🪦")
  expect(pressed()).toHaveLength(1)
  expect(pressed()[0]).toContain("🪦")
})
