import { describe, expect, it } from "vitest";
import { isTourState, tourKey, tourSteps, widgetShown } from "./tour";

describe("the first-minute tour", () => {
  it("is remembered per account, so two accounts on one browser each get their own", () => {
    expect(tourKey("a1")).toBe("4pointo.tour.a1");
    expect(tourKey("a1")).not.toBe(tourKey("b2"));
    expect(isTourState("eligible")).toBe(true);
    expect(isTourState("done")).toBe(true);
    expect(isTourState("yes")).toBe(false);
  });

  it("has a welcome and six stops, and drops the Focus stop when the timer is hidden", () => {
    expect(tourSteps(true)).toEqual(["welcome", "classes", "grades", "professor", "personal", "focus", "customize"]);
    expect(tourSteps(false)).toEqual(["welcome", "classes", "grades", "professor", "personal", "customize"]);
  });

  it("reads whether a widget shows from the saved layout, or the starter one", () => {
    expect(widgetShown(null, "overview", "next")).toBe(true);
    expect(widgetShown(null, "overview", "professor")).toBe(false);
    expect(widgetShown(null, "personal", "focus")).toBe(true);
    expect(widgetShown(JSON.stringify([{ id: "focus", column: 2, size: "medium", visible: false }]), "personal", "focus")).toBe(false);
    expect(widgetShown("not json", "academic", "professor")).toBe(true);
  });
});
