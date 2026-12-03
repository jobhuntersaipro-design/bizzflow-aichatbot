import { describe, expect, it } from "vitest";
import { isSnoozed, matchesFilter, snoozeUntil, summaryInTab, UNASSIGNED, type ChatSummary } from "@/lib/whatsapp-inbox";

const NOW = Date.parse("2026-12-03T10:00:00Z"); // Thursday 18:00 MYT

function chat(patch: Partial<ChatSummary>): ChatSummary {
  return {
    customer: "60123456789", name: null, lastAt: "2026-12-03T09:00:00Z", preview: "hi",
    lastInboundAt: "2026-12-03T09:00:00Z", unread: 0, closedAt: null, lastReadAt: null,
    stageId: null, folderId: null, tagIds: [], stageBy: null, folderBy: null, tagsBy: null,
    aiReason: null, intent: null, signupChance: null, insightBy: null, ...patch,
  };
}

describe("snooze", () => {
  it("hides a chat until the time passes", () => {
    const c = chat({ snoozedUntil: "2026-12-03T11:00:00Z", snoozedAt: "2026-12-03T09:30:00Z" });
    expect(isSnoozed(c, NOW)).toBe(true);
    expect(summaryInTab(c, "open", NOW)).toBe(false);
    expect(summaryInTab(c, "snoozed", NOW)).toBe(true);
    expect(isSnoozed(c, Date.parse("2026-12-03T11:00:01Z"))).toBe(false);
  });

  it("wakes when the customer writes after the snooze", () => {
    const c = chat({ snoozedUntil: "2026-12-04T01:00:00Z", snoozedAt: "2026-12-03T08:00:00Z" });
    expect(isSnoozed(c, NOW)).toBe(false);
    expect(summaryInTab(c, "open", NOW)).toBe(true);
  });

  it("computes the end time in Malaysia time", () => {
    expect(snoozeUntil("1h", NOW).toISOString()).toBe("2026-12-03T11:00:00.000Z");
    expect(snoozeUntil("tomorrow", NOW).toISOString()).toBe("2026-12-04T01:00:00.000Z"); // Fri 9:00 MYT
    expect(snoozeUntil("monday", NOW).toISOString()).toBe("2026-12-07T01:00:00.000Z"); // Mon 9:00 MYT
    // Monday 18:00 MYT goes to next Monday, not today.
    expect(snoozeUntil("monday", Date.parse("2026-12-07T10:00:00Z")).toISOString()).toBe("2026-12-14T01:00:00.000Z");
    // 23:30 UTC Wed = 07:30 MYT Thu: tomorrow is Fri.
    expect(snoozeUntil("tomorrow", Date.parse("2026-12-02T23:30:00Z")).toISOString()).toBe("2026-12-04T01:00:00.000Z");
  });
});

describe("assignee filter", () => {
  const base = { folderId: null, stageId: null, tagId: null };
  it("matches mine, unassigned and everyone", () => {
    const mine = chat({ assignedTo: "a1" });
    const none = chat({});
    expect(matchesFilter(mine, { ...base, assignee: "a1" })).toBe(true);
    expect(matchesFilter(none, { ...base, assignee: "a1" })).toBe(false);
    expect(matchesFilter(none, { ...base, assignee: UNASSIGNED })).toBe(true);
    expect(matchesFilter(mine, { ...base, assignee: UNASSIGNED })).toBe(false);
    expect(matchesFilter(mine, { ...base, assignee: null })).toBe(true);
  });
});
