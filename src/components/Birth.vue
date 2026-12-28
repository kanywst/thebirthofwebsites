<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import {
  items as allItems,
  countByTag,
  countEnded,
  DECADES,
  type Decade,
  filterByDecade,
  filterByRegion,
  filterByTag,
  type Item,
  searchByKeyword,
  sortByDate,
} from "@/lib/items"
import { COUNTRIES, countryOf, REGION_KEYS, REGIONS, type Region } from "@/lib/regions"
import {
  famousYounger,
  graveyard as graveyardOf,
  isBornYear,
  lifespanYears,
  MAX_BORN_YEAR,
  MIN_BORN_YEAR,
  pageTitle,
  parseRoute,
  type Route,
  routePath,
  slugify,
  yearOf,
  youngerThan,
} from "@/lib/share"

const TYPE_FILTERS = [
  "All",
  "SNS",
  "EC",
  "portal site",
  "IT",
  "porn",
  "hardware",
  "search engine",
  "blog",
  "video",
  "knowledge market",
  "service",
  "language",
  "CNCF",
  "Web3",
  "Infrastructure",
  "Game",
  "AI",
  "Security",
  "FinTech",
  "SaaS",
  "Communication",
  "Design",
  "Music",
  "Education",
  "OS",
  "tool",
  "Piracy",
  "Dark Web",
] as const

// Japanese eras: an extra row for Japanese readers only; everyone gets DECADES.
const ERA_FILTERS = ["令和", "平成", "昭和", "大正", "明治"] as const

const { locale, t } = useI18n()

const keyword = ref("")
const activeFilter = ref<string>("All")
const publicPath = import.meta.env.BASE_URL
const total = allItems.length

const sortedItems = sortByDate(allItems)
const graveyardItems = graveyardOf(allItems)

// ---- Routing: /born/<year>/, /graveyard/, /c/<slug>/ (see src/lib/share.ts).
// scripts/build-pages.mjs writes a static HTML file for each of these paths so
// link previews work; here we only read and push the path.
const slugs = new Map(allItems.map((item) => [item.name, slugify(item.name)]))
const slugSet = new Set(slugs.values())
const slugOf = (item: Item) => slugs.get(item.name) ?? ""

function currentPath(): string {
  const { pathname } = window.location
  return pathname.startsWith(publicPath) ? pathname.slice(publicPath.length) : ""
}

const route = ref<Route>(parseRoute(currentPath(), slugSet))

function navigate(next: Route) {
  const url = publicPath + routePath(next)
  if (window.location.pathname !== url) window.history.pushState(null, "", url)
  route.value = next
}

watch(route, (r) => {
  document.title = pageTitle(r, allItems)
})

const onPopState = () => {
  route.value = parseRoute(currentPath(), slugSet)
  if (route.value.kind === "graveyard") activeFilter.value = "All"
  // The browser restores the old scroll position after popstate; go last.
  requestAnimationFrame(() => requestAnimationFrame(rescroll))
}

// ---- Birth year
const bornYear = computed(() => (route.value.kind === "born" ? route.value.year : null))
const yearInput = ref(bornYear.value == null ? "" : String(bornYear.value))
const onlyYounger = ref(false)

watch(bornYear, (year) => {
  if (year != null) yearInput.value = String(year)
})

function onYearInput() {
  const raw = String(yearInput.value ?? "")
  const year = Number(raw)
  if (raw.length === 4 && isBornYear(year)) navigate({ kind: "born", year })
  else if (raw === "" && route.value.kind === "born") navigate({ kind: "home" })
}

const youngerCount = computed(() =>
  bornYear.value == null ? 0 : youngerThan(allItems, bornYear.value).length,
)
const youngerExamples = computed(() =>
  bornYear.value == null ? [] : famousYounger(allItems, bornYear.value, 3).map((x) => x.name),
)

function listNames(names: readonly string[]): string {
  return new Intl.ListFormat(locale.value === "ja" ? "ja" : "en", { type: "conjunction" }).format(
    names,
  )
}

const isYounger = (item: Item) => bornYear.value != null && yearOf(item.date) > bornYear.value

// ---- Graveyard
const isGraveyard = computed(() => route.value.kind === "graveyard")

function toggleGraveyard() {
  activeFilter.value = "All"
  navigate(isGraveyard.value ? { kind: "home" } : { kind: "graveyard" })
}

// ---- Card permalinks
const targetSlug = computed(() => (route.value.kind === "card" ? route.value.slug : null))

async function scrollToTarget(behavior: ScrollBehavior = "smooth") {
  const slug = targetSlug.value
  if (slug == null) return
  // A filter or search left over from before (e.g. after Back) can hide the
  // card; clear them so the permalink always shows its card.
  if (!filteredItems.value.some((item) => slugify(item.name) === slug)) {
    activeFilter.value = "All"
    keyword.value = ""
  }
  await nextTick()
  const el = document.getElementById(`card-${slug}`)
  if (el == null) return
  // The sticky header wraps on narrow screens, so its height varies.
  const header = document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 0
  el.style.scrollMarginTop = `${header + 24}px`
  el.scrollIntoView({ block: "start", behavior })
}

watch(targetSlug, () => scrollToTarget())

// On a direct visit, logos and fonts above the card are still loading and shift
// the layout, so jump now and again once the page has finished loading.
const rescroll = () => scrollToTarget("instant")

onMounted(() => {
  window.addEventListener("popstate", onPopState)
  scrollToTarget("instant")
  if (document.readyState !== "complete") window.addEventListener("load", rescroll, { once: true })
})

onBeforeUnmount(() => {
  window.removeEventListener("popstate", onPopState)
  window.removeEventListener("load", rescroll)
})

// ---- Sharing
function shareUrl(r: Route): string {
  return new URL(publicPath + routePath(r), window.location.origin).href
}

function xIntent(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
}

const copied = ref<string | null>(null)

async function copyLink(url: string, key: string) {
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    // Clipboard can be blocked (insecure context, permissions); the URL bar
    // already shows the link, so there is nothing else to do.
  }
  copied.value = key
  window.setTimeout(() => {
    if (copied.value === key) copied.value = null
  }, 1500)
}

function cardLink(item: Item) {
  const next: Route = { kind: "card", slug: slugOf(item) }
  navigate(next)
  copyLink(shareUrl(next), slugOf(item))
}

function cardShareText(item: Item): string {
  return item.ended
    ? t("share.cardTextEnded", {
        name: item.name,
        date: item.date,
        ended: item.ended,
        n: lifespanYears(item) ?? 0,
      })
    : t("share.cardText", { name: item.name, date: item.date })
}

const bornShareText = computed(() =>
  bornYear.value == null
    ? ""
    : t("born.share", {
        year: bornYear.value,
        younger: youngerCount.value,
        total,
        names: listNames(youngerExamples.value),
      }),
)

// ---- Filtering
// One filter is active at a time: a tag (category, country, era), a decade or a region.
const isDecade = (filter: string): filter is Decade =>
  (DECADES as readonly string[]).includes(filter)
const isRegion = (filter: string): filter is Region =>
  (REGION_KEYS as readonly string[]).includes(filter)

function applyFilter(filter: string): Item[] {
  if (isDecade(filter)) return filterByDecade(sortedItems, filter)
  if (isRegion(filter)) return filterByRegion(sortedItems, filter)
  return filterByTag(sortedItems, filter)
}

const filteredItems = computed(() => {
  let list = isGraveyard.value ? graveyardItems : applyFilter(activeFilter.value)
  if (onlyYounger.value && bornYear.value != null) list = list.filter(isYounger)
  return searchByKeyword(list, keyword.value)
})

// The graveyard replaces the filters, so no chip is active there, not even "All".
const isActive = (filter: string) => !isGraveyard.value && activeFilter.value === filter

function selectFilter(filter: string) {
  activeFilter.value = activeFilter.value === filter ? "All" : filter
  if (isGraveyard.value) navigate({ kind: "home" })
}

// Clicking the active country goes back to its whole region.
function selectCountry(country: string) {
  selectFilter(activeFilter.value === country ? (openRegion.value ?? "All") : country)
}

// Counts are over the full, constant dataset, so they never change — compute
// them once instead of re-running countByTag on every render inside v-for.
const endedCount = countEnded(allItems)
const counts: Record<string, number> = {}
for (const filter of [...TYPE_FILTERS, ...COUNTRIES, ...ERA_FILTERS]) {
  counts[filter] = countByTag(allItems, filter)
}
for (const filter of [...DECADES, ...REGION_KEYS]) {
  counts[filter] = applyFilter(filter).length
}

const byCount = (a: string, b: string) => (counts[b] ?? 0) - (counts[a] ?? 0)
const regionFilters = [...REGION_KEYS].sort(byCount)

// The countries of the selected region, or of the selected country's region.
const openRegion = computed(() =>
  REGION_KEYS.find(
    (r) =>
      r === activeFilter.value || (REGIONS[r] as readonly string[]).includes(activeFilter.value),
  ),
)
const countryFilters = computed(() =>
  openRegion.value ? [...REGIONS[openRegion.value]].sort(byCount) : [],
)

function countryName(item: Item): string {
  const country = countryOf(item)
  return country ? t(`filters.nationalities.${country}`) : ""
}

// The era row is hidden outside Japanese, so do not leave its filter on.
watch(locale, (next) => {
  if (next !== "ja" && (ERA_FILTERS as readonly string[]).includes(activeFilter.value)) {
    activeFilter.value = "All"
  }
})
</script>

<template>
  <main class="main-wrapper">
    <div class="search-container">
      <input
        v-model="keyword"
        type="search"
        :placeholder="$t('search.placeholder')"
        :aria-label="$t('search.placeholder')"
        class="search-input"
      >
    </div>

    <section class="born-box" :aria-label="$t('born.label')">
      <label class="born-label" for="born-year">{{ $t("born.label") }}</label>
      <input
        id="born-year"
        v-model="yearInput"
        type="text"
        inputmode="numeric"
        maxlength="4"
        pattern="[0-9]{4}"
        :placeholder="$t('born.placeholder')"
        :title="`${MIN_BORN_YEAR}–${MAX_BORN_YEAR}`"
        class="born-input"
        @input="onYearInput"
      >
      <template v-if="bornYear != null">
        <p class="born-result">
          <strong>{{ $t("born.result", { younger: youngerCount, total }) }}</strong>
          <span v-if="youngerExamples.length">
            · {{ $t("born.examples", { names: listNames(youngerExamples) }) }}
          </span>
        </p>
        <div class="share-row">
          <label class="only-younger">
            <input v-model="onlyYounger" type="checkbox">
            {{ $t("born.onlyYounger") }}
          </label>
          <a
            :href="xIntent(bornShareText, shareUrl(route))"
            target="_blank"
            rel="noopener"
            class="share-btn"
          >{{ $t("share.x") }}</a>
          <button type="button" class="share-btn" @click="copyLink(shareUrl(route), 'born')">
            {{ copied === "born" ? $t("share.copied") : $t("share.copy") }}
          </button>
        </div>
      </template>
    </section>

    <section class="filters-container" :aria-label="$t('filters.label.section')">
      <div class="filter-group">
        <h2 id="filter-label-category" class="filter-label">
          {{ $t("filters.label.category") }}
        </h2>
        <div class="filter-scroll" role="group" aria-labelledby="filter-label-category">
          <button
            v-for="filter in TYPE_FILTERS"
            :key="filter"
            type="button"
            :aria-pressed="isActive(filter)"
            :class="['filter-chip', { active: isActive(filter) }]"
            @click="selectFilter(filter)"
          >
            {{ $t(`filters.types.${filter}`) }}
            <span class="count">{{ counts[filter] }}</span>
          </button>
        </div>
      </div>

      <div class="filter-group">
        <h2 id="filter-label-nationality" class="filter-label">
          {{ $t("filters.label.nationality") }}
        </h2>
        <div class="filter-scroll" role="group" aria-labelledby="filter-label-nationality">
          <button
            v-for="filter in regionFilters"
            :key="filter"
            type="button"
            :aria-pressed="openRegion === filter"
            :class="['filter-chip', { active: openRegion === filter }]"
            @click="selectFilter(filter)"
          >
            {{ $t(`filters.regions.${filter}`) }}
            <span class="count">{{ counts[filter] }}</span>
          </button>
        </div>
        <div
          v-if="countryFilters.length > 1"
          :key="openRegion"
          class="filter-scroll"
          role="group"
          :aria-label="$t(`filters.regions.${openRegion}`)"
        >
          <button
            v-for="filter in countryFilters"
            :key="filter"
            type="button"
            :aria-pressed="isActive(filter)"
            :class="['filter-chip', 'chip-country', { active: isActive(filter) }]"
            @click="selectCountry(filter)"
          >
            {{ $t(`filters.nationalities.${filter}`) }}
            <span class="count">{{ counts[filter] }}</span>
          </button>
        </div>
      </div>

      <div class="filter-group">
        <h2 id="filter-label-decade" class="filter-label">
          {{ $t("filters.label.decade") }}
        </h2>
        <div class="filter-scroll" role="group" aria-labelledby="filter-label-decade">
          <button
            v-for="filter in DECADES"
            :key="filter"
            type="button"
            :aria-pressed="isActive(filter)"
            :class="['filter-chip', { active: isActive(filter) }]"
            @click="selectFilter(filter)"
          >
            {{ $t(`filters.decades.${filter}`) }}
            <span class="count">{{ counts[filter] }}</span>
          </button>
        </div>
      </div>

      <div v-if="locale === 'ja'" class="filter-group">
        <h2 id="filter-label-era" class="filter-label">
          {{ $t("filters.label.era") }}
        </h2>
        <div class="filter-scroll" role="group" aria-labelledby="filter-label-era">
          <button
            v-for="filter in ERA_FILTERS"
            :key="filter"
            type="button"
            :aria-pressed="isActive(filter)"
            :class="['filter-chip', { active: isActive(filter) }]"
            @click="selectFilter(filter)"
          >
            {{ $t(`filters.eras.${filter}`) }}
            <span class="count">{{ counts[filter] }}</span>
          </button>
        </div>
      </div>

      <div class="filter-group">
        <h2 id="filter-label-status" class="filter-label">
          {{ $t("filters.label.status") }}
        </h2>
        <div class="filter-scroll" role="group" aria-labelledby="filter-label-status">
          <button
            type="button"
            :aria-pressed="isGraveyard"
            :class="['filter-chip', 'chip-ended', { active: isGraveyard }]"
            @click="toggleGraveyard"
          >
            <span aria-hidden="true">🪦</span> {{ $t("filters.status.ended") }}
            <span class="count">{{ endedCount }}</span>
          </button>
        </div>
      </div>
    </section>

    <section v-if="isGraveyard" class="graveyard-banner">
      <h2 class="graveyard-title">
        <span aria-hidden="true">🪦</span> {{ $t("graveyard.title", { count: endedCount }) }}
      </h2>
      <p class="graveyard-subtitle">{{ $t("graveyard.subtitle") }}</p>
      <div class="share-row">
        <a
          :href="xIntent($t('graveyard.share', { count: endedCount }), shareUrl(route))"
          target="_blank"
          rel="noopener"
          class="share-btn"
        >{{ $t("share.x") }}</a>
        <button type="button" class="share-btn" @click="copyLink(shareUrl(route), 'graveyard')">
          {{ copied === "graveyard" ? $t("share.copied") : $t("share.copy") }}
        </button>
        <button type="button" class="share-btn" @click="toggleGraveyard">
          {{ $t("graveyard.back") }}
        </button>
      </div>
    </section>

    <section class="grid-container" aria-label="Timeline">
      <article
        v-for="item in filteredItems"
        :id="`card-${slugOf(item)}`"
        :key="item.name"
        :class="[
          'card',
          {
            'is-ended': item.ended,
            'is-younger': isYounger(item),
            'is-target': targetSlug === slugOf(item),
          },
        ]"
      >
        <span v-if="item.ended" class="ended-badge">
          <span aria-hidden="true">🪦</span> {{ $t("filters.badge.ended") }}
          <span class="ended-date">
            {{ item.ended }} · {{ $t("graveyard.lived", { n: lifespanYears(item) ?? 0 }) }}
          </span>
        </span>
        <span v-else-if="isYounger(item)" class="younger-badge">{{ $t("born.badge") }}</span>
        <header class="card-header">
          <span class="date">{{ item.date }}</span>
          <button
            type="button"
            class="card-link"
            :aria-label="$t('share.card')"
            :title="$t('share.card')"
            @click="cardLink(item)"
          >
            {{ copied === slugOf(item) ? "✓" : "🔗" }}
          </button>
          <img
            :src="`${publicPath}flag/${item.nationality}.png`"
            class="flag"
            :alt="countryName(item)"
            :title="countryName(item)"
            loading="lazy"
            decoding="async"
          >
        </header>
        <div class="card-body">
          <div class="logo-container">
            <img
              :src="`${publicPath}logos/${item.img}`"
              :alt="item.name"
              class="logo"
              loading="lazy"
              decoding="async"
            >
          </div>
          <h3 class="name">{{ item.name }}</h3>
          <p class="desc">
            {{ locale === "en" && item.description_en ? item.description_en : item.description }}
          </p>
          <details v-if="item.incidents" class="incidents">
            <summary>{{ $t("incidents", { count: item.incidents.length }) }}</summary>
            <div v-for="x in item.incidents" :key="x.date + x.name" class="incident">
              <h4 class="incident-name">
                <span class="incident-date">{{ x.date }}</span>
                {{ locale === "en" ? x.name_en : x.name }}
              </h4>
              <p class="incident-desc">{{ locale === "en" ? x.description_en : x.description }}</p>
            </div>
          </details>
          <div v-if="targetSlug === slugOf(item)" class="share-row card-share">
            <a
              :href="xIntent(cardShareText(item), shareUrl(route))"
              target="_blank"
              rel="noopener"
              class="share-btn"
            >{{ $t("share.x") }}</a>
          </div>
        </div>
      </article>
    </section>
  </main>
</template>

<style scoped>
.main-wrapper {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem 1.5rem;
}

.search-container {
  margin-bottom: 2rem;
  text-align: center;
}

.search-input {
  width: 100%;
  max-width: 600px;
  padding: 1rem 1.5rem;
  font-size: 1.2rem;
  font-family: var(--font-main);
  background-color: var(--bg-color);
  color: var(--text-color);
  border: var(--border-width) solid var(--text-color);
  border-radius: 999px;
  outline: none;
  transition: all 0.2s ease;
}

.search-input:focus-visible {
  box-shadow: 4px 4px 0px var(--text-color);
  transform: translate(-2px, -2px);
}

.filters-container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-label {
  font-size: 0.8rem;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.6;
  margin: 0;
}

.filter-scroll {
  display: flex;
  gap: 0.8rem;
  overflow-x: auto;
  padding-bottom: 0.5rem;
  scrollbar-width: thin;
}

.filter-scroll::-webkit-scrollbar {
  height: 4px;
}

.filter-scroll::-webkit-scrollbar-thumb {
  background-color: var(--text-color);
  border-radius: 4px;
}

.filter-chip {
  flex: 0 0 auto;
  background: transparent;
  color: var(--text-color);
  border: var(--border-width) solid var(--text-color);
  border-radius: var(--border-radius);
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.filter-chip.chip-country {
  padding: 0.3rem 0.8rem;
  font-size: 0.8rem;
}

.filter-chip:hover {
  background-color: var(--hover-bg);
}

.filter-chip.active {
  background-color: var(--text-color);
  color: var(--bg-color);
  box-shadow: 2px 2px 0px var(--text-color);
}

@media (forced-colors: active) {
  .filter-chip.active {
    forced-color-adjust: none;
    background-color: Highlight;
    color: HighlightText;
  }
}

.filter-chip .count {
  font-size: 0.8em;
  margin-left: 4px;
  opacity: 0.8;
}

.born-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.6rem 1rem;
  margin: -1rem auto 2.5rem;
  max-width: 800px;
  text-align: center;
}

.born-label {
  font-family: var(--font-heading);
  font-weight: bold;
}

.born-input {
  width: 7.5rem;
  padding: 0.5rem 0.9rem;
  font-size: 1.1rem;
  font-family: var(--font-heading);
  text-align: center;
  background: var(--bg-color);
  color: var(--text-color);
  border: var(--border-width) solid var(--text-color);
  border-radius: var(--border-radius);
  box-shadow: 3px 3px 0 var(--text-color);
}

.born-result {
  flex-basis: 100%;
  margin: 0.4rem 0 0;
  font-size: 1.15rem;
}

.share-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
}

.share-btn,
.share-btn:hover,
.share-btn:focus-visible {
  display: inline-block;
  padding: 0.35rem 0.9rem;
  font-size: 0.9rem;
  font-weight: bold;
  color: var(--bg-color);
  background: var(--text-color);
  border: var(--border-width) solid var(--text-color);
  border-radius: 999px;
  cursor: pointer;
}

.share-btn:hover {
  opacity: 0.85;
}

.only-younger {
  font-size: 0.9rem;
  cursor: pointer;
}

.graveyard-banner {
  margin: -1rem 0 2.5rem;
  padding: 1.2rem 1.5rem;
  text-align: center;
  background: var(--ended-bg);
  border: var(--border-width) dashed var(--ended-badge-border);
  border-radius: var(--border-radius);
}

.graveyard-title {
  margin: 0;
  font-size: 1.6rem;
}

.graveyard-subtitle {
  margin: 0.2rem 0 0.8rem;
  color: var(--muted-color);
}

.younger-badge {
  position: absolute;
  top: -0.7rem;
  right: -0.5rem;
  z-index: 1;
  padding: 0.2rem 0.6rem;
  font-size: 0.72rem;
  font-weight: bold;
  color: var(--bg-color);
  background: var(--text-color);
  border-radius: 999px;
  transform: rotate(4deg);
}

.card.is-younger {
  outline: 3px solid var(--text-color);
  outline-offset: 3px;
}

.card.is-target {
  animation: target-pulse 1.2s ease 2;
  outline: 4px solid #f5a623;
  outline-offset: 4px;
}

@keyframes target-pulse {
  50% {
    outline-offset: 10px;
  }
}

.card-link {
  margin-left: auto;
  margin-right: 0.6rem;
  padding: 0 0.3rem;
  font-size: 0.95rem;
  line-height: 1.4;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  opacity: 0.45;
}

.card:hover .card-link,
.card-link:focus-visible {
  opacity: 1;
  border-color: var(--flag-border);
}

.incidents {
  margin-top: 0.8rem;
  font-size: 0.85rem;
}

.incidents summary {
  padding: 0.4rem 0.8rem;
  font-weight: bold;
  border: var(--border-width) solid var(--text-color);
  border-radius: var(--border-radius);
  cursor: pointer;
}

.incidents summary:hover {
  background-color: var(--hover-bg);
}

.incident {
  padding: 0.8rem 0.2rem 0;
}

.incident-name {
  margin: 0 0 0.3rem;
  font-size: 0.9rem;
}

.incident-date {
  display: block;
  font-size: 0.8rem;
  opacity: 0.7;
}

.incident-desc {
  margin: 0;
  line-height: 1.5;
  color: var(--muted-color);
}

.card-share {
  margin-top: 0.8rem;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 2rem;
}

.card {
  position: relative;
  border: var(--border-width) solid var(--text-color);
  border-radius: var(--border-radius);
  padding: 1.5rem;
  background: var(--bg-color);
  box-shadow: var(--shadow-offset) var(--shadow-offset) 0px var(--text-color);
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
}

/* Discontinued services: gently faded, with a cute tombstone badge. */
.card.is-ended {
  background: var(--ended-bg);
  border-style: dashed;
}

.card.is-ended .logo {
  filter: grayscale(1);
  opacity: 0.5;
  transition: filter 0.2s ease, opacity 0.2s ease;
}

.card.is-ended:hover .logo {
  filter: grayscale(0);
  opacity: 1;
}

.card.is-ended .name {
  color: var(--muted-color);
}

.ended-badge {
  position: absolute;
  top: -0.7rem;
  right: -0.5rem;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.6rem;
  font-size: 0.72rem;
  font-weight: bold;
  letter-spacing: 0.02em;
  color: var(--ended-badge-text);
  background: var(--ended-badge-bg);
  border: 1.5px solid var(--ended-badge-border);
  border-radius: 999px;
  transform: rotate(4deg);
  box-shadow: 1px 1px 0 var(--ended-badge-shadow);
}

.ended-badge .ended-date {
  font-weight: normal;
  opacity: 0.75;
}

.filter-chip.chip-ended.active {
  background: var(--ended-badge-border);
  color: #fff;
  box-shadow: 2px 2px 0px var(--ended-badge-text);
}

.card:hover {
  transform: translate(2px, 2px);
  box-shadow: 2px 2px 0px var(--text-color);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  font-family: var(--font-heading);
  font-size: 0.9rem;
  font-weight: bold;
}

.flag {
  height: 1.2rem;
  width: auto;
  border: 1px solid var(--flag-border);
}

.logo-container {
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
  padding: 0.5rem;
  background-color: var(--logo-bg);
  border-radius: 6px;
}

.logo {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.name {
  font-size: 1.4rem;
  margin-bottom: 0.5rem;
  text-align: center;
}

.desc {
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--muted-color);
  flex-grow: 1;
}
</style>
