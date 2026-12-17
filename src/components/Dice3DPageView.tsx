import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Dices,
  EyeOff,
  History,
  Keyboard,
  Palette,
  Pointer,
  RotateCcw,
  Skull,
  Sparkles,
} from "lucide-react";
import type { DiceRollEntry } from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { DiceHistoryCard } from "@/components/DiceRollerPanel";
import { playDiceRevealSound } from "@/lib/soundEffects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface DiceParsedNotation {
  set: string[];
  constant: number;
  result: number[];
  resultTotal: number;
  resultString: string;
  error: boolean;
}

interface DiceBoxInstance {
  rolling?: boolean;
  reinit: (container: HTMLElement) => void;
  setDice: (notation: string) => void;
  start_throw: (
    before_roll?: (
      notation: DiceParsedNotation
    ) => number[] | null | false | Promise<number[] | null | false>,
    after_roll?: (notation: DiceParsedNotation) => void
  ) => void;
  bind_swipe: (
    container: HTMLElement,
    before_roll?: (
      notation: DiceParsedNotation
    ) => number[] | null | false | Promise<number[] | null | false>,
    after_roll?: (notation: DiceParsedNotation) => void
  ) => void;
  clear: () => void;
}

interface GlobalDiceEngine {
  dice_box: new (container: HTMLElement) => DiceBoxInstance;
  parse_notation: (notation: string) => DiceParsedNotation;
  setAppearance: (opts: {
    dice_color?: string;
    label_color?: string;
    sound_enabled?: boolean;
  }) => void;
}

declare global {
  interface Window {
    DICE?: GlobalDiceEngine;
  }
}

const PRESET_NOTATIONS = [
  { label: "1d20", value: "1d20", mode: "sum" as const },
  { label: "2d20 (Ordem)", value: "2d20", mode: "highest" as const },
  { label: "3d20 (Ordem)", value: "3d20", mode: "highest" as const },
  { label: "1d6", value: "1d6", mode: "sum" as const },
  { label: "2d6", value: "2d6", mode: "sum" as const },
  { label: "1d8", value: "1d8", mode: "sum" as const },
  { label: "1d10", value: "1d10", mode: "sum" as const },
  { label: "1d12", value: "1d12", mode: "sum" as const },
  { label: "1d100", value: "1d100", mode: "sum" as const },
  {
    label: "Todos (d4..d20)",
    value: "1d4+1d6+1d8+1d10+1d12+1d20",
    mode: "sum" as const,
  },
];

const DICE_SKINS = [
  {
    id: "classic",
    label: "Clássico",
    diceColor: "#202020",
    labelColor: "#e4e4e7",
  },
  {
    id: "capitol",
    label: "Capital Ouro",
    diceColor: "#16130d",
    labelColor: "#dfb85c",
  },
  {
    id: "crimson",
    label: "Vilão Carmesim",
    diceColor: "#280a0e",
    labelColor: "#fca5a5",
  },
] as const;

/**
 * Expands "d100" into "d100+d9" just like sarahRosannaBusch/dice's main.js
 * so both the tens die (00..90) and units die (0..9) roll together in 3D!
 */
function expandD100ForEngine(raw: string): string {
  let val = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (!val) return "1d20";
  if (val.includes("d100") && !val.includes("d9")) {
    val = val.replace(/(\d*)d100/g, (_match, countStr) => {
      const n = Math.min(5, Math.max(1, parseInt(countStr || "1", 10) || 1));
      const d9s = Array(n).fill("1d9").join("+");
      return `${n}d100+${d9s}`;
    });
  }
  return val;
}

export function Dice3DPageView({
  externalTriggerCount = 0,
}: {
  externalTriggerCount?: number;
}) {
  const { session, state, rollDice, soundMuted } = useCampaign();

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const swipeArenaRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<DiceBoxInstance | null>(null);

  const [notationInput, setNotationInput] = useState<string>(
    "1d4+1d6+1d8+1d10+1d12+1d20"
  );
  const [rollMode, setRollMode] = useState<"sum" | "highest" | "lowest">("sum");
  const [skinId, setSkinId] = useState<"classic" | "capitol" | "crimson">(
    "classic"
  );
  const [numpadOpen, setNumpadOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const [limitWarning, setLimitWarning] = useState(false);

  // GM Villain / Secret Options
  const isGm = session?.role === "gm";
  const [selectedNpcId, setSelectedNpcId] = useState("");
  const [villainName, setVillainName] = useState("");
  const [isSecret, setIsSecret] = useState(false);
  const [customActionLabel, setCustomActionLabel] = useState("");

  // Active 3D Result Banner
  const [displayedEntry, setDisplayedEntry] = useState<DiceRollEntry | null>(
    null
  );
  const [isThrowing, setIsThrowing] = useState(false);

  // Refs for callbacks bound once to DICE.dice_box
  const notationRef = useRef(notationInput);
  notationRef.current = notationInput;
  const rollModeRef = useRef(rollMode);
  rollModeRef.current = rollMode;
  const selectedNpcIdRef = useRef(selectedNpcId);
  selectedNpcIdRef.current = selectedNpcId;
  const villainNameRef = useRef(villainName);
  villainNameRef.current = villainName;
  const isSecretRef = useRef(isSecret);
  isSecretRef.current = isSecret;
  const customLabelRef = useRef(customActionLabel);
  customLabelRef.current = customActionLabel;
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;

  const pendingEntryRef = useRef<DiceRollEntry | null>(null);
  const lastAnimatedRollIdRef = useRef<string | null>(
    state?.diceHistory?.[0]?.id ?? null
  );

  // Sync audio mute & 3D dice skin colors
  useEffect(() => {
    const skin =
      DICE_SKINS.find((s) => s.id === skinId) || DICE_SKINS[0];
    window.DICE?.setAppearance({
      sound_enabled: !soundMuted,
      dice_color: skin.diceColor,
      label_color: skin.labelColor,
    });
  }, [skinId, soundMuted]);

  const applyNotationToBox = useCallback((rawText: string) => {
    const engine = window.DICE;
    const box = boxRef.current;
    if (!engine || !box) return true;
    const expanded = expandD100ForEngine(rawText);
    const parsed = engine.parse_notation(expanded);
    if (parsed.set.length > 20) {
      setLimitWarning(true);
      return false;
    }
    setLimitWarning(false);
    box.setDice(expanded);
    return true;
  }, []);

  // Authoritative server before_roll callback for local click/swipe throws
  const handleBeforeLocalRoll = useCallback(async () => {
    const engine = window.DICE;
    if (!engine) return false as const;

    const expanded = expandD100ForEngine(notationRef.current);
    const parsed = engine.parse_notation(expanded);
    if (parsed.set.length === 0 || parsed.set.length > 20) {
      if (parsed.set.length > 20) setLimitWarning(true);
      return false as const;
    }

    setShowInstructions(false);
    setNumpadOpen(false);
    setIsThrowing(true);
    setDisplayedEntry(null);

    try {
      const rolled = await rollDice({
        rollType: "notation",
        notation: expanded,
        manualMode: rollModeRef.current,
        customLabel: customLabelRef.current.trim() || undefined,
        npcId: isGm && selectedNpcIdRef.current ? selectedNpcIdRef.current : undefined,
        villainName:
          isGm && !selectedNpcIdRef.current && villainNameRef.current.trim()
            ? villainNameRef.current.trim()
            : undefined,
        isSecret: isGm ? isSecretRef.current : false,
      });
      lastAnimatedRollIdRef.current = rolled.id;
      pendingEntryRef.current = rolled;
      return rolled.rolls;
    } catch {
      setIsThrowing(false);
      return false as const;
    }
  }, [isGm, rollDice]);

  const handleAfterLocalRoll = useCallback(() => {
    setIsThrowing(false);
    const entry = pendingEntryRef.current;
    if (entry) {
      setDisplayedEntry(entry);
      if (entry.isCritical || entry.isFumble) {
        playDiceRevealSound(soundMutedRef.current, {
          isCritical: entry.isCritical,
          isFumble: entry.isFumble,
        });
      }
    }
  }, []);

  // Initialize Three.js + Cannon.js DICE.dice_box on mount
  useEffect(() => {
    const container = canvasContainerRef.current;
    const arena = swipeArenaRef.current;
    const engine = window.DICE;
    if (!container || !arena || !engine) return;

    container.innerHTML = "";
    const box = new engine.dice_box(container);
    boxRef.current = box;

    box.setDice(expandD100ForEngine(notationRef.current));
    box.bind_swipe(arena, handleBeforeLocalRoll, handleAfterLocalRoll);

    const resizeObserver = new ResizeObserver(() => {
      if (boxRef.current && container.clientWidth > 0 && container.clientHeight > 0) {
        boxRef.current.reinit(container);
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      box.clear();
      boxRef.current = null;
    };
  }, [handleAfterLocalRoll, handleBeforeLocalRoll]);

  // Keep box.setDice updated whenever notationInput changes
  useEffect(() => {
    applyNotationToBox(notationInput);
  }, [applyNotationToBox, notationInput]);

  // Trigger programmatic throw when user taps "Rolar Dados" button while already on this page
  const prevTriggerRef = useRef(externalTriggerCount);
  useEffect(() => {
    if (externalTriggerCount > prevTriggerRef.current) {
      prevTriggerRef.current = externalTriggerCount;
      if (boxRef.current && !boxRef.current.rolling) {
        applyNotationToBox(notationRef.current);
        boxRef.current.start_throw(handleBeforeLocalRoll, handleAfterLocalRoll);
      }
    }
  }, [
    applyNotationToBox,
    externalTriggerCount,
    handleAfterLocalRoll,
    handleBeforeLocalRoll,
  ]);

  // Watch for incoming real-time rolls from OTHER players / GM / character sheets!
  const latestHistoryRoll = state?.diceHistory?.[0];
  useEffect(() => {
    if (!latestHistoryRoll) return;
    if (lastAnimatedRollIdRef.current === latestHistoryRoll.id) return;
    lastAnimatedRollIdRef.current = latestHistoryRoll.id;

    const box = boxRef.current;
    if (!box || box.rolling) {
      setDisplayedEntry(latestHistoryRoll);
      return;
    }

    const remoteNotation =
      latestHistoryRoll.notation ||
      (latestHistoryRoll.diceSet && latestHistoryRoll.diceSet.length > 0
        ? latestHistoryRoll.diceSet.map((d) => `1${d}`).join("+")
        : `${latestHistoryRoll.diceCount}d${latestHistoryRoll.diceSides}`);

    setShowInstructions(false);
    setIsThrowing(true);
    setDisplayedEntry(null);
    pendingEntryRef.current = latestHistoryRoll;

    box.setDice(expandD100ForEngine(remoteNotation));
    box.start_throw(
      () => latestHistoryRoll.rolls,
      () => {
        setIsThrowing(false);
        setDisplayedEntry(latestHistoryRoll);
        // Restore user's own input notation after displaying remote roll
        box.setDice(expandD100ForEngine(notationRef.current));
        if (latestHistoryRoll.isCritical || latestHistoryRoll.isFumble) {
          playDiceRevealSound(soundMutedRef.current, {
            isCritical: latestHistoryRoll.isCritical,
            isFumble: latestHistoryRoll.isFumble,
          });
        }
      }
    );
  }, [latestHistoryRoll]);

  function handleNumpadKey(token: string) {
    setNotationInput((prev) => {
      if (token === "clear") return "";
      if (token === "bksp") return prev.slice(0, -1);
      return prev + token;
    });
  }

  function triggerProgrammaticThrow() {
    const box = boxRef.current;
    if (!box || box.rolling) return;
    if (!applyNotationToBox(notationInput)) return;
    box.start_throw(handleBeforeLocalRoll, handleAfterLocalRoll);
  }

  const history = state?.diceHistory ?? [];
  const npcs = state?.npcs ?? [];

  return (
    <div className="space-y-4">
      {/* MAIN 3D TABLETOP ARENA (Exact sarahRosannaBusch/dice aesthetic + Capitol HUD) */}
      <div
        className="relative w-full overflow-hidden rounded-2xl border-2 border-primary/35 shadow-2xl select-none"
        style={{
          minHeight: "calc(100vh - 175px)",
          backgroundColor: "#1b1c20",
          backgroundImage: 'url("/3d-dice/assets/background.svg")',
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right bottom",
          backgroundSize: "cover",
        }}
      >
        {/* 1. Three.js + Cannon.js WebGL 3D Canvas Layer */}
        <div
          ref={canvasContainerRef}
          className="absolute inset-0 z-10 overflow-hidden"
        />

        {/* 2. Interactive Full-Screen Click & Swipe Layer */}
        <div
          ref={swipeArenaRef}
          className="relative z-20 flex min-h-[calc(100vh-175px)] w-full flex-col justify-between cursor-pointer"
        >
          {/* TOP FIELD: Notation Input + Presets + GM Villain Bar */}
          <div
            data-no-roll="true"
            className="w-full border-b border-white/10 bg-black/55 px-3 py-2.5 backdrop-blur-md space-y-2 cursor-default"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Editable Notation Field matching sarahRosannaBusch/dice */}
              <div className="flex flex-1 min-w-[230px] items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Notação dos dados 3D"
                  spellCheck={false}
                  value={notationInput}
                  onChange={(e) => setNotationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setNumpadOpen(false);
                      triggerProgrammaticThrow();
                    }
                  }}
                  placeholder="Ex: 2d20 ou 1d4+1d6+1d8+1d10+1d12+1d20"
                  className="h-10 flex-1 rounded-lg border border-white/20 bg-white/10 px-3 text-center font-mono text-base sm:text-lg font-bold tracking-wider text-white placeholder:text-zinc-400 focus:border-primary focus:outline-none"
                />

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setNumpadOpen((v) => !v)}
                  title="Abrir teclado de dados (Numpad)"
                  className="h-10 w-10 border-white/20 bg-black/50 text-white hover:bg-white/15"
                >
                  <Keyboard className="h-4 w-4 text-primary" />
                </Button>

                <Button
                  type="button"
                  variant="default"
                  onClick={triggerProgrammaticThrow}
                  disabled={isThrowing}
                  className="h-10 px-4 font-condensed text-sm uppercase tracking-wider"
                >
                  <Dices className="h-4 w-4" />
                  Lançar
                </Button>
              </div>

              {/* Mode, Skin & History Toggles */}
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Regra de cálculo"
                  value={rollMode}
                  onChange={(e) =>
                    setRollMode(
                      e.target.value as "sum" | "highest" | "lowest"
                    )
                  }
                  className="h-9 rounded-lg border border-white/20 bg-black/70 px-2.5 text-xs font-semibold text-white"
                >
                  <option value="sum">Modo: Soma Total</option>
                  <option value="highest">Modo: Maior Dado (Ordem)</option>
                  <option value="lowest">Modo: Menor Dado</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const idx = DICE_SKINS.findIndex((s) => s.id === skinId);
                    const next = DICE_SKINS[(idx + 1) % DICE_SKINS.length];
                    setSkinId(next.id);
                  }}
                  title="Trocar cor dos dados 3D"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-black/70 px-2.5 text-xs font-semibold text-zinc-200 hover:border-primary"
                >
                  <Palette className="h-3.5 w-3.5 text-primary" />
                  {DICE_SKINS.find((s) => s.id === skinId)?.label}
                </button>

                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                    historyOpen
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-white/20 bg-black/70 text-zinc-200 hover:border-primary"
                  )}
                >
                  <History className="h-3.5 w-3.5" />
                  Histórico ({history.length})
                </button>
              </div>
            </div>

            {/* Quick 1-Click Die Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_NOTATIONS.map((p) => {
                const active =
                  notationInput.trim().toLowerCase() === p.value &&
                  rollMode === p.mode;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setNotationInput(p.value);
                      setRollMode(p.mode);
                    }}
                    className={cn(
                      "rounded-md border px-2.5 py-1 font-mono text-xs font-bold transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-white/15 bg-white/5 text-zinc-300 hover:border-primary/50 hover:text-white"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* GM Optional Villain / Secret Row */}
            {isGm && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5 border-t border-white/10">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400">
                  <Skull className="h-3.5 w-3.5" />
                  Identidade:
                </span>
                <select
                  aria-label="Rolar como Mestre ou Vilão"
                  value={selectedNpcId}
                  onChange={(e) => {
                    setSelectedNpcId(e.target.value);
                    if (e.target.value) setVillainName("");
                  }}
                  className="h-8 rounded-md border border-white/20 bg-black/70 px-2 text-xs text-white"
                >
                  <option value="">Mestre da Mesa</option>
                  {npcs.map((n) => (
                    <option key={n.id} value={n.id}>
                      Vilão/NPC: {n.name}
                    </option>
                  ))}
                </select>

                <Input
                  disabled={Boolean(selectedNpcId)}
                  value={villainName}
                  onChange={(e) => setVillainName(e.target.value)}
                  placeholder="Ou nome livre do Vilão..."
                  className="h-8 w-44 border-white/20 bg-black/60 text-xs text-white placeholder:text-zinc-400"
                />

                <Input
                  value={customActionLabel}
                  onChange={(e) => setCustomActionLabel(e.target.value)}
                  placeholder="Rótulo opcional (ex: Ataque)..."
                  className="h-8 flex-1 min-w-[150px] border-white/20 bg-black/60 text-xs text-white placeholder:text-zinc-400"
                />

                <button
                  type="button"
                  onClick={() => setIsSecret((s) => !s)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold",
                    isSecret
                      ? "border-amber-400 bg-amber-500/20 text-amber-300"
                      : "border-white/20 bg-black/60 text-zinc-300"
                  )}
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  {isSecret ? "Secreta (GM)" : "Pública"}
                </button>
              </div>
            )}

            {limitWarning && (
              <p className="text-center text-xs font-bold text-red-400">
                Limite máximo de 20 dados 3D simultâneos na mesa!
              </p>
            )}
          </div>

          {/* CENTER FIELD: Click/Swipe Instructions OR On-Screen Numpad (matching sarahRosannaBusch/dice) */}
          <div className="flex flex-1 items-center justify-center p-4 pointer-events-none">
            {numpadOpen ? (
              <div
                data-no-roll="true"
                className="pointer-events-auto w-full max-w-[290px] rounded-2xl border border-white/20 bg-black/85 p-3.5 shadow-2xl backdrop-blur-md space-y-2.5 cursor-default"
              >
                <div className="grid grid-cols-4 gap-1.5 font-mono text-sm font-bold text-white">
                  <button
                    type="button"
                    onClick={() => handleNumpadKey("clear")}
                    className="col-span-2 rounded-lg border border-white/15 bg-white/10 py-2 text-xs uppercase hover:bg-red-500/30"
                  >
                    Limpar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNumpadKey("bksp")}
                    className="col-span-2 rounded-lg border border-white/15 bg-white/10 py-2 text-xs uppercase hover:bg-white/20"
                  >
                    Apagar
                  </button>

                  {["7", "8", "9", "+"].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleNumpadKey(k)}
                      className="rounded-lg border border-white/15 bg-white/10 py-2.5 hover:bg-primary hover:text-primary-foreground"
                    >
                      {k}
                    </button>
                  ))}
                  {["4", "5", "6", "-"].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleNumpadKey(k)}
                      className="rounded-lg border border-white/15 bg-white/10 py-2.5 hover:bg-primary hover:text-primary-foreground"
                    >
                      {k}
                    </button>
                  ))}
                  {["1", "2", "3", "d"].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleNumpadKey(k)}
                      className={cn(
                        "rounded-lg border border-white/15 py-2.5 hover:bg-primary hover:text-primary-foreground",
                        k === "d"
                          ? "bg-primary/25 text-primary"
                          : "bg-white/10"
                      )}
                    >
                      {k}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleNumpadKey("0")}
                    className="col-span-2 rounded-lg border border-white/15 bg-white/10 py-2.5 hover:bg-primary hover:text-primary-foreground"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNumpadOpen(false);
                      applyNotationToBox(notationInput);
                    }}
                    className="col-span-2 rounded-lg bg-primary py-2.5 font-condensed text-sm uppercase tracking-wider text-primary-foreground"
                  >
                    OK
                  </button>
                </div>
              </div>
            ) : (
              showInstructions &&
              !isThrowing && (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-black/50 px-6 py-4 text-center backdrop-blur-xs">
                  <Pointer className="h-8 w-8 text-primary animate-bounce" />
                  <p className="font-condensed text-lg sm:text-xl font-bold uppercase tracking-widest text-white">
                    Clique ou arraste na tela para rolar os dados 3D
                  </p>
                  <p className="text-xs text-zinc-300">
                    Todos os jogadores logados e o Mestre verão o resultado em
                    tempo real
                  </p>
                </div>
              )
            )}
          </div>

          {/* BOTTOM FIELD: Live 3D Result Readout (matching sarahRosannaBusch/dice bottom result bar + RPG identity) */}
          <div className="pointer-events-none w-full bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 py-4 flex flex-col items-center justify-center min-h-[86px]">
            {isThrowing && (
              <span className="font-condensed text-base font-bold uppercase tracking-[0.22em] text-primary animate-pulse">
                Rolando dados na mesa...
              </span>
            )}

            {!isThrowing && displayedEntry && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/20 bg-black/80 px-5 py-2.5 shadow-2xl backdrop-blur-md cursor-default">
                <div className="flex items-center gap-2">
                  <span className="font-condensed text-sm sm:text-base font-bold uppercase tracking-wider text-primary">
                    {displayedEntry.characterName || displayedEntry.rollerName}
                  </span>
                  {displayedEntry.isVillain && (
                    <Badge variant="crimson" className="text-[10px] py-0">
                      Vilão / NPC
                    </Badge>
                  )}
                  <span className="text-xs text-zinc-400">•</span>
                  <span className="font-condensed text-xs sm:text-sm font-semibold uppercase text-zinc-300">
                    {displayedEntry.label}
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono">
                  <span className="text-xs sm:text-sm text-zinc-300">
                    [{displayedEntry.rolls.join(" + ")}]
                    {displayedEntry.modifier !== 0 &&
                      (displayedEntry.modifier > 0
                        ? ` + ${displayedEntry.modifier}`
                        : ` - ${Math.abs(displayedEntry.modifier)}`)}
                    {" ="}
                  </span>
                  <span
                    className={cn(
                      "text-2xl sm:text-3xl font-extrabold",
                      displayedEntry.isCritical
                        ? "text-primary"
                        : displayedEntry.isFumble
                          ? "text-red-400"
                          : "text-white"
                    )}
                  >
                    {displayedEntry.total}
                  </span>

                  {displayedEntry.isCritical && (
                    <Badge variant="gold" className="uppercase">
                      <Sparkles className="h-3 w-3" /> 20 Natural!
                    </Badge>
                  )}
                  {displayedEntry.isFumble && (
                    <Badge variant="crimson" className="uppercase">
                      <AlertTriangle className="h-3 w-3" /> Desastre!
                    </Badge>
                  )}
                </div>

                <button
                  type="button"
                  data-no-roll="true"
                  onClick={() => {
                    boxRef.current?.clear();
                    setDisplayedEntry(null);
                    setShowInstructions(true);
                  }}
                  title="Limpar dados da mesa 3D"
                  className="rounded-md border border-white/15 p-1.5 text-zinc-400 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Shared Roll History Section below the 3D Arena */}
      {historyOpen && (
        <div className="rounded-2xl border border-border bg-card/90 p-4 space-y-3 shadow-lg">
          <h3 className="font-condensed text-lg font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Histórico Sincronizado da Mesa ({history.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {history.map((entry) => (
              <DiceHistoryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
