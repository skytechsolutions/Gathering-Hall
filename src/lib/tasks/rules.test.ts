import { describe, expect, it } from "vitest";
import { isTaskOverdue, isTaskStatus, localDateString, taskStatusLabel } from "./rules";

describe("checklist task rules", () => {
  it("recognizes the supported task statuses", () => {
    expect(isTaskStatus("PENDING")).toBe(true);
    expect(isTaskStatus("IN_PROGRESS")).toBe(true);
    expect(isTaskStatus("COMPLETED")).toBe(true);
    expect(isTaskStatus("CANCELLED")).toBe(false);
  });

  it("uses readable status labels", () => {
    expect(taskStatusLabel("IN_PROGRESS")).toBe("In progress");
    expect(taskStatusLabel("PENDING")).toBe("Pending");
    expect(taskStatusLabel("COMPLETED")).toBe("Completed");
  });

  it("marks only incomplete tasks with past due dates as overdue", () => {
    expect(isTaskOverdue("2026-11-05", "PENDING", "2026-11-06")).toBe(true);
    expect(isTaskOverdue("2026-11-06", "IN_PROGRESS", "2026-11-06")).toBe(false);
    expect(isTaskOverdue("2026-11-05", "COMPLETED", "2026-11-06")).toBe(false);
    expect(isTaskOverdue(null, "PENDING", "2026-11-06")).toBe(false);
  });

  it("formats local dates for date-only comparisons", () => {
    expect(localDateString(new Date(2026, 10, 6))).toBe("2026-11-06");
  });
});
