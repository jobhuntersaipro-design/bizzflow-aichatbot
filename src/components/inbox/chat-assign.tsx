"use client";

import { Select } from "@/components/ui/select";
import type { SnoozeOption } from "@/lib/whatsapp-inbox";

export interface AgentOption {
  id: string;
  name: string;
}

const SNOOZE: { value: SnoozeOption; label: string }[] = [
  { value: "1h", label: "1 hour" },
  { value: "3h", label: "3 hours" },
  { value: "tomorrow", label: "Tomorrow 9am" },
  { value: "monday", label: "Monday 9am" },
];

/** Assign and snooze controls for the thread header. */
export function ChatAssign({
  agents,
  assignedTo,
  snoozed,
  onAssign,
  onSnooze,
}: {
  agents: AgentOption[];
  assignedTo: string | null;
  snoozed: boolean;
  onAssign: (agentId: string | null) => void;
  onSnooze: (option: SnoozeOption | null) => void;
}) {
  return (
    <>
      <Select
        aria-label="Assign to"
        value={assignedTo ?? ""}
        onChange={(event) => onAssign(event.target.value || null)}
        className="w-40"
      >
        <option value="">Unassigned</option>
        {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </Select>
      <Select
        aria-label="Snooze"
        value=""
        onChange={(event) => {
          const v = event.target.value;
          if (v) onSnooze(v === "wake" ? null : (v as SnoozeOption));
        }}
        className="w-36"
      >
        <option value="">{snoozed ? "Snoozed" : "Snooze"}</option>
        {snoozed && <option value="wake">Unsnooze now</option>}
        {SNOOZE.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </Select>
    </>
  );
}
