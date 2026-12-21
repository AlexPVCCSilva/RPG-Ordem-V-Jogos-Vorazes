import React, { useState } from "react";
import {
  ArrowDownWideNarrow,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  EyeOff,
  Heart,
  Minus,
  Plus,
  Skull,
  Swords,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import {
  calculateSurvivorStats,
  type InitiativeCombatant,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge, Card, CardContent } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function InitiativeTracker() {
  const {
    session,
    state,
    updateInitiative,
    rollAllInitiative,
    rollDice,
  } = useCampaign();

  const [showAddVillain, setShowAddVillain] = useState(false);
  const [selectedNpcId, setSelectedNpcId] = useState("");
  const [villainName, setVillainName] = useState("");
  const [villainInit, setVillainInit] = useState(15);
  const [villainInitMod, setVillainInitMod] = useState(5);
  const [villainHp, setVillainHp] = useState(30);
  const [villainShowHp, setVillainShowHp] = useState(false);

  if (!state) return null;

  const isGm = session?.role === "gm";
  const tracker = state.initiative || {
    isActive: false,
    round: 1,
    currentTurnIndex: 0,
    combatants: [],
  };

  // Hide empty inactive tracker from players so screen stays clean outside combat
  if (!isGm && !tracker.isActive && tracker.combatants.length === 0) {
    return null;
  }

  const activeCombatant = tracker.combatants[tracker.currentTurnIndex];

  async function handleNextTurn() {
    if (!isGm || tracker.combatants.length === 0) return;
    const nextIdx = (tracker.currentTurnIndex + 1) % tracker.combatants.length;
    const nextRound = nextIdx === 0 ? tracker.round + 1 : tracker.round;
    await updateInitiative({
      isActive: true,
      currentTurnIndex: nextIdx,
      round: nextRound,
    });
  }

  async function handlePrevTurn() {
    if (!isGm || tracker.combatants.length === 0) return;
    const prevIdx =
      (tracker.currentTurnIndex - 1 + tracker.combatants.length) %
      tracker.combatants.length;
    const prevRound =
      tracker.currentTurnIndex === 0
        ? Math.max(1, tracker.round - 1)
        : tracker.round;
    await updateInitiative({
      currentTurnIndex: prevIdx,
      round: prevRound,
    });
  }

  async function handleSortCombatants() {
    if (!isGm) return;
    const activeId = activeCombatant?.id;
    const sorted = [...tracker.combatants].sort(
      (a, b) => b.initiative - a.initiative
    );
    const nextIdx = activeId
      ? Math.max(
          0,
          sorted.findIndex((c) => c.id === activeId)
        )
      : 0;
    await updateInitiative({
      combatants: sorted,
      currentTurnIndex: nextIdx,
    });
  }

  async function handleAddAllPlayersManual() {
    if (!isGm) return;
    const existingIds = new Set(
      tracker.combatants.map((c) => c.characterId).filter(Boolean)
    );
    const additions: InitiativeCombatant[] = state!.characters
      .filter((c) => c.visibleOnTable && !existingIds.has(c.id))
      .map((c) => ({
        id: `comb-${c.id}`,
        name: c.characterName,
        kind: "character" as const,
        characterId: c.id,
        portraitUrl: c.portraitUrl,
        initiative: 10 + c.attributes.agi,
      }));
    const next = [...tracker.combatants, ...additions].sort(
      (a, b) => b.initiative - a.initiative
    );
    await updateInitiative({
      isActive: true,
      combatants: next,
    });
  }

  async function handleAddVillain(e: React.FormEvent) {
    e.preventDefault();
    if (!isGm) return;
    const matchedNpc = selectedNpcId
      ? state!.npcs.find((n) => n.id === selectedNpcId)
      : undefined;
    const finalName = matchedNpc?.name || villainName.trim();
    if (!finalName) return;

    const newVillain: InitiativeCombatant = {
      id: `villain-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      kind: "villain",
      npcId: matchedNpc?.id,
      portraitUrl: matchedNpc?.portraitUrl,
      initiative: Number(villainInit) || 10,
      currentHp: villainHp > 0 ? villainHp : undefined,
      maxHp: villainHp > 0 ? villainHp : undefined,
      showHpToPlayers: villainShowHp,
    };

    const next = [...tracker.combatants, newVillain].sort(
      (a, b) => b.initiative - a.initiative
    );
    await updateInitiative({
      isActive: true,
      combatants: next,
    });
    setVillainName("");
    setSelectedNpcId("");
    setShowAddVillain(false);
  }

  function rollRandomVillainInitiative() {
    const d20 = Math.floor(Math.random() * 20) + 1;
    setVillainInit(d20 + (Number(villainInitMod) || 0));
  }

  async function updateSingleCombatant(
    id: string,
    patch: Partial<InitiativeCombatant>
  ) {
    if (!isGm) return;
    const next = tracker.combatants.map((c) =>
      c.id === id ? { ...c, ...patch } : c
    );
    await updateInitiative({ combatants: next });
  }

  async function removeCombatant(id: string) {
    if (!isGm) return;
    const next = tracker.combatants.filter((c) => c.id !== id);
    await updateInitiative({
      combatants: next,
      currentTurnIndex: Math.min(
        tracker.currentTurnIndex,
        Math.max(0, next.length - 1)
      ),
    });
  }

  async function handleEndCombat() {
    if (!isGm) return;
    await updateInitiative({
      isActive: false,
      round: 1,
      currentTurnIndex: 0,
      combatants: [],
    });
  }

  async function handleRollOwnInitiative() {
    if (!session?.characterId) return;
    await rollDice({
      characterId: session.characterId,
      rollType: "skill",
      skillId: "iniciativa",
    });
  }

  return (
    <Card className="border-primary/35 bg-card/90 shadow-xl backdrop-blur-md">
      <CardContent className="p-4 space-y-3.5">
        {/* Top Header & Combat Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <Swords className="h-5 w-5 text-primary" />
              <h3 className="font-condensed text-lg font-extrabold uppercase tracking-wider text-foreground">
                Ordem de Turno &amp; Iniciativa
              </h3>
            </div>

            {tracker.isActive ? (
              <Badge variant="crimson" className="font-mono uppercase">
                Combate Ativo • Rodada {tracker.round}
              </Badge>
            ) : (
              <Badge variant="outline" className="uppercase">
                Fora de Combate
              </Badge>
            )}

            {activeCombatant && tracker.isActive && (
              <Badge
                variant={
                  activeCombatant.characterId === session?.characterId
                    ? "emerald"
                    : "gold"
                }
                className="uppercase tracking-wider"
              >
                {activeCombatant.characterId === session?.characterId
                  ? "SEU TURNO AGORA!"
                  : `Vez de: ${activeCombatant.name}`}
              </Badge>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isGm && session?.characterId && (
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={handleRollOwnInitiative}
                className="h-8 text-xs"
              >
                <Dices className="h-3.5 w-3.5" />
                Rolar Minha Iniciativa
              </Button>
            )}

            {isGm && (
              <>
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={rollAllInitiative}
                  className="h-8 text-xs"
                  title="Rola Iniciativa (AGI) automaticamente para todos os jogadores da mesa e ordena"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Rolar Todos
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddAllPlayersManual}
                  className="h-8 text-xs"
                  title="Adicionar jogadores sem rolar"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  + Jogadores
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddVillain((v) => !v)}
                  className="h-8 text-xs border-red-500/40 text-red-400 hover:bg-red-500/15"
                >
                  <Skull className="h-3.5 w-3.5" />
                  + Vilão / NPC
                </Button>

                {tracker.combatants.length > 0 && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleSortCombatants}
                      className="h-8 w-8"
                      title="Reordenar por maior Iniciativa"
                    >
                      <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handlePrevTurn}
                      className="h-8 w-8"
                      title="Turno anterior"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      onClick={handleNextTurn}
                      className="h-8 text-xs"
                    >
                      Próximo Turno
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleEndCombat}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      title="Limpar e encerrar combate"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* GM Add Villain / Threat Drawer */}
        {isGm && showAddVillain && (
          <form
            onSubmit={handleAddVillain}
            className="rounded-xl border border-red-500/35 bg-red-500/5 p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-3 space-y-1">
              <Label>NPC Cadastrado</Label>
              <select
                value={selectedNpcId}
                onChange={(e) => {
                  setSelectedNpcId(e.target.value);
                  if (e.target.value) setVillainName("");
                }}
                className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">-- Digitar nome livre --</option>
                {state.npcs.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <Label>Ou Nome do Vilão / Ameaça</Label>
              <Input
                disabled={Boolean(selectedNpcId)}
                value={villainName}
                onChange={(e) => setVillainName(e.target.value)}
                placeholder="Ex: Pacificador Chefe"
                className="h-8 text-xs"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <Label>Iniciativa</Label>
              <div className="flex gap-1">
                <Input
                  type="number"
                  value={villainInit}
                  onChange={(e) => setVillainInit(Number(e.target.value) || 0)}
                  className="h-8 font-mono text-xs text-center"
                />
                <button
                  type="button"
                  onClick={rollRandomVillainInitiative}
                  title={`Sortear 1d20 + ${villainInitMod}`}
                  className="rounded border border-border bg-background px-2 text-xs hover:bg-accent"
                >
                  <Dices className="h-3.5 w-3.5 text-primary" />
                </button>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <Label>PV Máx (Opcional)</Label>
              <Input
                type="number"
                min={0}
                value={villainHp}
                onChange={(e) => setVillainHp(Number(e.target.value) || 0)}
                className="h-8 font-mono text-xs text-center"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVillainShowHp((s) => !s)}
                title={
                  villainShowHp
                    ? "PV visível aos jogadores"
                    : "PV numérico oculto dos jogadores"
                }
                className="flex h-8 items-center justify-center rounded border border-border bg-background px-2 text-xs"
              >
                {villainShowHp ? (
                  <Eye className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
              <Button type="submit" size="sm" className="h-8 flex-1 text-xs">
                Inserir
              </Button>
            </div>
          </form>
        )}

        {/* Turn Order Queue */}
        {tracker.combatants.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
            Nenhum combatente na ordem de turno. Clique em{" "}
            <strong className="text-foreground">Rolar Todos</strong> ou adicione{" "}
            <strong className="text-red-400">+ Vilão / NPC</strong> para iniciar
            um encontro.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {tracker.combatants.map((comb, idx) => {
              const isCurrentTurn =
                tracker.isActive && idx === tracker.currentTurnIndex;
              const linkedChar = comb.characterId
                ? state.characters.find((c) => c.id === comb.characterId)
                : undefined;

              let curHp = comb.currentHp;
              let maxHp = comb.maxHp;
              if (linkedChar) {
                const st = calculateSurvivorStats(
                  linkedChar.attributes,
                  linkedChar.stage,
                  { origin: linkedChar.origin, pvBonus: linkedChar.pvBonus }
                );
                curHp = linkedChar.currentPv;
                maxHp = st.maxPv;
              }

              return (
                <div
                  key={comb.id}
                  className={cn(
                    "relative flex items-center gap-3 rounded-xl border p-2.5 transition-all duration-200",
                    isCurrentTurn
                      ? "border-primary bg-primary/15 shadow-md ring-1 ring-primary/50"
                      : comb.kind === "villain"
                        ? "border-red-500/30 bg-red-500/5"
                        : "border-border bg-background/65"
                  )}
                >
                  {/* Turn Position & Portrait */}
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border bg-muted flex items-center justify-center">
                    {linkedChar?.portraitUrl || comb.portraitUrl ? (
                      <img
                        src={linkedChar?.portraitUrl || comb.portraitUrl}
                        alt={comb.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Skull className="h-5 w-5 text-red-400" />
                    )}
                    <span className="absolute left-0.5 top-0.5 rounded bg-black/80 px-1 font-mono text-[10px] font-bold text-white">
                      #{idx + 1}
                    </span>
                  </div>

                  {/* Combatant Info & HP */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate font-condensed text-sm font-bold uppercase text-foreground">
                        {linkedChar?.characterName || comb.name}
                      </p>

                      {/* Initiative Score Badge / Input */}
                      {isGm ? (
                        <input
                          type="number"
                          aria-label={`Iniciativa de ${comb.name}`}
                          value={comb.initiative}
                          onChange={(e) =>
                            updateSingleCombatant(comb.id, {
                              initiative: Number(e.target.value) || 0,
                            })
                          }
                          className="h-6 w-11 rounded border border-primary/40 bg-background text-center font-mono text-xs font-extrabold text-primary"
                        />
                      ) : (
                        <span className="rounded border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-extrabold text-primary">
                          {comb.initiative}
                        </span>
                      )}
                    </div>

                    {/* HP Display */}
                    {curHp !== undefined && maxHp !== undefined && maxHp > 0 ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1 font-mono font-bold text-red-400">
                            <Heart className="h-2.5 w-2.5" />
                            {curHp}/{maxHp}
                          </span>

                          {isGm && comb.kind === "villain" && (
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleCombatant(comb.id, {
                                    currentHp: Math.max(0, (curHp ?? 0) - 2),
                                  })
                                }
                                className="rounded border border-border px-1 hover:bg-accent"
                                title="-2 PV no vilão"
                              >
                                <Minus className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleCombatant(comb.id, {
                                    currentHp: Math.min(
                                      (maxHp ?? 0) + 30,
                                      (curHp ?? 0) + 2
                                    ),
                                  })
                                }
                                className="rounded border border-border px-1 hover:bg-accent"
                                title="+2 PV no vilão"
                              >
                                <Plus className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleCombatant(comb.id, {
                                    showHpToPlayers: !comb.showHpToPlayers,
                                  })
                                }
                                className="rounded border border-border px-1 hover:bg-accent"
                                title={
                                  comb.showHpToPlayers
                                    ? "Ocultar PV exato dos jogadores"
                                    : "Revelar barra de PV aos jogadores"
                                }
                              >
                                {comb.showHpToPlayers ? (
                                  <Eye className="h-2.5 w-2.5 text-emerald-400" />
                                ) : (
                                  <EyeOff className="h-2.5 w-2.5 text-muted-foreground" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-red-600 transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(0, (curHp / maxHp) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : comb.healthHint ? (
                      <Badge
                        variant={
                          comb.healthHint === "Derrotado" ||
                          comb.healthHint === "Crítico"
                            ? "crimson"
                            : "outline"
                        }
                        className="text-[10px] py-0"
                      >
                        Estado: {comb.healthHint}
                      </Badge>
                    ) : (
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {comb.kind === "villain" ? "Ameaça / NPC" : "Agente"}
                      </span>
                    )}
                  </div>

                  {isGm && (
                    <button
                      type="button"
                      aria-label={`Remover ${comb.name} do combate`}
                      onClick={() => removeCombatant(comb.id)}
                      className="text-muted-foreground hover:text-destructive p-0.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
