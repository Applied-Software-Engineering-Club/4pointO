import { describe, expect, it } from "vitest";
import { accountFirstName } from "./accountName";

describe("accountFirstName", () => {
  it("uses the name on the account first", () => {
    expect(accountFirstName({ first_name: "Richard" }, "someone.else@sjsu.edu")).toBe("Richard");
    expect(accountFirstName({ full_name: "Maya Chen" }, undefined)).toBe("Maya");
    expect(accountFirstName({ name: "  Ana  Lopez " }, undefined)).toBe("Ana");
  });

  it("skips blank names", () => {
    expect(accountFirstName({ full_name: "   " }, "richard.pham@sjsu.edu")).toBe("Richard");
  });

  it("reads first.last SJSU addresses", () => {
    expect(accountFirstName({}, "richard.pham@sjsu.edu")).toBe("Richard");
    expect(accountFirstName(undefined, "MARY-JANE.SMITH@SJSU.EDU")).toBe("Mary-Jane");
    expect(accountFirstName(undefined, "ana_lopez@sjsu.edu")).toBe("Ana");
  });

  it("gives no name when the address doesn't show one", () => {
    expect(accountFirstName({}, "jsmith42@sjsu.edu")).toBeNull();
    expect(accountFirstName({}, "jsmith@sjsu.edu")).toBeNull();
    expect(accountFirstName({}, "j.smith@sjsu.edu")).toBeNull();
    expect(accountFirstName({}, "richard.pham@gmail.com")).toBeNull();
    expect(accountFirstName({}, undefined)).toBeNull();
  });
});
