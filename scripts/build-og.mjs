#!/usr/bin/env node
/**
 * Render the Open Graph preview images into public/og/:
 *   site.png, graveyard.png, born/<year>.png, c/<slug>.png
 *
 * Local only: needs `rsvg-convert` (librsvg) and `magick` (ImageMagick) on
 * PATH. The PNGs are committed, so CI and Pages never run this. Re-run it
 * after adding, renaming or re-dating cards; src/lib/share.test.ts fails
 * when an image is missing or public/og/manifest.json shows it was drawn
 * from different data.
 *
 *   node scripts/build-og.mjs            # everything
 *   node scripts/build-og.mjs c/google   # one image (path without .png)
 */
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, extname, join, resolve } from "node:path"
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

const ROOT = resolve(import.meta.dirname, "..")
const PUBLIC = join(ROOT, "public")
const OUT = join(PUBLIC, "og")
const items = JSON.parse(readFileSync(join(ROOT, "info.json"), "utf8"))
const byName = new Map(items.map((x) => [x.name, x]))
const total = items.length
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
      text(`IT企業・サービス・言語の誕生日 ${total}件`, 600, 280, 34, {
        anchor: "middle",
        weight: 400,
      }) +
      logoRow(picks, 350, 118, 22),
  )
}

function born(year) {
  const younger = youngerThan(items, year).length
  const examples = famousYounger(items, year, 4)
  return page(
    text(`Born in ${year}`, 600, 110, 60, { anchor: "middle" }) +
      text(`${younger} / ${total}`, 600, 250, 150, { anchor: "middle" }) +
      text(`are younger than you  ·  ${year}年生まれより年下`, 600, 312, 36, {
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
      text(`サービス終了 ${dead.length}件  ·  how long each one lived`, 250, 210, 34, {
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

const ERA_START = { 令和: 2018, 平成: 1988, 昭和: 1925, 大正: 1911, 明治: 1867 }
function wareki(item) {
  const era = item.type.find((t) => t in ERA_START)
  if (!era) return ""
  const n = Number(item.date.slice(0, 4)) - ERA_START[era]
  // A year before the era began (Nokia, 1865, is tagged 明治) has no wareki.
  if (n < 1) return ""
  return `${era}${n === 1 ? "元" : n}年生まれ`
}

function card(item) {
  const life = lifespanYears(item)
  const nameSize = fontFor(item.name, 560, 76)
  return page(
    frame(70, 110, 380, 380, "#fff", item.ended != null) +
      logo(item, 110, 150, 300, item.ended != null) +
      text(item.name, 510, 210, nameSize) +
      text(`Born ${item.date}`, 510, 290, 44, { weight: 400 }) +
      (item.ended
        ? text(`R.I.P. ${item.ended}`, 510, 350, 44, { weight: 400, fill: "#8a3b63" }) +
          text(`lived ${life} year${life === 1 ? "" : "s"}`, 510, 410, 36, {
            weight: 400,
            fill: "#8a3b63",
          })
        : text(wareki(item), 510, 350, 40, { weight: 400, opacity: 0.7 })) +
      text("The Birth of Websites", 510, 480, 30, { opacity: 0.8 }),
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
const tmp = mkdtempSync(join(tmpdir(), "og-"))
let n = 0
try {
  for (const [path, render] of jobs) {
    if (only.length && !only.includes(path)) continue
    const svg = join(tmp, "in.svg")
    const out = join(OUT, `${path}.png`)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(svg, render())
    execFileSync("rsvg-convert", ["-w", String(W), "-h", String(H), svg, "-o", out])
    execFileSync("magick", [out, "-strip", "-colors", "128", `PNG8:${out}`])
    n++
  }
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
