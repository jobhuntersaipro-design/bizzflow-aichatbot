import Anthropic from "@anthropic-ai/sdk";
import { apiKeyProblem, cleanApiKey } from "@/lib/anthropic-key";
import { DEFAULT_REPLY_MODEL, type ThreadLine } from "@/lib/whatsapp-ai";

/**
 * Reads the order form details the customer gave in a chat, so a push to
 * BizzFlow Order Entry needs no retyping. The agent still checks the draft.
 */

export const ORDER_FIELDS = ["name", "idNumber", "email", "address", "package", "installDate"] as const;
export type OrderDetails = Record<(typeof ORDER_FIELDS)[number], string>;

const SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string", description: "Full name as per IC or passport" },
    idNumber: { type: "string", description: "IC or passport number" },
    email: { type: "string" },
    address: { type: "string", description: "Full installation address with postcode" },
    package: { type: "string", description: "The package the customer chose, with speed and price" },
    installDate: { type: "string", description: "Preferred installation date as the customer wrote it" },
  },
  required: [...ORDER_FIELDS],
  additionalProperties: false,
};

const SYSTEM =
  "You read a WhatsApp sales chat for Unifi fibre. Extract the customer's order form details. " +
  "Use only what the customer or business wrote in the chat. Use the latest value when one changes. " +
  "Leave a field as an empty string when the chat does not give it. Never guess.";

/** The chat as plain text, oldest first, IC numbers kept (they are the point). Pure. */
export function detailsTranscript(lines: ThreadLine[]): string {
  return lines.map((m) => `${m.fromMe ? "Business" : "Customer"}: ${m.text.slice(0, 1500)}`).join("\n");
}

/** Claude's JSON answer as clean details, or null. Pure. */
export function parseDetails(text: string): OrderDetails | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    return Object.fromEntries(ORDER_FIELDS.map((f) => [f, typeof raw[f] === "string" ? (raw[f] as string).trim() : ""])) as OrderDetails;
  } catch {
    return null;
  }
}

/** The details in the chat, or null when there is no key or Claude fails. Never throws. */
export async function extractOrderDetails(lines: ThreadLine[]): Promise<OrderDetails | null> {
  const key = cleanApiKey(process.env.ANTHROPIC_API_KEY);
  if (apiKeyProblem(key) || lines.length === 0) return null;
  try {
    const client = new Anthropic({ apiKey: key, authToken: null });
    const response = await client.messages.create({
      model: process.env.WHATSAPP_AI_MODEL?.trim() || DEFAULT_REPLY_MODEL,
      max_tokens: 1000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: `<chat>\n${detailsTranscript(lines)}\n</chat>` }],
    });
    if (response.stop_reason === "refusal") return null;
    return parseDetails(response.content.find((b) => b.type === "text")?.text ?? "");
  } catch (e) {
    console.error("[order-details]", e instanceof Error ? e.message : "unknown");
    return null;
  }
}
