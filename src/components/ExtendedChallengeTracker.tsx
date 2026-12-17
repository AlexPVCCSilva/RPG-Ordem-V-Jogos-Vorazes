import React, { useState } from "react";
import {
  CheckCircle2,
  Edit3,
  Flag,
  Minus,
  Plus,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge, Card, CardContent } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function ExtendedChallengeTracker() {
  const { session, state, updateChallenge } = useCampaign();
  const isGm = session?.role === "gm";
  const ch = state?.extendedChallenge;

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(ch?.title || "Fuga pelos Túneis");
  const [desc, setDesc] = useState(ch?.description || "");
  const [skills, setSkills] = useState(
    ch?.suggestedSkills || "Atletismo, Furtividade, Tecnologia"
  );
  const [dt, setDt] = useState(ch?.dt ?? 15);
  const [reqSucc, setReqSucc] = useState(ch?.requiredSuccesses ?? 5);
  const [maxFail, setMaxFail] = useState(ch?.maxFailures ?? 3);

  if (!ch) return null;
  if (!isGm && !ch.isActive) return null;

  const isVictory = ch.successes >= ch.requiredSuccesses;
  const isDefeat = ch.failures >= ch.maxFailures;

  async function handleSaveSetup(e: React.FormEvent) {
    e.preventDefault();
    await updateChallenge({
      isActive: true,
      title: title.trim() || "Desafio Estendido",
      description: desc.trim(),
      suggestedSkills: skills.trim(),
      dt: Number(dt) || 15,
      requiredSuccesses: Math.max(1, Number(reqSucc) || 5),
      maxFailures: Math.max(1, Number(maxFail) || 3),
      successes: 0,
      failures: 0,
    });
    setEditing(false);
  }

  return (
    <Card
      className={cn(
        "border backdrop-blur-md transition-all",
        !ch.isActive
          ? "border-dashed border-border bg-card/70"
          : isVictory
            ? "border-emerald-500/70 bg-emerald-950/25"
            : isDefeat
              ? "border-red-500/70 bg-red-950/25"
              : "border-primary/45 bg-card/90 shadow-lg"
      )}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            <h3 className="font-condensed text-lg font-extrabold uppercase tracking-wider text-foreground">
              {ch.isActive
                ? ch.title
                : "Teste Estendido / Perseguição (Inativo)"}
            </h3>
            {ch.isActive && (
              <Badge variant="gold" className="font-mono">
                DT {ch.dt}
              </Badge>
            )}
            {ch.isActive && isVictory && (
              <Badge variant="emerald" className="uppercase">
                <CheckCircle2 className="h-3 w-3" /> Desafio Vencido!
              </Badge>
            )}
            {ch.isActive && isDefeat && (
              <Badge variant="crimson" className="uppercase">
                <XCircle className="h-3 w-3" /> Falha Crítica!
              </Badge>
            )}
          </div>

          {isGm && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setTitle(ch.title);
                  setDesc(ch.description);
                  setSkills(ch.suggestedSkills);
                  setDt(ch.dt);
                  setReqSucc(ch.requiredSuccesses);
                  setMaxFail(ch.maxFailures);
                  setEditing((v) => !v);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" />
                {ch.isActive ? "Configurar" : "Iniciar Desafio / Perseguição"}
              </Button>

              {ch.isActive && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    title="Zerar contadores"
                    onClick={() =>
                      updateChallenge({ successes: 0, failures: 0 })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    title="Ocultar / Encerrar desafio"
                    onClick={() => updateChallenge({ isActive: false })}
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {editing && isGm && (
          <form
            onSubmit={handleSaveSetup}
            className="rounded-xl border border-primary/35 bg-background/80 p-3.5 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Título da Cena / Perseguição</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Perícias Sugeridas</Label>
                <Input
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Ex: Atletismo, Acrobacia, Furtividade"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-6 space-y-1">
                <Label>Objetivo / Consequência</Label>
                <Input
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="O que acontece se passarem ou falharem..."
                  className="h-8 text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label>DT</Label>
                <Input
                  type="number"
                  value={dt}
                  onChange={(e) => setDt(Number(e.target.value) || 15)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label>Sucessos</Label>
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={reqSucc}
                  onChange={(e) => setReqSucc(Number(e.target.value) || 5)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label>Falhas</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={maxFail}
                  onChange={(e) => setMaxFail(Number(e.target.value) || 3)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
            </div>

            <Button type="submit" size="sm" className="w-full h-8 text-xs">
              <Flag className="h-3.5 w-3.5" />
              Ativar Desafio na Mesa Geral
            </Button>
          </form>
        )}

        {ch.isActive && (
          <>
            {(ch.description || ch.suggestedSkills) && (
              <p className="text-xs text-muted-foreground">
                {ch.description}
                {ch.suggestedSkills && (
                  <span className="ml-1 text-primary font-semibold">
                    • Perícias: {ch.suggestedSkills}
                  </span>
                )}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Successes Track */}
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                  <span>SUCESSOS DO GRUPO</span>
                  <div className="flex items-center gap-1">
                    {isGm && (
                      <button
                        type="button"
                        onClick={() =>
                          updateChallenge({
                            successes: Math.max(0, ch.successes - 1),
                          })
                        }
                        className="rounded border border-border bg-background px-1 hover:bg-accent"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    )}
                    <span className="font-mono text-sm text-foreground px-1">
                      {ch.successes} / {ch.requiredSuccesses}
                    </span>
                    {isGm && (
                      <button
                        type="button"
                        onClick={() =>
                          updateChallenge({
                            successes: Math.min(
                              ch.requiredSuccesses,
                              ch.successes + 1
                            ),
                          })
                        }
                        className="rounded border border-border bg-background px-1 hover:bg-accent"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: ch.requiredSuccesses }).map((_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "h-2.5 flex-1 rounded-full transition-all",
                        i < ch.successes
                          ? "bg-emerald-500 shadow-xs shadow-emerald-500/50"
                          : "bg-muted"
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Failures Track */}
              <div className="rounded-xl border border-red-500/35 bg-red-500/5 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-red-400">
                  <span>FALHAS ACUMULADAS</span>
                  <div className="flex items-center gap-1">
                    {isGm && (
                      <button
                        type="button"
                        onClick={() =>
                          updateChallenge({
                            failures: Math.max(0, ch.failures - 1),
                          })
                        }
                        className="rounded border border-border bg-background px-1 hover:bg-accent"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                    )}
                    <span className="font-mono text-sm text-foreground px-1">
                      {ch.failures} / {ch.maxFailures}
                    </span>
                    {isGm && (
                      <button
                        type="button"
                        onClick={() =>
                          updateChallenge({
                            failures: Math.min(
                              ch.maxFailures,
                              ch.failures + 1
                            ),
                          })
                        }
                        className="rounded border border-border bg-background px-1 hover:bg-accent"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: ch.maxFailures }).map((_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "h-2.5 flex-1 rounded-full transition-all",
                        i < ch.failures
                          ? "bg-red-600 shadow-xs shadow-red-500/50"
                          : "bg-muted"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
