"use server";

import { requireAgent } from "@/lib/agent-gate";
import { draftReply } from "@/lib/whatsapp-ai";

type Result<T> = { success: true; data: T } | { success: false; error: string };

export interface TestLine {
  fromMe: boolean;
  text: string;
}

const MAX_LINES = 60;
const MAX_TEXT = 4096;

/** The AI's reply to a test chat typed in the app. Sends nothing and stores nothing. */
export async function testAiReply(lines: TestLine[]): Promise<Result<string>> {
  const { denied } = await requireAgent();
  if (denied) return denied;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) return { success: false, error: "Type a customer message first." };
  const clean = lines.map((l) => ({ fromMe: Boolean(l.fromMe), text: String(l.text ?? "").slice(0, MAX_TEXT), at: new Date() }));
  if (clean[clean.length - 1].fromMe) return { success: false, error: "The last message must be from the customer." };
  try {
    const draft = await draftReply(clean);
    return draft.ok ? { success: true, data: draft.text } : { success: false, error: draft.message };
  } catch (e) {
    console.error("[ai-test] failed:", e instanceof Error ? e.message : "unknown");
    return { success: false, error: "The AI could not reply. Try again." };
  }
}
