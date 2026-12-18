import { describe, expect, it } from "vitest";

import {
  addDaysDateOnly,
  expandSchedules,
  isoDayOfWeek,
  startOfWeekDateOnly,
  startOfWeekSundayDateOnly,
  type ScheduleRule,
} from "./expand";

function rule(overrides: Partial<ScheduleRule> = {}): ScheduleRule {
  return {
    id: "schedule-1",
    recurrenceType: "weekly",
    dayOfWeek: 1,
    scheduledDate: null,
    effectiveFrom: null,
    recurrenceEndDate: null,
    title: null,
    isRestDay: false,
    scheduledTime: null,
    muscleGroupId: null,
    programDayId: null,
    workoutProgramId: null,
    ...overrides,
  };
}

describe("date-only helpers", () => {
  it("computes ISO weekdays (Mon=1 … Sun=7)", () => {
    expect(isoDayOfWeek("2026-12-14")).toBe(1); // Monday
    expect(isoDayOfWeek("2026-12-17")).toBe(4); // Thursday
    expect(isoDayOfWeek("2026-12-20")).toBe(7); // Sunday
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysDateOnly("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysDateOnly("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysDateOnly("2024-03-01", -1)).toBe("2024-02-29"); // leap year
  });

  it("finds the Monday of a week", () => {
    expect(startOfWeekDateOnly("2026-12-17")).toBe("2026-12-14"); // Thu -> Mon
    expect(startOfWeekDateOnly("2026-12-20")).toBe("2026-12-14"); // Sun -> Mon
    expect(startOfWeekDateOnly("2026-12-14")).toBe("2026-12-14"); // Mon stays
  });

  it("finds the Sunday of a week (calendar display weeks run Sun–Sat)", () => {
    expect(startOfWeekSundayDateOnly("2026-12-17")).toBe("2026-12-13"); // Thu -> Sun
    expect(startOfWeekSundayDateOnly("2026-12-20")).toBe("2026-12-20"); // Sun stays
    expect(startOfWeekSundayDateOnly("2026-12-19")).toBe("2026-12-13"); // Sat -> Sun
  });
});

describe("expandSchedules", () => {
  it("expands a weekly rule to matching weekdays in range", () => {
    const occurrences = expandSchedules([rule({ dayOfWeek: 1 })], "2026-12-14", "2026-12-28");
    expect(occurrences.map((o) => o.date)).toEqual(["2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(occurrences[0]).toMatchObject({ scheduleId: "schedule-1", dayOfWeek: 1 });
  });

  it("respects effective_from and recurrence_end_date bounds", () => {
    const occurrences = expandSchedules(
      [
        rule({
          dayOfWeek: 3,
          effectiveFrom: "2026-12-16",
          recurrenceEndDate: "2026-12-30",
        }),
      ],
      "2026-12-01",
      "2027-01-31",
    );
    expect(occurrences.map((o) => o.date)).toEqual(["2026-12-16", "2026-12-23", "2026-12-30"]);
  });

  it("includes one-off entries only inside the range", () => {
    const occurrences = expandSchedules(
      [rule({ recurrenceType: "once", dayOfWeek: null, scheduledDate: "2026-12-25" })],
      "2026-12-14",
      "2026-12-28",
    );
    expect(occurrences.map((o) => o.date)).toEqual(["2026-12-25"]);
    expect(occurrences[0]?.dayOfWeek).toBe(5); // Friday
  });

  it("excludes one-offs outside bounds and malformed rules", () => {
    const occurrences = expandSchedules(
      [
        rule({ id: "a", recurrenceType: "once", dayOfWeek: null, scheduledDate: "2026-12-01" }),
        rule({ id: "b", recurrenceType: "weekly", dayOfWeek: null }),
        rule({ id: "c", recurrenceType: "once", dayOfWeek: null, scheduledDate: "not-a-date" }),
        rule({ id: "d", recurrenceType: "monthly", dayOfWeek: 2 }),
      ],
      "2026-12-14",
      "2026-12-28",
    );
    expect(occurrences).toEqual([]);
  });

  it("sorts by date and returns [] for an inverted range", () => {
    const occurrences = expandSchedules(
      [
        rule({ id: "later", recurrenceType: "once", dayOfWeek: null, scheduledDate: "2026-12-20" }),
        rule({
          id: "earlier",
          recurrenceType: "once",
          dayOfWeek: null,
          scheduledDate: "2026-12-15",
        }),
      ],
      "2026-12-14",
      "2026-12-28",
    );
    expect(occurrences.map((o) => o.scheduleId)).toEqual(["earlier", "later"]);
    expect(expandSchedules([rule()], "2026-12-28", "2026-12-14")).toEqual([]);
  });

  it("carries rest-day and label fields through to occurrences", () => {
    const [occurrence] = expandSchedules(
      [rule({ dayOfWeek: 7, isRestDay: true, title: "Rest", scheduledTime: "08:00:00" })],
      "2026-12-20",
      "2026-12-20",
    );
    expect(occurrence).toMatchObject({ isRestDay: true, title: "Rest", scheduledTime: "08:00:00" });
  });
});
