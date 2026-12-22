import { describe, expect, it } from "vitest";
import { mergeRows } from "./useMotionRows";

const row = (id: string, phase: "in" | "enter" | "leave" = "in") => ({ id, phase });
const shape = (rows: ReturnType<typeof mergeRows>) => rows.map(({ id, phase }) => `${id}:${phase}`).join(" ");

describe("mergeRows", () => {
  it("keeps a leaving row where it was, with the new one joining", () => {
    expect(shape(mergeRows([row("a"), row("b"), row("c")], ["a", "c", "d"]))).toBe("a:in b:leave c:in d:enter");
    expect(shape(mergeRows([row("a"), row("b")], ["b"]))).toBe("a:leave b:in");
  });
  it("keeps neighbours that leave together in order", () => {
    expect(shape(mergeRows([row("a"), row("b"), row("c")], ["c"]))).toBe("a:leave b:leave c:in");
  });
  it("unfolds a row that comes back while folding", () => {
    expect(shape(mergeRows([row("a", "leave"), row("b")], ["a", "b"]))).toBe("a:enter b:in");
  });
});
