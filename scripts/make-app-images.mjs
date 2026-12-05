/**
 * Draws the images the installed app uses: home screen icons, the favicon, shortcut icons, the
 * notification badge and,
 * with --screenshots, the pictures shown in the install sheet.
 *
 *   node scripts/make-app-images.mjs                 icons and favicon
 *   node scripts/make-app-images.mjs --screenshots   also screenshots (needs the demo on port 3100)
 *
 * The mark and glyphs are copied from components/Brand.tsx and components/os/apps.tsx.
 */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const canvas = "#f5f2eb";
const ink = "#222322";

const petals = [
  ["M17 15V6l4-6 4 6v10Z", "#3AAC6B"],
  ["m27 16 10-4 3 9-13 5Z", "#FEBC4A"],
  ["m26 28 8 8-1 6-12-9Z", "#C44681"],
  ["m15 28-9 12-6-6 12-11Z", "#FE8126"],
  ["m12 20-12-5 3-7 13 7Z", "#1D9EFE"],
];
const mark = `<svg viewBox="0 0 40 42" width="100%" height="100%">${petals.map(([d, fill]) => `<path d="${d}" fill="${fill}"/>`).join("")}<circle cx="20" cy="23" r="6" fill="#FF5543"/></svg>`;
const glyphs = {
  courses: `<path d="M12 6c-2.6-1.7-5.3-1.8-8-.8v12.6c2.7-1 5.4-.9 8 .8 2.6-1.7 5.3-1.8 8-.8V5.2c-2.7-1-5.4-.9-8 .8Z"/><path d="M12 6v12.6"/>`,
  grades: `<path d="M5 19V11M10 19V6M15 19v-5M20 19V8"/>`,
  degree: `<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z"/><path d="M6.5 11v5c3.6 2.6 7.4 2.6 11 0v-5M21.5 9v6"/>`,
  professors: `<path d="m12 3.8 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z"/>`,
};
const glyph = (paths) => `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

/** A square picture: `art` centered at `scale` of the side, on a background shaped by `shape`. */
function tile({ size, art, scale, shape }) {
  const radius = shape === "rounded" ? `${size * 0.225}px` : shape === "circle" ? "50%" : "0";
  const fill = shape === "none" ? "transparent" : canvas;
  return `<div id="tile" style="width:${size}px;height:${size}px;display:grid;place-items:center;background:${fill};border-radius:${radius}">
    <div style="width:${size * scale}px;height:${size * scale}px">${art}</div></div>`;
}

async function render(page, options) {
  await page.setContent(`<html><body style="margin:0;background:transparent">${tile(options)}</body></html>`);
  return page.locator("#tile").screenshot({ omitBackground: true });
}

/** An .ico that holds PNGs, which every current browser reads. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry); header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8); header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const out = (path) => new URL(path, root);
await mkdir(out("public/icons/"), { recursive: true });

// Home screen: "any" keeps its own rounded corners; "maskable" fills the square and keeps the mark
// inside the middle 80% circle that launchers may cut to.
for (const size of [192, 512]) {
  await writeFile(out(`public/icons/icon-${size}.png`), await render(page, { size, art: mark, scale: 0.6, shape: "rounded" }));
  await writeFile(out(`public/icons/maskable-${size}.png`), await render(page, { size, art: mark, scale: 0.5, shape: "square" }));
}
// iOS rounds the corners itself and shows black where a picture is see-through.
await writeFile(out("app/apple-icon.png"), await render(page, { size: 180, art: mark, scale: 0.62, shape: "square" }));
for (const [id, paths] of Object.entries(glyphs)) {
  await writeFile(out(`public/icons/shortcut-${id}.png`), await render(page, { size: 96, art: glyph(paths), scale: 0.5, shape: "circle" }));
}
// Android shows a notification's badge in the status bar as a white shape on its own.
const silhouette = mark.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#ffffff"');
await writeFile(out("public/icons/badge-96.png"), await render(page, { size: 96, art: silhouette, scale: 0.8, shape: "none" }));
const favicon = [];
for (const size of [16, 32, 48]) favicon.push({ size, png: await render(page, { size, art: mark, scale: 1, shape: "none" }) });
await writeFile(out("app/favicon.ico"), ico(favicon));

if (process.argv.includes("--screenshots")) {
  await mkdir(out("public/screenshots/"), { recursive: true });
  const shots = [
    { name: "desktop", viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    { name: "phone", viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ];
  for (const { name, ...options } of shots) {
    const context = await browser.newContext({ ...options, colorScheme: "light" });
    await context.addInitScript(() => {
      sessionStorage.setItem("4pointo.booted", "1");
      sessionStorage.setItem("4pointo.locked", "1");
      localStorage.setItem("4pointo.wallpaper", JSON.stringify("day"));
      localStorage.setItem("4pointo.visits", "0"); // a first visit: no install offer in the picture
    });
    const shot = await context.newPage();
    await shot.goto("http://127.0.0.1:3100/");
    await shot.getByRole("heading", { level: 1 }).waitFor();
    // Leave out the dev-only Next.js badge, and let the cards finish coming in.
    await shot.addStyleTag({ content: "nextjs-portal { display: none !important; } *, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important; }" });
    await shot.waitForTimeout(1200);
    await shot.screenshot({ path: fileURLToPath(out(`public/screenshots/${name}.jpg`)), type: "jpeg", quality: 82 });
    await context.close();
  }
}

await browser.close();
console.log("App images written.");
