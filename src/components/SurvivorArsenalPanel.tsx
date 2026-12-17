import React, { useState } from "react";
import {
  AlertTriangle,
  Backpack,
  Crosshair,
  Flame,
  Minus,
  Plus,
  Sparkles,
  Swords,
  Trash2,
} from "lucide-react";
import {
  ATTRIBUTE_LABELS,
  CAPITOL_SKILLS,
  buildWeaponDamageNotation,
  calculateCarryCapacity,
  type AttributeKey,
  type CharacterSheet,
  type CharacterWeapon,
  type InventoryItem,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface SurvivorArsenalPanelProps {
  character: CharacterSheet;
  readOnly?: boolean;
  bonusDice?: number;
  situationalMod?: number;
  onConsumeSituationalBuff?: () => void;
}

export function SurvivorArsenalPanel({
  character,
  readOnly = false,
  bonusDice = 0,
  situationalMod = 0,
  onConsumeSituationalBuff,
}: SurvivorArsenalPanelProps) {
  const { updateCharacter, rollDice } = useCampaign();

  const [showWeaponForm, setShowWeaponForm] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);
  const [lastCritWeaponId, setLastCritWeaponId] = useState<string | null>(null);

  // New Weapon Form State
  const [wName, setWName] = useState("");
  const [wSkill, setWSkill] = useState("luta");
  const [wAtkBonus, setWAtkBonus] = useState(0);
  const [wDmgDice, setWDmgDice] = useState("1d8");
  const [wDmgAttr, setWDmgAttr] = useState<AttributeKey | "none">("for");
  const [wDmgBonus, setWDmgBonus] = useState(0);
  const [wCritThreat, setWCritThreat] = useState(20);
  const [wCritMult, setWCritMult] = useState(2);
  const [wType, setWType] = useState("Corte");
  const [wRange, setWRange] = useState("Corpo a corpo");
  const [wAmmo, setWAmmo] = useState<string>("");

  // New Item Form State
  const [iName, setIName] = useState("");
  const [iQty, setIQty] = useState(1);
  const [iSpaces, setISpaces] = useState(1);
  const [iCat, setICat] = useState<InventoryItem["category"]>("0");
  const [iNotes, setINotes] = useState("");

  const weapons = character.weapons ?? [];
  const items = character.inventoryItems ?? [];
  const carry = calculateCarryCapacity(
    character.attributes.for,
    character.carryBonus ?? 0,
    items
  );
  const carryPct = Math.min(
    100,
    Math.round((carry.usedSpaces / carry.maxSpaces) * 100)
  );

  async function handleRollAttack(weapon: CharacterWeapon) {
    // Auto-consume 1 ammo if weapon tracks ammo and has > 0
    if (!readOnly && weapon.ammo !== undefined && weapon.ammo > 0) {
      const nextWeapons = weapons.map((w) =>
        w.id === weapon.id
          ? { ...w, ammo: Math.max(0, (w.ammo ?? 0) - 1) }
          : w
      );
      updateCharacter(character.id, { weapons: nextWeapons }).catch(() => {});
    }

    const res = await rollDice({
      characterId: character.id,
      rollType: "skill",
      skillId: weapon.skillId,
      bonusDice,
      extraModifier: (Number(weapon.attackBonus) || 0) + situationalMod,
      critThreat: weapon.critThreat || 20,
      customLabel: `ATAQUE • ${weapon.name.toUpperCase()}`,
    });

    onConsumeSituationalBuff?.();
    setLastCritWeaponId(res.isCritical ? weapon.id : null);
  }

  async function handleRollDamage(weapon: CharacterWeapon, isCrit: boolean) {
    const notation = buildWeaponDamageNotation(
      weapon,
      character.attributes,
      isCrit
    );
    await rollDice({
      characterId: character.id,
      rollType: "notation",
      notation,
      manualMode: "sum",
      customLabel: `${isCrit ? `DANO CRÍTICO (×${weapon.critMultiplier})` : "DANO"} • ${weapon.name.toUpperCase()} (${weapon.damageType})`,
    });
    if (isCrit) setLastCritWeaponId(null);
  }

  async function handleAddWeapon(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || !wName.trim()) return;
    const newWeapon: CharacterWeapon = {
      id: `wpn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: wName.trim(),
      skillId: wSkill,
      attackBonus: Number(wAtkBonus) || 0,
      damageDice: wDmgDice.trim() || "1d6",
      damageAttr: wDmgAttr,
      damageBonus: Number(wDmgBonus) || 0,
      critThreat: Math.max(15, Math.min(20, Number(wCritThreat) || 20)),
      critMultiplier: Math.max(2, Math.min(5, Number(wCritMult) || 2)),
      damageType: wType.trim() || "Impacto",
      range: wRange.trim() || "Corpo a corpo",
      ammo: wAmmo.trim() !== "" ? Math.max(0, Number(wAmmo) || 0) : undefined,
    };
    await updateCharacter(character.id, {
      weapons: [...weapons, newWeapon],
    });
    setWName("");
    setWAmmo("");
    setShowWeaponForm(false);
  }

  async function handleRemoveWeapon(id: string) {
    if (readOnly) return;
    await updateCharacter(character.id, {
      weapons: weapons.filter((w) => w.id !== id),
    });
  }

  async function adjustAmmo(weaponId: string, delta: number) {
    if (readOnly) return;
    const next = weapons.map((w) =>
      w.id === weaponId
        ? { ...w, ammo: Math.max(0, (w.ammo ?? 0) + delta) }
        : w
    );
    await updateCharacter(character.id, { weapons: next });
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly || !iName.trim()) return;
    const newItem: InventoryItem = {
      id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: iName.trim(),
      quantity: Math.max(1, Number(iQty) || 1),
      spaces: Math.max(0, Number(iSpaces) || 0),
      category: iCat,
      notes: iNotes.trim() || undefined,
    };
    await updateCharacter(character.id, {
      inventoryItems: [...items, newItem],
    });
    setIName("");
    setINotes("");
    setIQty(1);
    setShowItemForm(false);
  }

  async function adjustItemQty(itemId: string, delta: number) {
    if (readOnly) return;
    const next = items
      .map((it) =>
        it.id === itemId
          ? { ...it, quantity: Math.max(0, it.quantity + delta) }
          : it
      )
      .filter((it) => it.quantity > 0);
    await updateCharacter(character.id, { inventoryItems: next });
  }

  async function removeItem(itemId: string) {
    if (readOnly) return;
    await updateCharacter(character.id, {
      inventoryItems: items.filter((it) => it.id !== itemId),
    });
  }

  return (
    <div className="no-print mx-auto grid w-full max-w-[1060px] grid-cols-1 lg:grid-cols-12 gap-5">
      {/* LEFT (7 cols): ARSENAL & 1-CLICK COMBAT ATTACKS */}
      <Card className="lg:col-span-7 border-primary/25 bg-card/90 shadow-lg">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Swords className="h-5 w-5 text-red-400" />
                Arsenal &amp; Ataques 1-Clique
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Role o teste de acerto (com margem de crítico da arma) e o dano
                normal ou crítico multiplicado.
              </p>
            </div>

            {!readOnly && (
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={() => setShowWeaponForm((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Nova Arma
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {showWeaponForm && !readOnly && (
            <form
              onSubmit={handleAddWeapon}
              className="rounded-xl border border-primary/35 bg-background/75 p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2 space-y-1">
                  <Label>Nome da Arma / Ataque *</Label>
                  <Input
                    required
                    value={wName}
                    onChange={(e) => setWName(e.target.value)}
                    placeholder="Ex: Arco Composto, Machado..."
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Perícia de Ataque</Label>
                  <select
                    value={wSkill}
                    onChange={(e) => {
                      setWSkill(e.target.value);
                      if (e.target.value === "pontaria") setWDmgAttr("agi");
                      if (e.target.value === "luta") setWDmgAttr("for");
                    }}
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {CAPITOL_SKILLS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({ATTRIBUTE_LABELS[s.attribute].short})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="space-y-1">
                  <Label>Dados Dano</Label>
                  <Input
                    value={wDmgDice}
                    onChange={(e) => setWDmgDice(e.target.value)}
                    placeholder="1d8"
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>+ Atrib. Dano</Label>
                  <select
                    value={wDmgAttr}
                    onChange={(e) =>
                      setWDmgAttr(e.target.value as AttributeKey | "none")
                    }
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="for">+ FOR</option>
                    <option value="agi">+ AGI</option>
                    <option value="int">+ INT</option>
                    <option value="pre">+ PRE</option>
                    <option value="none">Nenhum</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Bônus Acerto</Label>
                  <Input
                    type="number"
                    value={wAtkBonus}
                    onChange={(e) => setWAtkBonus(Number(e.target.value) || 0)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Margem Crít.</Label>
                  <Input
                    type="number"
                    min={15}
                    max={20}
                    value={wCritThreat}
                    onChange={(e) =>
                      setWCritThreat(Number(e.target.value) || 20)
                    }
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Mult. Crít.</Label>
                  <Input
                    type="number"
                    min={2}
                    max={5}
                    value={wCritMult}
                    onChange={(e) => setWCritMult(Number(e.target.value) || 2)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                <div className="space-y-1">
                  <Label>Tipo de Dano</Label>
                  <Input
                    value={wType}
                    onChange={(e) => setWType(e.target.value)}
                    placeholder="Corte / Balístico"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Alcance</Label>
                  <Input
                    value={wRange}
                    onChange={(e) => setWRange(e.target.value)}
                    placeholder="Curto / Médio"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Munição (opc.)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={wAmmo}
                    onChange={(e) => setWAmmo(e.target.value)}
                    placeholder="Vazio = sem"
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <Button type="submit" size="sm" className="h-8 text-xs">
                  Salvar Arma
                </Button>
              </div>
            </form>
          )}

          {weapons.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
              Nenhuma arma cadastrada. Clique em{" "}
              <strong className="text-foreground">Nova Arma</strong> para
              configurar ataques em 1 clique!
            </div>
          ) : (
            <div className="space-y-2.5">
              {weapons.map((w) => {
                const normalDmg = buildWeaponDamageNotation(
                  w,
                  character.attributes,
                  false
                );
                const critDmg = buildWeaponDamageNotation(
                  w,
                  character.attributes,
                  true
                );
                const isCritReady = lastCritWeaponId === w.id;
                const skillName =
                  CAPITOL_SKILLS.find((s) => s.id === w.skillId)?.name ||
                  w.skillId.toUpperCase();

                return (
                  <div
                    key={w.id}
                    className={cn(
                      "rounded-xl border p-3 transition-all space-y-2.5",
                      isCritReady
                        ? "border-primary bg-primary/10 ring-1 ring-primary/50"
                        : "border-border bg-background/60"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="font-condensed text-base font-bold uppercase text-foreground">
                            {w.name}
                          </h4>
                          <Badge variant="outline" className="text-[10px] py-0">
                            {skillName}
                            {w.attackBonus
                              ? ` (${w.attackBonus > 0 ? `+${w.attackBonus}` : w.attackBonus})`
                              : ""}
                          </Badge>
                          <Badge variant="gold" className="text-[10px] py-0 font-mono">
                            Crít {w.critThreat === 20 ? "20" : `${w.critThreat}-20`}/×{w.critMultiplier}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Dano:{" "}
                          <strong className="font-mono text-foreground">
                            {normalDmg}
                          </strong>{" "}
                          ({w.damageType}) • Alcance: {w.range}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {w.ammo !== undefined && (
                          <div className="flex items-center gap-1 rounded border border-border bg-card px-1.5 py-0.5 text-xs font-mono">
                            <span className="text-[10px] text-muted-foreground">
                              Mun:
                            </span>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => adjustAmmo(w.id, -1)}
                                className="hover:text-primary"
                              >
                                <Minus className="h-2.5 w-2.5" />
                              </button>
                            )}
                            <strong
                              className={cn(
                                w.ammo === 0 ? "text-red-400" : "text-foreground"
                              )}
                            >
                              {w.ammo}
                            </strong>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => adjustAmmo(w.id, +1)}
                                className="hover:text-primary"
                              >
                                <Plus className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        )}

                        {!readOnly && (
                          <button
                            type="button"
                            aria-label={`Remover arma ${w.name}`}
                            onClick={() => handleRemoveWeapon(w.id)}
                            className="text-muted-foreground hover:text-destructive p-0.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Attack & Damage Action Row */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="default"
                        onClick={() => handleRollAttack(w)}
                        className="h-8 flex-1 text-xs font-condensed uppercase tracking-wider"
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        1. Atacar ({skillName})
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleRollDamage(w, false)}
                        className="h-8 px-3 text-xs font-mono"
                      >
                        <Flame className="h-3.5 w-3.5 text-red-400" />
                        Dano ({normalDmg})
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant={isCritReady ? "default" : "gold"}
                        onClick={() => handleRollDamage(w, true)}
                        className={cn(
                          "h-8 px-3 text-xs font-mono",
                          isCritReady && "animate-pulse"
                        )}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Crítico ({critDmg})
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* RIGHT (5 cols): STRUCTURED INVENTORY & CARRY CAPACITY */}
      <Card className="lg:col-span-5 border-primary/25 bg-card/90 shadow-lg">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Backpack className="h-5 w-5 text-primary" />
              Mochila &amp; Carga
            </CardTitle>

            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowItemForm((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Item
              </Button>
            )}
          </div>

          {/* Live Carry Weight Bar */}
          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Espaços (FOR {character.attributes.for}):
              </span>
              <span className="font-mono font-bold text-foreground">
                {carry.usedSpaces} / {carry.maxSpaces}{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  (Máx {carry.overloadLimit})
                </span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  carry.isExceeded
                    ? "bg-red-600"
                    : carry.isOverloaded
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                )}
                style={{ width: `${carryPct}%` }}
              />
            </div>

            {(carry.isOverloaded || carry.isExceeded) && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {carry.isExceeded
                    ? "Carga Máxima Excedida! Impossível se mover normalmente."
                    : "Sobrecarregado (-5 Defesa e deslocamento reduzido)."}
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {showItemForm && !readOnly && (
            <form
              onSubmit={handleAddItem}
              className="rounded-xl border border-primary/30 bg-background/75 p-3 space-y-2.5"
            >
              <div className="space-y-1">
                <Label>Nome do Item *</Label>
                <Input
                  required
                  value={iName}
                  onChange={(e) => setIName(e.target.value)}
                  placeholder="Ex: Kit Médico, Corda, Cantil..."
                  className="h-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Qtd.</Label>
                  <Input
                    type="number"
                    min={1}
                    value={iQty}
                    onChange={(e) => setIQty(Number(e.target.value) || 1)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Espaços/un</Label>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    value={iSpaces}
                    onChange={(e) => setISpaces(Number(e.target.value) || 0)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Categoria</Label>
                  <select
                    value={iCat}
                    onChange={(e) =>
                      setICat(e.target.value as InventoryItem["category"])
                    }
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="0">Cat. 0</option>
                    <option value="I">Cat. I</option>
                    <option value="II">Cat. II</option>
                    <option value="III">Cat. III</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  value={iNotes}
                  onChange={(e) => setINotes(e.target.value)}
                  placeholder="Efeito ou nota opcional..."
                  className="h-8 text-xs flex-1"
                />
                <Button type="submit" size="sm" className="h-8 text-xs">
                  Adicionar
                </Button>
              </div>
            </form>
          )}

          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Mochila vazia. Adicione equipamentos acima.
            </p>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold text-foreground">
                        {it.name}
                      </span>
                      <Badge variant="outline" className="text-[9px] py-0 px-1">
                        Cat.{it.category}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {it.spaces} esp./un
                      {it.notes ? ` • ${it.notes}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => adjustItemQty(it.id, -1)}
                        className="rounded border border-border p-0.5 hover:bg-accent"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                    )}
                    <span className="font-mono font-bold min-w-[20px] text-center">
                      ×{it.quantity}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => adjustItemQty(it.id, +1)}
                        className="rounded border border-border p-0.5 hover:bg-accent"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label={`Remover ${it.name}`}
                        onClick={() => removeItem(it.id)}
                        className="text-muted-foreground hover:text-destructive ml-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
