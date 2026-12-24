// Draws the profile art: the banner (dusk + night), three app windows, the
// contact buttons, the string-light divider and the chart of tools. Writes into
// assets/, plus data/outlines.json with the letters and ornaments shelf.mjs uses.
//
// The room is the same one that hangs in the portfolio. Its drawing code and
// fonts are read from outside this repo, so this runs locally only:
//   ART_FROM=<portfolio>/components/bandung/art.js \
//   TOOLS_FROM=<any folder with opentype.js, sharp and the @fontsource fonts>/ \
//   node scripts/room.mjs
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
mkdirSync(OUT, { recursive: true });
const need = createRequire(process.env.TOOLS_FROM);
const source = readFileSync(process.env.ART_FROM, "utf8").replace(/^import .*$/m, "const sheet = null;");
const { createArt } = await import("data:text/javascript," + encodeURIComponent(source));

// ---------- type, as outlines so it looks the same everywhere ----------
const opentype = need("opentype.js");
const font = (name) => {
  const b = readFileSync(need.resolve(`@fontsource/${name}.woff`));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const SERIF = font("newsreader/files/newsreader-latin-500-normal");
const MONO = font("ibm-plex-mono/files/ibm-plex-mono-latin-500-normal");
const BOLD = font("ibm-plex-mono/files/ibm-plex-mono-latin-600-normal");
const type = (f, str, x, y, size, fill, attr = "") => `<path fill="${fill}"${attr} d="${f.getPath(str, x, y, size).toPathData(1)}"/>`;

// ---------- a canvas that remembers pixels instead of showing them ----------
class Grid {
  constructor(w, h, ox = 0, oy = 0) {
    Object.assign(this, { w, h, ox, oy, px: new Array(w * h).fill(null), fillStyle: "#000", globalAlpha: 1, swap: null });
  }
  getContext() { return this; }
  get width() { return this.w; }
  get height() { return this.h; }
  clearRect() {} save() {} restore() {}
  fillRect(x, y, w, h) {
    const src = this.swap?.[this.fillStyle] ?? this.fillStyle;
    const n = parseInt(src.slice(1, 7), 16), a = (src.length === 9 ? parseInt(src.slice(7), 16) / 255 : 1) * this.globalAlpha;
    for (let j = y + this.oy; j < y + this.oy + h; j++)
      for (let i = x + this.ox; i < x + this.ox + w; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const k = j * this.w + i, old = this.px[k];
        if (a >= 1 || old === null) { if (a > 0.4 || old !== null) this.px[k] = n; continue; }
        const mix = (s) => Math.round(((n >> s) & 255) * a + ((old >> s) & 255) * (1 - a)) << s;
        this.px[k] = mix(16) | mix(8) | mix(0);
      }
  }
  // One path per colour; runs that repeat on the next row become one taller block.
  paths() {
    const by = new Map(), done = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const k = y * this.w + x, c = this.px[k];
        if (c === null || done[k]) continue;
        let w = 1, h = 1;
        while (x + w < this.w && this.px[k + w] === c && !done[k + w]) w++;
        grow: while (y + h < this.h) {
          for (let i = 0; i < w; i++) if (this.px[k + h * this.w + i] !== c || done[k + h * this.w + i]) break grow;
          h++;
        }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) done[k + j * this.w + i] = 1;
        if (!by.has(c)) by.set(c, []);
        by.get(c).push(`M${x} ${y}h${w}v${h}h-${w}z`);
      }
    return [...by].map(([c, d]) => `<path fill="#${c.toString(16).padStart(6, "0")}" d="${d.join("")}"/>`).join("");
  }
}
const box = (x, y, w, h, fill, attr = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${attr ? " " + attr : ""}/>`;
const still = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";
const wrap = (w, h, title, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${title}</title><style>${css}${still}</style>${body}</svg>\n`;
const save = (name, svg) => { writeFileSync(join(OUT, name), svg); console.log(name, Math.round(svg.length / 1024) + " KB"); };

const C = { deep: "#15152e", wall: "#302440", screen: "#272645", bar: "#56537a", cream: "#ffe9c9", amber: "#ffb960", teal: "#62bca8", coral: "#ff9887", lilac: "#aa7fc5", blue: "#767eb4", plum: "#64334b", rose: "#db675a" };

// ---------- banner ----------
const P = 3, W = 282, H = 112, OX = W - 176, OY = -3; // cells; the room keeps its own coordinates
const NIGHT = {
  "#79bad7": "#0e1735", "#92d1e2": "#121e42", "#a7dbe5": "#182650", "#c0e6df": "#1f305e", "#eae9ba": "#293c6d", "#ffd480": "#35497c",
  "#ffefc7": "#34467a", "#ddfaf1": "#1d2d59", "#fff0a8": "#b9bcc0", "#fffce7": "#f4efdb",
  "#96b89a": "#2a4260", "#658d82": "#1f334f", "#455a71": "#17273f",
};
const LINES = ["answers that show their source", "reef checks inside a browser", "evidence before the verdict"];

function banner(mode) {
  const night = mode === "night", art = createArt(), g = new Grid(W, H, OX, OY);
  if (night) g.swap = NIGHT;
  art.room(g);
  g.swap = null;
  const { rect, oval, pt } = art;

  // the same wall, desk and string of lights, carried on to the left
  const L = -OX;
  rect(L, 0, OX, 9, C.wall);
  rect(L, 8, OX, 88, "#462d42");
  for (let x = -9; x >= L - 9; x -= 9) {
    rect(x, 9, 1, 86, "#33253b"); rect(x + 1, 10, 1, 83, "#582f43");
    rect(x + 5, 43 + (Math.abs(x) % 11), 1, 12, "#502b40");
  }
  rect(L, 96, OX, 34, C.deep); rect(L, 96, OX, 15, "#a44c4f"); rect(L, 97, OX, 3, "#ee8060"); rect(L, 110, OX, 2, C.amber);
  for (let i = 0; i < 27; i++) rect(L + ((i * 37) % OX), 98 + ((i * 7) % 12), 1 + ((i * 5) % 12), 1, [C.plum, "#ffb368", C.rose][i % 3]);
  const wire = (x) => 6 + Math.round((x < 40 ? 8 : 14) * Math.abs(Math.sin((x - 40) * 0.026)));
  const bulbs = [];
  for (let x = L; x < 176; x++) {
    if (x < 1) pt(x, wire(x), C.deep);
    if (((x % 12) + 12) % 12 !== 1) continue;
    bulbs.push([x, wire(x)]);
    if (x < 5) { rect(x, wire(x), 1, 4, C.deep); oval(x, wire(x) + 5, 4, 4, "#ffae5138"); oval(x, wire(x) + 5, 2, 2, "#ffae51"); rect(x - 1, wire(x) + 4, 2, 3, "#ffef9a"); }
  }
  // a pile of comics on the free end of the desk
  [["#304960", 34, 0], ["#b45f44", 30, 2], ["#694662", 32, 1]].forEach(([col, w, dx], i) => {
    const y = 92 - i * 4;
    rect(L + 8 + dx, y, w, 5, C.deep); rect(L + 9 + dx, y + 1, w - 2, 3, col); rect(L + 9 + dx, y + 1, w - 2, 1, "#ffad6d"); rect(L + 14 + dx, y + 2, 3, 2, C.cream);
  });

  const at = (x, y, w, h, fill, attr) => box(x + OX, y + OY, w, h, fill, attr); // room coordinates
  const goose = new Grid(27, 23);
  createArt().goose(goose);

  let live = "";
  // lamps breathe, one after another
  bulbs.forEach(([x, y], i) => { live += at(x - 1, y + 4, 2, 3, "#fff8d8", `class="lamp" style="animation-delay:${-((i * 0.7) % 4).toFixed(1)}s"`); });
  // steam above the mug
  for (let k = 0; k < 6; k++) live += at(130 + (k % 2), 91 - k * 2, 2, 2, "#ffdda2", `class="steam" opacity="${(0.75 - k * 0.1).toFixed(2)}" style="animation-delay:${-(k * 0.35).toFixed(2)}s"`);
  // three lines being written on the monitor
  [["#f7c675", 16], ["#62bca8", 20], ["#ff9887", 13]].forEach(([col, w], j) => { live += at(94, 76 + j * 4, 25, 1, "#272645") + at(94, 76 + j * 4, w, 1, col, `class="code c${j}"`); });
  live += at(94, 88, 2, 1, C.cream, 'class="caret"');
  // blink, drawn by the portfolio's own code so it follows the face
  const lid = new Grid(W, H, OX, OY);
  art.context = lid;
  art.drawStudentEye(true);
  live += `<g class="blink">${lid.paths()}</g>`;
  if (night) for (const [x, y, d] of [[56, 22, 0], [71, 30, 1], [84, 20, 2], [108, 24, 1], [143, 26, 0], [148, 40, 2], [64, 41, 2], [104, 45, 0]]) live += at(x, y, 1, 1, "#fff6d8", `class="star" style="animation-delay:-${d}s"`);
  // the goose keeps him company and now and then has an opinion
  live += `<g transform="translate(${148 + OX} ${79 + OY})"><g class="goose">${goose.paths()}</g></g>`;

  // type
  const fit = (f, s, width) => Math.min(60, (width / f.getAdvanceWidth(s, 100)) * 100);
  const size = fit(SERIF, "Aranaya Saputra", 292), adv = MONO.getAdvanceWidth("0", 14);
  let words = type(SERIF, "Bambang", 22, 116, size, C.cream) + type(SERIF, "Aranaya Saputra", 22, 116 + size * 0.98, size, C.cream);
  words += type(BOLD, "AI Engineer · Web Developer", 24, 198, 16.5, C.amber);
  words += type(BOLD, ">", 24, 230, 14, C.teal);
  LINES.forEach((line, i) => {
    words += `<g class="say s${i}" style="--d:${i * 5 - 15}s">` + [...line].map((ch, n) => (ch === " " ? "" : type(MONO, ch, 24 + adv * (n + 2), 230, 14, C.cream, ` class="k k${n}"`))).join("") + `<g class="to t${i}"><g class="caret">${box((24 + adv * (line.length + 2)).toFixed(1), 218, 8, 15, C.cream)}</g></g></g>`;
  });
  const honk = `<g class="honk">${box(702, 196, 58, 26, C.deep)}${box(705, 193, 52, 32, C.deep)}${box(705, 196, 52, 26, "#fffdf6")}${box(738, 225, 6, 6, C.deep)}${type(BOLD, "honk!", 709, 213, 14, C.wall)}</g>`;

  const long = Math.max(...LINES.map((l) => l.length)), pc = (s) => +((s / 15) * 100).toFixed(2) + "%";
  const css = `
.lamp{animation:lamp 4s ease-in-out infinite}@keyframes lamp{0%,100%{opacity:.15}50%{opacity:1}}
.steam{animation:steam 2.1s steps(3) infinite alternate}@keyframes steam{from{transform:translateX(-1px)}to{transform:translateX(2px)}}
.star{animation:star 3s ease-in-out infinite}@keyframes star{50%{opacity:.2}}
.code{transform-box:fill-box;transform-origin:0 0;animation:c0 6s infinite}.c1{animation-name:c1}.c2{animation-name:c2}
@keyframes c0{0%{transform:scaleX(0);animation-timing-function:steps(8)}20%,95%{transform:none}100%{transform:scaleX(0)}}
@keyframes c1{0%,22%{transform:scaleX(0);animation-timing-function:steps(10)}46%,95%{transform:none}100%{transform:scaleX(0)}}
@keyframes c2{0%,48%{transform:scaleX(0);animation-timing-function:steps(7)}66%,95%{transform:none}100%{transform:scaleX(0)}}
.caret{animation:caret 1s steps(1) infinite}@keyframes caret{50%{opacity:0}}
.blink{opacity:0;animation:blink 5.3s steps(1) infinite}@keyframes blink{0%,96%{opacity:0}97%{opacity:1}100%{opacity:0}}
.goose{animation:goose 2.4s steps(1) infinite}@keyframes goose{50%{transform:translateY(1px)}}
.honk{opacity:0;animation:honk 13s steps(1) infinite}@keyframes honk{0%{opacity:0}30%{opacity:1}41%{opacity:0}}
.s1,.s2{opacity:0}.say{animation:say 15s steps(1) infinite;animation-delay:var(--d)}@keyframes say{0%{opacity:1}${pc(4.8)}{opacity:0}100%{opacity:0}}
.k{animation:15s steps(1) infinite;animation-delay:var(--d)}${Array.from({ length: long }, (_, n) => `.k${n}{animation-name:k${n}}@keyframes k${n}{0%{opacity:0}${pc(0.25 + n * 0.05)}{opacity:1}100%{opacity:1}}`).join("")}
.to{animation:15s infinite;animation-delay:var(--d)}${LINES.map((l, i) => `.t${i}{animation-name:t${i}}@keyframes t${i}{0%,${pc(0.2)}{transform:translateX(${(-adv * l.length).toFixed(1)}px);animation-timing-function:steps(${l.length})}${pc(0.2 + l.length * 0.05)},100%{transform:none}}`).join("")}
`;
  save(`room-${mode}.svg`, wrap(W * P, H * P, "Pixel art of Bambang Aranaya Saputra, AI Engineer and Web Developer, coding at his desk above the hills of Bandung with a guitar, a camera and a goose for company.", css,
    `<defs><clipPath id="r"><rect width="${W * P}" height="${H * P}" rx="12"/></clipPath></defs><g clip-path="url(#r)"><g transform="scale(${P})" shape-rendering="crispEdges">${g.paths()}${live}</g>${words}<g shape-rendering="crispEdges">${honk}</g></g>`));
}

// ---------- app windows for the project cards ----------
const CW = 84, CH = 52;
function windowed(name, title, label, css, draw) {
  const p = [];
  const r = (x, y, w, h, fill, cls) => p.push(box(x, y, w, h, fill, cls ? `class="${cls}"` : ""));
  r(0, 0, CW, CH, C.deep); r(1, 1, CW - 2, 8, C.bar); r(1, 9, CW - 2, CH - 10, C.screen);
  r(4, 4, 2, 2, C.rose); r(8, 4, 2, 2, C.amber); r(12, 4, 2, 2, "#78ce98");
  draw(r);
  const base = `.a{animation:7s steps(1) infinite}${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `.a${n}{animation-name:a${n}}@keyframes a${n}{0%{opacity:0}${(n * 7).toFixed(0)}%{opacity:1}97%{opacity:0}100%{opacity:0}}`).join("")}`;
  save(`app-${name}.svg`, wrap(CW * P, CH * P, label, base + css, `<defs><clipPath id="r"><rect width="${CW * P}" height="${CH * P}" rx="8"/></clipPath></defs><g clip-path="url(#r)"><g transform="scale(${P})" shape-rendering="crispEdges">${p.join("")}</g>${type(BOLD, title, 52, 20, 12, C.cream)}</g>`));
}

windowed("rag", "rag-lamaran", "A question, an answer, and the page it came from", "", (r) => {
  // the pages it searches
  for (const [x, y, on] of [[12, 14, 0], [8, 17, 0], [4, 20, 1]]) {
    r(x, y, 24, 27, C.deep); r(x + 1, y + 1, 22, 25, on ? C.cream : "#a893a0");
    if (on) { r(x + 3, y + 13, 18, 4, C.amber, "a a3"); for (const [dy, w] of [[4, 12], [7, 16], [10, 14], [14, 15], [18, 16], [21, 9]]) r(x + 4, y + dy, w, 1, "#7a5f6e"); }
  }
  r(42, 13, 38, 8, C.bar, "a a1"); r(45, 16, 27, 2, C.cream, "a a1"); // question
  for (const [i, w] of [[0, 34], [1, 29], [2, 32]]) r(42, 25 + i * 4, w, 2, C.teal, `a a${4 + i}`); // answer
  r(42, 39, 24, 7, C.amber, "a a7"); r(44, 41, 3, 3, C.plum, "a a7"); r(49, 42, 14, 1, C.plum, "a a7"); // its source
  for (let x = 29; x < 41; x += 3) r(x, 42, 2, 1, C.amber, "a a7");
});

windowed("reef", "reefscan-id", "A reef photo with every sampled point judged", "", (r) => {
  const x = 4, y = 12, w = 54, h = 36;
  ["#58c1dc", "#43aecf", "#3398bf", "#2b84ab"].forEach((c, i) => r(x, y + i * 9, w, 9, c));
  for (const [lx, ly, lw] of [[8, 15, 9], [30, 14, 12], [44, 19, 8]]) r(lx, ly, lw, 1, "#a7e6f0");
  r(x, y + h - 4, w, 4, "#e6cf9a"); r(x, y + h - 4, w, 1, "#f7e6bb");
  const branch = (bx, col, dark, s) => { r(bx + 5, 44 - s, 3, s, col); r(bx, 46 - s, 3, s - 8, col); r(bx + 10, 45 - s, 3, s - 7, col); r(bx, 36, 13, 3, col); r(bx + 7, 44 - s, 1, s, dark); r(bx + 2, 46 - s, 1, s - 8, dark); r(bx + 12, 45 - s, 1, s - 7, dark); };
  branch(7, "#f0668a", "#c9466c", 21); branch(25, "#fdf6ea", "#d5cfc6", 18);
  r(43, 34, 12, 10, "#f08a4b"); r(45, 32, 8, 2, "#f08a4b"); for (const [a, b] of [[45, 36], [50, 35], [47, 40], [52, 39]]) r(a, b, 2, 2, "#c8632a");
  r(34, 19, 6, 3, C.amber, "fish"); r(40, 18, 2, 2, C.amber, "fish"); r(40, 21, 2, 2, C.amber, "fish"); r(35, 20, 1, 1, C.deep, "fish");
  const ok = "#7dffa8", bad = "#ff4d3a";
  [[9, 27, ok], [17, 32, ok], [13, 38, ok], [28, 30, bad], [36, 35, bad], [31, 40, bad], [47, 33, ok], [52, 41, ok]].forEach(([a, b, c], i) => { r(a - 1, b - 1, 5, 5, C.deep, `a a${1 + (i % 6)}`); r(a, b, 3, 3, c, `a a${1 + (i % 6)}`); });
  [[ok, 17], [bad, 10], ["#a893a0", 5]].forEach(([c, n], i) => { r(62, 16 + i * 11, 3, 3, c); r(62, 21 + i * 11, 18, 3, "#3b3960"); r(62, 21 + i * 11, n, 3, c, `a a${6 + (i > 1 ? 1 : i)}`); });
});

windowed("think", "thinkpath", "The rhythm of a student writing, and the thinking level it reached", "", (r) => {
  // writing over time: small steady steps, a pause, then one big jump
  r(4, 12, 76, 16, "#302e54");
  [3, 5, 4, 6, 7, 5, 8, 6, 0, 0, 5, 7, 6, 14, 4, 6, 7, 5, 6].forEach((v, i) => { if (v) r(5 + i * 4, 28 - v, 3, v, v > 12 ? C.coral : C.lilac, `a a${1 + Math.floor(i / 5)}`); });
  r(4, 28, 76, 1, C.blue);
  // six levels, with the one this answer reached
  for (let i = 0; i < 6; i++) {
    const h = 3 + i * 2.5, on = i === 3;
    r(5 + i * 9, 48 - Math.round(h), 8, Math.round(h), "#3b3960");
    if (i <= 3) r(5 + i * 9, 48 - Math.round(h), 8, Math.round(h), on ? C.amber : C.teal, `a a${4 + i}`);
  }
  r(62, 33, 18, 15, C.cream, "a a8"); for (const [dy, w] of [[3, 12], [6, 14], [9, 8]]) r(64, 33 + dy, w, 1, "#7a5f6e", "a a8"); // the lecturer's note
});

// ---------- contact buttons ----------
const GLYPH = {
  home: ["...#...", "..###..", ".#####.", "#######", ".##.##.", ".##.##.", ".#####."],
  case: ["..###..", "..#.#..", "#######", "#######", "#.....#", "#######", "#######"],
  envelope: ["#######", "##...##", "#.#.#.#", "#..#..#", "#.....#", "#.....#", "#######"],
};
for (const [file, label, glyph] of [["portfolio", "Portfolio", "home"], ["linkedin", "LinkedIn", "case"], ["email", "Email", "envelope"]]) {
  const w = Math.round(BOLD.getAdvanceWidth(label, 16) + 62), h = 42;
  const mark = GLYPH[glyph].flatMap((row, y) => [...row].map((ch, x) => (ch === "#" ? box(16 + x * 2, 13 + y * 2, 2, 2, C.amber) : ""))).join("");
  save(`btn-${file}.svg`, wrap(w, h, label, "", `<rect y="3" width="${w}" height="${h - 3}" rx="8" fill="${C.rose}"/><rect width="${w}" height="${h - 3}" rx="8" fill="${C.wall}"/><rect x="1" y="1" width="${w - 2}" height="${h - 5}" rx="7" fill="none" stroke="#7a4a63" stroke-width="2"/><g shape-rendering="crispEdges">${mark}</g>${type(BOLD, label, 42, 25.5, 16, C.cream)}`));
}

// ---------- the same string of lights, as a divider ----------
{
  const w = 282, h = 15, g = new Grid(w, h), art = createArt();
  art.selectCanvas(g);
  let lamps = "";
  for (let x = 0; x < w; x++) {
    const y = 1 + Math.round(5 * Math.abs(Math.sin((x * Math.PI) / 94)));
    art.pt(x, y, "#8a6275");
    if (x % 12 === 6) { art.rect(x, y, 1, 3, "#8a6275"); art.oval(x, y + 5, 2, 2, "#ffae51"); lamps += box(x - 1, y + 4, 2, 3, "#fff3b8", `class="lamp" style="animation-delay:${-((x * 0.13) % 4).toFixed(1)}s"`); }
  }
  save("lights.svg", wrap(w * P, h * P, "A string of lights", ".lamp{animation:lamp 4s ease-in-out infinite}@keyframes lamp{0%,100%{opacity:.15}50%{opacity:1}}", `<g transform="scale(${P})" shape-rendering="crispEdges">${g.paths()}${lamps}</g>`));
}

for (const mode of ["dusk", "night"]) banner(mode);

// ---------- which tools ended up in which projects ----------
{
  const DATA = join(OUT, "..", "data"), read = (f) => JSON.parse(readFileSync(join(DATA, f), "utf8"));
  const projects = read("projects.json"), icons = read("tech-icons.json"), sharp = need("sharp");
  const SIDES = [
    ["Data and models", [["Python", "python"], ["pandas", "pandas"], ["LLMs", "llm"], ["scikit-learn", "sklearn"], ["PyTorch", "pytorch"], ["Transformers", "huggingface"]]],
    ["Web and backend", [["React", "react"], ["Tailwind CSS", "tailwindcss"], ["Next.js", "nextjs"], ["TypeScript", "typescript"], ["FastAPI", "fastapi"], ["Laravel", "laravel"]]],
  ];
  // checked for colour blindness against the panel colour
  const KIND = [["Models and research", "#a873cf"], ["Model inside an app", "#d9822b"], ["Apps and websites", "#2a9d8a"]];
  const kind = (p) => (p.model ? (p.app ? 1 : 0) : 2), count = (k) => projects.filter((p) => kind(p) === k).length;
  const lum = (hex) => [1, 3, 5].reduce((n, i, j) => n + [0.2126, 0.7152, 0.0722][j] * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2, 0);

  // a logo on its own 24 by 24 grid, in the same pixels as the rest
  async function tile(id, x, y) {
    const { d, c, cutout } = icons[id], ink = lum(c) > 0.45 ? "#1b1b1b" : "#ffffff";
    const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="${d}"/></svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const g = new Grid(30, 30);
    g.fillStyle = lum(c) < 0.03 ? "#6d6a92" : c; g.fillRect(1, 0, 28, 30); g.fillRect(0, 1, 30, 28);
    g.fillStyle = c; g.fillRect(1, 1, 28, 28); g.fillStyle = ink;
    for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) {
      const a = data[(j * 24 + i) * 4 + 3];
      if (cutout ? i > 1 && j > 1 && i < 22 && j < 22 && a <= 145 : a > 110) g.fillRect(3 + i, 3 + j, 1, 1);
    }
    return `<g transform="translate(${x} ${y})">${g.paths()}</g>`;
  }

  const H = 116, FIRST = 135, STEP = 34;
  let art = box(0, 0, W, H, C.deep) + box(1, 1, W - 2, 8, C.bar) + box(1, 9, W - 2, H - 10, C.screen) + box(4, 4, 2, 2, C.rose) + box(8, 4, 2, 2, C.amber) + box(12, 4, 2, 2, "#78ce98");
  let words = type(BOLD, "what-i-build-with", 52, 20, 12, C.cream), tiles = "", n = 0;
  words += type(SERIF, `${projects.length} projects, ${count(1)} of them with a model inside an app`, 23, 63, 28, C.cream);
  let lx = 24;
  KIND.forEach(([name, col], k) => { art += box(lx / 3, 27, 4, 4, col); const s = `${name} ${count(k)}`; words += type(MONO, s, lx + 19, 92, 13.5, C.cream); lx += 19 + MONO.getAdvanceWidth(s, 13.5) + 23; lx = Math.ceil(lx / 3) * 3; });
  [["solo and team projects", 48], ["one block = one project", 66]].forEach(([s, y]) => { words += type(MONO, s, W * P - 17 - MONO.getAdvanceWidth(s, 13), y, 13, C.amber); });
  const told = [];
  for (const [side, [head, tools]] of SIDES.entries()) {
    const x = 24 + side * 423;
    words += type(BOLD, head, x, 124, 13.5, C.amber);
    for (const [row, [name, id]] of tools.entries()) {
      const y = FIRST + row * STEP, used = projects.filter((p) => p.tools.includes(name)).sort((a, b) => kind(a) - kind(b));
      if (!used.length) throw new Error("no project uses " + name);
      tiles += await tile(id, x, y);
      words += type(MONO, name, x + 40, y + 20, 15, C.cream);
      const bx = x / 3 + 53;
      used.forEach((p, i) => { art += `<rect class="b" x="${bx + i * 9}" y="${(y + 6) / 3}" width="8" height="6" fill="${KIND[kind(p)][1]}" style="animation-delay:${(n++ * 0.07).toFixed(2)}s"/>`; });
      words += type(BOLD, String(used.length), (bx + used.length * 9) * 3 + 6, y + 20, 15, C.cream);
      told.push(`${name} ${used.length}`);
    }
  }
  const title = `${projects.length} projects, solo and in teams: ${KIND.map(([name], k) => `${count(k)} ${name}`).join(", ")}. Projects that use each tool: ${told.join(", ")}.`;
  save("tools.svg", wrap(W * P, H * P, title, ".b{animation:b 9s steps(1) infinite}@keyframes b{0%{transform:translateY(-1px)}2%,100%{transform:none}}",
    `<defs><clipPath id="r"><rect width="${W * P}" height="${H * P}" rx="12"/></clipPath></defs><g clip-path="url(#r)"><g transform="scale(${P})" shape-rendering="crispEdges">${art}</g><g shape-rendering="crispEdges">${tiles}</g>${words}</g>`));
  console.log(title);

  // letters and ornaments for the bookcase, so the daily job needs no packages
  const letters = (f, chars) => Object.fromEntries([...new Set(chars)].map((ch) => [ch, { w: +f.getAdvanceWidth(ch, 100).toFixed(1), d: ch === " " ? "" : f.getPath(ch, 0, 0, 100).toPathData(1) }]));
  const drawn = (rows, colours) => { const g = new Grid(Math.max(...rows.map((r) => r.length)), rows.length); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = colours[ch]; g.fillRect(x, y, 1, 1); } })); return { w: g.w, h: g.h, d: g.paths() }; };
  const goose = new Grid(27, 23);
  createArt().goose(goose);
  const ink = { k: C.deep, a: "#9d8590", b: "#e8d6c4", c: "#6d5f8c", d: "#58a8a8", e: "#c8f0e6", f: "#ffb960", g: "#4c8b5a", h: "#86b75c", p: "#c96a4c", q: "#e99064" };
  const ornaments = {
    goose: { w: 27, h: 23, d: goose.paths() },
    camera: drawn(["...kkkkk.......", "..kbbbbbk..kk..", "kkkkkkkkkkkkkkk", "kbbbbbbbbbbbffk", "kccckkkkkcccffk", "kcckdddddkcccck", "kckddeedddkccck", "kckddeedddkccck", "kckdddddddkccck", "kcckdddddkcccck", "kaaakkkkkaaaaak", "kkkkkkkkkkkkkkk"], ink),
    plant: drawn(["....g...h....", ".gg.gh.hh.gg.", ".ghhgh.hggh..", "..ghhghhgh...", "g..ghhhhg..gg", "ghhgghhgghhhg", ".gghhhhhhhgg.", "...gghhhgg...", ".....gh......", "..kkkkkkkkk..", "..kqqqppppk..", "..kkkkkkkkk..", "...kqpppppk..", "...kqppppk...", "...kqppppk...", "...kkkkkkk..."], ink),
    mug: drawn(["bbbbbbb...", "bffffba...", "bbbbbbabb.", "bbbbbba.ab", "bbbbbba.ab", "bbbbbbabb.", "bbbbbba...", ".aaaaa...."], ink),
  };
  writeFileSync(join(DATA, "outlines.json"), JSON.stringify({ fonts: { serif: letters(SERIF, "0123456789 contributions in twelve months"), bold: letters(BOLD, "JanFebMarAprMayJunJulAugSepOctNovDec"), mono: letters(MONO, "0123456789 one book = one active day taller = busier") }, ornaments }) + "\n");
}
