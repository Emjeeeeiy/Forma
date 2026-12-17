import { describe, expect, it } from "vitest";

import {
  computeSessionTotals,
  durationSecondsBetween,
  formatDurationSeconds,
  parseLocalDate,
  parseOptionalNumber,
} from "./stats";

describe("computeSessionTotals", () => {
  it("counts exercises, sets, completed sets, and volume", () => {
    const totals = computeSessionTotals([
      {
        sets: [
          { reps: 10, weightKg: 40, isCompleted: true },
          { reps: 8, weightKg: 40, isCompleted: true },
          { reps: null, weightKg: 40, isCompleted: false },
        ],
      },
      {
        sets: [{ reps: 12, weightKg: null, isCompleted: false }],
      },
    ]);

    expect(totals).toEqual({
      exerciseCount: 2,
      setCount: 4,
      completedSetCount: 2,
      totalVolumeKg: 720,
    });
  });

  it("returns zeros for an empty session", () => {
    expect(computeSessionTotals([])).toEqual({
      exerciseCount: 0,
      setCount: 0,
      completedSetCount: 0,
      totalVolumeKg: 0,
    });
  });

  it("rounds volume to two decimals", () => {
    const totals = computeSessionTotals([
      { sets: [{ reps: 3, weightKg: 33.333, isCompleted: true }] },
    ]);
    expect(totals.totalVolumeKg).toBe(100);
  });
});

describe("formatDurationSeconds", () => {
  it("formats seconds, minutes, and hours", () => {
    expect(formatDurationSeconds(45)).toBe("45s");
    expect(formatDurationSeconds(12 * 60)).toBe("12m");
    expect(formatDurationSeconds(60 * 60 + 5 * 60)).toBe("1h 05m");
    expect(formatDurationSeconds(2 * 60 * 60)).toBe("2h 00m");
  });

  it("returns an em dash for missing or invalid values", () => {
    expect(formatDurationSeconds(null)).toBe("—");
    expect(formatDurationSeconds(undefined)).toBe("—");
    expect(formatDurationSeconds(-5)).toBe("—");
  });
});

describe("durationSecondsBetween", () => {
  it("computes the difference between timestamps", () => {
    expect(durationSecondsBetween("2026-12-17T10:00:00Z", "2026-12-17T11:30:00Z")).toBe(5400);
  });

  it("returns null when a bound is missing, invalid, or reversed", () => {
    expect(durationSecondsBetween(null, "2026-12-17T11:00:00Z")).toBeNull();
    expect(durationSecondsBetween("2026-12-17T10:00:00Z", null)).toBeNull();
    expect(durationSecondsBetween("nope", "2026-12-17T11:00:00Z")).toBeNull();
    expect(durationSecondsBetween("2026-12-17T11:00:00Z", "2026-12-17T10:00:00Z")).toBeNull();
  });
});

describe("parseLocalDate", () => {
  it("parses YYYY-MM-DD as a local date without UTC shifting", () => {
    const date = parseLocalDate("2026-12-17");
    expect(date).not.toBeNull();
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(11);
    expect(date?.getDate()).toBe(17);
  });

  it("rejects malformed input", () => {
    expect(parseLocalDate("17/12/2026")).toBeNull();
    expect(parseLocalDate("")).toBeNull();
  });
});

describe("parseOptionalNumber", () => {
  it("parses numbers and truncates when integer is requested", () => {
    expect(parseOptionalNumber("10")).toBe(10);
    expect(parseOptionalNumber(" 7.9 ", { integer: true })).toBe(7);
    expect(parseOptionalNumber("2.5")).toBe(2.5);
  });

  it("returns null for empty or invalid input", () => {
    expect(parseOptionalNumber("")).toBeNull();
    expect(parseOptionalNumber("   ")).toBeNull();
    expect(parseOptionalNumber("abc")).toBeNull();
  });
});
