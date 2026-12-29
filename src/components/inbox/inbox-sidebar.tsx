"use client";

import type { LucideIcon } from "lucide-react";
import { CircleCheck, CircleDashed, CircleUserRound, Clock3, Inbox, Layers, Mail } from "lucide-react";
import {
  LABEL_COLORS,
  UNASSIGNED,
  matchesFilter,
  summaryInTab,
  type ChatFilter,
  type ChatSummary,
  type InboxTab,
  type Label,
} from "@/lib/whatsapp-inbox";

interface View {
  id: string;
  label: string;
  icon: LucideIcon;
  tab: InboxTab;
  assignee: string | null;
}

interface InboxSidebarProps {
  chats: ChatSummary[];
  labels: Label[];
  meId: string;
  tab: InboxTab;
  filter: ChatFilter;
  onChange: (tab: InboxTab, filter: ChatFilter) => void;
}

/** Views, stages and tags beside the chat list, as in the Arc inbox triage screen. Wide screens only. */
export function InboxSidebar({ chats, labels, meId, tab, filter, onChange }: InboxSidebarProps) {
  const views: View[] = [
    { id: "open", label: "Open", icon: Inbox, tab: "open", assignee: null },
    { id: "mine", label: "Assigned to me", icon: CircleUserRound, tab: "open", assignee: meId },
    { id: "unassigned", label: "Unassigned", icon: CircleDashed, tab: "open", assignee: UNASSIGNED },
    { id: "unread", label: "Unread", icon: Mail, tab: "unread", assignee: null },
    { id: "snoozed", label: "Snoozed", icon: Clock3, tab: "snoozed", assignee: null },
    { id: "closed", label: "Closed", icon: CircleCheck, tab: "closed", assignee: null },
    { id: "all", label: "All", icon: Layers, tab: "all", assignee: null },
  ];
  const count = (t: InboxTab, f: ChatFilter) => chats.filter((c) => matchesFilter(c, f) && summaryInTab(c, t)).length;
  const base = { ...filter, stageId: null, tagId: null };

  return (
    <nav aria-label="Inbox views" className="hidden w-56 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-wash p-2 xl:flex">
      <ul className="grid gap-px">
        {views.map((v) => {
          const on = tab === v.tab && (filter.assignee ?? null) === v.assignee;
          return (
            <li key={v.id}>
              <SidebarItem
                label={v.label}
                active={on}
                count={count(v.tab, { ...filter, assignee: v.assignee })}
                marker={<v.icon className="size-4 text-ink-muted" aria-hidden />}
                onClick={() => onChange(v.tab, { ...filter, assignee: v.assignee })}
              />
            </li>
          );
        })}
      </ul>
      {(["stage", "tag"] as const).map((kind) => {
        const items = labels.filter((l) => l.kind === kind);
        if (items.length === 0) return null;
        const key = kind === "stage" ? "stageId" : "tagId";
        return (
          <section key={kind}>
            <h2 className="px-3 pb-1 text-xs font-medium text-ink-muted">{kind === "stage" ? "Stages" : "Tags"}</h2>
            <ul className="grid gap-px">
              {items.map((l) => {
                const on = filter[key] === l.id;
                return (
                  <li key={l.id}>
                    <SidebarItem
                      label={l.name}
                      active={on}
                      count={count(tab, { ...base, [key]: l.id })}
                      marker={<span className={`size-2.5 rounded-full ring-1 ring-current ${LABEL_COLORS[l.color] ?? LABEL_COLORS.gray}`} aria-hidden />}
                      onClick={() => onChange(tab, { ...filter, [key]: on ? null : l.id })}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

interface SidebarItemProps {
  label: string;
  active: boolean;
  count: number;
  marker: React.ReactNode;
  onClick: () => void;
}

function SidebarItem({ label, active, count, marker, onClick }: SidebarItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors hover:bg-ink/5 hover:text-ink ${active ? "bg-ink/[0.07] text-ink" : "text-ink-soft"}`}
    >
      <span className="grid size-4 shrink-0 place-items-center">{marker}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count > 0 && <span className="shrink-0 text-xs tabular-nums text-ink-muted">{count}</span>}
    </button>
  );
}
