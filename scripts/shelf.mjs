// Draws the last twelve months of contributions as a bookcase: one book for
// every active day, taller and brighter the busier the day. Writes
// assets/shelf.svg. Runs daily in GitHub Actions, so it needs nothing but Node.
// The lettering and the ornaments are outlines prepared by room.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(readFileSync(join(ROOT, "data", f), "utf8"));
const { days } = read("contributions.json");
const { fonts, ornaments } = read("outlines.json");

const P = 3, W = 282, INNER = 43, SHELF_H = 25, BOARD = 8, TOP = 21, LEFT = 5; // cells
const H = TOP + 2 * (SHELF_H + BOARD) + 3;
const SPINE = [null, "#8f5a3a", "#bd7440", "#e5964c", "#ffc878"], EDGE = [null, "#4e2f2b", "#6b3f2b", "#8c5430", "#ad7638"];
const TALL = [0, 11, 15, 19, 23];
const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

function type(font, str, x, y, size, fill, align = "start") {
  const f = fonts[font], k = size / 100;
  const width = [...str].reduce((n, ch) => n + f[ch].w * k, 0);
  let cx = align === "end" ? x - width : x, out = "";
  for (const ch of str) { if (f[ch].d) out += `<path transform="translate(${cx.toFixed(1)} ${y}) scale(${k})" d="${f[ch].d}"/>`; cx += f[ch].w * k; }
  return `<g fill="${fill}">${out}</g>`;
}

// The twelve calendar months that end with the current one, Bandung time.
const now = new Date(Date.now() + 7 * 3600e3);
const months = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
  const key = d.toISOString().slice(0, 7), books = days.filter((x) => x.date.startsWith(key));
  return { key, name: d.toLocaleString("en", { month: "short", timeZone: "UTC" }), long: d.toLocaleString("en", { month: "long", timeZone: "UTC" }), books, sum: books.reduce((n, b) => n + b.count, 0) };
});
const total = months.reduce((n, m) => n + m.sum, 0), active = months.reduce((n, m) => n + m.books.length, 0);
const best = months.reduce((a, b) => (b.sum > a.sum ? b : a));

let art = box(0, 0, W, H, "#462d42");
for (let x = 0; x < W; x += 9) art += box(x, 0, 1, H, "#33253b") + box(x + 1, 0, 1, H, "#582f43");
const caseW = 6 * INNER + 7 * 2;
art += box(LEFT - 1, TOP - 3, caseW + 2, H - TOP + 3, "#15152e") + box(LEFT, TOP - 2, caseW, 2, "#995257") + box(LEFT, TOP - 2, caseW, 1, "#f29261");

let words = "", index = 0, spare = 0;
months.forEach((m, i) => {
  const x = LEFT + 2 + (i % 6) * (INNER + 2), floor = TOP + SHELF_H + Math.floor(i / 6) * (SHELF_H + BOARD);
  art += box(x, floor - SHELF_H, INNER, SHELF_H, "#211a30") + box(x, floor - SHELF_H, INNER, 2, "#17122a");
  const n = m.books.length, w = n <= 14 ? 3 : n <= 21 ? 2 : 1;
  m.books.forEach((b, j) => {
    const h = TALL[b.level], bx = x + j * w, y = floor - h;
    let book = box(bx, y, w, h, EDGE[b.level]) + box(bx, y, Math.max(1, w - 1), h, SPINE[b.level]);
    // three kinds of binding, so neighbours do not melt together
    if (w > 1) for (const band of [[2, h - 3], [2, 3, h - 4], [Math.floor(h / 2)]][index % 3]) book += box(bx, y + band, w - 1, 1, EDGE[b.level]);
    art += `<g class="book" style="animation-delay:${(index++ * 0.06).toFixed(2)}s">${book}</g>`;
  });
  // months with room to spare get something from the desk
  const free = INNER - n * w, fits = ["goose", "camera", "plant", "mug"].filter((o) => ornaments[o].w + 4 <= free);
  if (free > 12 && fits.length) {
    const name = n === 0 ? ["plant", "goose", "camera"][spare++ % 3] : fits.filter((o) => o !== "goose")[(i + 1) % Math.max(1, fits.filter((o) => o !== "goose").length)];
    const o = name && ornaments[name];
    if (o) art += `<g transform="translate(${n === 0 ? x + Math.floor((INNER - o.w) / 2) : x + INNER - o.w - 2} ${floor - o.h})">${name === "goose" ? `<g class="goose">${o.d}</g>` : o.d}</g>`;
  }
  art += box(x - 2, floor, INNER + 4, BOARD, "#995257") + box(x - 2, floor, INNER + 4, 1, "#f29261") + box(x - 2, floor + BOARD - 1, INNER + 4, 1, "#67353a");
  words += type("bold", m.name, x * P + 6, floor * P + 17, 13.5, "#ffe9c9") + type("mono", String(m.sum), (x + INNER) * P - 6, floor * P + 17, 13.5, "#ffe9c9", "end");
});
for (let i = 0; i <= 6; i++) art += box(LEFT + i * (INNER + 2), TOP, 2, H - TOP - 3, "#7b4049") + box(LEFT + i * (INNER + 2), TOP, 1, H - TOP - 3, "#b7615c");

words += type("serif", `${total} contributions in twelve months`, 17, 39, 28, "#ffe9c9");
words += type("mono", "one book = one active day", W * P - 17, 25, 13, "#ffb960", "end") + type("mono", "taller = busier", W * P - 17, 43, 13, "#ffb960", "end");

const title = `${total} GitHub contributions in the last twelve months over ${active} active days, drawn as a bookcase with one book per active day. ${months.map((m) => `${m.long} ${m.sum}`).join(", ")}. Busiest month: ${best.long}.`;
const css = `.book{animation:lift 9s steps(1) infinite}@keyframes lift{0%{transform:translateY(-1px)}1.2%{transform:translateY(-2px)}2.6%{transform:translateY(-1px)}3.6%,100%{transform:none}}
.goose{animation:goose 2.4s steps(1) infinite}@keyframes goose{50%{transform:translateY(1px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
writeFileSync(join(ROOT, "assets", "shelf.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * P} ${H * P}" width="${W * P}" height="${H * P}" role="img"><title>${title}</title><style>${css}</style><defs><clipPath id="r"><rect width="${W * P}" height="${H * P}" rx="12"/></clipPath></defs><g clip-path="url(#r)"><g transform="scale(${P})" shape-rendering="crispEdges">${art}</g>${words}</g></svg>\n`);
console.log(title);
