import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../../app/manifest";

const app = manifest();
/** Width and height from a PNG's header, or a JPEG's first frame. */
function size(src: string) {
  const file = readFileSync(new URL(`../../public${src}`, import.meta.url));
  if (src.endsWith(".png")) return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
  for (let at = 2; at < file.length;) {
    const marker = file[at + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return `${file.readUInt16BE(at + 7)}x${file.readUInt16BE(at + 5)}`;
    at += 2 + file.readUInt16BE(at + 2);
  }
  throw new Error(`No size in ${src}`);
}

describe("app manifest", () => {
  it("opens full screen at the desktop", () => {
    expect(app).toMatchObject({ name: "4pointO", short_name: "4pointO", start_url: "/", scope: "/", display: "standalone" });
  });

  it("has home screen icons in both shapes, each the size it says", () => {
    expect(app.icons?.map((icon) => `${icon.purpose} ${icon.sizes}`)).toEqual(["any 192x192", "any 512x512", "maskable 192x192", "maskable 512x512"]);
    for (const icon of app.icons ?? []) expect(size(icon.src), icon.src).toBe(icon.sizes);
  });

  it("has a wide and a narrow screenshot for the install sheet", () => {
    expect(app.screenshots?.map((shot) => shot.form_factor)).toEqual(["wide", "narrow"]);
    for (const shot of app.screenshots ?? []) expect(size(shot.src), shot.src).toBe(shot.sizes);
  });

  it("has shortcuts to the main apps, each with its icon", () => {
    expect(app.shortcuts?.map((shortcut) => shortcut.url)).toEqual(["/syllabus-tracker", "/gpa-calc", "/course-planner", "/rate-my-professor"]);
    for (const icon of app.shortcuts?.flatMap((shortcut) => shortcut.icons ?? []) ?? []) expect(size(icon.src), icon.src).toBe(icon.sizes);
  });
});
