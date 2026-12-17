import { describe, expect, it } from "vitest";

import type { ScheduleOccurrence } from "@/lib/schedules/expand";
import {
  bucketVolumeByWeek,
  computeConsistency,
  computeWeekStreak,
  dateOnlyInTimezone,
  matchOccurrences,
  summarizeWeights,
  todayInTimezone,
  toWeightSeries,
} from "./stats";

const TODAY = "2026-12-17"; // Thursday; week starts Mon 2026-12-14

function occurrence(overrides: Partial<ScheduleOccurrence> = {}): ScheduleOccurrence {
  return {
    scheduleId: "sched-1",
    date: "2026-12-14",
    dayOfWeek: 1,
    title: null,
    isRestDay: false,
    scheduledTime: null,
    muscleGroupId: null,
    programDayId: null,
    workoutProgramId: null,
    ...overrides,
  };
}

describe("bucketVolumeByWeek", () => {
  it("buckets into the last N Monday-start weeks incl. zero weeks", () => {
    const points = bucketVolumeByWeek(
      [
        { date: "2026-12-14", volumeKg: 1000 },
        { date: "2026-12-16", volumeKg: 500.4 },
        { date: "2026-12-07", volumeKg: 2000 },
        { date: "2026-10-26", volumeKg: 9999 }, // outside 3-week window
      ],
      TODAY,
      3,
    );
    expect(points).toEqual([
      { weekStart: "2026-11-30", label: "Nov 30", volumeKg: 0, sessions: 0 },
      { weekStart: "2026-12-07", label: "Dec 7", volumeKg: 2000, sessions: 1 },
      { weekStart: "2026-12-14", label: "Dec 14", volumeKg: 1500, sessions: 2 },
    ]);
  });
});

describe("matchOccurrences", () => {
  it("matches a same-day session and prefers the schedule-linked one", () => {
    const matched = matchOccurrences(
      [occurrence({ scheduleId: "sched-1", date: "2026-12-14" })],
      [
        { id: "adhoc", scheduleId: null, date: "2026-12-14" },
        { id: "linked", scheduleId: "sched-1", date: "2026-12-14" },
      ],
    );
    expect(matched[0]).toMatchObject({ isCompleted: true, matchedSessionId: "linked" });
  });

  it("matches ad-hoc sessions, one-to-one only", () => {
    const matched = matchOccurrences(
      [
        occurrence({ scheduleId: "sched-1", date: "2026-12-14" }),
        occurrence({ scheduleId: "sched-2", date: "2026-12-14" }),
      ],
      [{ id: "only-one", scheduleId: null, date: "2026-12-14" }],
    );
    expect(matched.map((m) => m.isCompleted)).toEqual([true, false]);
  });

  it("never completes rest days and ignores other days", () => {
    const matched = matchOccurrences(
      [
        occurrence({ scheduleId: "rest", date: "2026-12-14", isRestDay: true }),
        occurrence({ scheduleId: "sched-1", date: "2026-12-15" }),
      ],
      [{ id: "s1", scheduleId: null, date: "2026-12-14" }],
    );
    expect(matched.map((m) => m.isCompleted)).toEqual([false, false]);
  });
});

describe("computeConsistency + computeWeekStreak", () => {
  const matched = matchOccurrences(
    [
      occurrence({ scheduleId: "a", date: "2026-12-01" }),
      occurrence({ scheduleId: "b", date: "2026-12-03" }),
      occurrence({ scheduleId: "c", date: "2026-12-08" }),
      occurrence({ scheduleId: "d", date: "2026-12-15" }),
      occurrence({ scheduleId: "rest", date: "2026-12-06", isRestDay: true }),
    ],
    [
      { id: "1", scheduleId: null, date: "2026-12-01" },
      { id: "2", scheduleId: null, date: "2026-12-08" },
    ],
  );

  it("counts scheduled (excl. rest) vs completed per week", () => {
    const points = computeConsistency(matched, TODAY, 3);
    expect(points).toEqual([
      { weekStart: "2026-11-30", label: "Nov 30", scheduled: 2, completed: 1 },
      { weekStart: "2026-12-07", label: "Dec 7", scheduled: 1, completed: 1 },
      { weekStart: "2026-12-14", label: "Dec 14", scheduled: 1, completed: 0 },
    ]);
  });

  it("streaks back through active weeks, tolerating the in-progress week", () => {
    const points = computeConsistency(matched, TODAY, 3);
    // Current week has 0 completions (grace), previous two weeks are active.
    expect(computeWeekStreak(points)).toBe(2);
  });

  it("breaks the streak at the first fully inactive past week", () => {
    const points = [
      { weekStart: "2026-11-30", label: "", scheduled: 1, completed: 1 },
      { weekStart: "2026-12-07", label: "", scheduled: 1, completed: 0 },
      { weekStart: "2026-12-14", label: "", scheduled: 1, completed: 1 },
    ];
    expect(computeWeekStreak(points)).toBe(1);
    expect(computeWeekStreak([])).toBe(0);
  });
});

describe("weight series", () => {
  it("filters nulls, sorts chronologically, and caps at the limit", () => {
    const series = toWeightSeries(
      [
        { measuredAt: "2026-12-10T08:00:00Z", weightKg: 81.2 },
        { measuredAt: "2026-12-01T08:00:00Z", weightKg: null },
        { measuredAt: "2026-12-03T08:00:00Z", weightKg: 82.0 },
      ],
      2,
    );
    expect(series.map((p) => p.weightKg)).toEqual([82, 81.2]);
    expect(summarizeWeights(series)).toEqual({ latestKg: 81.2, deltaKg: -0.8 });
  });

  it("summarizes empty and single-point series", () => {
    expect(summarizeWeights([])).toEqual({ latestKg: null, deltaKg: null });
    expect(summarizeWeights([{ date: "x", label: "", weightKg: 80 }])).toEqual({
      latestKg: 80,
      deltaKg: null,
    });
  });
});

describe("timezone date helpers", () => {
  const instant = new Date("2026-12-17T01:30:00Z");

  it("resolves 'today' per timezone", () => {
    expect(todayInTimezone("UTC", instant)).toBe("2026-12-17");
    expect(todayInTimezone("America/New_York", instant)).toBe("2026-12-16");
    expect(todayInTimezone("Asia/Tokyo", instant)).toBe("2026-12-17");
  });

  it("falls back to UTC for unknown zones", () => {
    expect(todayInTimezone("Not/AZone", instant)).toBe("2026-12-17");
  });

  it("converts timestamps to local dates", () => {
    expect(dateOnlyInTimezone("2026-12-17T01:30:00Z", "America/New_York")).toBe("2026-12-16");
    expect(dateOnlyInTimezone("2026-12-17T01:30:00Z", "UTC")).toBe("2026-12-17");
    expect(dateOnlyInTimezone("garbage", "UTC")).toBe("garbage");
  });
});
