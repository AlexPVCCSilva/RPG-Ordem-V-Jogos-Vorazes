import React, { useRef, useState } from "react";
import {
  Activity,
  Brain,
  Camera,
  Flame,
  Heart,
  Link2,
  Plus,
  Shield,
  Sparkles,
  Star,
  User,
  X,
} from "lucide-react";
import {
  PRESET_CONDITIONS,
  calculateSurvivorStats,
  type CharacterSheet,
} from "../../shared/rpg";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/primitives";
import { cn, fileToDataUrl } from "@/lib/utils";

interface CharacterVisualPanelProps {
  character: CharacterSheet;
  readOnly?: boolean;
  onUpdate: (patch: Partial<CharacterSheet>) => Promise<void>;
}

export function CharacterVisualPanel({
  character,
  readOnly = false,
  onUpdate,
}: CharacterVisualPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [portraitUrlDraft, setPortraitUrlDraft] = useState(
    character.portraitUrl
  );
  const [appearanceDraft, setAppearanceDraft] = useState(character.appearance);
  const [statusDraft, setStatusDraft] = useState(character.statusLabel);
  const [customCondition, setCustomCondition] = useState("");
  const [portraitDialogOpen, setPortraitDialogOpen] = useState(false);

  const stats = calculateSurvivorStats(character.attributes, character.stage, {
    origin: character.origin,
    pvBonus: character.pvBonus,
    peBonus: character.peBonus,
    sanBonus: character.sanBonus,
    defenseEquip: character.defenseEquip,
    defenseOthers: character.defenseOthers,
  });

  const pvPct = Math.max(
    0,
    Math.min(100, Math.round((character.currentPv / stats.maxPv) * 100))
  );
  const pePct = Math.max(
    0,
    Math.min(100, Math.round((character.currentPe / stats.maxPe) * 100))
  );
  const sanPct = Math.max(
    0,
    Math.min(100, Math.round((character.currentSan / stats.maxSan) * 100))
  );

  const isWounded =
    character.currentPv > 0 && character.currentPv <= Math.floor(stats.maxPv / 2);
  const isDying = character.currentPv <= 0;
  const isShakenSanity =
    character.currentSan > 0 &&
    character.currentSan <= Math.floor(stats.maxSan / 2);
  const isMadness = character.currentSan <= 0;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setPortraitUrlDraft(dataUrl);
    await onUpdate({ portraitUrl: dataUrl });
    setPortraitDialogOpen(false);
  }

  async function toggleCondition(cond: string) {
    if (readOnly) return;
    const exists = character.conditions.includes(cond);
    const next = exists
      ? character.conditions.filter((c) => c !== cond)
      : [...character.conditions, cond];
    await onUpdate({ conditions: next });
  }

  async function addCustomCondition(e: React.FormEvent) {
    e.preventDefault();
    const clean = customCondition.trim();
    if (!clean || readOnly) return;
    if (!character.conditions.includes(clean)) {
      await onUpdate({ conditions: [...character.conditions, clean] });
    }
    setCustomCondition("");
  }

  return (
    <Card className="overflow-hidden border-primary/25 bg-card/90 shadow-xl">
      <CardContent className="p-0">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Portrait Showcase Column */}
          <div className="relative lg:col-span-4 xl:col-span-3 bg-muted/40 border-b lg:border-b-0 lg:border-r border-border flex flex-col">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-black/40">
              {character.portraitUrl ? (
                <img
                  src={character.portraitUrl}
                  alt={`Retrato de ${character.characterName}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                  <User className="h-14 w-14 opacity-40" />
                  <span className="text-xs uppercase tracking-widest">
                    Sem Retrato
                  </span>
                </div>
              )}

              {/* District & Stage Floating Header */}
              <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent p-3">
                <Badge variant="gold" className="uppercase tracking-wider">
                  {character.district || "Sem Distrito"}
                </Badge>
                <Badge variant="default" className="font-mono">
                  Estágio {character.stage}
                </Badge>
              </div>

              {/* Automatic State Warning Overlay */}
              {(isDying || isWounded || isMadness) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-3 py-2 flex flex-wrap gap-1.5">
                  {isDying && <Badge variant="crimson">MORRENDO (0 PV)</Badge>}
                  {!isDying && isWounded && (
                    <Badge variant="crimson">MACHUCADO (≤50% PV)</Badge>
                  )}
                  {isMadness && (
                    <Badge variant="indigo">ENLOUQUECENDO (0 SAN)</Badge>
                  )}
                </div>
              )}

              {/* Edit Portrait Button */}
              {!readOnly && (
                <Dialog
                  open={portraitDialogOpen}
                  onOpenChange={setPortraitDialogOpen}
                >
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-md border border-white/20 bg-black/75 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Arte / Retrato
                    </button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Arte / Retrato do Personagem</DialogTitle>
                      <DialogDescription>
                        Envie uma imagem do seu dispositivo ou cole o link direto
                        da arte do seu Sobrevivente.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <Label>Enviar arquivo de imagem</Label>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Camera className="h-4 w-4 text-primary" />
                          Escolher Imagem do Computador
                        </Button>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="portrait-url-input">
                          Ou URL da Imagem
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            id="portrait-url-input"
                            placeholder="https://..."
                            value={portraitUrlDraft}
                            onChange={(e) =>
                              setPortraitUrlDraft(e.target.value)
                            }
                          />
                          <Button
                            type="button"
                            onClick={async () => {
                              await onUpdate({
                                portraitUrl: portraitUrlDraft.trim(),
                              });
                              setPortraitDialogOpen(false);
                            }}
                          >
                            <Link2 className="h-4 w-4" />
                            Salvar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>

          {/* Right Character Summary, Vitals, Appearance & Conditions */}
          <div className="lg:col-span-8 xl:col-span-9 p-5 flex flex-col justify-between space-y-5">
            {/* Top Identity Row */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-foreground">
                    {character.characterName}
                  </h2>
                  <Badge variant="gold">
                    <Sparkles className="h-3 w-3" />
                    Classe: Sobrevivente
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-primary/40 text-primary font-mono"
                    title="Favor / Popularidade com Patrocinadores da Capital"
                  >
                    <Star className="h-3 w-3 fill-primary text-primary" />
                    Favor Capital: {character.sponsorFavor ?? 35}%
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Jogador: <strong className="text-foreground">{character.playerName}</strong>
                  {" • "}Origem:{" "}
                  <strong className="text-foreground">
                    {character.origin || "Não definida"}
                  </strong>
                  {character.districtDetail
                    ? ` • ${character.districtDetail}`
                    : ""}
                </p>
                {character.concept && (
                  <p className="mt-1.5 max-w-2xl text-xs text-muted-foreground/90 italic leading-relaxed">
                    &ldquo;{character.concept}&rdquo;
                  </p>
                )}
              </div>

              {/* Current Status Tag */}
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                {readOnly ? (
                  <Badge variant="outline">{character.statusLabel}</Badge>
                ) : (
                  <Input
                    aria-label="Status atual do personagem"
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value)}
                    onBlur={() => {
                      if (statusDraft !== character.statusLabel) {
                        onUpdate({ statusLabel: statusDraft });
                      }
                    }}
                    placeholder="Status (ex: Em Alerta, Ferido)"
                    className="h-8 w-44 text-xs font-semibold"
                  />
                )}
              </div>
            </div>

            {/* Live Vitals HUD Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {/* PV Bar */}
              <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1.5 text-red-400">
                    <Heart className="h-3.5 w-3.5" />
                    Pontos de Vida
                  </span>
                  <span className="font-mono text-sm text-foreground">
                    {character.currentPv} / {stats.maxPv}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-red-600 transition-all duration-300"
                    style={{ width: `${pvPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  Auto: 8 + {character.attributes.vig} VIG +{" "}
                  {(character.stage - 1) * 2} Est.
                </p>
              </div>

              {/* PE Bar */}
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <Flame className="h-3.5 w-3.5" />
                    Esforço (PE)
                  </span>
                  <span className="font-mono text-sm text-foreground">
                    {character.currentPe} / {stats.maxPe}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${pePct}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  Auto: 2 + {character.attributes.pre} PRE +{" "}
                  {character.stage - 1} Est. • Limite {stats.peLimitPerTurn}/turno
                </p>
              </div>

              {/* SAN Bar */}
              <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1.5 text-indigo-400">
                    <Brain className="h-3.5 w-3.5" />
                    Sanidade (SAN)
                  </span>
                  <span className="font-mono text-sm text-foreground">
                    {character.currentSan} / {stats.maxSan}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      isShakenSanity ? "bg-purple-500" : "bg-indigo-500"
                    )}
                    style={{ width: `${sanPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  Auto: 8 + {(character.stage - 1) * 2} Est.
                </p>
              </div>

              {/* Defesa Box */}
              <div className="rounded-lg border border-border bg-muted/30 p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-primary" />
                    Defesa Total
                  </span>
                  <span className="font-mono text-xl font-extrabold text-primary">
                    {stats.defense}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  10 + {character.attributes.agi} AGI + {character.defenseEquip}{" "}
                  Equip + {character.defenseOthers} Outros
                </p>
              </div>
            </div>

            {/* Appearance & Active Conditions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Appearance */}
              <div className="space-y-1.5">
                <Label htmlFor={`appearance-${character.id}`}>
                  Aparência, Trajes &amp; Sinais Visuais
                </Label>
                {readOnly ? (
                  <p className="rounded-md border border-border bg-background/50 p-2.5 text-sm text-muted-foreground min-h-[74px]">
                    {character.appearance || "Sem descrição visual cadastrada."}
                  </p>
                ) : (
                  <Textarea
                    id={`appearance-${character.id}`}
                    rows={3}
                    value={appearanceDraft}
                    onChange={(e) => setAppearanceDraft(e.target.value)}
                    onBlur={() => {
                      if (appearanceDraft !== character.appearance) {
                        onUpdate({ appearance: appearanceDraft });
                      }
                    }}
                    placeholder="Descreva a aparência, idade, vestimentas, cicatrizes e postura do personagem..."
                    className="min-h-[74px] resize-none text-xs leading-relaxed"
                  />
                )}
              </div>

              {/* Conditions */}
              <div className="space-y-2">
                <Label>Condições Atuais em Cena</Label>
                <div className="flex flex-wrap gap-1.5">
                  {character.conditions.length === 0 && (
                    <span className="text-xs text-muted-foreground italic">
                      Nenhuma condição negativa ou estado especial ativo.
                    </span>
                  )}
                  {character.conditions.map((cond) => (
                    <Badge
                      key={cond}
                      variant="crimson"
                      className="gap-1 pr-1.5 py-0.5"
                    >
                      <span>{cond}</span>
                      {!readOnly && (
                        <button
                          type="button"
                          aria-label={`Remover condição ${cond}`}
                          onClick={() => toggleCondition(cond)}
                          className="rounded hover:bg-red-500/30 p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>

                {!readOnly && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {PRESET_CONDITIONS.filter(
                        (c) => !character.conditions.includes(c)
                      )
                        .slice(0, 7)
                        .map((cond) => (
                          <button
                            key={cond}
                            type="button"
                            onClick={() => toggleCondition(cond)}
                            className="rounded border border-border bg-background/60 px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                          >
                            + {cond}
                          </button>
                        ))}
                    </div>

                    <form onSubmit={addCustomCondition} className="flex gap-1.5">
                      <Input
                        value={customCondition}
                        onChange={(e) => setCustomCondition(e.target.value)}
                        placeholder="Adicionar condição personalizada..."
                        className="h-7 text-xs"
                      />
                      <Button type="submit" size="sm" variant="outline" className="h-7 px-2.5">
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
