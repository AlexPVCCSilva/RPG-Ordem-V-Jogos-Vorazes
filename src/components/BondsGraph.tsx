import React from "react";
import type {
  BondRelationType,
  CampaignBond,
  CampaignNpc,
  CharacterSheet,
} from "../../shared/rpg";

const RELATION_COLORS: Record<BondRelationType, string> = {
  aliado: "#10B981",
  familia: "#C9A24D",
  mentor: "#38BDF8",
  divida: "#F59E0B",
  suspeita: "#A855F7",
  rival: "#F97316",
  inimigo: "#EF4444",
  afeto: "#EC4899",
};

interface BondsGraphProps {
  characters: CharacterSheet[];
  npcs: CampaignNpc[];
  bonds: CampaignBond[];
}

export function BondsGraph({ characters, npcs, bonds }: BondsGraphProps) {
  // Collect all unique nodes involved in bonds (plus active characters so graph is never barren)
  const nodeMap = new Map<
    string,
    { id: string; label: string; kind: "character" | "npc" }
  >();

  for (const c of characters) {
    nodeMap.set(c.id, {
      id: c.id,
      label: c.characterName,
      kind: "character",
    });
  }
  for (const b of bonds) {
    if (!nodeMap.has(b.sourceId)) {
      nodeMap.set(b.sourceId, {
        id: b.sourceId,
        label: b.sourceName,
        kind: b.sourceType,
      });
    }
    if (!nodeMap.has(b.targetId)) {
      nodeMap.set(b.targetId, {
        id: b.targetId,
        label: b.targetName,
        kind: b.targetType,
      });
    }
  }
  for (const n of npcs) {
    if (bonds.some((b) => b.sourceId === n.id || b.targetId === n.id)) {
      nodeMap.set(n.id, { id: n.id, label: n.name, kind: "npc" });
    }
  }

  const nodes = Array.from(nodeMap.values());
  if (nodes.length === 0) {
    return null;
  }

  const width = 680;
  const height = 340;
  const cx = width / 2;
  const cy = height / 2;
  const rx = 235;
  const ry = 122;

  const coords = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    const angle = (2 * Math.PI * idx) / nodes.length - Math.PI / 2;
    coords.set(n.id, {
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    });
  });

  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs text-muted-foreground">
        <span className="font-condensed font-bold uppercase tracking-wider text-primary">
          Mapa Visual da Teia de Laços
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {(
            [
              ["aliado", "Aliado"],
              ["mentor", "Mentor"],
              ["divida", "Dívida"],
              ["suspeita", "Suspeita"],
              ["inimigo", "Hostil/Rival"],
            ] as const
          ).map(([type, label]) => (
            <span key={type} className="inline-flex items-center gap-1 text-[11px]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: RELATION_COLORS[type] }}
              />
              {label}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-h-[330px]"
        role="img"
        aria-label="Diagrama de laços entre personagens e NPCs"
      >
        {/* Background Concentric Radar Circles */}
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          fill="none"
          stroke="currentColor"
          className="text-border"
          strokeDasharray="4 5"
          strokeWidth="1"
        />

        {/* Edges */}
        {bonds.map((b) => {
          const from = coords.get(b.sourceId);
          const to = coords.get(b.targetId);
          if (!from || !to) return null;
          const color = RELATION_COLORS[b.relationType] || "#C9A24D";
          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2;

          return (
            <g key={b.id}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={color}
                strokeWidth={1.2 + b.intensity * 0.55}
                strokeOpacity={b.isPublic ? 0.85 : 0.55}
                strokeDasharray={b.isPublic ? undefined : "5 4"}
              />
              <rect
                x={midX - 30}
                y={midY - 9}
                width={60}
                height={18}
                rx={4}
                fill="#0D0F16"
                stroke={color}
                strokeWidth={1}
              />
              <text
                x={midX}
                y={midY + 3.5}
                textAnchor="middle"
                fill={color}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="'Barlow Condensed', sans-serif"
              >
                {b.relationType.toUpperCase()} ({b.intensity})
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const pt = coords.get(node.id)!;
          const isChar = node.kind === "character";
          return (
            <g key={node.id} transform={`translate(${pt.x}, ${pt.y})`}>
              <circle
                r={21}
                fill={isChar ? "#1A160B" : "#141824"}
                stroke={isChar ? "#C9A24D" : "#94A3B8"}
                strokeWidth={isChar ? 2.4 : 1.8}
              />
              <text
                y={4}
                textAnchor="middle"
                fill={isChar ? "#F5F2EB" : "#CBD5E1"}
                fontSize="11"
                fontWeight="800"
                fontFamily="'Cinzel', serif"
              >
                {node.label
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")}
              </text>
              <rect
                x={-58}
                y={25}
                width={116}
                height={18}
                rx={4}
                fill="#0B0D13"
                fillOpacity={0.88}
              />
              <text
                y={37}
                textAnchor="middle"
                fill="#F5F2EB"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="'Barlow Condensed', sans-serif"
              >
                {node.label.length > 18
                  ? `${node.label.slice(0, 17)}…`
                  : node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
