import { describe, expect, it } from "vitest";

import { cn, formatNumber } from "./utils";

describe("cn", () => {
  it("merges conditional classes", () => {
    expect(cn("base", false && "hidden", undefined, "active")).toBe("base active");
  });

  it("resolves conflicting Tailwind utilities in favour of the last one", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("bg-forma", "bg-surface")).toBe("bg-surface");
  });
});

describe("formatNumber", () => {
  it("formats integers without decimals", () => {
    expect(formatNumber(1200)).toBe("1,200");
  });

  it("trims unnecessary trailing zeros", () => {
    expect(formatNumber(82.5)).toBe("82.5");
    expect(formatNumber(82)).toBe("82");
  });
});
