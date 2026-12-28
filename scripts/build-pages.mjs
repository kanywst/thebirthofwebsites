#!/usr/bin/env node
/**
 * Post-build step (runs in `pnpm build`): write one static HTML file per
 * shareable route so link previews work. Crawlers do not run JavaScript, so
 * each route needs its own <title>, description and Open Graph tags in the
 * HTML itself. Every file is dist/index.html with those tags swapped; the
 * SPA reads location.pathname and shows the right view.
 *
 *   dist/born/<year>/index.html   dist/graveyard/index.html
 *   dist/c/<slug>/index.html      dist/404.html   dist/sitemap.xml
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import {
  famousYounger,
  graveyard,
  MAX_BORN_YEAR,
  MIN_BORN_YEAR,
  pageTitle,
  routePath,
  slugify,
} from "../src/lib/share.ts"

const ROOT = resolve(import.meta.dirname, "..")
const DIST = join(ROOT, "dist")
const ORIGIN = "https://kanywst.github.io/thebirthofwebsites/"
const items = JSON.parse(readFileSync(join(ROOT, "info.json"), "utf8"))
const template = readFileSync(join(DIST, "index.html"), "utf8")
const total = items.length

const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`)
const list = (names) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

function render({ path, title, description, image }) {
  const url = ORIGIN + path
  // Keeps the opening part of the tag. A replacer function, because a replacement
  // string would expand the "$1" in text such as "$1.65 billion".
  const set = (html, re, value) => {
    if (!re.test(html)) throw new Error(`build-pages: ${re} not found in dist/index.html`)
    return html.replace(re, (_, open) => open + value)
  }
  let html = template
  html = set(html, /(<title>)[^<]*/, attr(title))
  html = set(html, /(<meta name="description" content=")[^"]*/, attr(description))
  html = set(html, /(<meta property="og:title" content=")[^"]*/, attr(title))
  html = set(html, /(<meta property="og:description" content=")[^"]*/, attr(description))
  html = set(html, /(<meta property="og:url" content=")[^"]*/, url)
  html = set(html, /(<meta property="og:image" content=")[^"]*/, `${ORIGIN}og/${image}`)
  html = set(html, /(<link rel="canonical" href=")[^"]*/, url)
  const out = join(DIST, path, "index.html")
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, html)
  return url
}

const urls = [ORIGIN]

for (let year = MIN_BORN_YEAR; year <= MAX_BORN_YEAR; year++) {
  const names = famousYounger(items, year, 3).map((x) => x.name)
  const route = { kind: "born", year }
  urls.push(
    render({
      path: routePath(route),
      title: pageTitle(route, items),
      description: names.length
        ? `${list(names)} were all born after ${year}. See which of ${total} companies, services and languages are younger than you.`
        : `See which of ${total} companies, services and languages are younger than you.`,
      image: `born/${year}.png`,
    }),
  )
}

const dead = graveyard(items)
urls.push(
  render({
    path: routePath({ kind: "graveyard" }),
    title: pageTitle({ kind: "graveyard" }, items),
    description: `From ${dead.at(-1).name} to ${dead[0].name}: ${dead.length} discontinued services with their birth and shutdown dates.`,
    image: "graveyard.png",
  }),
)

for (const item of items) {
  const slug = slugify(item.name)
  const route = { kind: "card", slug }
  const born = `Born ${item.date}${item.ended ? `, died ${item.ended}` : ""}`
  urls.push(
    render({
      path: routePath(route),
      title: pageTitle(route, items),
      description: clip(`${born}. ${item.description_en}`, 200),
      image: `c/${slug}.png`,
    }),
  )
}

// Unknown paths: GitHub Pages serves 404.html, and the SPA falls back to home.
writeFileSync(join(DIST, "404.html"), template)

writeFileSync(
  join(DIST, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
)

console.log(`✓ ${urls.length - 1} route pages, 404.html and sitemap.xml`)
