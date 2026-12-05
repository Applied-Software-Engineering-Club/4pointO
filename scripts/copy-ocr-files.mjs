/**
 * Puts the files that read grade screenshots into public/ocr/, so 4pointO serves them itself
 * and a student's browser never fetches them from another site. Runs after every npm install.
 */
import { copyFile, mkdir, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const from = (path) => new URL(`node_modules/${path}`, root);
const to = new URL("public/ocr/", root);

await mkdir(to, { recursive: true });
const core = (await readdir(from("tesseract.js-core/"))).filter((name) => name.endsWith(".wasm.js"));
const files = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ...core.map((name) => [`tesseract.js-core/${name}`, name]),
  // The smaller, faster English model; screenshots of Canvas are clean, printed text.
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
];
for (const [source, name] of files) await copyFile(from(source), new URL(name, to));
console.log(`Copied ${files.length} text recognition files to public/ocr/.`);
