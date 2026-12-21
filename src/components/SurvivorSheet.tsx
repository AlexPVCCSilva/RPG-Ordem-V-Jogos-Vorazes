import React, { useEffect, useState } from "react";
import {
  Check,
  Dices,
  FileText,
  Lock,
  Minus,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  ATTRIBUTE_LABELS,
  CAPITOL_SKILLS,
  SURVIVOR_ORIGINS,
  calculateSurvivorAttributeBudget,
  calculateSurvivorSkillSlots,
  calculateSurvivorStats,
  findOriginDefinition,
  formatAttributeDicePool,
  getSkillTotalBonus,
  type AttributeKey,
  type CharacterSheet,
  type CharacterSkillState,
  type TrainingLevel,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { CapitolCrest } from "@/components/CapitolCrest";
import { AttributePentagram } from "@/components/AttributePentagram";
import { CharacterVisualPanel } from "@/components/CharacterVisualPanel";
import { SurvivorAbilitiesPanel } from "@/components/SurvivorAbilitiesPanel";
import { SurvivorArsenalPanel } from "@/components/SurvivorArsenalPanel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SurvivorSheetProps {
  character: CharacterSheet;
  readOnly?: boolean;
  hideVisualPanel?: boolean;
}

export function SurvivorSheet({
  character,
  readOnly = false,
  hideVisualPanel = false,
}: SurvivorSheetProps) {
  const {
    session,
    updateCharacter,
    rollDice,
    sheetPaperMode,
    toggleSheetPaperMode,
  } = useCampaign();
  const isGm = session?.role === "gm";

  // Local text drafts synced cleanly on blur so typing never stutters over WebSockets
  const [characterName, setCharacterName] = useState(character.characterName);
  const [playerName, setPlayerName] = useState(character.playerName);
  const [origin, setOrigin] = useState(character.origin);
  const [concept, setConcept] = useState(character.concept ?? "");
  const [district, setDistrict] = useState(character.district);
  const [districtDetail, setDistrictDetail] = useState(
    character.districtDetail
  );
  const [inventoryNotes, setInventoryNotes] = useState(
    character.inventoryNotes
  );
  const [personalNotes, setPersonalNotes] = useState(character.personalNotes);
  const [notesTab, setNotesTab] = useState<"inventario" | "pessoal" | "conceito">(
    "inventario"
  );
  const [skillFilter, setSkillFilter] = useState("");
  const [onlyTrained, setOnlyTrained] = useState(false);
  const [skillLimitWarning, setSkillLimitWarning] = useState<string | null>(null);

  // Situational roll modifier bar (extra +/- d20s or situational flat modifier when clicking sheet rolls)
  const [bonusDice, setBonusDice] = useState(0);
  const [situationalMod, setSituationalMod] = useState(0);
  const [activeAbilityBuffName, setActiveAbilityBuffName] = useState<string | null>(null);
  const [showBonusesConfig, setShowBonusesConfig] = useState(false);

  useEffect(() => {
    setCharacterName(character.characterName);
    setPlayerName(character.playerName);
    setOrigin(character.origin);
    setConcept(character.concept ?? "");
    setDistrict(character.district);
    setDistrictDetail(character.districtDetail);
    setInventoryNotes(character.inventoryNotes);
    setPersonalNotes(character.personalNotes);
  }, [
    character.id,
    character.characterName,
    character.playerName,
    character.origin,
    character.concept,
    character.district,
    character.districtDetail,
    character.inventoryNotes,
    character.personalNotes,
  ]);

  const stats = calculateSurvivorStats(character.attributes, character.stage, {
    origin: character.origin,
    pvBonus: character.pvBonus,
    peBonus: character.peBonus,
    sanBonus: character.sanBonus,
    defenseEquip: character.defenseEquip,
    defenseOthers: character.defenseOthers,
  });

  const attrBudget = calculateSurvivorAttributeBudget(
    character.attributes,
    character.stage,
    character.extraAttrPoints ?? 0
  );
  const skillSlots = calculateSurvivorSkillSlots(
    character.attributes.int,
    character.origin,
    character.skills,
    character.extraSkillSlots ?? 0
  );
  const matchedOrigin = findOriginDefinition(character.origin);

  async function savePatch(patch: Partial<CharacterSheet>) {
    if (readOnly) return;
    await updateCharacter(character.id, patch);
  }

  async function handleAttributeChange(key: AttributeKey, nextVal: number) {
    if (readOnly) return;
    await savePatch({
      attributes: {
        ...character.attributes,
        [key]: nextVal,
      },
    });
  }

  async function handleRollAttribute(key: AttributeKey) {
    await rollDice({
      characterId: character.id,
      rollType: "attribute",
      attributeKey: key,
      bonusDice,
      extraModifier: situationalMod,
    });
    if (activeAbilityBuffName) {
      setSituationalMod(0);
      setActiveAbilityBuffName(null);
    }
  }

  async function handleRollSkill(skillId: string) {
    await rollDice({
      characterId: character.id,
      rollType: "skill",
      skillId,
      bonusDice,
      extraModifier: situationalMod,
    });
    if (activeAbilityBuffName) {
      setSituationalMod(0);
      setActiveAbilityBuffName(null);
    }
  }

  async function updateSkill(
    skillId: string,
    patch: Partial<CharacterSkillState>
  ) {
    if (readOnly) return;
    const current = character.skills[skillId] || {
      marked: false,
      training: "none" as TrainingLevel,
      otherBonus: 0,
    };
    await savePatch({
      skills: {
        ...character.skills,
        [skillId]: {
          ...current,
          ...patch,
        },
      },
    });
  }

  const filteredSkills = CAPITOL_SKILLS.filter((s) => {
    const st = character.skills[s.id];
    if (onlyTrained && (!st || (st.training === "none" && !st.marked))) {
      return false;
    }
    if (!skillFilter.trim()) return true;
    const q = skillFilter.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) || s.attribute.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. Character Visual Panel (Portrait, Appearance, Live Vitals & Conditions) */}
      {!hideVisualPanel && (
        <div className="no-print">
          <CharacterVisualPanel
            character={character}
            readOnly={readOnly}
            onUpdate={savePatch}
          />
        </div>
      )}

      {/* 1a. Arsenal 1-Clique & Mochila com Capacidade de Carga */}
      <SurvivorArsenalPanel
        character={character}
        readOnly={readOnly}
        bonusDice={bonusDice}
        situationalMod={situationalMod}
        onConsumeSituationalBuff={() => {
          if (activeAbilityBuffName) {
            setSituationalMod(0);
            setActiveAbilityBuffName(null);
          }
        }}
      />

      {/* 1b. Trilhas de Sobrevivente & Poderes com Gasto Automático de PE */}
      <div className="no-print">
        <SurvivorAbilitiesPanel
          character={character}
          readOnly={readOnly}
          onApplyRollBonus={(bonus, abilityName) => {
            setSituationalMod((prev) => prev + bonus);
            setActiveAbilityBuffName(abilityName);
          }}
        />
      </div>

      {activeAbilityBuffName && (
        <div className="mx-auto flex w-full max-w-[1060px] items-center justify-between rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-300">
          <span>
            Poder <strong>{activeAbilityBuffName}</strong> ativo! Bônus{" "}
            <strong className="font-mono">
              {situationalMod >= 0 ? `+${situationalMod}` : situationalMod}
            </strong>{" "}
            será aplicado automaticamente no seu próximo clique em Perícia ou Atributo.
          </span>
          <button
            type="button"
            onClick={() => {
              setSituationalMod(0);
              setActiveAbilityBuffName(null);
            }}
            className="underline hover:text-white"
          >
            Limpar
          </button>
        </div>
      )}

      {/* 2. Sheet Controls Toolbar (Dossier Paper vs Dark Tactical + Roll Modifiers + Stage Selector) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/85 px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Survivor Stage Selector */}
          <div className="flex items-center gap-2 rounded-lg border border-primary/35 bg-primary/10 px-3 py-1.5">
            <span className="font-condensed text-xs font-bold uppercase tracking-wider text-primary">
              Sobrevivente • Estágio:
            </span>
            <div className="flex items-center gap-1">
              {!readOnly && (
                <button
                  type="button"
                  aria-label="Reduzir estágio"
                  onClick={() =>
                    savePatch({ stage: Math.max(1, character.stage - 1) })
                  }
                  className="flex h-6 w-6 items-center justify-center rounded border border-primary/40 bg-background/60 text-foreground hover:bg-primary/20"
                >
                  <Minus className="h-3 w-3" />
                </button>
              )}
              <span className="min-w-[26px] text-center font-mono text-base font-extrabold text-foreground">
                {character.stage}º
              </span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label="Avançar estágio"
                  onClick={() =>
                    savePatch({ stage: Math.min(10, character.stage + 1) })
                  }
                  className="flex h-6 w-6 items-center justify-center rounded border border-primary/40 bg-background/60 text-foreground hover:bg-primary/20"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Situational Dice Pool Modifier for 1-Click Sheet Rolls */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-xs">
            <Dices className="h-4 w-4 text-primary" />
            <span className="font-semibold text-muted-foreground">
              Mod. de Rolagem:
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBonusDice((d) => Math.max(-5, d - 1))}
                className="rounded border border-border px-1.5 py-0.5 font-mono hover:bg-accent"
                title="Remover 1d20 na próxima rolagem"
              >
                -1d
              </button>
              <span
                className={cn(
                  "min-w-[44px] text-center font-mono font-bold",
                  bonusDice > 0
                    ? "text-emerald-400"
                    : bonusDice < 0
                      ? "text-red-400"
                      : "text-foreground"
                )}
              >
                {bonusDice >= 0 ? `+${bonusDice}d20` : `${bonusDice}d20`}
              </span>
              <button
                type="button"
                onClick={() => setBonusDice((d) => Math.min(5, d + 1))}
                className="rounded border border-border px-1.5 py-0.5 font-mono hover:bg-accent"
                title="Adicionar +1d20 na próxima rolagem"
              >
                +1d
              </button>
            </div>

            <span className="text-border">|</span>

            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">Bônus:</span>
              <input
                type="number"
                aria-label="Modificador numérico situacional de rolagem"
                value={situationalMod}
                onChange={(e) => setSituationalMod(Number(e.target.value) || 0)}
                className="h-6 w-14 rounded border border-border bg-background px-1.5 text-center font-mono text-xs font-bold"
              />
            </div>

            {(bonusDice !== 0 || situationalMod !== 0) && (
              <button
                type="button"
                onClick={() => {
                  setBonusDice(0);
                  setSituationalMod(0);
                }}
                title="Zerar modificadores situacionais"
                className="text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            title="Imprimir ou Salvar Ficha de Agente em PDF formato A4"
          >
            <Printer className="h-3.5 w-3.5 text-primary" />
            <span>Imprimir / PDF</span>
          </Button>

          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBonusesConfig((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Ajustes Extras</span>
            </Button>
          )}

          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={toggleSheetPaperMode}
          >
            {sheetPaperMode === "paper" ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span>Ficha Escura Tática</span>
              </>
            ) : (
              <>
                <FileText className="h-3.5 w-3.5" />
                <span>Ficha Papel Dossiê</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Optional Expandable Extra Max Modifiers (PV/PE/SAN Permanent Bonuses & Rest) */}
      {showBonusesConfig && !readOnly && (
        <div className="rounded-xl border border-primary/30 bg-card/90 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-muted-foreground">
              Bônus Extra de PV Máx
            </label>
            <input
              type="number"
              value={character.pvBonus}
              onChange={(e) =>
                savePatch({ pvBonus: Number(e.target.value) || 0 })
              }
              className="h-8 w-full rounded border border-border bg-background px-2 font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-muted-foreground">
              Bônus Extra de PE Máx
            </label>
            <input
              type="number"
              value={character.peBonus}
              onChange={(e) =>
                savePatch({ peBonus: Number(e.target.value) || 0 })
              }
              className="h-8 w-full rounded border border-border bg-background px-2 font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-muted-foreground">
              Bônus Extra de SAN Máx
            </label>
            <input
              type="number"
              value={character.sanBonus}
              onChange={(e) =>
                savePatch({ sanBonus: Number(e.target.value) || 0 })
              }
              className="h-8 w-full rounded border border-border bg-background px-2 font-mono"
            />
          </div>
          {isGm && (
            <>
              <div className="space-y-1">
                <label className="font-semibold text-primary">
                  Slots Extras Perícia (GM)
                </label>
                <input
                  type="number"
                  value={character.extraSkillSlots ?? 0}
                  onChange={(e) =>
                    savePatch({ extraSkillSlots: Number(e.target.value) || 0 })
                  }
                  className="h-8 w-full rounded border border-primary/40 bg-background px-2 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-primary">
                  Pts Extras Atributo (GM)
                </label>
                <input
                  type="number"
                  value={character.extraAttrPoints ?? 0}
                  onChange={(e) =>
                    savePatch({ extraAttrPoints: Number(e.target.value) || 0 })
                  }
                  className="h-8 w-full rounded border border-primary/40 bg-background px-2 font-mono"
                />
              </div>
            </>
          )}
          <div className={cn("flex items-end", !isGm && "lg:col-span-3")}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full h-8"
              onClick={() =>
                savePatch({
                  currentPv: stats.maxPv,
                  currentPe: stats.maxPe,
                  currentSan: stats.maxSan,
                })
              }
            >
              Restaurar PV / PE / SAN ao Máximo
            </Button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. AUTHENTIC CAPITOL CHARACTER SHEET ("FICHA DE AGENTE")              */}
      {/* ===================================================================== */}
      <div
        className={cn(
          "print-sheet-wrapper relative mx-auto w-full max-w-[1060px] transition-colors duration-200",
          sheetPaperMode === "tactical" && "sheet-tactical"
        )}
      >
        <div className="relative pl-0 md:pl-8">
          {/* Left Vertical Folder Tab ("FICHA DE AGENTE") matching attached image */}
          <div
            aria-hidden="true"
            className="hidden md:flex absolute left-0 top-14 z-10 w-8 h-48 items-center justify-center border-2 border-r-0 border-[var(--sheet-border)] bg-[var(--sheet-paper)]"
            style={{
              clipPath: "polygon(0 12%, 100% 0, 100% 100%, 0 88%)",
            }}
          >
            <span
              className="font-condensed text-sm font-extrabold tracking-[0.2em] uppercase text-[var(--sheet-ink)] whitespace-nowrap"
              style={{
                writingMode: "vertical-rl",
                transform: "rotate(180deg)",
              }}
            >
              FICHA DE AGENTE
            </span>
          </div>

          {/* Main Framed Sheet */}
          <div className="capitol-paper-texture border-2 border-[var(--sheet-border)] p-4 sm:p-6 md:p-8">
            {/* Mobile "FICHA DE AGENTE" banner */}
            <div className="mb-3 flex items-center justify-between border-b border-[var(--sheet-border)] pb-1.5 md:hidden">
              <span className="font-condensed text-xs font-extrabold tracking-[0.2em] uppercase text-[var(--sheet-ink)]">
                FICHA DE AGENTE • SOBREVIVENTE
              </span>
              <span className="font-mono text-xs font-bold text-[var(--sheet-ink-muted)]">
                ESTÁGIO {character.stage}
              </span>
            </div>

            {/* TOP HEADER: PERSONAGEM / JOGADOR / ORIGEM / DISTRITO + CAPITOL CREST */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-9 space-y-3.5">
                {/* Line 1: PERSONAGEM */}
                <div className="flex items-baseline gap-2">
                  <label
                    htmlFor={`sheet-charname-${character.id}`}
                    className="font-condensed text-base sm:text-lg font-bold tracking-wider uppercase text-[var(--sheet-ink)] shrink-0"
                  >
                    PERSONAGEM:
                  </label>
                  <input
                    id={`sheet-charname-${character.id}`}
                    type="text"
                    readOnly={readOnly}
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    onBlur={() => {
                      if (characterName.trim() && characterName !== character.characterName) {
                        savePatch({ characterName: characterName.trim() });
                      }
                    }}
                    className="w-full border-b border-[var(--sheet-border)] bg-transparent px-1.5 py-0.5 font-condensed text-xl font-bold tracking-wide text-[var(--sheet-ink)] focus:border-[var(--sheet-accent)] focus:outline-none"
                  />
                </div>

                {/* Line 2: JOGADOR & ORIGEM */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-baseline gap-2">
                    <label
                      htmlFor={`sheet-player-${character.id}`}
                      className="font-condensed text-base sm:text-lg font-bold tracking-wider uppercase text-[var(--sheet-ink)] shrink-0"
                    >
                      JOGADOR:
                    </label>
                    <input
                      id={`sheet-player-${character.id}`}
                      type="text"
                      readOnly={readOnly}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      onBlur={() => {
                        if (playerName.trim() && playerName !== character.playerName) {
                          savePatch({ playerName: playerName.trim() });
                        }
                      }}
                      className="w-full border-b border-[var(--sheet-border)] bg-transparent px-1.5 py-0.5 font-sans text-base font-semibold text-[var(--sheet-ink)] focus:border-[var(--sheet-accent)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2">
                      <label
                        htmlFor={`sheet-origin-${character.id}`}
                        className="font-condensed text-base sm:text-lg font-bold tracking-wider uppercase text-[var(--sheet-ink)] shrink-0"
                      >
                        ORIGEM:
                      </label>
                      {readOnly ? (
                        <span className="w-full border-b border-[var(--sheet-border)] px-1.5 py-0.5 font-sans text-base font-semibold text-[var(--sheet-ink)]">
                          {origin || "—"}
                        </span>
                      ) : (
                        <select
                          id={`sheet-origin-${character.id}`}
                          value={matchedOrigin ? matchedOrigin.name : origin}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setOrigin(nextVal);
                            savePatch({ origin: nextVal });
                          }}
                          className="w-full cursor-pointer border-b border-[var(--sheet-border)] bg-[var(--sheet-paper)] px-1.5 py-0.5 font-sans text-sm sm:text-base font-semibold text-[var(--sheet-ink)] focus:border-[var(--sheet-accent)] focus:outline-none"
                        >
                          <option value="">— Selecionar Origem —</option>
                          {origin && !matchedOrigin && (
                            <option value={origin}>
                              {origin} (Personalizada)
                            </option>
                          )}
                          {SURVIVOR_ORIGINS.map((o) => (
                            <option key={o.id} value={o.name}>
                              {o.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    {matchedOrigin && (
                      <p className="text-[11px] text-[var(--sheet-ink-muted)] leading-tight">
                        Poder: <strong className="text-[var(--sheet-ink)]">{matchedOrigin.powerName}</strong>{" "}
                        • Treina:{" "}
                        <strong className="text-[var(--sheet-ink)]">
                          {[
                            ...matchedOrigin.trainedSkills.map(
                              (sid) =>
                                CAPITOL_SKILLS.find((s) => s.id === sid)?.name ||
                                sid
                            ),
                            ...(matchedOrigin.extraSkillChoices
                              ? [`+${matchedOrigin.extraSkillChoices} livre(s)`]
                              : []),
                          ].join(" & ")}
                        </strong>
                      </p>
                    )}
                  </div>
                </div>

                {/* Box 3: DISTRITO (Double-Bordered Box matching image) */}
                <div className="border-2 border-[var(--sheet-border)] p-1 bg-[var(--sheet-paper-elevated)]">
                  <div className="border border-[var(--sheet-border)]">
                    <div className="flex items-center justify-between bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-3 py-1">
                      <label
                        htmlFor={`sheet-district-${character.id}`}
                        className="font-condensed text-base font-bold tracking-widest uppercase text-[var(--sheet-ink)]"
                      >
                        DISTRITO
                      </label>
                      <span className="font-condensed text-xs font-bold uppercase tracking-wider text-[var(--sheet-ink-muted)]">
                        CLASSE: SOBREVIVENTE • {character.stage}º ESTÁGIO
                      </span>
                    </div>
                    <div className="px-3 py-1.5 space-y-1">
                      <input
                        id={`sheet-district-${character.id}`}
                        type="text"
                        readOnly={readOnly}
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        onBlur={() => {
                          if (district !== character.district) {
                            savePatch({ district: district.trim() });
                          }
                        }}
                        placeholder="Ex: Distrito 12"
                        className="w-full border-b border-[var(--sheet-line)] bg-transparent py-0.5 font-condensed text-lg font-bold text-[var(--sheet-ink)] placeholder:text-[var(--sheet-ink-muted)]/50 focus:outline-none"
                      />
                      <input
                        aria-label="Setor ou especialidade do Distrito"
                        type="text"
                        readOnly={readOnly}
                        value={districtDetail}
                        onChange={(e) => setDistrictDetail(e.target.value)}
                        onBlur={() => {
                          if (districtDetail !== character.districtDetail) {
                            savePatch({
                              districtDetail: districtDetail.trim(),
                            });
                          }
                        }}
                        placeholder="Setor / Especialidade Regional / Trilha..."
                        className="w-full border-b border-[var(--sheet-line)] bg-transparent py-0.5 font-sans text-sm text-[var(--sheet-ink-muted)] placeholder:text-[var(--sheet-ink-muted)]/45 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CAPITOL CREST SEAL ON TOP RIGHT */}
              <div className="md:col-span-3 flex justify-center md:justify-end">
                <CapitolCrest
                  inkColor="var(--sheet-ink)"
                  className="h-36 w-36 sm:h-44 sm:w-44"
                />
              </div>
            </div>

            {/* ================================================================= */}
            {/* MAIN 2-COLUMN SHEET BODY: LEFT (ATRIBUTOS + VITAIS + INVENTÁRIO)  */}
            {/*                           RIGHT (26 PERÍCIAS)                     */}
            {/* ================================================================= */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN (7 cols on lg) */}
              <div className="lg:col-span-6 space-y-5">
                {/* 1. HEXAGONAL ATTRIBUTE PENTAGRAM */}
                <AttributePentagram
                  attributes={character.attributes}
                  readOnly={readOnly}
                  canIncrement={
                    isGm
                      ? undefined
                      : (key) =>
                          attrBudget.pointsRemaining > 0 &&
                          character.attributes[key] < attrBudget.maxAttrCap
                  }
                  canDecrement={
                    isGm
                      ? undefined
                      : (key) =>
                          character.attributes[key] > 1 ||
                          (character.attributes[key] === 1 &&
                            attrBudget.canReduceAnotherToZero)
                  }
                  pointsRemainingBadge={
                    !isGm
                      ? {
                          remaining: attrBudget.pointsRemaining,
                          maxCap: attrBudget.maxAttrCap,
                        }
                      : null
                  }
                  onChangeAttribute={handleAttributeChange}
                  onRollAttribute={handleRollAttribute}
                />

                {/* 2. PV & PE BOXES SIDE-BY-SIDE */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* PV • PONTOS DE VIDA */}
                  <div className="border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)]">
                    <div className="bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-2.5 py-1 text-center">
                      <span className="font-condensed text-sm font-extrabold tracking-wider uppercase text-[var(--sheet-ink)]">
                        PV • PONTOS DE VIDA
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-center gap-1.5">
                        <input
                          type="number"
                          aria-label="Pontos de Vida Atuais"
                          readOnly={readOnly}
                          value={character.currentPv}
                          onChange={(e) =>
                            savePatch({
                              currentPv: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 border-b-2 border-[var(--sheet-border)] bg-transparent text-center font-mono text-2xl font-extrabold text-[var(--sheet-ink)] focus:outline-none"
                        />
                        <span className="font-mono text-xl font-bold text-[var(--sheet-ink-muted)]">
                          /
                        </span>
                        <span
                          title={`Cálculo Sobrevivente: 8 + ${character.attributes.vig} (VIG) + ${(character.stage - 1) * 2} (${character.stage}º Estágio)${character.pvBonus ? ` + ${character.pvBonus} (Bônus)` : ""}`}
                          className="font-mono text-2xl font-extrabold text-[var(--sheet-ink)]"
                        >
                          {stats.maxPv}
                        </span>
                      </div>

                      {/* Thin visual bar inside sheet box */}
                      <div className="h-2 w-full overflow-hidden bg-[var(--sheet-strip)] border border-[var(--sheet-border)]/40">
                        <div
                          className="h-full bg-red-600 transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.max(0, (character.currentPv / stats.maxPv) * 100))}%`,
                          }}
                        />
                      </div>

                      {!readOnly && (
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          {[-5, -1, +1, +5].map((delta) => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() =>
                                savePatch({
                                  currentPv: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxPv + 30,
                                      character.currentPv + delta
                                    )
                                  ),
                                })
                              }
                              className="flex-1 border border-[var(--sheet-border)]/50 bg-[var(--sheet-paper)] py-0.5 font-mono text-xs font-bold text-[var(--sheet-ink)] hover:bg-[var(--sheet-strip)]"
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PE • PONTOS DE ESFORÇO */}
                  <div className="border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)]">
                    <div className="bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-2.5 py-1 text-center">
                      <span className="font-condensed text-sm font-extrabold tracking-wider uppercase text-[var(--sheet-ink)]">
                        PE • PONTOS DE ESFORÇO
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-center gap-1.5">
                        <input
                          type="number"
                          aria-label="Pontos de Esforço Atuais"
                          readOnly={readOnly}
                          value={character.currentPe}
                          onChange={(e) =>
                            savePatch({
                              currentPe: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 border-b-2 border-[var(--sheet-border)] bg-transparent text-center font-mono text-2xl font-extrabold text-[var(--sheet-ink)] focus:outline-none"
                        />
                        <span className="font-mono text-xl font-bold text-[var(--sheet-ink-muted)]">
                          /
                        </span>
                        <span
                          title={`Cálculo Sobrevivente: 2 + ${character.attributes.pre} (PRE) + ${character.stage - 1} (${character.stage}º Estágio)${character.peBonus ? ` + ${character.peBonus} (Bônus)` : ""}`}
                          className="font-mono text-2xl font-extrabold text-[var(--sheet-ink)]"
                        >
                          {stats.maxPe}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden bg-[var(--sheet-strip)] border border-[var(--sheet-border)]/40">
                        <div
                          className="h-full bg-amber-500 transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.max(0, (character.currentPe / stats.maxPe) * 100))}%`,
                          }}
                        />
                      </div>

                      {!readOnly && (
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          {[-2, -1, +1, +2].map((delta) => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() =>
                                savePatch({
                                  currentPe: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxPe + 20,
                                      character.currentPe + delta
                                    )
                                  ),
                                })
                              }
                              className="flex-1 border border-[var(--sheet-border)]/50 bg-[var(--sheet-paper)] py-0.5 font-mono text-xs font-bold text-[var(--sheet-ink)] hover:bg-[var(--sheet-strip)]"
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. DEFESA & SAN • SANIDADE SIDE-BY-SIDE (Exact layout from image!) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  {/* DEFESA: [  ] = 10 + AGI + Equip + Outros */}
                  <div className="sm:col-span-7 border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)] flex flex-col justify-between">
                    <div className="bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-2.5 py-1 text-center">
                      <span className="font-condensed text-sm font-extrabold tracking-wider uppercase text-[var(--sheet-ink)]">
                        DEFESA
                      </span>
                    </div>
                    <div className="p-3 flex items-center justify-center gap-1.5 flex-wrap">
                      {/* Bracketed Total Defense [ XX ] */}
                      <div className="flex items-center font-mono text-2xl font-extrabold text-[var(--sheet-ink)]">
                        <span className="text-3xl font-light">[</span>
                        <span className="min-w-[38px] text-center">
                          {stats.defense}
                        </span>
                        <span className="text-3xl font-light">]</span>
                      </div>

                      <span className="font-condensed text-base font-bold text-[var(--sheet-ink)]">
                        = 10 + AGI ({character.attributes.agi}) +
                      </span>

                      {/* Equip Input */}
                      <div className="flex flex-col items-center">
                        <input
                          type="number"
                          aria-label="Bônus de Defesa por Equipamento"
                          readOnly={readOnly}
                          value={character.defenseEquip}
                          onChange={(e) =>
                            savePatch({
                              defenseEquip: Number(e.target.value) || 0,
                            })
                          }
                          className="w-11 border-b border-[var(--sheet-border)] bg-transparent text-center font-mono text-sm font-bold text-[var(--sheet-ink)] focus:outline-none"
                        />
                        <span className="text-[10px] font-semibold text-[var(--sheet-ink-muted)]">
                          Equip
                        </span>
                      </div>

                      <span className="font-condensed text-base font-bold text-[var(--sheet-ink)]">
                        +
                      </span>

                      {/* Outros Input */}
                      <div className="flex flex-col items-center">
                        <input
                          type="number"
                          aria-label="Outros bônus de Defesa"
                          readOnly={readOnly}
                          value={character.defenseOthers}
                          onChange={(e) =>
                            savePatch({
                              defenseOthers: Number(e.target.value) || 0,
                            })
                          }
                          className="w-11 border-b border-[var(--sheet-border)] bg-transparent text-center font-mono text-sm font-bold text-[var(--sheet-ink)] focus:outline-none"
                        />
                        <span className="text-[10px] font-semibold text-[var(--sheet-ink-muted)]">
                          Outros
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SAN • SANIDADE */}
                  <div className="sm:col-span-5 border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)]">
                    <div className="bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-2.5 py-1 text-center">
                      <span className="font-condensed text-sm font-extrabold tracking-wider uppercase text-[var(--sheet-ink)]">
                        SAN • SANIDADE
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-center gap-1">
                        <input
                          type="number"
                          aria-label="Pontos de Sanidade Atuais"
                          readOnly={readOnly}
                          value={character.currentSan}
                          onChange={(e) =>
                            savePatch({
                              currentSan: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="w-12 border-b-2 border-[var(--sheet-border)] bg-transparent text-center font-mono text-xl font-extrabold text-[var(--sheet-ink)] focus:outline-none"
                        />
                        <span className="font-mono text-lg font-bold text-[var(--sheet-ink-muted)]">
                          /
                        </span>
                        <span
                          title={`Cálculo Sobrevivente: 8 + ${(character.stage - 1) * 2} (${character.stage}º Estágio)${character.sanBonus ? ` + ${character.sanBonus} (Bônus)` : ""}`}
                          className="font-mono text-xl font-extrabold text-[var(--sheet-ink)]"
                        >
                          {stats.maxSan}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden bg-[var(--sheet-strip)] border border-[var(--sheet-border)]/40">
                        <div
                          className="h-full bg-indigo-600 transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.max(0, (character.currentSan / stats.maxSan) * 100))}%`,
                          }}
                        />
                      </div>

                      {!readOnly && (
                        <div className="flex items-center justify-between gap-1">
                          {[-2, -1, +1, +2].map((delta) => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() =>
                                savePatch({
                                  currentSan: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxSan + 20,
                                      character.currentSan + delta
                                    )
                                  ),
                                })
                              }
                              className="flex-1 border border-[var(--sheet-border)]/50 bg-[var(--sheet-paper)] py-0.5 font-mono text-[11px] font-bold text-[var(--sheet-ink)] hover:bg-[var(--sheet-strip)]"
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. INVENTÁRIO / ANOTAÇÕES BOX (Ruled lines matching attached sheet) */}
                <div className="border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)]">
                  <div className="flex items-center justify-between bg-[var(--sheet-strip)] border-b border-[var(--sheet-border)] px-3 py-1">
                    <span className="font-condensed text-base font-extrabold tracking-wider uppercase text-[var(--sheet-ink)]">
                      INVENTÁRIO / ANOTAÇÕES
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setNotesTab("inventario")}
                        className={cn(
                          "cursor-pointer px-2 py-0.5 font-condensed text-xs font-bold uppercase tracking-wider border transition-colors",
                          notesTab === "inventario"
                            ? "border-[var(--sheet-border)] bg-[var(--sheet-paper)] text-[var(--sheet-ink)]"
                            : "border-transparent text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-ink)]"
                        )}
                      >
                        Inventário
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesTab("conceito")}
                        className={cn(
                          "cursor-pointer px-2 py-0.5 font-condensed text-xs font-bold uppercase tracking-wider border transition-colors",
                          notesTab === "conceito"
                            ? "border-[var(--sheet-border)] bg-[var(--sheet-paper)] text-[var(--sheet-ink)]"
                            : "border-transparent text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-ink)]"
                        )}
                      >
                        Conceito
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesTab("pessoal")}
                        className={cn(
                          "cursor-pointer px-2 py-0.5 font-condensed text-xs font-bold uppercase tracking-wider border transition-colors",
                          notesTab === "pessoal"
                            ? "border-[var(--sheet-border)] bg-[var(--sheet-paper)] text-[var(--sheet-ink)]"
                            : "border-transparent text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-ink)]"
                        )}
                      >
                        Diário / Notas
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5">
                    {notesTab === "inventario" ? (
                      <textarea
                        aria-label="Inventário e equipamentos"
                        readOnly={readOnly}
                        rows={8}
                        value={inventoryNotes}
                        onChange={(e) => setInventoryNotes(e.target.value)}
                        onBlur={() => {
                          if (inventoryNotes !== character.inventoryNotes) {
                            savePatch({ inventoryNotes });
                          }
                        }}
                        placeholder="Liste armas, equipamentos, utensílios e recursos de sobrevivência..."
                        className="dossier-lined-textarea w-full resize-y bg-transparent px-1.5 font-sans text-sm text-[var(--sheet-ink)] placeholder:text-[var(--sheet-ink-muted)]/50 focus:outline-none"
                      />
                    ) : notesTab === "conceito" ? (
                      <textarea
                        aria-label="Conceito e breve história do personagem"
                        readOnly={readOnly}
                        rows={8}
                        value={concept}
                        onChange={(e) => setConcept(e.target.value)}
                        onBlur={() => {
                          if (concept !== (character.concept ?? "")) {
                            savePatch({ concept });
                          }
                        }}
                        placeholder="Quem é o seu personagem no cotidiano antes do contato com o horror? Qual sua ocupação, personalidade e motivações?"
                        className="dossier-lined-textarea w-full resize-y bg-transparent px-1.5 font-sans text-sm text-[var(--sheet-ink)] placeholder:text-[var(--sheet-ink-muted)]/50 focus:outline-none"
                      />
                    ) : (
                      <textarea
                        aria-label="Anotações pessoais do personagem"
                        readOnly={readOnly}
                        rows={8}
                        value={personalNotes}
                        onChange={(e) => setPersonalNotes(e.target.value)}
                        onBlur={() => {
                          if (personalNotes !== character.personalNotes) {
                            savePatch({ personalNotes });
                          }
                        }}
                        placeholder="Objetivos pessoais, habilidades de estágio de Sobrevivente, pistas anotadas..."
                        className="dossier-lined-textarea w-full resize-y bg-transparent px-1.5 font-sans text-sm text-[var(--sheet-ink)] placeholder:text-[var(--sheet-ink-muted)]/50 focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* =============================================================== */}
              {/* RIGHT COLUMN: PERÍCIAS (All 26 skills from the attached sheet)  */}
              {/* =============================================================== */}
              <div className="lg:col-span-6 border-2 border-[var(--sheet-border)] bg-[var(--sheet-paper-elevated)]">
                {/* Header Strip */}
                <div className="bg-[var(--sheet-strip)] border-b-2 border-[var(--sheet-border)] px-3 py-1.5 text-center">
                  <h3 className="font-condensed text-lg font-extrabold tracking-[0.14em] uppercase text-[var(--sheet-ink)]">
                    PERÍCIAS
                  </h3>
                </div>

                {/* Automatic 1 + Intelecto & Origin Skill Slot Limiter Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sheet-border)] bg-[var(--sheet-strip)]/45 px-3 py-1.5 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-[var(--sheet-ink)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--sheet-accent)] shrink-0" />
                    <span className="font-condensed font-bold uppercase tracking-wider">
                      Perícias (1 + INT {character.attributes.int}
                      {skillSlots.originExtraSlots > 0
                        ? ` + ${skillSlots.originExtraSlots} Origem`
                        : ""}
                      {(character.extraSkillSlots ?? 0) !== 0
                        ? ` + ${character.extraSkillSlots} Extra`
                        : ""}
                      ):
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono font-extrabold",
                        skillSlots.isAtLimit
                          ? "border border-[var(--sheet-border)] bg-[var(--sheet-ink)] text-[var(--sheet-paper)]"
                          : "border border-[var(--sheet-border)]/50 bg-[var(--sheet-paper)] text-[var(--sheet-ink)]"
                      )}
                    >
                      {skillSlots.usedClassSlots} / {skillSlots.totalClassSlots}
                    </span>
                  </div>

                  {skillSlots.originFixedIds.size > 0 ? (
                    <span className="font-condensed text-[11px] font-bold uppercase tracking-wider text-[var(--sheet-ink-muted)]">
                      +{skillSlots.originFixedIds.size} Fixas da Origem ({matchedOrigin?.name})
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--sheet-ink-muted)]">
                      +1 vaga a cada ponto de Intelecto
                    </span>
                  )}
                </div>

                {skillLimitWarning && (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-2 border-b border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
                  >
                    <span>{skillLimitWarning}</span>
                    <button
                      type="button"
                      onClick={() => setSkillLimitWarning(null)}
                      className="shrink-0 underline hover:opacity-80 cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                )}

                {/* Quick Filter Bar */}
                <div className="flex items-center justify-between gap-2 border-b border-[var(--sheet-line)] px-3 py-1.5 bg-[var(--sheet-paper)]/60">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sheet-ink-muted)]" />
                    <input
                      type="text"
                      value={skillFilter}
                      onChange={(e) => setSkillFilter(e.target.value)}
                      placeholder="Filtrar perícia ou atributo (AGI, INT...)"
                      className="h-7 w-full rounded border border-[var(--sheet-line)] bg-transparent pl-7 pr-2 text-xs text-[var(--sheet-ink)] placeholder:text-[var(--sheet-ink-muted)]/60 focus:border-[var(--sheet-border)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setOnlyTrained((v) => !v)}
                    className={cn(
                      "rounded border px-2 py-1 font-condensed text-xs font-bold uppercase tracking-wider transition-colors",
                      onlyTrained
                        ? "border-[var(--sheet-border)] bg-[var(--sheet-strip)] text-[var(--sheet-ink)]"
                        : "border-[var(--sheet-line)] text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-ink)]"
                    )}
                  >
                    {onlyTrained ? "Mostrando Treinadas" : "Todas (26)"}
                  </button>
                </div>

                {/* Column Titles matching physical sheet: PERÍCIA | DADOS | BÔNUS | TREINO: [T][V][E] */}
                <div className="grid grid-cols-12 items-center border-b border-[var(--sheet-border)] px-2.5 py-1.5 font-condensed text-xs font-extrabold uppercase tracking-wider text-[var(--sheet-ink)]">
                  <div className="col-span-5">PERÍCIA</div>
                  <div className="col-span-2 text-center">DADOS</div>
                  <div className="col-span-2 text-center">BÔNUS</div>
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    <span>TREINO:</span>
                    <span className="inline-flex h-4 w-4 items-center justify-center border border-[var(--sheet-border)] text-[10px]">
                      T
                    </span>
                    <span className="inline-flex h-4 w-4 items-center justify-center border border-[var(--sheet-border)] text-[10px]">
                      V
                    </span>
                    <span className="inline-flex h-4 w-4 items-center justify-center border border-[var(--sheet-border)] text-[10px]">
                      E
                    </span>
                  </div>
                </div>

                {/* 26 Skill Rows */}
                <div className="divide-y divide-[var(--sheet-line)]/55">
                  {filteredSkills.map((skill) => {
                    const st = character.skills[skill.id] || {
                      marked: false,
                      training: "none" as TrainingLevel,
                      otherBonus: 0,
                    };
                    const attrVal = character.attributes[skill.attribute];
                    const pool = formatAttributeDicePool(attrVal, bonusDice);
                    const totalBonus = getSkillTotalBonus(st);
                    const attrShort = ATTRIBUTE_LABELS[skill.attribute].short;
                    const isOriginLocked =
                      skillSlots.originFixedIds.has(skill.id) || Boolean(st.fromOrigin && matchedOrigin);
                    const blockedByIntLimiter =
                      !isGm &&
                      !isOriginLocked &&
                      st.training === "none" &&
                      skillSlots.isAtLimit;

                    return (
                      <div
                        key={skill.id}
                        className={cn(
                          "grid grid-cols-12 items-center px-2.5 py-1.5 text-xs transition-colors hover:bg-[var(--sheet-strip)]/45",
                          isOriginLocked && "bg-[var(--sheet-strip)]/25"
                        )}
                      >
                        {/* Left checkbox + Clickable Skill Name to Roll */}
                        <div className="col-span-5 flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            disabled={readOnly || (isOriginLocked && !isGm)}
                            aria-label={`Marcar destaque em ${skill.name}`}
                            onClick={() =>
                              updateSkill(skill.id, { marked: !st.marked })
                            }
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center border border-[var(--sheet-border)] transition-colors",
                              st.marked || isOriginLocked
                                ? "bg-[var(--sheet-ink)] text-[var(--sheet-paper)]"
                                : "bg-transparent",
                              !readOnly && !(isOriginLocked && !isGm) && "cursor-pointer"
                            )}
                          >
                            {(st.marked || isOriginLocked) && (
                              <Check className="h-3 w-3 stroke-[3]" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRollSkill(skill.id)}
                            title={`Rolar ${skill.name} (${pool.display}${totalBonus !== 0 ? ` ${totalBonus > 0 ? "+" : ""}${totalBonus}` : ""})`}
                            className="group flex items-center gap-1 truncate text-left font-condensed text-sm sm:text-[15px] font-bold tracking-wide text-[var(--sheet-ink)] hover:text-[var(--sheet-accent)] cursor-pointer min-w-0"
                          >
                            <span className="truncate">{skill.name}</span>
                            <Dices className="h-3.5 w-3.5 shrink-0 opacity-45 group-hover:opacity-100 transition-opacity" />
                          </button>

                          {isOriginLocked && (
                            <span
                              title={`Treinada automaticamente pela Origem ${matchedOrigin?.name || character.origin} (não gasta slots de 1 + Intelecto)`}
                              className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[var(--sheet-border)]/60 bg-[var(--sheet-strip)] px-1 py-0 font-condensed text-[9px] font-extrabold uppercase tracking-wider text-[var(--sheet-ink)]"
                            >
                              <Lock className="h-2.5 w-2.5" />
                              ORIGEM
                            </span>
                          )}
                        </div>

                        {/* DADOS Column: (AGI) + live dice count */}
                        <div className="col-span-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRollSkill(skill.id)}
                            className="font-condensed text-xs font-bold text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-accent)]"
                            title={`Atributo ${attrShort}: rola ${pool.display}`}
                          >
                            ({attrShort}){" "}
                            <span className="hidden sm:inline font-mono text-[10px]">
                              {attrVal >= 1 ? `${attrVal}d` : "2d↓"}
                            </span>
                          </button>
                        </div>

                        {/* BÔNUS Column: [ +X ] (Training + editable otherBonus) */}
                        <div className="col-span-2 flex items-center justify-center font-mono text-xs font-bold text-[var(--sheet-ink)]">
                          <span className="text-[var(--sheet-ink-muted)]">[</span>
                          <input
                            type="number"
                            aria-label={`Bônus adicional em ${skill.name} (somado ao treino)`}
                            title={`Bônus Total: ${totalBonus >= 0 ? `+${totalBonus}` : totalBonus} (Treino ${st.training === "none" ? "+0" : st.training === "T" ? "+5" : st.training === "V" ? "+10" : "+15"} + Outros ${st.otherBonus}). Edite aqui o bônus extra 'Outros' ou clique no treino à direita.`}
                            readOnly={readOnly}
                            value={totalBonus}
                            onChange={(e) => {
                              const desiredTotal = Number(e.target.value) || 0;
                              const trainPart =
                                st.training === "T"
                                  ? 5
                                  : st.training === "V"
                                    ? 10
                                    : st.training === "E"
                                      ? 15
                                      : 0;
                              updateSkill(skill.id, {
                                otherBonus: desiredTotal - trainPart,
                              });
                            }}
                            className="w-8 bg-transparent text-center font-mono text-xs font-extrabold text-[var(--sheet-ink)] focus:outline-none"
                          />
                          <span className="text-[var(--sheet-ink-muted)]">]</span>
                        </div>

                        {/* TREINO Checkboxes: [T] (+5) | [V] (+10) | [E] (+15) */}
                        <div className="col-span-3 flex items-center justify-end gap-1.5">
                          {(["T", "V", "E"] as const).map((tier) => {
                            const active = st.training === tier;
                            const lockedOriginUntoggle =
                              !isGm && isOriginLocked && active && tier === "T";
                            const isDisabled = readOnly || lockedOriginUntoggle;
                            const tierLabel = lockedOriginUntoggle
                              ? `Treinada automaticamente pela Origem ${matchedOrigin?.name || character.origin}`
                              : blockedByIntLimiter
                                ? `Limite de 1 + Intelecto (${skillSlots.totalClassSlots}) perícias atingido! Desmarque outra perícia ou aumente Intelecto.`
                                : tier === "T"
                                  ? "Treinado (+5)"
                                  : tier === "V"
                                    ? "Veterano (+10)"
                                    : "Expert (+15)";
                            return (
                              <button
                                key={tier}
                                type="button"
                                disabled={isDisabled}
                                title={tierLabel}
                                aria-label={`${skill.name} — ${tierLabel}`}
                                onClick={() => {
                                  if (
                                    !active &&
                                    st.training === "none" &&
                                    !isOriginLocked &&
                                    skillSlots.isAtLimit
                                  ) {
                                    if (!isGm) {
                                      setSkillLimitWarning(
                                        `Limite de perícias atingido (${skillSlots.usedClassSlots}/${skillSlots.totalClassSlots})! Pela regra de Sobrevivente (1 + Intelecto), desmarque outra perícia ou aumente seu Intelecto.`
                                      );
                                      return;
                                    }
                                    setSkillLimitWarning(
                                      `Aviso (Mestre): ${character.characterName} ultrapassou o limite de 1 + Intelecto (${skillSlots.usedClassSlots + 1}/${skillSlots.totalClassSlots}).`
                                    );
                                  } else {
                                    setSkillLimitWarning(null);
                                  }
                                  updateSkill(skill.id, {
                                    training: active
                                      ? isOriginLocked
                                        ? "T"
                                        : "none"
                                      : tier,
                                    marked:
                                      !active || isOriginLocked
                                        ? true
                                        : st.marked,
                                  });
                                }}
                                className={cn(
                                  "flex h-4 w-4 items-center justify-center border border-[var(--sheet-border)] font-condensed text-[10px] font-extrabold transition-colors",
                                  active
                                    ? "bg-[var(--sheet-ink)] text-[var(--sheet-paper)]"
                                    : blockedByIntLimiter
                                      ? "bg-transparent text-[var(--sheet-ink-muted)]/35 hover:border-red-500/70"
                                      : "bg-transparent text-[var(--sheet-ink-muted)]/60 hover:text-[var(--sheet-ink)]",
                                  isDisabled
                                    ? "cursor-not-allowed opacity-40"
                                    : "cursor-pointer"
                                )}
                              >
                                {tier}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
