import { describe, expect, it } from "vitest";
import { starterLayout, type WorkspaceView } from "./widgets";

const shown = (view: WorkspaceView) => starterLayout(view).filter((item) => item.visible).map((item) => item.id);

describe("starter layouts", () => {
  it("give each view its own job", () => {
    expect(shown("overview")).toEqual(["next", "priorities", "assignments", "calendar"]);
    expect(shown("academic")).toEqual(["gpa", "finals", "courses", "degree", "professor"]);
    expect(shown("personal")).toEqual(["notes", "focus"]);
  });

  it("don't repeat a widget", () => {
    const all = (["overview", "academic", "personal"] as const).flatMap(shown);
    expect(new Set(all).size).toBe(all.length);
  });
});
