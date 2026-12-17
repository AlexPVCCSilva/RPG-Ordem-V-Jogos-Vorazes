import React, { useState } from "react";
import {
  AlertTriangle,
  Dices,
  EyeOff,
  Minus,
  Plus,
  Skull,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { DiceRollEntry } from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { cn, formatTimeShort } from "@/lib/utils";

const DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export function DiceRollerPanel({
  className,
  onRollComplete,
}: {
  className?: string;
  onRollComplete?: () => void;
}) {
  const { session, state, rollDice, apiFetch } = useCampaign();

  const [sides, setSides] = useState<number>(20);
  const [count, setCount] = useState<number>(2);
  const [mode, setMode] = useState<"highest" | "sum" | "lowest">("highest");
  const [modifier, setModifier] = useState<number>(0);
  const [customLabel, setCustomLabel] = useState<string>("");
  const [selectedNpcId, setSelectedNpcId] = useState<string>("");
  const [villainName, setVillainName] = useState<string>("");
  const [isSecret, setIsSecret] = useState<boolean>(false);
  const [rolling, setRolling] = useState<boolean>(false);

  const isGm = session?.role === "gm";
  const history = state?.diceHistory ?? [];
  const npcs = state?.npcs ?? [];

  async function handleManualRoll(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setRolling(true);
    try {
      await rollDice({
        rollType: "manual",
        npcId: isGm && selectedNpcId ? selectedNpcId : undefined,
        villainName:
          isGm && !selectedNpcId && villainName.trim()
            ? villainName.trim()
            : undefined,
        manualSides: sides,
        manualCount: count,
        manualMode: mode,
        extraModifier: modifier,
        customLabel: customLabel.trim() || undefined,
        isSecret: isGm ? isSecret : false,
      });
      onRollComplete?.();
    } finally {
      setRolling(false);
    }
  }

  async function quickRollSingle(dieSides: number) {
    setRolling(true);
    try {
      await rollDice({
        rollType: "manual",
        npcId: isGm && selectedNpcId ? selectedNpcId : undefined,
        villainName:
          isGm && !selectedNpcId && villainName.trim()
            ? villainName.trim()
            : undefined,
        manualSides: dieSides,
        manualCount: 1,
        manualMode: "sum",
        extraModifier: 0,
        customLabel: `Rolagem Rápida 1d${dieSides}`,
        isSecret: isGm ? isSecret : false,
      });
      onRollComplete?.();
    } finally {
      setRolling(false);
    }
  }

  async function handleClearHistory() {
    if (!isGm) return;
    await apiFetch("/api/dice/history", { method: "DELETE" });
  }

  return (
    <Card className={cn("flex flex-col border-primary/25", className)}>
      <CardHeader
        className={cn(
          "border-b border-border pb-3.5",
          onRollComplete && "pr-12"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Dices className="h-5 w-5 text-primary" />
            Rolador de Dados Ao Vivo
          </CardTitle>
          {isGm && history.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearHistory}
              title="Limpar histórico de dados da mesa"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4 flex-1 flex flex-col">
        <form
          onSubmit={handleManualRoll}
          className="rounded-xl border border-border bg-background/60 p-3.5 space-y-3"
        >
          {/* Die Type Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Escolha o Dado</Label>
              <span className="text-[11px] text-muted-foreground">
                Duplo clique rola 1 dado direto
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DIE_SIDES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSides(d);
                    if (d !== 20 && mode === "highest") {
                      setMode("sum");
                    } else if (d === 20 && mode === "sum" && count > 1) {
                      setMode("highest");
                    }
                  }}
                  onDoubleClick={() => quickRollSingle(d)}
                  className={cn(
                    "rounded-md border py-2 font-mono text-xs font-bold transition-all",
                    sides === d
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  )}
                >
                  d{d}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + Modifier + Rule */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label>Qtd. Dados</Label>
              <div className="flex items-center rounded-md border border-input bg-background h-9">
                <button
                  type="button"
                  aria-label="Menos dados"
                  onClick={() => setCount((c) => Math.max(1, c - 1))}
                  className="px-2.5 h-full text-muted-foreground hover:text-foreground"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="flex-1 text-center font-mono text-sm font-bold">
                  {count}
                </span>
                <button
                  type="button"
                  aria-label="Mais dados"
                  onClick={() => setCount((c) => Math.min(15, c + 1))}
                  className="px-2.5 h-full text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="dice-flat-mod">Bônus / Mod.</Label>
              <Input
                id="dice-flat-mod"
                type="number"
                value={modifier}
                onChange={(e) => setModifier(Number(e.target.value) || 0)}
                className="h-9 text-center font-mono font-bold"
              />
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-1">
              <Label htmlFor="dice-rule-select">Modo</Label>
              <select
                id="dice-rule-select"
                value={mode}
                onChange={(e) =>
                  setMode(e.target.value as "highest" | "sum" | "lowest")
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="highest">Maior Dado (Ordem)</option>
                <option value="sum">Soma (Dano/Itens)</option>
                <option value="lowest">Menor Dado (0 Atrib.)</option>
              </select>
            </div>
          </div>

          {/* GM Villain / NPC Identity Selector */}
          {isGm && (
            <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-2.5 space-y-2">
              <Label className="flex items-center gap-1.5 text-red-400">
                <Skull className="h-3.5 w-3.5" />
                Rolar como Mestre ou Vilão / NPC
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Selecionar NPC ou Mestre"
                  value={selectedNpcId}
                  onChange={(e) => {
                    setSelectedNpcId(e.target.value);
                    if (e.target.value) setVillainName("");
                  }}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold text-foreground"
                >
                  <option value="">Mestre da Mesa ( ou digite ao lado )</option>
                  {npcs.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ({n.status})
                    </option>
                  ))}
                </select>
                <Input
                  disabled={Boolean(selectedNpcId)}
                  value={villainName}
                  onChange={(e) => setVillainName(e.target.value)}
                  placeholder="Ou nome livre do Vilão..."
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}

          {/* Custom Label + GM Secret Toggle */}
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Ação (ex: Ataque do Vilão, Dano, Teste DT 15...)"
              className="h-9 text-xs flex-1"
            />

            {isGm && (
              <button
                type="button"
                onClick={() => setIsSecret((s) => !s)}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors",
                  isSecret
                    ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
                title="Rolagem visível apenas no dashboard do Mestre"
              >
                <EyeOff className="h-3.5 w-3.5" />
                {isSecret ? "Secreta (GM)" : "Pública"}
              </button>
            )}
          </div>

          <Button
            type="submit"
            disabled={rolling}
            className="w-full font-condensed text-base uppercase tracking-wider"
          >
            <Dices className="h-4 w-4" />
            Rolar {count}d{sides}
            {mode === "highest" && count > 1
              ? " (Maior)"
              : mode === "lowest" && count > 1
                ? " (Menor)"
                : ""}
            {modifier !== 0
              ? ` ${modifier > 0 ? `+ ${modifier}` : `- ${Math.abs(modifier)}`}`
              : ""}
          </Button>
        </form>

        {/* Shared Live Roll History */}
        <div className="space-y-2 flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Histórico da Sessão ({history.length})</span>
            <span className="text-[11px] font-normal">Ao Vivo</span>
          </div>

          <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
            {history.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                Nenhuma rolagem registrada nesta sessão ainda.
              </div>
            ) : (
              history.map((entry) => (
                <DiceHistoryCard key={entry.id} entry={entry} />
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function DiceHistoryCard({
  entry,
  compact = false,
}: {
  entry: DiceRollEntry;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "animate-dice-pop rounded-xl border p-3 transition-colors",
        entry.isCritical
          ? "border-primary/70 bg-primary/10"
          : entry.isFumble
            ? "border-red-500/60 bg-red-500/10"
            : entry.isVillain
              ? "border-red-500/35 bg-red-500/5"
              : "border-border bg-card/85"
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-condensed text-sm font-bold uppercase tracking-wide text-foreground">
              {entry.characterName || entry.rollerName}
            </span>
            {entry.isVillain ? (
              <Badge variant="crimson" className="text-[10px] py-0 px-1.5">
                <Skull className="h-2.5 w-2.5" />
                Vilão / NPC
              </Badge>
            ) : (
              entry.isGm && (
                <Badge variant="gold" className="text-[10px] py-0 px-1.5">
                  GM
                </Badge>
              )
            )}
            {entry.isSecret && (
              <Badge
                variant="outline"
                className="text-[10px] py-0 px-1.5 text-amber-400 border-amber-500/40"
              >
                <EyeOff className="h-2.5 w-2.5" />
                Secreta
              </Badge>
            )}
            <span className="text-[11px] text-muted-foreground font-mono">
              {formatTimeShort(entry.createdAt)}
            </span>
          </div>

          <p className="font-condensed text-sm font-bold tracking-wider text-primary uppercase">
            {entry.label}
          </p>

          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {entry.rolls.map((val, idx) => {
              const isChosen =
                entry.keepRule !== "sum" &&
                val === entry.selectedRoll &&
                entry.rolls.indexOf(val) === idx;
              return (
                <span
                  key={`${entry.id}-d-${idx}`}
                  className={cn(
                    "inline-flex h-6 min-w-[26px] items-center justify-center rounded border px-1.5 font-mono text-xs font-bold",
                    entry.keepRule === "sum" || isChosen
                      ? val === 20 && entry.diceSides === 20
                        ? "border-primary bg-primary text-primary-foreground"
                        : val === 1 && entry.diceSides === 20
                          ? "border-red-500 bg-red-600 text-white"
                          : "border-foreground/40 bg-background text-foreground"
                      : "border-border/50 bg-muted/40 text-muted-foreground line-through opacity-60"
                  )}
                >
                  {val}
                </span>
              );
            })}

            {entry.modifier !== 0 && (
              <span className="pl-1 font-mono text-xs font-semibold text-muted-foreground">
                {entry.modifier > 0
                  ? `+ ${entry.modifier}`
                  : `- ${Math.abs(entry.modifier)}`}
              </span>
            )}
          </div>

          {!compact && entry.modifierBreakdown && (
            <p className="text-[11px] text-muted-foreground font-mono">
              {entry.modifierBreakdown}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end shrink-0">
          <div
            className={cn(
              "flex h-12 min-w-[54px] items-center justify-center rounded-lg border px-2.5 font-mono text-2xl font-extrabold",
              entry.isCritical
                ? "border-primary bg-primary/20 text-primary"
                : entry.isFumble
                  ? "border-red-500 bg-red-500/20 text-red-400"
                  : "border-border bg-background text-foreground"
            )}
          >
            {entry.total}
          </div>
          {entry.isCritical && (
            <span className="mt-1 flex items-center gap-0.5 font-condensed text-[11px] font-extrabold uppercase tracking-wider text-primary">
              <Sparkles className="h-3 w-3" />
              20 Natural
            </span>
          )}
          {entry.isFumble && (
            <span className="mt-1 flex items-center gap-0.5 font-condensed text-[11px] font-extrabold uppercase tracking-wider text-red-400">
              <AlertTriangle className="h-3 w-3" />
              Desastre
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
