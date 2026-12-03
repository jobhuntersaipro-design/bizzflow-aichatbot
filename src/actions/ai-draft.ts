"use server";

import { prisma } from "@/lib/prisma";
import { requireAgent } from "@/lib/agent-gate";
import { draftReply } from "@/lib/whatsapp-ai";

type Result<T> = { success: true; data: T } | { success: false; error: string };

const WA_ID = /^\d{6,15}$/;

/** The AI's reply for a real chat. It sends nothing: the agent edits it and presses Send. */
export async function draftWhatsappReply(waId: string): Promise<Result<string>> {
  const { denied } = await requireAgent();
  if (denied) return denied;
  if (!WA_ID.test(waId)) return { success: false, error: "Invalid WhatsApp number." };
  try {
    const rows = await prisma.whatsappMessage.findMany({ where: { waId }, orderBy: { sentAt: "desc" }, take: 30 });
    if (rows.length === 0) return { success: false, error: "This chat has no messages yet." };
    const draft = await draftReply(rows.reverse().map((r) => ({ fromMe: r.fromMe, text: r.text, at: r.sentAt })));
    return draft.ok ? { success: true, data: draft.text } : { success: false, error: draft.message };
  } catch (e) {
    console.error("[ai-draft] failed:", e instanceof Error ? e.message : "unknown");
    return { success: false, error: "The AI could not write a draft. Try again." };
  }
}
