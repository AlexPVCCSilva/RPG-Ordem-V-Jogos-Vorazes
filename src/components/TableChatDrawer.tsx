import React, { useEffect, useRef, useState } from "react";
import {
  EyeOff,
  Lock,
  MessageSquare,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/primitives";
import { cn, formatTimeShort } from "@/lib/utils";

export function TableChatDrawer() {
  const {
    session,
    state,
    chatOpen,
    setChatOpen,
    sendChatMessage,
    apiFetch,
  } = useCampaign();

  const [recipientId, setRecipientId] = useState<string>("all");
  const [draft, setDraft] = useState<string>("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = state?.chatMessages ?? [];
  const isGm = session?.role === "gm";

  useEffect(() => {
    if (chatOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatOpen, messages.length]);

  if (!chatOpen || !session || !state) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      await sendChatMessage(recipientId, draft.trim());
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  async function handleClearChat() {
    if (!isGm) return;
    await apiFetch("/api/gm/chat", { method: "DELETE" });
  }

  return (
    <div className="no-print fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-primary/35 bg-card/98 shadow-2xl backdrop-blur-md">
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          <div>
            <h3 className="font-condensed text-lg font-bold uppercase tracking-wider text-foreground leading-none">
              Chat &amp; Sussurros da Mesa
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Mensagens públicas ou sussurros criptografados
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {isGm && messages.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearChat}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
              title="Limpar histórico do chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          <button
            type="button"
            onClick={() => setChatOpen(false)}
            aria-label="Fechar chat"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-12 px-4 text-center text-xs text-muted-foreground">
            Nenhuma mensagem ainda. Use o seletor abaixo para falar com toda a
            mesa ou enviar um{" "}
            <strong className="text-purple-400">Sussurro Secreto</strong>!
          </div>
        ) : (
          messages.map((m) => {
            const isWhisper = m.recipientId !== "all";
            const isMine =
              (isGm && m.senderRole === "gm") ||
              (!isGm && m.senderPlayerId === session.playerId);

            return (
              <div
                key={m.id}
                className={cn(
                  "rounded-xl border p-3 text-xs space-y-1",
                  isWhisper
                    ? "border-purple-500/45 bg-purple-500/10"
                    : isMine
                      ? "border-primary/40 bg-primary/10"
                      : "border-border bg-background/70"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-condensed text-sm font-bold uppercase text-foreground">
                      {m.senderName}
                    </span>
                    {m.senderRole === "gm" && (
                      <Badge variant="gold" className="text-[9px] py-0 px-1.5">
                        GM
                      </Badge>
                    )}
                    {isWhisper && (
                      <Badge
                        variant="indigo"
                        className="text-[9px] py-0 px-1.5 border-purple-400/50 text-purple-300"
                      >
                        <Lock className="h-2.5 w-2.5" />
                        Sussurro → {m.recipientName}
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {formatTimeShort(m.createdAt)}
                  </span>
                </div>

                <p className="whitespace-pre-wrap text-sm text-foreground leading-relaxed">
                  {m.content}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer Footer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-border bg-background/80 p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 flex items-center gap-1">
            {recipientId !== "all" && (
              <EyeOff className="h-3.5 w-3.5 text-purple-400" />
            )}
            Para:
          </span>
          <select
            aria-label="Destinatário da mensagem"
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            className={cn(
              "h-8 flex-1 rounded-md border px-2 text-xs font-semibold",
              recipientId !== "all"
                ? "border-purple-500/50 bg-purple-500/10 text-purple-300"
                : "border-input bg-card text-foreground"
            )}
          >
            <option value="all">Mesa Geral (Público para Todos)</option>
            {!isGm && (
              <option value="gm">Sussurro Secreto → Mestre (GM)</option>
            )}
            {state.players
              .filter((p) => p.id !== session.playerId)
              .map((p) => {
                const c = state.characters.find(
                  (ch) => ch.id === p.characterId
                );
                return (
                  <option key={p.id} value={p.id}>
                    Sussurro Secreto → {c?.characterName || p.name} ({p.name})
                  </option>
                );
              })}
          </select>
        </div>

        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              recipientId === "all"
                ? "Mensagem para a mesa..."
                : "Escreva um sussurro secreto..."
            }
            className="h-9 text-xs flex-1"
          />
          <Button
            type="submit"
            size="sm"
            disabled={sending || !draft.trim()}
            className="h-9 px-3.5"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </form>
    </div>
  );
}
