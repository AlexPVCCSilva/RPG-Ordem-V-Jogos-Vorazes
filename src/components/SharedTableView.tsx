import React, { useState } from "react";
import {
  Brain,
  Clock,
  ExternalLink,
  Flame,
  Heart,
  MapPin,
  Minus,
  MonitorPlay,
  Moon,
  Network,
  Plus,
  ScrollText,
  Shield,
  Star,
  Sun,
  Trash2,
  User,
  Users,
} from "lucide-react";
import {
  calculateSurvivorStats,
  type CharacterSheet,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { DiceRollerPanel } from "@/components/DiceRollerPanel";
import { InitiativeTracker } from "@/components/InitiativeTracker";
import { ExtendedChallengeTracker } from "@/components/ExtendedChallengeTracker";
import { SceneBackdropControl } from "@/components/SceneBackdropControl";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import { cn, formatTimeShort } from "@/lib/utils";

interface SharedTableViewProps {
  onInspectCharacter?: (characterId: string) => void;
}

export function SharedTableView({ onInspectCharacter }: SharedTableViewProps) {
  const { session, state, onlineUsers, updateCharacter, theme, apiFetch } = useCampaign();
  const [intelTab, setIntelTab] = useState<
    "lacos" | "npcs" | "locais" | "notas" | "diario"
  >("lacos");
  const [sceneModalOpen, setSceneModalOpen] = useState(false);

  if (!state) return null;

  const isGm = session?.role === "gm";
  const activeScene = state.activeScene;
  const visibleCharacters = state.characters.filter(
    (c) => c.visibleOnTable || isGm
  );

  function isCharacterOnline(characterId: string): boolean {
    return onlineUsers.some((u) => u.characterId === characterId);
  }

  async function adjustVital(
    char: CharacterSheet,
    field: "currentPv" | "currentPe" | "currentSan",
    delta: number,
    maxVal: number
  ) {
    const next = Math.max(0, Math.min(maxVal + 30, char[field] + delta));
    await updateCharacter(char.id, { [field]: next });
  }

  return (
    <div className="relative space-y-6">
      {/* Synchronized Full-Viewport Ambient Scene Backdrop */}
      {activeScene?.imageUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-500"
        >
          <img
            src={activeScene.imageUrl}
            alt=""
            className="h-full w-full object-cover scale-105 blur-[1px]"
          />
          <div
            className="absolute inset-0 transition-colors duration-500"
            style={{
              backgroundColor:
                theme === "light"
                  ? `rgba(243, 239, 228, ${(activeScene.overlayDim ?? 68) / 100})`
                  : `rgba(10, 11, 16, ${(activeScene.overlayDim ?? 68) / 100})`,
            }}
          />
        </div>
      )}

      <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT / MAIN TABLETOP AREA (8 cols): Scene Banner + Initiative + Party + World Intel */}
        <div className="xl:col-span-8 space-y-5">
          {/* Panoramic Scene Header Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-primary/35 bg-card/90 shadow-xl">
            {activeScene?.imageUrl && (
              <div className="relative h-36 sm:h-44 w-full overflow-hidden">
                <img
                  src={activeScene.imageUrl}
                  alt={activeScene.title || "Cenário Atual"}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="gold" className="uppercase tracking-widest">
                        Cenário em Cena
                      </Badge>
                      {activeScene.themeSync !== "none" && (
                        <Badge
                          variant="outline"
                          className="border-white/30 bg-black/50 text-white text-[10px]"
                        >
                          {activeScene.themeSync === "light" ? (
                            <Sun className="h-3 w-3 text-amber-300" />
                          ) : (
                            <Moon className="h-3 w-3 text-indigo-300" />
                          )}
                          Clima {activeScene.themeSync === "light" ? "Claro" : "Escuro"} Sincronizado
                        </Badge>
                      )}
                    </div>
                    <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-wide text-white">
                      {activeScene.title || state.currentSessionLabel}
                    </h2>
                    {activeScene.subtitle && (
                      <p className="text-xs sm:text-sm text-zinc-300">
                        {activeScene.subtitle}
                      </p>
                    )}
                  </div>

                  {isGm && (
                    <Dialog
                      open={sceneModalOpen}
                      onOpenChange={setSceneModalOpen}
                    >
                      <DialogTrigger asChild>
                        <Button variant="gold" size="sm" className="backdrop-blur-md bg-black/65">
                          <MonitorPlay className="h-4 w-4" />
                          Trocar Cenário / Clima
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-3xl p-0 border-0 bg-transparent shadow-none">
                        <DialogHeader className="sr-only">
                          <DialogTitle>Trocar Cenário da Mesa Geral</DialogTitle>
                          <DialogDescription>
                            Selecione a arte de fundo e o modo claro/escuro sincronizado.
                          </DialogDescription>
                        </DialogHeader>
                        <SceneBackdropControl
                          onSaved={() => setSceneModalOpen(false)}
                        />
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>
            )}

            {/* Online Presence Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-card/95 border-t border-border/60">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <strong className="text-foreground uppercase font-condensed tracking-wider text-sm">
                  {state.currentSessionLabel}
                </strong>
                <span>•</span>
                <span>{visibleCharacters.length} Sobreviventes na Mesa</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!activeScene?.imageUrl && isGm && (
                  <Dialog
                    open={sceneModalOpen}
                    onOpenChange={setSceneModalOpen}
                  >
                    <DialogTrigger asChild>
                      <Button variant="gold" size="sm" className="h-7 text-xs">
                        <MonitorPlay className="h-3.5 w-3.5" />
                        Projetar Cenário
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl p-0 border-0 bg-transparent shadow-none">
                      <DialogHeader className="sr-only">
                        <DialogTitle>Projetar Cenário</DialogTitle>
                        <DialogDescription>
                          Escolha uma imagem de cenário para a Mesa Geral.
                        </DialogDescription>
                      </DialogHeader>
                      <SceneBackdropControl
                        onSaved={() => setSceneModalOpen(false)}
                      />
                    </DialogContent>
                  </Dialog>
                )}

                {onlineUsers.map((u, idx) => (
                  <span
                    key={`${u.displayName}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {u.role === "gm"
                      ? `Mestre (${u.displayName})`
                      : u.displayName}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Real-Time Combat Initiative & Turn Order Tracker */}
          <InitiativeTracker />

          {/* Extended Skill Challenge / Pursuit Scene Tracker */}
          <ExtendedChallengeTracker />

        {/* Party Grid: All Characters' Portraits & Summarized Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleCharacters.map((char) => {
            const stats = calculateSurvivorStats(char.attributes, char.stage, {
              origin: char.origin,
              pvBonus: char.pvBonus,
              peBonus: char.peBonus,
              sanBonus: char.sanBonus,
              defenseEquip: char.defenseEquip,
              defenseOthers: char.defenseOthers,
            });

            const canEditThisCard =
              isGm || session?.characterId === char.id;
            const online = isCharacterOnline(char.id);
            const pvPct = Math.min(
              100,
              Math.max(0, Math.round((char.currentPv / stats.maxPv) * 100))
            );
            const pePct = Math.min(
              100,
              Math.max(0, Math.round((char.currentPe / stats.maxPe) * 100))
            );
            const sanPct = Math.min(
              100,
              Math.max(0, Math.round((char.currentSan / stats.maxSan) * 100))
            );

            const isDying = char.currentPv <= 0;
            const isWounded =
              char.currentPv > 0 && char.currentPv <= Math.floor(stats.maxPv / 2);

            return (
              <Card
                key={char.id}
                className={cn(
                  "overflow-hidden transition-all duration-200",
                  session?.characterId === char.id
                    ? "border-primary/60 shadow-lg"
                    : "border-border hover:border-primary/35",
                  !char.visibleOnTable && "opacity-65 border-dashed"
                )}
              >
                <CardContent className="p-0">
                  <div className="flex flex-col sm:flex-row">
                    {/* Portrait Thumbnail */}
                    <div className="relative sm:w-36 shrink-0 aspect-[4/3] sm:aspect-auto bg-black/50 overflow-hidden border-b sm:border-b-0 sm:border-r border-border">
                      {char.portraitUrl ? (
                        <img
                          src={char.portraitUrl}
                          alt={char.characterName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <User className="h-10 w-10 opacity-40" />
                        </div>
                      )}

                      {/* Online status indicator */}
                      <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            online ? "bg-emerald-400" : "bg-zinc-500"
                          )}
                        />
                        {online ? "Online" : "Offline"}
                      </div>

                      {/* Defense Shield Badge */}
                      <div
                        title="Defesa Total"
                        className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md border border-primary/50 bg-black/80 px-2 py-0.5 font-mono text-xs font-bold text-primary"
                      >
                        <Shield className="h-3 w-3" />
                        {stats.defense}
                      </div>
                    </div>

                    {/* Right Info & Status Bars */}
                    <div className="flex-1 p-3.5 space-y-3 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-condensed text-xl font-bold uppercase tracking-wide text-foreground">
                            {char.characterName}
                          </h3>
                          <p className="truncate text-xs text-muted-foreground">
                            {char.playerName} •{" "}
                            <span className="text-primary font-semibold">
                              {char.district || "Sem Distrito"}
                            </span>{" "}
                            • {char.stage}º Estágio
                          </p>
                        </div>

                        {canEditThisCard && onInspectCharacter && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs shrink-0"
                            onClick={() => onInspectCharacter(char.id)}
                          >
                            <ExternalLink className="h-3 w-3" />
                            Ficha
                          </Button>
                        )}
                      </div>

                      {/* Status & Active Conditions */}
                      <div className="flex flex-wrap gap-1">
                        <Badge
                          variant="gold"
                          className="text-[10px] py-0 font-mono"
                          title="Favor dos Patrocinadores da Capital"
                        >
                          <Star className="h-2.5 w-2.5 fill-primary text-primary" />
                          Favor {char.sponsorFavor ?? 35}%
                        </Badge>
                        {char.statusLabel && (
                          <Badge variant="outline" className="text-[10px] py-0">
                            {char.statusLabel}
                          </Badge>
                        )}
                        {isDying && (
                          <Badge variant="crimson" className="text-[10px] py-0">
                            MORRENDO
                          </Badge>
                        )}
                        {!isDying && isWounded && (
                          <Badge variant="crimson" className="text-[10px] py-0">
                            MACHUCADO
                          </Badge>
                        )}
                        {char.conditions.map((cond) => (
                          <Badge
                            key={cond}
                            variant="crimson"
                            className="text-[10px] py-0"
                          >
                            {cond}
                          </Badge>
                        ))}
                      </div>

                      {/* Compact Live Vitals Bars (PV, PE, SAN) */}
                      <div className="space-y-2 pt-0.5">
                        {/* PV */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-bold text-red-400">
                              <Heart className="h-3 w-3" /> PV
                            </span>
                            <div className="flex items-center gap-1">
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Diminuir PV"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentPv",
                                      -1,
                                      stats.maxPv
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                              )}
                              <span className="font-mono font-bold text-foreground min-w-[46px] text-center">
                                {char.currentPv}/{stats.maxPv}
                              </span>
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Aumentar PV"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentPv",
                                      +1,
                                      stats.maxPv
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-red-600 transition-all duration-300"
                              style={{ width: `${pvPct}%` }}
                            />
                          </div>
                        </div>

                        {/* PE */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-bold text-amber-400">
                              <Flame className="h-3 w-3" /> PE
                            </span>
                            <div className="flex items-center gap-1">
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Diminuir PE"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentPe",
                                      -1,
                                      stats.maxPe
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                              )}
                              <span className="font-mono font-bold text-foreground min-w-[46px] text-center">
                                {char.currentPe}/{stats.maxPe}
                              </span>
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Aumentar PE"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentPe",
                                      +1,
                                      stats.maxPe
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-300"
                              style={{ width: `${pePct}%` }}
                            />
                          </div>
                        </div>

                        {/* SAN */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-bold text-indigo-400">
                              <Brain className="h-3 w-3" /> SAN
                            </span>
                            <div className="flex items-center gap-1">
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Diminuir SAN"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentSan",
                                      -1,
                                      stats.maxSan
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                              )}
                              <span className="font-mono font-bold text-foreground min-w-[46px] text-center">
                                {char.currentSan}/{stats.maxSan}
                              </span>
                              {canEditThisCard && (
                                <button
                                  type="button"
                                  aria-label="Aumentar SAN"
                                  onClick={() =>
                                    adjustVital(
                                      char,
                                      "currentSan",
                                      +1,
                                      stats.maxSan
                                    )
                                  }
                                  className="rounded border border-border px-1 hover:bg-accent"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                              style={{ width: `${sanPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Shared Campaign World Board (Revealed Bonds, NPCs, Locations & Public Notes) */}
        <Card className="border-border">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Network className="h-5 w-5 text-primary" />
              Arquivos &amp; Conhecimentos da Mesa
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <Tabs
              value={intelTab}
              onValueChange={(v) =>
                setIntelTab(
                  v as "lacos" | "npcs" | "locais" | "notas" | "diario"
                )
              }
            >
              <TabsList className="flex flex-wrap h-auto">
                <TabsTrigger value="lacos">
                  <Network className="h-3.5 w-3.5" />
                  Laços ({state.bonds.length})
                </TabsTrigger>
                <TabsTrigger value="npcs">
                  <Users className="h-3.5 w-3.5" />
                  NPCs ({state.npcs.length})
                </TabsTrigger>
                <TabsTrigger value="locais">
                  <MapPin className="h-3.5 w-3.5" />
                  Distritos &amp; Locais ({state.locations.length})
                </TabsTrigger>
                <TabsTrigger value="notas">
                  <ScrollText className="h-3.5 w-3.5" />
                  Mural &amp; Pistas ({state.notes.length})
                </TabsTrigger>
                <TabsTrigger value="diario">
                  <Clock className="h-3.5 w-3.5" />
                  Diário da Sessão ({(state.sessionLogs ?? []).length})
                </TabsTrigger>
              </TabsList>

              {/* Public Bonds */}
              <TabsContent value="lacos">
                {state.bonds.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum laço público revelado pelo Mestre até o momento.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {state.bonds.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-lg border border-border bg-background/55 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-condensed text-sm font-bold uppercase text-foreground">
                            {b.sourceName} ↔ {b.targetName}
                          </span>
                          <Badge variant="gold" className="uppercase text-[10px]">
                            {b.relationType} • Nv.{b.intensity}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {b.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Public NPCs */}
              <TabsContent value="npcs">
                {state.npcs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum NPC revelado na mesa ainda.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {state.npcs.map((npc) => (
                      <div
                        key={npc.id}
                        className="flex gap-3 rounded-lg border border-border bg-background/55 p-3"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-muted flex items-center justify-center">
                          {npc.portraitUrl ? (
                            <img
                              src={npc.portraitUrl}
                              alt={npc.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <User className="h-6 w-6 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="truncate font-condensed text-base font-bold uppercase text-foreground">
                              {npc.name}
                            </h4>
                            <Badge variant="outline" className="text-[10px]">
                              {npc.status}
                            </Badge>
                          </div>
                          <p className="text-xs font-medium text-primary">
                            {npc.title}
                            {npc.factionOrDistrict
                              ? ` • ${npc.factionOrDistrict}`
                              : ""}
                          </p>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {npc.publicSummary}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Public Locations */}
              <TabsContent value="locais">
                {state.locations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum local ou distrito revelado ainda.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {state.locations.map((loc) => (
                      <div
                        key={loc.id}
                        className="rounded-lg border border-border bg-background/55 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-condensed text-base font-bold uppercase text-foreground">
                            {loc.name}
                          </h4>
                          <Badge
                            variant={
                              loc.dangerLevel === "Letal" ||
                              loc.dangerLevel === "Hostil"
                                ? "crimson"
                                : "gold"
                            }
                            className="text-[10px]"
                          >
                            {loc.category} • {loc.dangerLevel}
                          </Badge>
                        </div>
                        {loc.controllingFaction && (
                          <p className="text-xs font-medium text-primary">
                            Controle: {loc.controllingFaction}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {loc.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Public Notes */}
              <TabsContent value="notas">
                {state.notes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nenhuma anotação pública compartilhada.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {state.notes.map((note) => (
                      <div
                        key={note.id}
                        className="rounded-lg border border-border bg-background/55 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-condensed text-base font-bold uppercase text-foreground">
                            {note.title}
                          </h4>
                          <Badge variant="gold" className="text-[10px]">
                            {note.category}
                          </Badge>
                        </div>
                        <p className="whitespace-pre-line text-xs text-muted-foreground leading-relaxed">
                          {note.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Session Automatic Event Log */}
              <TabsContent value="diario">
                <div className="space-y-2">
                  {isGm && (state.sessionLogs?.length ?? 0) > 0 && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          apiFetch("/api/gm/logs", { method: "DELETE" })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Limpar Diário
                      </Button>
                    </div>
                  )}

                  {(state.sessionLogs ?? []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Nenhum evento registrado no diário desta sessão ainda.
                    </p>
                  ) : (
                    <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                      {(state.sessionLogs ?? []).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/55 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge
                              variant={
                                log.category === "combate" ||
                                log.category === "vital"
                                  ? "crimson"
                                  : log.category === "patrocinio"
                                    ? "gold"
                                    : "outline"
                              }
                              className="text-[9px] uppercase py-0 shrink-0"
                            >
                              {log.category}
                            </Badge>
                            <span className="text-foreground">{log.text}</span>
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                            {formatTimeShort(log.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* RIGHT COLUMN (4 cols): Real-Time Integrated Dice Roller & Shared Feed */}
      <div className="xl:col-span-4">
        <DiceRollerPanel />
      </div>
      </div>
    </div>
  );
}
