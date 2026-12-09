"use client";

import { useState } from "react";
import { testAiReply, type TestLine } from "@/actions/ai-test";
import { Button } from "@/components/ui/button";

/** Talk to the AI as a customer. Nothing goes to WhatsApp and nothing is saved. */
export function AiTestChat() {
  const [lines, setLines] = useState<TestLine[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...lines, { fromMe: false, text }];
    setLines(next);
    setDraft("");
    setError(null);
    setBusy(true);
    const res = await testAiReply(next);
    setBusy(false);
    if (res.success) setLines([...next, { fromMe: true, text: res.data }]);
    else setError(res.error);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-ink">AI test chat</h1>
          <p className="text-sm text-ink-muted">
            Type as the customer. The AI answers from the knowledge document and the team rules. Nothing goes to WhatsApp.
          </p>
        </div>
        <Button variant="outline" onClick={() => { setLines([]); setError(null); }} disabled={busy || lines.length === 0}>
          New chat
        </Button>
      </div>

      <div className="flex min-h-80 flex-col gap-2 rounded-lg border border-line bg-card p-4" aria-live="polite">
        {lines.length === 0 && <p className="m-auto text-sm text-ink-muted">Try: &quot;Hi, what Unifi packages do you have?&quot;</p>}
        {lines.map((l, i) => (
          <div
            key={i}
            className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${l.fromMe ? "self-end bg-brand text-white" : "self-start bg-wash text-ink"}`}
          >
            {l.fromMe && <span className="mb-1 block text-xs opacity-80">Sofie</span>}
            {l.text}
          </div>
        ))}
        {busy && <p className="self-end text-sm text-ink-muted">Sofie is typing…</p>}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          rows={2}
          placeholder="Customer message"
          aria-label="Customer message"
          className="min-h-11 flex-1 resize-none rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink"
        />
        <Button type="submit" disabled={busy || !draft.trim()}>Send</Button>
      </form>
    </div>
  );
}
