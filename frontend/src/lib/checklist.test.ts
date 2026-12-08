import { describe, expect, it } from "vitest";
import { getChecklistProgress, isChecklistTaskOverdue } from "./checklist";
import type { ChecklistTask } from "@/services/api/checklist.api";

const task = (status: ChecklistTask["status"], dueDate: string | null = null) => ({
  status,
  dueDate,
});

describe("checklist task status", () => {
  it("only marks unfinished tasks with a past due date as overdue", () => {
    expect(isChecklistTaskOverdue("2026-12-07", "PENDING", "2026-12-08")).toBe(true);
    expect(isChecklistTaskOverdue("2026-12-08", "IN_PROGRESS", "2026-12-08")).toBe(false);
    expect(isChecklistTaskOverdue("2026-12-07", "COMPLETED", "2026-12-08")).toBe(false);
  });

  it("calculates progress and overdue counts for an empty or populated checklist", () => {
    expect(getChecklistProgress([], "2026-12-08")).toEqual({
      completed: 0,
      pending: 0,
      overdue: 0,
      percent: 0,
    });
    expect(
      getChecklistProgress(
        [task("COMPLETED"), task("PENDING", "2026-12-07"), task("IN_PROGRESS")],
        "2026-12-08"
      )
    ).toEqual({ completed: 1, pending: 1, overdue: 1, percent: 33 });
  });
});
