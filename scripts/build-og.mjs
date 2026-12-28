#!/usr/bin/env node
/**
 * Render the Open Graph preview images into public/og/:
 *   site.png, graveyard.png, born/<year>.png, c/<slug>.png
 *
 * Local only: needs `rsvg-convert` (librsvg) and `magick` (ImageMagick) on
 * PATH. The PNGs are committed, so CI and Pages never run this. Re-run it
 * after adding, renaming, re-dating or ending a card, or changing its country
 * or logo. src/lib/share.test.ts fails when an image is missing or
 * public/og/manifest.json shows it was drawn from different data; it cannot
 * see a logo file replaced under the same name.
 *
 *   node scripts/build-og.mjs            # everything
 *   node scripts/build-og.mjs c/google   # one image (path without .png)
 */
import { execFile } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { availableParallelism, tmpdir } from "node:os"
import { dirname, extname, join, resolve } from "node:path"
import { promisify } from "node:util"
import { messages } from "../src/i18n.ts"
import { countryOf } from "../src/lib/regions.ts"
import {
  famousYounger,
  graveyard,
  graveyardPicks,
  lifespanYears,
  MAX_BORN_YEAR,
  MIN_BORN_YEAR,
  ogFingerprints,
  slugify,
  youngerThan,
} from "../src/lib/share.ts"

const run = promisify(execFile)
const ROOT = resolve(import.meta.dirname, "..")
const PUBLIC = join(ROOT, "public")
const OUT = join(PUBLIC, "og")
const items = JSON.parse(readFileSync(join(ROOT, "info.json"), "utf8"))
const byName = new Map(items.map((x) => [x.name, x]))
const total = items.length
const countries = new Set(items.map((x) => x.nationality)).size - 1 // without "Multi-national"
const W = 1200
const H = 630
const FONT = "'Helvetica Neue', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', Arial, sans-serif"
const SITE = "kanywst.github.io/thebirthofwebsites"

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
  )

const MIME = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
}
const logoCache = new Map()
function logoHref(item) {
  if (!logoCache.has(item.img)) {
    const buf = readFileSync(join(PUBLIC, "logos", item.img))
    logoCache.set(
      item.img,
      `data:${MIME[extname(item.img).toLowerCase()]};base64,${buf.toString("base64")}`,
    )
  }
  return logoCache.get(item.img)
}

// Card frame in the site's style: thick border with a hard offset shadow.
const frame = (x, y, w, h, fill = "#fff", dashed = false) =>
  `<rect x="${x + 8}" y="${y + 8}" width="${w}" height="${h}" rx="14" fill="#000"/>` +
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${fill}" stroke="#000" stroke-width="5"${dashed ? ' stroke-dasharray="18 10"' : ""}/>`

const logo = (item, x, y, size, grey = false) =>
  `<image href="${logoHref(item)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"${grey ? ' filter="url(#grey)"' : ""}/>`

const text = (s, x, y, size, opts = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${opts.weight ?? 700}" fill="${opts.fill ?? "#000"}" text-anchor="${opts.anchor ?? "start"}"${opts.opacity ? ` opacity="${opts.opacity}"` : ""}>${esc(s)}</text>`

const fontFor = (s, max, base) => Math.min(base, Math.floor((max / Math.max(1, s.length)) * 1.8))

const page = (body, bg = "#fffdf5") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<defs><filter id="grey"><feColorMatrix type="saturate" values="0"/></filter></defs>` +
  `<rect width="${W}" height="${H}" fill="${bg}"/>${body}` +
  text(SITE, W - 56, H - 36, 22, { weight: 400, anchor: "end", opacity: 0.6 }) +
  `</svg>`

function logoRow(list, y, size, gap, grey = false) {
  const w = list.length * size + (list.length - 1) * gap
  let x = (W - w) / 2
  return list
    .map((item) => {
      const s =
        frame(x, y, size, size) + logo(item, x + size * 0.14, y + size * 0.14, size * 0.72, grey)
      x += size + gap
      return s
    })
    .join("")
}

function site() {
  const picks = [
    "Google",
    "YouTube",
    "iPhone",
    "Wikipedia",
    "PlayStation",
    "ChatGPT",
    "Linux",
    "Bitcoin",
  ].map((n) => byName.get(n))
  const first = items.reduce((a, b) => (a.date < b.date ? a : b))
  const last = items.reduce((a, b) => (a.date > b.date ? a : b))
  return page(
    text("The Birth of Websites", 600, 150, 84, { anchor: "middle" }) +
      text(
        `${total} IT birthdays, ${first.date.slice(0, 4)} → ${last.date.slice(0, 4)}`,
        600,
        225,
        40,
        { anchor: "middle", weight: 400 },
      ) +
      text(
        `Companies, services, languages and more, from ${countries} countries and regions`,
        600,
        280,
        34,
        {
          anchor: "middle",
          weight: 400,
        },
      ) +
      logoRow(picks, 350, 118, 22),
  )
}

function born(year) {
  const younger = youngerThan(items, year).length
  const examples = famousYounger(items, year, 4)
  return page(
    text(`Born in ${year}`, 600, 110, 60, { anchor: "middle" }) +
      text(`${younger} / ${total}`, 600, 250, 150, { anchor: "middle" }) +
      text(`IT services are younger than you`, 600, 312, 36, {
        anchor: "middle",
        weight: 400,
      }) +
      (examples.length
        ? logoRow(examples, 365, 130, 30) +
          examples
            .map((item, i) => {
              const w = examples.length * 130 + (examples.length - 1) * 30
              const x = (W - w) / 2 + i * 160 + 65
              return text(item.name, x, 545, fontFor(item.name, 150, 24), { anchor: "middle" })
            })
            .join("")
        : ""),
  )
}

function graveyardImg() {
  const dead = graveyard(items)
  const picks = graveyardPicks(items)
  return page(
    // tombstone
    `<path d="M70 220 v-80 a70 70 0 0 1 140 0 v80 z" fill="#ddd" stroke="#000" stroke-width="5"/>` +
      text("R.I.P.", 140, 175, 30, { anchor: "middle" }) +
      text(`${dead.length} services that died`, 250, 150, 64) +
      text(`and how long each one lived`, 250, 210, 34, {
        weight: 400,
      }) +
      logoRow(picks, 300, 130, 30, true) +
      picks
        .map((item, i) => {
          const w = picks.length * 130 + (picks.length - 1) * 30
          const x = (W - w) / 2 + i * 160 + 65
          const label = `${item.name} · ${lifespanYears(item)}y`
          return text(label, x, 490, fontFor(label, 150, 24), { anchor: "middle" })
        })
        .join(""),
    "#fbf7f9",
  )
}

const flagHref = (item) =>
  `data:image/png;base64,${readFileSync(join(PUBLIC, "flag", `${item.nationality}.png`)).toString("base64")}`

function country(item, y) {
  return (
    `<image href="${flagHref(item)}" x="510" y="${y - 32}" width="54" height="36" preserveAspectRatio="xMidYMid meet"/>` +
    text(messages.en.filters.nationalities[countryOf(item)], 580, y, 36, {
      weight: 400,
      opacity: 0.8,
    })
  )
}

function card(item) {
  const life = lifespanYears(item)
  const nameSize = fontFor(item.name, 560, 76)
  const died = { weight: 400, fill: "#8a3b63" }
  return page(
    frame(70, 110, 380, 380, "#fff", item.ended != null) +
      logo(item, 110, 150, 300, item.ended != null) +
      text(item.name, 510, 200, nameSize) +
      text(`Born ${item.date}`, 510, 270, 44, { weight: 400 }) +
      (item.ended
        ? text(`R.I.P. ${item.ended}`, 510, 328, 44, died) +
          text(`lived ${life} year${life === 1 ? "" : "s"}`, 510, 380, 36, died) +
          country(item, 434)
        : country(item, 335)) +
      text("The Birth of Websites", 510, 490, 30, { opacity: 0.8 }),
    item.ended ? "#fbf7f9" : "#fffdf5",
  )
}

const jobs = new Map([
  ["site", site],
  ["graveyard", graveyardImg],
])
for (let y = MIN_BORN_YEAR; y <= MAX_BORN_YEAR; y++) jobs.set(`born/${y}`, () => born(y))
for (const item of items) jobs.set(`c/${slugify(item.name)}`, () => card(item))

const only = process.argv.slice(2)
const unknown = only.filter((path) => !jobs.has(path))
if (unknown.length) {
  console.error(`build-og: no such image: ${unknown.join(", ")}`)
  process.exit(1)
}
const tmp = mkdtempSync(join(tmpdir(), "og-"))
const queue = [...jobs].filter(([path]) => !only.length || only.includes(path))
const n = queue.length
async function worker(id) {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [path, render] = job
    const svg = join(tmp, `${id}.svg`)
    const png = join(tmp, `${id}.png`)
    const out = join(OUT, `${path}.png`)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(svg, render())
    await run("rsvg-convert", ["-w", String(W), "-h", String(H), svg, "-o", png])
    await run("magick", [png, "-strip", "-colors", "128", `PNG8:${png}`])
    copyFileSync(png, out)
  }
}
try {
  const workers = Math.max(1, Math.min(6, availableParallelism() - 2))
  await Promise.all(Array.from({ length: workers }, (_, id) => worker(id)))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

// Record what each image was drawn from (see ogFingerprints in share.ts).
const manifestPath = join(OUT, "manifest.json")
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {}
const prints = ogFingerprints(items)
for (const path of jobs.keys()) {
  if (!only.length || only.includes(path)) manifest[path] = prints.get(path)
}
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`)
console.log(`✓ ${n} OG images in public/og`)
