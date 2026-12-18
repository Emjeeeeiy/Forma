import { describe, expect, it } from "vitest";

import {
  attributionDate,
  durationMinutesBetween,
  groupByDate,
  layoutTimedEvents,
  minutesSinceMidnightInTimezone,
  occurrenceTimestamp,
  timeToMinutes,
} from "./stats";

describe("attributionDate", () => {
  it("prefers the scheduled date (what drag-and-drop moves)", () => {
    expect(
      attributionDate(
        {
          scheduledDate: "2026-12-20",
          completedAt: "2026-12-17T10:00:00Z",
          startedAt: "2026-12-17T09:00:00Z",
          createdAt: "2026-12-17T08:00:00Z",
        },
        "UTC",
      ),
    ).toBe("2026-12-20");
  });

  it("falls back to completion/start date in the user's timezone", () => {
    expect(
      attributionDate(
        {
          scheduledDate: null,
          completedAt: "2026-12-17T01:30:00Z",
          startedAt: null,
          createdAt: "2026-12-16T10:00:00Z",
        },
        "America/New_York",
      ),
    ).toBe("2026-12-16");
  });
});

describe("occurrenceTimestamp", () => {
  it("uses the scheduled time when present", () => {
    expect(occurrenceTimestamp("2026-12-20", "18:30")).toBe("2026-12-20T18:30:00Z");
    expect(occurrenceTimestamp("2026-12-20", "07:15:30")).toBe("2026-12-20T07:15:30Z");
  });

  it("defaults to noon UTC and tolerates malformed times", () => {
    expect(occurrenceTimestamp("2026-12-20", null)).toBe("2026-12-20T12:00:00Z");
    expect(occurrenceTimestamp("2026-12-20", "soon")).toBe("2026-12-20T12:00:00Z");
    expect(occurrenceTimestamp("2026-12-20", undefined)).toBe("2026-12-20T12:00:00Z");
  });
});

describe("time helpers", () => {
  it("parses times to minutes", () => {
    expect(timeToMinutes("07:30")).toBe(450);
    expect(timeToMinutes("18:00:45")).toBe(1080);
    expect(timeToMinutes(null)).toBeNull();
    expect(timeToMinutes("soon")).toBeNull();
  });

  it("converts instants to local minutes since midnight", () => {
    expect(minutesSinceMidnightInTimezone("2026-12-17T01:30:00Z", "UTC")).toBe(90);
    expect(minutesSinceMidnightInTimezone("2026-12-17T01:30:00Z", "America/New_York")).toBe(1230);
    expect(minutesSinceMidnightInTimezone("2026-12-17T01:30:00Z", "Asia/Tokyo")).toBe(630);
    expect(minutesSinceMidnightInTimezone("garbage", "UTC")).toBeNull();
  });

  it("clamps durations between timestamps", () => {
    expect(durationMinutesBetween("2026-12-17T10:00:00Z", "2026-12-17T11:30:00Z")).toBe(90);
    expect(durationMinutesBetween("2026-12-17T10:00:00Z", "2026-12-17T10:00:20Z")).toBe(5);
    expect(durationMinutesBetween(null, "2026-12-17T11:30:00Z")).toBe(60);
    expect(durationMinutesBetween("2026-12-17T11:30:00Z", "2026-12-17T10:00:00Z", 45)).toBe(45);
  });
});

describe("layoutTimedEvents", () => {
  it("gives non-overlapping events full width", () => {
    const layout = layoutTimedEvents([
      { id: "a", startMinutes: 480, durationMinutes: 60 },
      { id: "b", startMinutes: 600, durationMinutes: 60 },
    ]);
    expect(layout.get("a")).toMatchObject({ column: 0, columns: 1, widthPercent: 100 });
    expect(layout.get("b")).toMatchObject({ column: 0, columns: 1, widthPercent: 100 });
  });

  it("splits overlapping events into equal columns", () => {
    const layout = layoutTimedEvents([
      { id: "a", startMinutes: 480, durationMinutes: 120 },
      { id: "b", startMinutes: 540, durationMinutes: 60 },
      { id: "c", startMinutes: 600, durationMinutes: 60 },
    ]);
    // a overlaps b (cluster of 2); c starts exactly when both end -> own cluster.
    expect(layout.get("a")).toMatchObject({
      column: 0,
      columns: 2,
      leftPercent: 0,
      widthPercent: 50,
    });
    expect(layout.get("b")).toMatchObject({
      column: 1,
      columns: 2,
      leftPercent: 50,
      widthPercent: 50,
    });
    expect(layout.get("c")).toMatchObject({
      column: 0,
      columns: 1,
      leftPercent: 0,
      widthPercent: 100,
    });
  });

  it("uses three columns for three mutually overlapping events", () => {
    const layout = layoutTimedEvents([
      { id: "a", startMinutes: 480, durationMinutes: 60 },
      { id: "b", startMinutes: 480, durationMinutes: 60 },
      { id: "c", startMinutes: 480, durationMinutes: 60 },
    ]);
    expect([...layout.values()].map((l) => l.columns)).toEqual([3, 3, 3]);
    expect(layout.get("c")).toMatchObject({ leftPercent: 200 / 3, widthPercent: 100 / 3 });
  });
});

describe("groupByDate", () => {
  it("groups by date preserving order", () => {
    const grouped = groupByDate([
      { date: "2026-12-15", id: "a" },
      { date: "2026-12-14", id: "b" },
      { date: "2026-12-15", id: "c" },
    ]);
    expect(grouped.get("2026-12-15")?.map((i) => i.id)).toEqual(["a", "c"]);
    expect(grouped.get("2026-12-14")?.map((i) => i.id)).toEqual(["b"]);
    expect(grouped.get("2026-12-16")).toBeUndefined();
  });
});
