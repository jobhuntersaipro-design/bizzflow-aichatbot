import { redirect } from "next/navigation";
import { WhatsappDesk } from "@/components/inbox/whatsapp-desk";
import { currentAgent } from "@/lib/agent-gate";
import { inboxPulse, listChats, listLabels } from "@/lib/whatsapp-events";
import { whatsappFixtureEnabled } from "@/lib/whatsapp-inbox-fixture";
import { backfillFromEvents } from "@/lib/whatsapp-store";
import { dualhookConfig } from "@/lib/dualhook";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function WhatsappAdminPage() {
  const me = await currentAgent();
  if (!me) redirect("/login");

  if (!whatsappFixtureEnabled()) await backfillFromEvents();
  const [chats, labels, pulse, agents] = await Promise.all([
    listChats(),
    listLabels(),
    inboxPulse(),
    prisma.agent.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <WhatsappDesk
      initialChats={chats}
      initialLabels={labels}
      initialPulse={pulse}
      transport={dualhookConfig() ? "dualhook" : "gateway"}
      agents={agents}
      meId={me.id}
    />
  );
}
