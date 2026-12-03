import { prisma } from "@/lib/prisma";
import { dualhookConfig, dualhookSendText } from "@/lib/dualhook";
import { appendApiSend } from "@/lib/whatsapp-events";
import { autoSendOn, draftReply } from "@/lib/whatsapp-ai";

/**
 * Follow up a Unifi lead who went quiet after our reply ("fikir dulu").
 * Follow-up 1: 1 hour after our last message. Follow-up 2: the next day.
 * Both stay inside Meta's 24h window. Claude writes the text, or SKIP when the
 * chat is not a Unifi lead, the customer said no, or the order is done.
 * With WHATSAPP_AI_AUTOSEND off, the text goes to the inbox alerts for an agent.
 */

const HOUR = 60 * 60 * 1000;
const LATEST_SEND = 23.5 * HOUR; // keep a margin before the 24h window closes
const MAX_PER_SWEEP = 5;
const SWEEP_GAP = 5 * 60 * 1000;

export interface FollowUpState {
  lastInboundAt: Date | null;
  lastMessageAt: Date | null;
  followUps: number;
  followUpAt: Date | null;
}

/** Which follow-up (1 or 2) is due now, or null. Pure. */
export function followUpDue(c: FollowUpState, now = new Date()): 1 | 2 | null {
  if (!c.lastInboundAt || !c.lastMessageAt) return null;
  const sinceInbound = now.getTime() - c.lastInboundAt.getTime();
  if (sinceInbound >= LATEST_SEND) return null;
  // We must have spoken last: the customer is the one who went quiet.
  if (c.lastMessageAt <= c.lastInboundAt) return null;
  // Follow-ups sent before the customer's last message do not count.
  const sent = c.followUpAt && c.followUpAt > c.lastInboundAt ? c.followUps : 0;
  if (sent === 0) return now.getTime() - c.lastMessageAt.getTime() >= HOUR ? 1 : null;
  if (sent === 1 && sinceInbound >= 20 * HOUR && now.getTime() - c.followUpAt!.getTime() >= 4 * HOUR) return 2;
  return null;
}

/** Cheap filter before Claude: the chat must talk about internet at all. */
export const UNIFI_WORDS = /unifi|fib(re|er)|internet|wifi|mbps|broadband|pakej|package|tm\b/i;

export const SKIP = "SKIP";

export function followUpTask(step: 1 | 2): string {
  return [
    "The customer has gone quiet after the business's last message. Decide if the business should follow up.",
    `Reply with exactly ${SKIP} (nothing else) if ANY is true:`,
    "- the chat is not about a Unifi / TM fibre internet package;",
    "- the customer said no, not interested, stop, already has another provider, or asked not to be contacted;",
    "- the customer already ordered, signed (YES I AGREED) or is waiting for installation;",
    "- the business's last message already closed the chat politely (thanks, goodbye) with nothing open;",
    "- the customer is upset or complained.",
    step === 1
      ? "Otherwise write ONE short, warm follow-up (1-2 lines) in the chat's language, about one hour later. Offer help with their open question; no pressure, no fake urgency, no repeated price list."
      : "Otherwise write ONE short, warm last check-in (1-2 lines) in the chat's language, the next day. Say they can reply any time when ready. No pressure, no fake urgency.",
    "Stay respectful. Reply text only.",
  ].join("\n");
}

let lastSweep = 0;

/** Run at most once every 5 minutes per instance. Called after each webhook. */
export async function maybeSweepFollowUps(): Promise<void> {
  if (Date.now() - lastSweep < SWEEP_GAP) return;
  lastSweep = Date.now();
  await sweepFollowUps();
}

export interface SweepResult {
  checked: number;
  sent: number;
  suggested: number;
  skipped: number;
}

/** Find quiet leads and follow up. Never throws. */
export async function sweepFollowUps(now = new Date()): Promise<SweepResult> {
  const result: SweepResult = { checked: 0, sent: 0, suggested: 0, skipped: 0 };
  if (process.env.VERCEL_ENV === "preview") return result;
  try {
    const send = autoSendOn() && dualhookConfig() !== null;
    const rows = await prisma.whatsappConversation.findMany({
      where: {
        lastInboundAt: { gt: new Date(now.getTime() - LATEST_SEND), lt: new Date(now.getTime() - HOUR) },
        closedAt: null,
        // An agent snoozed the chat: leave it alone until the snooze ends.
        OR: [{ snoozedUntil: null }, { snoozedUntil: { lt: now } }],
        // A real send needs the AI on for the chat; a suggestion helps the agent either way.
        ...(send ? { aiEnabled: true } : {}),
      },
      orderBy: { lastInboundAt: "asc" },
      take: 50,
    });
    for (const c of rows) {
      if (result.checked >= MAX_PER_SWEEP) break;
      const step = followUpDue(c, now);
      if (!step) continue;
      result.checked++;
      // Claim the step first, so two sweeps never follow up the same chat twice.
      const claimed = await prisma.whatsappConversation.updateMany({
        where: { waId: c.waId, followUpAt: c.followUpAt },
        data: { followUps: step, followUpAt: now },
      });
      if (claimed.count === 0) continue;
      const outcome = await followUpOne(c.waId, c.name, step, send);
      result[outcome]++;
    }
  } catch (e) {
    console.error("[whatsapp-followup] sweep failed:", e instanceof Error ? e.message : "unknown");
  }
  if (result.checked > 0) console.info("[whatsapp-followup]", JSON.stringify(result));
  return result;
}

async function followUpOne(waId: string, name: string | null, step: 1 | 2, send: boolean): Promise<"sent" | "suggested" | "skipped"> {
  const rows = await prisma.whatsappMessage.findMany({ where: { waId }, orderBy: { sentAt: "desc" }, take: 30 });
  const lines = rows.reverse().map((r) => ({ fromMe: r.fromMe, text: r.text, at: r.sentAt }));
  if (!UNIFI_WORDS.test(lines.map((l) => l.text).join("\n"))) return "skipped";

  const draft = await draftReply(lines, followUpTask(step));
  if (!draft.ok || draft.text.trim().toUpperCase().startsWith(SKIP)) return "skipped";

  const config = dualhookConfig();
  if (send && config) {
    const sent = await dualhookSendText(config, waId, draft.text);
    if (sent.ok) {
      await appendApiSend({ to: waId, wamid: sent.wamid, text: draft.text, byAi: true });
      return "sent";
    }
    console.error("[whatsapp-followup] send failed:", sent.error);
  }
  await prisma.whatsappAlert.create({
    data: { waId, kind: "follow_up", message: `Follow-up ${step} for ${name ?? `+${waId}`}: "${draft.text}"` },
  });
  return "suggested";
}
