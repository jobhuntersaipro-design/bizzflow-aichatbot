import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { followUpDue, followUpTask, UNIFI_WORDS } from "@/lib/whatsapp-followup";

const now = new Date("2026-12-03T12:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * 3600_000);

describe("followUpDue", () => {
  it("is follow-up 1 one hour after our last message", () => {
    expect(followUpDue({ lastInboundAt: ago(2), lastMessageAt: ago(1), followUps: 0, followUpAt: null }, now)).toBe(1);
    expect(followUpDue({ lastInboundAt: ago(1), lastMessageAt: ago(0.5), followUps: 0, followUpAt: null }, now)).toBeNull();
  });

  it("waits when the customer spoke last", () => {
    expect(followUpDue({ lastInboundAt: ago(2), lastMessageAt: ago(2), followUps: 0, followUpAt: null }, now)).toBeNull();
  });

  it("is follow-up 2 the next day, still inside 24h", () => {
    expect(followUpDue({ lastInboundAt: ago(21), lastMessageAt: ago(19), followUps: 1, followUpAt: ago(19) }, now)).toBe(2);
    expect(followUpDue({ lastInboundAt: ago(10), lastMessageAt: ago(8), followUps: 1, followUpAt: ago(8) }, now)).toBeNull();
  });

  it("stops after two, and when the window is nearly closed", () => {
    expect(followUpDue({ lastInboundAt: ago(22), lastMessageAt: ago(1), followUps: 2, followUpAt: ago(1) }, now)).toBeNull();
    expect(followUpDue({ lastInboundAt: ago(23.6), lastMessageAt: ago(20), followUps: 0, followUpAt: null }, now)).toBeNull();
  });

  it("starts again after the customer writes", () => {
    expect(followUpDue({ lastInboundAt: ago(3), lastMessageAt: ago(2), followUps: 2, followUpAt: ago(30) }, now)).toBe(1);
  });
});

describe("filters", () => {
  it("only looks at internet chats", () => {
    expect(UNIFI_WORDS.test("Nak tanya pakej unifi 500Mbps")).toBe(true);
    expect(UNIFI_WORDS.test("Bro jom makan malam ni")).toBe(false);
  });

  it("tells Claude to skip a no", () => {
    expect(followUpTask(1)).toMatch(/not interested/);
    expect(followUpTask(2)).toMatch(/SKIP/);
  });
});
