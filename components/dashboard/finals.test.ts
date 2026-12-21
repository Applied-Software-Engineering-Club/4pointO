import { describe, expect, it } from "vitest";
import { asNeed, needLabel, needLine, neededOnFinal } from "./finals";
import { cardCopy, finalHref, readFinal, type FinalResult } from "./finalShare";

const query = (href: string) => new URLSearchParams(href.split("?")[1]);

describe("what's needed on the final", () => {
  it("rounds up to a whole percent", () => {
    expect(asNeed(71.2)).toBe(72);
    expect(asNeed(0.4)).toBe(1);
    expect(asNeed(100)).toBe(100);
  });

  it("isn't pushed up a percent by floating point", () => {
    expect(neededOnFinal(90, 30, 90)).toBeGreaterThan(90); // 90.00000000000003
    expect(asNeed(neededOnFinal(90, 30, 90))).toBe(90);
  });

  it("knows when the letter is safe, or out of reach", () => {
    expect(asNeed(0)).toBe("safe");
    expect(asNeed(-12)).toBe("safe");
    expect(asNeed(100.2)).toBe("out");
    expect(asNeed(Infinity)).toBe("out");
  });

  it("says it in words", () => {
    expect([needLabel(72), needLabel("safe"), needLabel("out")]).toEqual(["72%", "0%", "100%+"]);
    expect(needLine(72, "A-")).toBe("needed on the final for an A-");
    expect(needLine("safe", "B")).toBe("You keep a B even with a 0");
    expect(needLine("out", "A")).toBe("An A isn’t reachable on the final alone");
  });
});

describe("a shared result", () => {
  const result: FinalResult = { need: 72, letter: "A", code: "CS 146" };

  it("carries the number and the letter, and the class only when it's given", () => {
    expect(finalHref(result)).toBe("/final?need=72&for=A&class=CS+146");
    expect(finalHref({ ...result, code: "" })).toBe("/final?need=72&for=A");
    expect(finalHref({ ...result, code: "My secret class" })).toBe("/final?need=72&for=A");
  });

  it("reads back the same", () => {
    const results: FinalResult[] = [result, { need: "safe", letter: "B+", code: "" }, { need: "out", letter: "A-", code: "MATH 129A" }];
    for (const item of results) expect(readFinal(query(finalHref(item)))).toEqual(item);
  });

  it("drops anything that isn't a real result", () => {
    for (const bad of ["need=0&for=A", "need=101&for=A", "need=7.5&for=A", "need=-3&for=A", "need=lots&for=A", "need=72", "need=72&for=Z", "need=72&for=Apple", "for=A", ""]) {
      expect(readFinal(new URLSearchParams(bad))).toBeNull();
    }
    expect(readFinal(new URLSearchParams("need=72&for=A&class=rude+words+here"))).toEqual({ need: 72, letter: "A", code: "" });
    expect(readFinal({ need: ["72", "9"], for: "A", class: "cs146" })).toEqual(result);
  });

  it("reads right on the card, in the chat and to a friend", () => {
    expect(cardCopy(result)).toEqual({ big: "72%", mine: "for an A in CS 146", theirs: "for an A in CS 146", message: "I need 72% on my final for an A in CS 146." });
    expect(cardCopy({ need: "safe", letter: "B", code: "" })).toEqual({ big: "0%", mine: "I keep a B even with a 0", theirs: "They keep a B even with a 0", message: "I keep a B even with a 0 on the final." });
    expect(cardCopy({ need: "out", letter: "A", code: "" })).toEqual({ big: "100%+", mine: "An A isn’t happening on the final alone", theirs: "An A isn’t happening on the final alone", message: "An A isn’t happening on my final alone." });
  });
});
