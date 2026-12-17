import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "./redirects";

describe("safeRedirectPath", () => {
  it("falls back for missing values", () => {
    expect(safeRedirectPath(null)).toBe("/dashboard");
    expect(safeRedirectPath(undefined)).toBe("/dashboard");
    expect(safeRedirectPath("")).toBe("/dashboard");
  });

  it("uses a custom fallback when provided", () => {
    expect(safeRedirectPath(null, "/login")).toBe("/login");
    expect(safeRedirectPath("https://evil.example/phish", "/login")).toBe("/login");
  });

  it("allows same-site absolute paths", () => {
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("/workouts")).toBe("/workouts");
    expect(safeRedirectPath("/workouts/abc-123")).toBe("/workouts/abc-123");
    expect(safeRedirectPath("/calendar?week=2026-12-14")).toBe("/calendar?week=2026-12-14");
    expect(safeRedirectPath("/progress#weight")).toBe("/progress#weight");
  });

  it("blocks open-redirect attempts", () => {
    expect(safeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("http://evil.example/path")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("///evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("\\\\evil.example")).toBe("/dashboard");
  });

  it("blocks relative paths and non-path values", () => {
    expect(safeRedirectPath("dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("./dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("../dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
  });
});
