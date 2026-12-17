import React, { useEffect, useRef } from "react";
import type { DiceRollEntry } from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";

/**
 * Transparent full-screen pointer-events-none 3D WebGL Dice Overlay!
 * Whenever a player, weapon, skill, or Villain/GM rolls dice while viewing
 * Minha Ficha, Mesa Geral, or Painel do Mestre, real 3D polyhedral dice
 * fly across the screen over the UI, land on the authoritative server faces,
 * rest for ~3.2s, and vanish cleanly!
 */
export function GlobalDice3DOverlay({
  roll,
}: {
  roll: DiceRollEntry | null;
}) {
  const { overlay3dDice, soundMuted } = useCampaign();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<{
    rolling?: boolean;
    reinit: (el: HTMLElement) => void;
    setDice: (notation: string) => void;
    start_throw: (
      before?: () => number[],
      after?: () => void
    ) => void;
    clear: () => void;
  } | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const lastThrownIdRef = useRef<string | null>(null);

  useEffect(() => {
    window.DICE?.setAppearance({
      sound_enabled: !soundMuted,
    });
  }, [soundMuted]);

  useEffect(() => {
    if (!overlay3dDice) {
      boxRef.current?.clear();
      return;
    }
    const container = containerRef.current;
    const engine = window.DICE as unknown as {
      dice_box?: new (
        el: HTMLElement,
        opts?: { desk_opacity?: number }
      ) => NonNullable<typeof boxRef.current>;
    };
    if (!container || !engine?.dice_box) return;

    container.innerHTML = "";
    const box = new engine.dice_box(container, { desk_opacity: 0 });
    boxRef.current = box;

    const onResize = () => {
      if (boxRef.current && container.clientWidth > 0 && container.clientHeight > 0) {
        boxRef.current.reinit(container);
      }
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      box.clear();
      boxRef.current = null;
    };
  }, [overlay3dDice]);

  useEffect(() => {
    if (!overlay3dDice || !roll) {
      boxRef.current?.clear();
      return;
    }
    if (lastThrownIdRef.current === roll.id) return;
    lastThrownIdRef.current = roll.id;

    const box = boxRef.current;
    if (!box) return;

    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
    }

    // Colorize 3D dice automatically: Villain rolls in Crimson, Normal/Capitol in Dark Gold!
    window.DICE?.setAppearance({
      sound_enabled: !soundMuted,
      dice_color: roll.isVillain ? "#280a0e" : "#18150f",
      label_color: roll.isVillain ? "#fca5a5" : "#dfb85c",
    });

    let notation =
      roll.notation ||
      (roll.diceSet && roll.diceSet.length > 0
        ? roll.diceSet.map((d) => `1${d}`).join("+")
        : `${roll.diceCount}d${roll.diceSides}`);

    if (notation.includes("d100") && !notation.includes("d9")) {
      notation = notation.replace(/(\d*)d100/g, (_m, c) => {
        const n = Math.min(5, Math.max(1, parseInt(c || "1", 10) || 1));
        return `${n}d100+${Array(n).fill("1d9").join("+")}`;
      });
    }

    box.clear();
    box.setDice(notation);
    box.start_throw(
      () => roll.rolls,
      () => {
        clearTimerRef.current = window.setTimeout(() => {
          boxRef.current?.clear();
        }, 3200);
      }
    );
  }, [overlay3dDice, roll, soundMuted]);

  if (!overlay3dDice) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-40 overflow-hidden"
    />
  );
}
