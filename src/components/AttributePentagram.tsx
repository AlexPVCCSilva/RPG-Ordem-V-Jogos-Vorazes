import React from "react";
import { Dices, Minus, Plus } from "lucide-react";
import {
  ATTRIBUTE_LABELS,
  type AttributeKey,
  type AttributesState,
} from "../../shared/rpg";
import { cn } from "@/lib/utils";

interface AttributePentagramProps {
  attributes: AttributesState;
  readOnly?: boolean;
  canDecrement?: (key: AttributeKey) => boolean;
  canIncrement?: (key: AttributeKey) => boolean;
  pointsRemainingBadge?: { remaining: number; maxCap: number } | null;
  onChangeAttribute: (key: AttributeKey, nextVal: number) => void;
  onRollAttribute: (key: AttributeKey) => void;
}

/**
 * Exact pentagonal geometry of the 5 double-bordered hexagons on the CAPITOL Ficha de Agente:
 * - Top: AGILIDADE (AGI)
 * - Upper-Left: FORÇA (FOR)
 * - Upper-Right: INTELECTO (INT)
 * - Lower-Left: PRESENÇA (PRE)
 * - Lower-Right: VIGOR (VIG)
 * - Center plaque: ATRIBUTOS
 */
const PENTAGON_NODES: {
  key: AttributeKey;
  leftPct: number;
  topPct: number;
  cx: number;
  cy: number;
}[] = [
  { key: "agi", leftPct: 50, topPct: 17, cx: 200, cy: 64 },
  { key: "for", leftPct: 18, topPct: 42, cx: 72, cy: 158 },
  { key: "int", leftPct: 82, topPct: 42, cx: 328, cy: 158 },
  { key: "pre", leftPct: 29, topPct: 80, cx: 116, cy: 300 },
  { key: "vig", leftPct: 71, topPct: 80, cx: 284, cy: 300 },
];

export function AttributePentagram({
  attributes,
  readOnly = false,
  canDecrement,
  canIncrement,
  pointsRemainingBadge,
  onChangeAttribute,
  onRollAttribute,
}: AttributePentagramProps) {
  return (
    <div className="space-y-1.5">
    <div className="relative mx-auto w-full max-w-[390px] aspect-[400/375] select-none">
      {/* Underlying Geometric Ring, Spokes & Hexagons in SVG */}
      <svg
        viewBox="0 0 400 375"
        className="h-full w-full"
        aria-hidden="true"
      >
        {/* Outer & inner connecting rings */}
        <circle
          cx="200"
          cy="192"
          r="116"
          fill="none"
          stroke="var(--sheet-border)"
          strokeWidth="3.5"
        />
        <circle
          cx="200"
          cy="192"
          r="107"
          fill="none"
          stroke="var(--sheet-border)"
          strokeWidth="1.5"
        />

        {/* 5 Radial Spokes from center plaque to each hexagon */}
        {PENTAGON_NODES.map((node) => (
          <line
            key={node.key}
            x1="200"
            y1="192"
            x2={node.cx}
            y2={node.cy}
            stroke="var(--sheet-border)"
            strokeWidth="2"
          />
        ))}

        {/* Central "ATRIBUTOS" Double-Bordered Plaque */}
        <g>
          <rect
            x="138"
            y="174"
            width="124"
            height="36"
            fill="var(--sheet-strip)"
            stroke="var(--sheet-border)"
            strokeWidth="2.5"
          />
          <rect
            x="142"
            y="178"
            width="116"
            height="28"
            fill="none"
            stroke="var(--sheet-border)"
            strokeWidth="1"
          />
          <text
            x="200"
            y="198"
            textAnchor="middle"
            fill="var(--sheet-ink)"
            fontFamily="'Barlow Condensed', sans-serif"
            fontWeight="700"
            fontSize="19"
            letterSpacing="2"
          >
            ATRIBUTOS
          </text>
        </g>

        {/* 5 Double-Bordered Hexagons */}
        {PENTAGON_NODES.map((node) => {
          const rOuter = 54;
          const rInner = 48;
          const hexPoints = (r: number) =>
            [0, 1, 2, 3, 4, 5]
              .map((i) => {
                const angle = ((60 * i - 90) * Math.PI) / 180;
                const x = node.cx + r * Math.cos(angle);
                const y = node.cy + r * Math.sin(angle);
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(" ");

          return (
            <g key={node.key}>
              <polygon
                points={hexPoints(rOuter)}
                fill="var(--sheet-paper-elevated)"
                stroke="var(--sheet-border)"
                strokeWidth="2.8"
              />
              <polygon
                points={hexPoints(rInner)}
                fill="var(--sheet-paper-elevated)"
                stroke="var(--sheet-border)"
                strokeWidth="1.2"
              />
            </g>
          );
        })}
      </svg>

      {/* Interactive Overlay Controls Positioned Inside Each Hexagon */}
      {PENTAGON_NODES.map((node) => {
        const info = ATTRIBUTE_LABELS[node.key];
        const value = attributes[node.key];
        return (
          <div
            key={node.key}
            style={{
              left: `${node.leftPct}%`,
              top: `${node.topPct}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center w-[90px]"
          >
            {/* Clickable Attribute Title + Roll Trigger */}
            <button
              type="button"
              onClick={() => onRollAttribute(node.key)}
              title={`Rolar teste de ${info.full} (${info.short})`}
              className={cn(
                "group flex flex-col items-center rounded px-1 py-0.5 transition-colors",
                "hover:text-[var(--sheet-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sheet-accent)]"
              )}
            >
              <span className="font-condensed text-[10px] font-bold tracking-wider uppercase leading-none text-[var(--sheet-ink-muted)] group-hover:text-[var(--sheet-accent)]">
                {info.full}
              </span>
              <span className="flex items-center gap-0.5 font-condensed text-sm font-extrabold tracking-wide leading-tight text-[var(--sheet-ink)] group-hover:text-[var(--sheet-accent)]">
                {info.short}
                <Dices className="h-3 w-3 opacity-60 group-hover:opacity-100 transition-opacity" />
              </span>
            </button>

            {/* Value Display & - / + Steppers */}
            <div className="mt-0.5 flex items-center gap-1">
              {!readOnly && (() => {
                const decAllowed = canDecrement
                  ? canDecrement(node.key)
                  : value > -2;
                return (
                  <button
                    type="button"
                    disabled={!decAllowed}
                    aria-label={`Diminuir ${info.full}`}
                    title={
                      decAllowed
                        ? `Diminuir ${info.full}`
                        : "Apenas um único atributo pode ser reduzido para 0 (mínimo permitido)."
                    }
                    onClick={() =>
                      onChangeAttribute(node.key, Math.max(-2, value - 1))
                    }
                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-[var(--sheet-border)]/40 bg-[var(--sheet-paper)] text-[var(--sheet-ink)] transition-colors hover:bg-[var(--sheet-strip)] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Minus className="h-2.5 w-2.5" />
                  </button>
                );
              })()}

              <span className="min-w-[24px] text-center font-mono text-lg font-extrabold leading-none text-[var(--sheet-ink)]">
                {value}
              </span>

              {!readOnly && (() => {
                const incAllowed = canIncrement
                  ? canIncrement(node.key)
                  : value < 10;
                return (
                  <button
                    type="button"
                    disabled={!incAllowed}
                    aria-label={`Aumentar ${info.full}`}
                    title={
                      incAllowed
                        ? `Aumentar ${info.full}`
                        : "Sem pontos de atributo restantes ou limite máximo do estágio atingido."
                    }
                    onClick={() =>
                      onChangeAttribute(node.key, Math.min(10, value + 1))
                    }
                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-[var(--sheet-border)]/40 bg-[var(--sheet-paper)] text-[var(--sheet-ink)] transition-colors hover:bg-[var(--sheet-strip)] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                );
              })()}
            </div>
          </div>
        );
      })}
    </div>
    {!readOnly && pointsRemainingBadge && (
      <div className="mx-auto flex max-w-[360px] items-center justify-between rounded border border-[var(--sheet-border)]/60 bg-[var(--sheet-strip)]/75 px-2.5 py-1 text-[11px] font-condensed uppercase tracking-wider text-[var(--sheet-ink)]">
        <span>
          Pontos de Atributo:{" "}
          <strong className="font-mono">
            {pointsRemainingBadge.remaining > 0
              ? `+${pointsRemainingBadge.remaining} restante(s)`
              : pointsRemainingBadge.remaining === 0
                ? "0 (Completo)"
                : `${pointsRemainingBadge.remaining} acima`}
          </strong>
        </span>
        <span className="font-mono text-[10px] text-[var(--sheet-ink-muted)]">
          Máx {pointsRemainingBadge.maxCap} • Até 1 em 0
        </span>
      </div>
    )}
    </div>
  );
}
