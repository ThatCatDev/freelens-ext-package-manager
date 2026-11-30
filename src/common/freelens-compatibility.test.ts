import { describe, expect, it } from "vitest";
import { isCompatibleWithFreelens } from "./freelens-compatibility";

describe("isCompatibleWithFreelens", () => {
  it.each([
    ["^2.0.0", "2.1.0", true],
    ["^2.0.0", "3.0.0", false],
    ["^1.6.0", "2.1.0", false],
    ["^1.6.0", "1.10.3", true],
    ["~2.1.0", "2.1.5", true],
    ["~2.1.0", "2.2.0", false],
    [">=1.6.0", "2.1.0", true],
    [">=1.6.0 <2.0.0", "2.1.0", false],
    [">= 2.0.0", "2.1.0", true],
    ["^1.6.0 || ^2.0.0", "2.1.0", true],
    ["2.x", "2.1.0", true],
    ["1.x", "2.1.0", false],
    ["*", "2.1.0", true],
    ["", "2.1.0", true],
    ["1.6.0 - 2.0.0", "2.1.0", false],
    ["1.6.0 - 2", "2.1.0", true],
    ["^0.2.0", "0.3.0", false],
    ["^2.0.0", "2.1.1-0", true],
  ])("%s admits %s: %s", (range, version, expected) => {
    expect(isCompatibleWithFreelens(range, version)).toBe(expected);
  });

  it("does not guess about a range it cannot read", () => {
    expect(isCompatibleWithFreelens("latest", "2.1.0")).toBeUndefined();
  });
});
