import React, { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Flame,
  Plus,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import {
  SURVIVOR_PATH_OPTIONS,
  SURVIVOR_PRESET_ABILITIES,
  calculateSurvivorStats,
  type CharacterSheet,
  type SurvivorAbility,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface SurvivorAbilitiesPanelProps {
  character: CharacterSheet;
  readOnly?: boolean;
  onApplyRollBonus?: (bonus: number, abilityName: string) => void;
}

export function SurvivorAbilitiesPanel({
  character,
  readOnly = false,
  onApplyRollBonus,
}: SurvivorAbilitiesPanelProps) {
  const { updateCharacter, useAbility } = useCampaign();

  const [showCatalog, setShowCatalog] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Custom Ability Form State
  const [customName, setCustomName] = useState("");
  const [customCost, setCustomCost] = useState(1);
  const [customBonus, setCustomBonus] = useState(0);
  const [customStage, setCustomStage] = useState(1);
  const [customDesc, setCustomDesc] = useState("");

  const abilities = character.abilities ?? [];
  const stats = calculateSurvivorStats(character.attributes, character.stage, {
    origin: character.origin,
    peBonus: character.peBonus,
  });

  function showMsg(type: "ok" | "err", text: string) {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4200);
  }

  async function handleSelectPath(nextPathLabel: string) {
    if (readOnly) return;
    await updateCharacter(character.id, { survivorPath: nextPathLabel });
  }

  async function handleActivateAbility(ability: SurvivorAbility) {
    if (readOnly || ability.peCost <= 0) return;
    setActivatingId(ability.id);
    try {
      const used = await useAbility(character.id, ability.id);
      if (used.rollBonus && used.rollBonus !== 0 && onApplyRollBonus) {
        onApplyRollBonus(used.rollBonus, used.name);
        showMsg(
          "ok",
          `${used.name} ativada (-${used.peCost} PE)! Bônus +${used.rollBonus} pronto na próxima rolagem da ficha.`
        );
      } else {
        showMsg("ok", `${used.name} ativada! (-${used.peCost} PE descontado)`);
      }
    } catch (err) {
      showMsg(
        "err",
        err instanceof Error ? err.message : "Erro ao ativar habilidade."
      );
    } finally {
      setActivatingId(null);
    }
  }

  async function handleAddPreset(
    preset: (typeof SURVIVOR_PRESET_ABILITIES)[number]
  ) {
    if (readOnly) return;
    if (abilities.some((a) => a.name.toLowerCase() === preset.name.toLowerCase())) {
      showMsg("err", `A habilidade "${preset.name}" já está na ficha.`);
      return;
    }
    const next: SurvivorAbility = {
      ...preset,
      id: `ab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    await updateCharacter(character.id, {
      abilities: [...abilities, next],
    });
    showMsg("ok", `"${preset.name}" adicionada à ficha!`);
  }

  async function handleCreateCustomAbility(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || !customName.trim()) return;
    const next: SurvivorAbility = {
      id: `ab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: customName.trim(),
      path: character.survivorPath || "Sobrevivente",
      stageRequired: Math.max(1, Number(customStage) || 1),
      peCost: Math.max(0, Number(customCost) || 0),
      rollBonus: Number(customBonus) || 0,
      description:
        customDesc.trim() || "Poder ou habilidade especial de Sobrevivente.",
    };
    await updateCharacter(character.id, {
      abilities: [...abilities, next],
    });
    setCustomName("");
    setCustomDesc("");
    setCustomBonus(0);
    setShowCustomForm(false);
    showMsg("ok", `Habilidade "${next.name}" criada!`);
  }

  async function handleRemoveAbility(id: string) {
    if (readOnly) return;
    await updateCharacter(character.id, {
      abilities: abilities.filter((a) => a.id !== id),
    });
  }

  return (
    <Card className="mx-auto w-full max-w-[1060px] border-primary/25 bg-card/90 shadow-lg">
      <CardHeader className="border-b border-border pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Zap className="h-5 w-5 text-amber-400" />
              Trilha de Sobrevivente &amp; Poderes (Gasto Automático de PE)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              PE Disponível:{" "}
              <strong className="font-mono text-amber-400">
                {character.currentPe} / {stats.maxPe} PE
              </strong>{" "}
              • Limite por Rodada ({character.stage}º Estágio):{" "}
              <strong className="font-mono text-foreground">
                {stats.peLimitPerTurn} PE/turno
              </strong>
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowCatalog((v) => !v);
                  setShowCustomForm(false);
                }}
              >
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                Biblioteca de Trilhas
              </Button>
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={() => {
                  setShowCustomForm((v) => !v);
                  setShowCatalog(false);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Poder
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {/* Path Selector Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SURVIVOR_PATH_OPTIONS.map((opt) => {
            const isSelected =
              character.survivorPath?.toLowerCase() ===
                opt.label.toLowerCase() ||
              character.survivorPath?.toLowerCase() === opt.id.toLowerCase();
            return (
              <button
                key={opt.id}
                type="button"
                disabled={readOnly}
                onClick={() => handleSelectPath(opt.label)}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-all",
                  isSelected
                    ? "border-primary bg-primary/15 shadow-xs"
                    : "border-border bg-background/50 hover:border-primary/40"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-condensed text-sm font-bold uppercase tracking-wider text-foreground">
                    Trilha: {opt.label}
                  </span>
                  {isSelected && (
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2">
                  {opt.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            role="status"
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium",
              feedback.type === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            )}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Preset Catalog Drawer */}
        {showCatalog && !readOnly && (
          <div className="rounded-xl border border-primary/30 bg-background/75 p-3.5 space-y-2.5">
            <p className="font-condensed text-xs font-bold uppercase tracking-widest text-primary">
              Habilidades Sugeridas de Sobrevivente — Clique para adicionar à
              ficha
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {SURVIVOR_PRESET_ABILITIES.map((preset) => (
                <div
                  key={preset.name}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card p-2.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-condensed text-sm font-bold uppercase text-foreground">
                        {preset.name}
                      </span>
                      <Badge variant="gold" className="text-[10px] py-0">
                        {preset.path} • {preset.stageRequired}º Est.
                      </Badge>
                      <Badge variant="outline" className="text-[10px] py-0 font-mono">
                        {preset.peCost > 0 ? `${preset.peCost} PE` : "Passiva"}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {preset.description}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs shrink-0"
                    onClick={() => handleAddPreset(preset)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Custom Ability Builder Form */}
        {showCustomForm && !readOnly && (
          <form
            onSubmit={handleCreateCustomAbility}
            className="rounded-xl border border-primary/30 bg-background/75 p-3.5 space-y-3"
          >
            <p className="font-condensed text-xs font-bold uppercase tracking-widest text-primary">
              Criar Habilidade ou Poder Personalizado
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-2 space-y-1">
                <Label>Nome da Habilidade *</Label>
                <Input
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ex: Instinto da Arena"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Custo em PE (0 = Passiva)</Label>
                <Input
                  type="number"
                  min={0}
                  max={15}
                  value={customCost}
                  onChange={(e) => setCustomCost(Number(e.target.value) || 0)}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Bônus na Próx. Rolagem</Label>
                <Input
                  type="number"
                  min={-10}
                  max={20}
                  value={customBonus}
                  onChange={(e) => setCustomBonus(Number(e.target.value) || 0)}
                  placeholder="Ex: +2"
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div className="sm:col-span-3 space-y-1">
                <Label>Efeito / Descrição</Label>
                <Textarea
                  rows={2}
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="Descreva o efeito mecânico e narrativo..."
                  className="min-h-[56px] text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>Estágio Req.</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={customStage}
                    onChange={(e) =>
                      setCustomStage(Number(e.target.value) || 1)
                    }
                    className="h-8 w-16 font-mono text-xs"
                  />
                  <Button type="submit" size="sm" className="h-8 flex-1 text-xs">
                    Salvar
                  </Button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Active Character Abilities List */}
        {abilities.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
            Nenhuma habilidade cadastrada nesta ficha. Abra a{" "}
            <strong className="text-foreground">Biblioteca de Trilhas</strong>{" "}
            acima para adicionar poderes de Sobrevivente!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {abilities.map((ab) => {
              const notEnoughPe = character.currentPe < ab.peCost;
              const overTurnLimit = ab.peCost > stats.peLimitPerTurn;
              return (
                <div
                  key={ab.id}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-background/60 p-3.5 transition-colors hover:border-primary/35"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="font-condensed text-base font-bold uppercase tracking-wide text-foreground">
                          {ab.name}
                        </h4>
                        <Badge variant="gold" className="text-[10px] py-0">
                          {ab.path} • {ab.stageRequired}º Est.
                        </Badge>
                        {ab.rollBonus ? (
                          <Badge variant="emerald" className="text-[10px] py-0 font-mono">
                            +{ab.rollBonus} Teste
                          </Badge>
                        ) : null}
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          aria-label={`Remover habilidade ${ab.name}`}
                          onClick={() => handleRemoveAbility(ab.id)}
                          className="text-muted-foreground hover:text-destructive p-0.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {ab.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                    {ab.peCost === 0 ? (
                      <Badge variant="outline" className="uppercase text-[10px]">
                        Habilidade Passiva
                      </Badge>
                    ) : (
                      <>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          Custo:{" "}
                          <strong className="text-amber-400">
                            {ab.peCost} PE
                          </strong>
                          {overTurnLimit && (
                            <span className="ml-1 text-amber-300/80">
                              (Acima do limite {stats.peLimitPerTurn}/turno)
                            </span>
                          )}
                        </span>

                        {!readOnly && (
                          <Button
                            type="button"
                            size="sm"
                            variant={notEnoughPe ? "outline" : "default"}
                            disabled={
                              notEnoughPe || activatingId === ab.id
                            }
                            onClick={() => handleActivateAbility(ab)}
                            className="h-7 px-3 text-xs font-condensed uppercase tracking-wider"
                          >
                            <Flame className="h-3.5 w-3.5" />
                            {notEnoughPe
                              ? "Sem PE"
                              : activatingId === ab.id
                                ? "Ativando..."
                                : `Usar (-${ab.peCost} PE)`}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
