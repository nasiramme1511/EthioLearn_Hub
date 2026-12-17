"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Action = "EXPLAIN" | "STEP_BY_STEP" | "RECOMMEND" | "PRACTICE" | "SUMMARIZE";
type Message = { role: "user" | "assistant"; content: string };
type APIResponse = {
  success: boolean;
  data?: { conversationId: string; response: string; isAiGenerated: boolean; isOfficial: boolean };
  error?: { message?: string };
};

const actionLabels: Record<Action, string> = {
  EXPLAIN: "Explain a concept",
  STEP_BY_STEP: "Step-by-step solution",
  RECOMMEND: "Study recommendation",
  PRACTICE: "Generate original practice",
  SUMMARIZE: "Summarize material",
};

export function AssistantClient({ conversationLimitReached }: { conversationLimitReached: boolean }) {
  const [action, setAction] = useState<Action>("EXPLAIN");
  const [prompt, setPrompt] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim() || busy || conversationLimitReached) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, prompt, ...(conversationId ? { conversationId } : {}) }),
      });
      const result = await response.json() as APIResponse;
      if (!response.ok || !result.success || !result.data) {
        setError(result.error?.message ?? "The assistant could not complete this request.");
        return;
      }
      setConversationId(result.data.conversationId);
      setMessages((current) => [
        ...current,
        { role: "user", content: prompt.trim() },
        { role: "assistant", content: result.data!.response },
      ]);
      setPrompt("");
    } catch {
      setError("Could not connect to the assistant. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-5">
          <form onSubmit={submit} className="space-y-4">
            <label className="grid gap-1 text-sm font-medium text-ink-800">
              How can the assistant help?
              <select value={action} onChange={(event) => setAction(event.target.value as Action)} className="rounded-md border border-ink-200 bg-white px-3 py-2">
                {Object.entries(actionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium text-ink-800">
              Your question or study material
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={12_000}
                rows={6}
                required
                placeholder={action === "SUMMARIZE" ? "Paste the learning material you want summarized." : "Describe the concept or problem you are studying."}
                className="rounded-md border border-ink-200 bg-white px-3 py-2"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-xs text-ink-500">
                AI-generated content is not official examination content. Do not include private or sensitive personal information.
              </p>
              <Button type="submit" disabled={busy || conversationLimitReached}>
                {busy ? "Thinking..." : "Ask assistant"}
              </Button>
            </div>
            {conversationLimitReached ? (
              <p className="text-sm text-amber-800">You have reached today&apos;s plan limit. <Link href="/pricing" className="underline">View plans</Link>.</p>
            ) : null}
            {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
          </form>
        </CardContent>
      </Card>
      <div className="space-y-3" aria-live="polite">
        {messages.map((message, index) => (
          <Card key={`${index}-${message.role}`}>
            <CardContent className="p-4">
              <p className="mb-2 text-xs font-semibold uppercase text-ink-500">{message.role === "user" ? "You" : "AI-generated - not official"}</p>
              <p className="whitespace-pre-wrap text-sm text-ink-800">{message.content}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
