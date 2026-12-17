import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, EyeOff, Skull, Sparkles, X } from "lucide-react";
import type { DiceRollEntry } from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import {
  playDiceRevealSound,
  playDiceRollSound,
} from "@/lib/soundEffects";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

function DieShapeSvg({
  sides,
  rolling,
  isCritical,
  isFumble,
  isVillain,
}: {
  sides: number;
  rolling: boolean;
  isCritical: boolean;
  isFumble: boolean;
  isVillain?: boolean;
}) {
  const strokeClass = isCritical
    ? "stroke-primary"
    : isFumble || isVillain
      ? "stroke-red-500"
      : "stroke-primary/85";

  const fillClass = isCritical
    ? "fill-primary/20"
    : isFumble || isVillain
      ? "fill-red-500/15"
      : "fill-card";

  return (
    <svg
      viewBox="0 0 100 100"
      className={cn(
        "h-28 w-28 transition-transform duration-500",
        rolling && "animate-spin",
        strokeClass,
        fillClass
      )}
      aria-hidden="true"
    >
      {sides === 4 && (
        <polygon
          points="50,10 90,82 10,82"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {sides === 6 && (
        <rect
          x="16"
          y="16"
          width="68"
          height="68"
          rx="10"
          strokeWidth="3.5"
        />
      )}
      {sides === 8 && (
        <polygon
          points="50,8 90,50 50,92 10,50"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {(sides === 10 || sides === 12) && (
        <polygon
          points="50,8 88,36 74,84 26,84 12,36"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {(sides === 20 || sides === 100 || ![4, 6, 8, 10, 12].includes(sides)) && (
        <g>
          <polygon
            points="50,6 88,28 88,72 50,94 12,72 12,28"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <polygon
            points="50,18 76,34 76,66 50,82 24,66 24,34"
            strokeWidth="1.3"
            fill="none"
            opacity="0.45"
          />
        </g>
      )}
    </svg>
  );
}

export function DiceRollOverlay({
  roll,
  onDismiss,
}: {
  roll: DiceRollEntry;
  onDismiss: () => void;
}) {
  const { soundMuted } = useCampaign();
  const [isRollingAnim, setIsRollingAnim] = useState(true);
  const [displayNum, setDisplayNum] = useState<number>(roll.selectedRoll);
  const mutedRef = useRef(soundMuted);
  mutedRef.current = soundMuted;

  useEffect(() => {
    setIsRollingAnim(true);
    playDiceRollSound(mutedRef.current);

    const interval = window.setInterval(() => {
      setDisplayNum(Math.floor(Math.random() * roll.diceSides) + 1);
    }, 60);

    const stopTimer = window.setTimeout(() => {
      window.clearInterval(interval);
      setDisplayNum(roll.selectedRoll);
      setIsRollingAnim(false);
      playDiceRevealSound(mutedRef.current, {
        isCritical: roll.isCritical,
        isFumble: roll.isFumble,
      });
    }, 620);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stopTimer);
    };
  }, [
    roll.id,
    roll.diceSides,
    roll.selectedRoll,
    roll.isCritical,
    roll.isFumble,
  ]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 w-[92vw] max-w-[345px]"
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border-2 bg-card/95 p-4 shadow-2xl backdrop-blur-md transition-all duration-200",
          !isRollingAnim && roll.isCritical
            ? "border-primary shadow-primary/30"
            : !isRollingAnim && roll.isFumble
              ? "border-red-500 shadow-red-500/30"
              : roll.isVillain
                ? "border-red-500/60"
                : "border-primary/50"
        )}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar resultado do dado"
          className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Roller Identity (Player, GM, or Villain/NPC) */}
        <div className="flex items-center gap-2.5 pr-6">
          {roll.portraitUrl ? (
            <img
              src={roll.portraitUrl}
              alt={roll.characterName || roll.rollerName}
              className="h-10 w-10 rounded-lg border border-border object-cover shrink-0"
            />
          ) : (
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-lg border font-display text-xs font-bold shrink-0",
                roll.isVillain
                  ? "border-red-500/50 bg-red-500/15 text-red-400"
                  : "border-primary/40 bg-primary/15 text-primary"
              )}
            >
              {roll.isVillain ? (
                <Skull className="h-5 w-5" />
              ) : roll.isGm ? (
                "GM"
              ) : (
                (roll.characterName || roll.rollerName)
                  .slice(0, 2)
                  .toUpperCase()
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-condensed text-base font-bold uppercase tracking-wide text-foreground">
                {roll.characterName || roll.rollerName}
              </p>
              {roll.isVillain && (
                <Badge variant="crimson" className="text-[10px] py-0 px-1.5">
                  Ameaça
                </Badge>
              )}
            </div>
            <p className="truncate font-condensed text-xs font-bold uppercase tracking-wider text-primary">
              {roll.label} • d{roll.diceSides}
            </p>
          </div>

          {roll.isSecret && (
            <EyeOff
              className="h-4 w-4 text-amber-400 shrink-0"
              aria-label="Rolagem Secreta"
            />
          )}
        </div>

        {/* Animated Square Die Centerpiece */}
        <div className="my-3.5 flex items-center justify-center gap-5 rounded-xl border border-border/70 bg-background/60 py-3 px-4">
          <div className="relative flex items-center justify-center">
            <DieShapeSvg
              sides={roll.diceSides}
              rolling={isRollingAnim}
              isCritical={!isRollingAnim && roll.isCritical}
              isFumble={!isRollingAnim && roll.isFumble}
              isVillain={roll.isVillain}
            />
            <span
              className={cn(
                "absolute font-mono text-2xl font-extrabold",
                !isRollingAnim && roll.isCritical
                  ? "text-primary"
                  : !isRollingAnim && roll.isFumble
                    ? "text-red-400"
                    : "text-foreground"
              )}
            >
              {displayNum}
            </span>
          </div>

          {isRollingAnim ? (
            <div className="flex flex-col items-start">
              <span className="font-condensed text-xs font-bold uppercase tracking-widest text-primary animate-pulse">
                Rolando {roll.diceCount}d{roll.diceSides}...
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-start">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resultado
              </span>
              <span
                className={cn(
                  "font-mono text-4xl font-extrabold leading-none",
                  roll.isCritical
                    ? "text-primary"
                    : roll.isFumble
                      ? "text-red-400"
                      : "text-foreground"
                )}
              >
                {roll.total}
              </span>
              {roll.isCritical && (
                <span className="mt-1 flex items-center gap-1 font-condensed text-xs font-extrabold uppercase text-primary">
                  <Sparkles className="h-3.5 w-3.5" /> 20 Natural!
                </span>
              )}
              {roll.isFumble && (
                <span className="mt-1 flex items-center gap-1 font-condensed text-xs font-extrabold uppercase text-red-400">
                  <AlertTriangle className="h-3.5 w-3.5" /> Desastre!
                </span>
              )}
            </div>
          )}
        </div>

        {/* Dice Pool Breakdown */}
        {!isRollingAnim && (
          <div className="flex flex-wrap items-center justify-center gap-1 text-[11px] font-mono text-muted-foreground">
            <span>
              Dados ({roll.diceCount}d{roll.diceSides}): [
              {roll.rolls.join(", ")}]
            </span>
            {roll.modifier !== 0 && (
              <span>
                {roll.modifier > 0
                  ? `+ ${roll.modifier}`
                  : `- ${Math.abs(roll.modifier)}`}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
