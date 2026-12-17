import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CloudLightning,
  Crosshair,
  FileText,
  Flame,
  Gift,
  Heart,
  Megaphone,
  MonitorPlay,
  Plus,
  Radio,
  Shield,
  Skull,
  Swords,
  Trash2,
} from "lucide-react";
import type { ArenaAnnouncement, ThreatTemplate } from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { fileToDataUrl } from "@/lib/utils";

const SPONSOR_PRESETS = [
  {
    label: "Bálsamo Medicinal (+6 PV)",
    itemName: "Bálsamo Curativo da Capital",
    healPv: 6,
    restorePe: 0,
    restoreSan: 0,
    msg: "Não ouse cair agora. A Capital está assistindo.",
  },
  {
    label: "Injetor de Adrenalina (+3 PE)",
    itemName: "Ampola de Adrenalina Sintética",
    healPv: 0,
    restorePe: 3,
    restoreSan: 0,
    msg: "Use no momento exato.",
  },
  {
    label: "Essência Calmante (+4 SAN)",
    itemName: "Frasco de Essência Serena",
    healPv: 0,
    restorePe: 0,
    restoreSan: 4,
    msg: "Mantenha a mente fria.",
  },
  {
    label: "Ração & Água Purificada (+2 PV/+1 PE)",
    itemName: "Cápsula Térmica de Suprimentos",
    healPv: 2,
    restorePe: 1,
    restoreSan: 1,
    msg: "Um presente dos seus admiradores.",
  },
];

const ARENA_EVENT_PRESETS: {
  style: ArenaAnnouncement["style"];
  label: string;
  title: string;
  message: string;
}[] = [
  {
    style: "cannon",
    label: "Canhão dos Caídos",
    title: "CANHÃO DISPARADO NA ARENA",
    message:
      "Um estrondo seco ecoa por todo o setor. O brasão da Capital brilha brevemente no céu noturno.",
  },
  {
    style: "siren",
    label: "Sirene / Toque de Recolher",
    title: "ALERTA VERMELHO • BLOQUEIO DE SETOR",
    message:
      "Sirenes ecoam pelos alto-falantes. Unidades de Pacificadores de Elite fecharam os portões principais!",
  },
  {
    style: "weather",
    label: "Névoa Tóxica / Clima",
    title: "MUTAÇÃO DE ARENA: NÉVOA QUÍMICA",
    message:
      "Uma neblina densa avança pelo terreno. Todos devem realizar testes de Fortitude ou buscar abrigo elevado!",
  },
  {
    style: "decree",
    label: "Decreto da Capital",
    title: "COMUNICADO IMPERIAL DA CAPITAL",
    message:
      "Atenção sobreviventes: um Banquete de Suprimentos foi depositado no centro do setor. Que a sorte esteja a seu favor.",
  },
];

export function GmBestiaryPanel({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const { state, rollDice, apiFetch } = useCampaign();
  const threats = state?.threats ?? [];

  const [showCreate, setShowCreate] = useState(false);
  const [tName, setTName] = useState("");
  const [tCat, setTCat] = useState<ThreatTemplate["category"]>("Bestante");
  const [tVd, setTVd] = useState(20);
  const [tHp, setTHp] = useState(30);
  const [tDef, setTDef] = useState(16);
  const [tInit, setTInit] = useState(5);
  const [tAtkName, setTAtkName] = useState("Investida Brutal");
  const [tAtkDice, setTAtkDice] = useState(2);
  const [tAtkBonus, setTAtkBonus] = useState(6);
  const [tAtkDmg, setTAtkDmg] = useState("2d8+4");
  const [tAtkType, setTAtkType] = useState("Impacto");
  const [tNotes, setTNotes] = useState("");

  async function handleCreateThreat(e: React.FormEvent) {
    e.preventDefault();
    if (!tName.trim()) return;
    await apiFetch("/api/gm/threats", {
      method: "POST",
      body: JSON.stringify({
        name: tName.trim(),
        category: tCat,
        vd: tVd,
        maxHp: tHp,
        defense: tDef,
        initiativeBonus: tInit,
        attacks: [
          {
            id: `atk-${Date.now()}`,
            name: tAtkName.trim() || "Ataque",
            diceCount: Math.max(1, tAtkDice),
            attackBonus: tAtkBonus,
            damageNotation: tAtkDmg.trim() || "1d8+2",
            damageType: tAtkType.trim() || "Impacto",
          },
        ],
        abilitiesNotes: tNotes.trim(),
      } satisfies Omit<ThreatTemplate, "id">),
    });
    setTName("");
    setTNotes("");
    setShowCreate(false);
    onNotify("Nova ameaça adicionada ao Bestiário!");
  }

  async function handleSpawnThreat(threat: ThreatTemplate) {
    const res = await apiFetch<{ combatant: { name: string; initiative: number } }>(
      `/api/gm/threats/${threat.id}/spawn`,
      {
        method: "POST",
        body: JSON.stringify({ showHpToPlayers: false }),
      }
    );
    onNotify(
      `${res.combatant.name} enviado para o Rastreador de Iniciativa (Inic. ${res.combatant.initiative})!`
    );
  }

  async function handleThreatAttackRoll(
    threat: ThreatTemplate,
    atk: ThreatTemplate["attacks"][number]
  ) {
    await rollDice({
      rollType: "manual",
      villainName: threat.name,
      manualSides: 20,
      manualCount: atk.diceCount,
      manualMode: "highest",
      extraModifier: atk.attackBonus,
      customLabel: `ATAQUE • ${atk.name.toUpperCase()}`,
    });
  }

  async function handleThreatDamageRoll(
    threat: ThreatTemplate,
    atk: ThreatTemplate["attacks"][number]
  ) {
    await rollDice({
      rollType: "notation",
      villainName: threat.name,
      notation: atk.damageNotation,
      manualMode: "sum",
      customLabel: `DANO • ${atk.name.toUpperCase()} (${atk.damageType})`,
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-condensed text-xl font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <Skull className="h-5 w-5 text-red-400" />
            Bestiário de Ameaças, Bestantes &amp; Pacificadores
          </h3>
          <p className="text-xs text-muted-foreground">
            100% oculto dos jogadores. Envie ameaças direto para a Iniciativa ou
            role seus ataques com 1 clique.
          </p>
        </div>

        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          Nova Ficha de Ameaça
        </Button>
      </div>

      {showCreate && (
        <Card className="border-red-500/35">
          <CardContent className="pt-4">
            <form onSubmit={handleCreateThreat} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                <div className="sm:col-span-2 space-y-1">
                  <Label>Nome da Ameaça *</Label>
                  <Input
                    required
                    value={tName}
                    onChange={(e) => setTName(e.target.value)}
                    placeholder="Ex: Bestante Escorpião"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tipo</Label>
                  <select
                    value={tCat}
                    onChange={(e) =>
                      setTCat(e.target.value as ThreatTemplate["category"])
                    }
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="Bestante">Bestante</option>
                    <option value="Pacificador">Pacificador</option>
                    <option value="Autômato">Autômato</option>
                    <option value="Tributo Rival">Tributo Rival</option>
                    <option value="Chefe">Chefe</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>PV Máx</Label>
                  <Input
                    type="number"
                    value={tHp}
                    onChange={(e) => setTHp(Number(e.target.value) || 20)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Defesa</Label>
                  <Input
                    type="number"
                    value={tDef}
                    onChange={(e) => setTDef(Number(e.target.value) || 15)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Bônus Inic.</Label>
                  <Input
                    type="number"
                    value={tInit}
                    onChange={(e) => setTInit(Number(e.target.value) || 0)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="col-span-2 space-y-1">
                  <Label>Ataque Principal</Label>
                  <Input
                    value={tAtkName}
                    onChange={(e) => setTAtkName(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Dados (Xd20)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={8}
                    value={tAtkDice}
                    onChange={(e) => setTAtkDice(Number(e.target.value) || 2)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>+ Bônus Acerto</Label>
                  <Input
                    type="number"
                    value={tAtkBonus}
                    onChange={(e) => setTAtkBonus(Number(e.target.value) || 0)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Dano (ex: 2d8+4)</Label>
                  <Input
                    value={tAtkDmg}
                    onChange={(e) => setTAtkDmg(e.target.value)}
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 items-end">
                <Input
                  value={tNotes}
                  onChange={(e) => setTNotes(e.target.value)}
                  placeholder="Passivas, resistências, fraquezas e táticas..."
                  className="h-8 text-xs flex-1"
                />
                <Button type="submit" size="sm" className="h-8 text-xs">
                  Salvar no Bestiário
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {threats.map((th) => (
          <Card key={th.id} className="border-red-500/30 bg-card/95">
            <CardHeader className="border-b border-border pb-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-xl text-foreground">
                      {th.name}
                    </CardTitle>
                    <Badge variant="crimson" className="text-[10px]">
                      {th.category} • VD {th.vd}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs font-mono text-muted-foreground">
                    <span className="flex items-center gap-1 text-red-400 font-bold">
                      <Heart className="h-3.5 w-3.5" /> {th.maxHp} PV
                    </span>
                    <span className="flex items-center gap-1 text-primary font-bold">
                      <Shield className="h-3.5 w-3.5" /> Def {th.defense}
                    </span>
                    <span>Inic. +{th.initiativeBonus}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => handleSpawnThreat(th)}
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Enviar ao Combate
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      apiFetch(`/api/gm/threats/${th.id}`, { method: "DELETE" })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-3.5 space-y-3">
              {th.attacks.map((atk) => (
                <div
                  key={atk.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/60 p-2.5 text-xs"
                >
                  <div>
                    <p className="font-condensed text-sm font-bold uppercase text-foreground">
                      {atk.name}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Acerto: {atk.diceCount}d20+{atk.attackBonus} • Dano:{" "}
                      {atk.damageNotation} ({atk.damageType})
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => handleThreatAttackRoll(th, atk)}
                    >
                      <Crosshair className="h-3 w-3 text-red-400" />
                      Atacar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      className="h-7 px-2.5 text-xs font-mono"
                      onClick={() => handleThreatDamageRoll(th, atk)}
                    >
                      <Flame className="h-3 w-3" />
                      {atk.damageNotation}
                    </Button>
                  </div>
                </div>
              ))}

              {th.abilitiesNotes && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Táticas / Passivas:</strong>{" "}
                  {th.abilitiesNotes}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function GmCapitolEventsPanel({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const { state, apiFetch, projectHandout } = useCampaign();
  const characters = state?.characters ?? [];

  // Sponsorship Drop State
  const [targetCharId, setTargetCharId] = useState(characters[0]?.id || "");
  const [sponsorName, setSponsorName] = useState(
    "Círculo Imperial da Capital"
  );
  const [itemName, setItemName] = useState("Bálsamo Curativo da Capital");
  const [sponsorMsg, setSponsorMsg] = useState(
    "Não ouse cair agora. A Capital está assistindo."
  );
  const [healPv, setHealPv] = useState(6);
  const [restorePe, setRestorePe] = useState(0);
  const [restoreSan, setRestoreSan] = useState(0);
  const [addToInv, setAddToInv] = useState(true);
  const [isSecretDrop, setIsSecretDrop] = useState(false);

  // Arena Broadcast State
  const [arenaStyle, setArenaStyle] =
    useState<ArenaAnnouncement["style"]>("cannon");
  const [arenaTitle, setArenaTitle] = useState("CANHÃO DISPARADO NA ARENA");
  const [arenaMessage, setArenaMessage] = useState(
    "Um estrondo seco ecoa por todo o setor. O brasão da Capital brilha brevemente no céu noturno."
  );

  // Handout Projector State
  const [handoutTitle, setHandoutTitle] = useState("");
  const [handoutDesc, setHandoutDesc] = useState("");
  const [handoutImg, setHandoutImg] = useState("");
  const handoutFileRef = useRef<HTMLInputElement | null>(null);

  async function handleSendSponsorDrop(e: React.FormEvent) {
    e.preventDefault();
    const charId = targetCharId || characters[0]?.id;
    if (!charId || !itemName.trim()) return;
    await apiFetch("/api/gm/sponsor-drop", {
      method: "POST",
      body: JSON.stringify({
        characterId: charId,
        sponsorName,
        itemName,
        message: sponsorMsg,
        healPv,
        restorePe,
        restoreSan,
        addToInventory: addToInv,
        isSecret: isSecretDrop,
      }),
    });
    onNotify("Cápsula de Patrocínio enviada em tempo real!");
  }

  async function handleBroadcastArenaEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!arenaTitle.trim()) return;
    await apiFetch("/api/gm/arena-event", {
      method: "POST",
      body: JSON.stringify({
        style: arenaStyle,
        title: arenaTitle,
        message: arenaMessage,
      }),
    });
    onNotify("Evento de Arena transmitido para todos os jogadores!");
  }

  async function handleProjectHandout(e: React.FormEvent) {
    e.preventDefault();
    if (!handoutTitle.trim() && !handoutImg.trim()) return;
    await projectHandout({
      title: handoutTitle,
      description: handoutDesc,
      imageUrl: handoutImg,
    });
    onNotify("Pista / Handout projetado em tela cheia para a mesa!");
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      {/* 1. CAPITOL SPONSORSHIP PARACHUTE SENDER */}
      <Card className="border-primary/35">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Gift className="h-5 w-5 text-primary" />
            Paraquedas de Patrocínio
          </CardTitle>
          <CardDescription>
            Envie cápsulas prateadas com cura, PE, Sanidade e itens direto para
            a ficha do jogador.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SPONSOR_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setItemName(p.itemName);
                  setHealPv(p.healPv);
                  setRestorePe(p.restorePe);
                  setRestoreSan(p.restoreSan);
                  setSponsorMsg(p.msg);
                }}
                className="rounded border border-primary/35 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSendSponsorDrop} className="space-y-2.5">
            <div className="space-y-1">
              <Label>Destinatário</Label>
              <select
                value={targetCharId || characters[0]?.id || ""}
                onChange={(e) => setTargetCharId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold"
              >
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.characterName} ({c.playerName} • Favor{" "}
                    {c.sponsorFavor ?? 35}%)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>Suprimento / Presente *</Label>
              <Input
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label>Patrocinador</Label>
              <Input
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>+PV</Label>
                <Input
                  type="number"
                  value={healPv}
                  onChange={(e) => setHealPv(Number(e.target.value) || 0)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
              <div className="space-y-1">
                <Label>+PE</Label>
                <Input
                  type="number"
                  value={restorePe}
                  onChange={(e) => setRestorePe(Number(e.target.value) || 0)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
              <div className="space-y-1">
                <Label>+SAN</Label>
                <Input
                  type="number"
                  value={restoreSan}
                  onChange={(e) => setRestoreSan(Number(e.target.value) || 0)}
                  className="h-8 font-mono text-xs text-center"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Bilhete na Cápsula</Label>
              <Input
                value={sponsorMsg}
                onChange={(e) => setSponsorMsg(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={addToInv}
                  onChange={(e) => setAddToInv(e.target.checked)}
                />
                Adicionar item na Mochila do jogador
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isSecretDrop}
                  onChange={(e) => setIsSecretDrop(e.target.checked)}
                />
                Entrega discreta (só o jogador vê)
              </label>
            </div>

            <Button type="submit" className="w-full">
              <Gift className="h-4 w-4" />
              Enviar Paraquedas da Capital
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 2. ARENA EVENTS & CANNON BROADCASTER */}
      <Card className="border-red-500/35">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Radio className="h-5 w-5 text-red-400" />
            Eventos de Arena &amp; Canhão
          </CardTitle>
          <CardDescription>
            Dispare alertas em tela cheia com efeitos sonoros dramáticos em
            todos os dispositivos.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {ARENA_EVENT_PRESETS.map((ev) => (
              <button
                key={ev.label}
                type="button"
                onClick={() => {
                  setArenaStyle(ev.style);
                  setArenaTitle(ev.title);
                  setArenaMessage(ev.message);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-left text-xs font-semibold hover:border-primary"
              >
                {ev.style === "cannon" && (
                  <Radio className="h-3.5 w-3.5 text-primary shrink-0" />
                )}
                {ev.style === "siren" && (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                )}
                {ev.style === "weather" && (
                  <CloudLightning className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                )}
                {ev.style === "decree" && (
                  <Megaphone className="h-3.5 w-3.5 text-primary shrink-0" />
                )}
                <span className="truncate">{ev.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleBroadcastArenaEvent} className="space-y-2.5">
            <div className="space-y-1">
              <Label>Estilo &amp; Som</Label>
              <select
                value={arenaStyle}
                onChange={(e) =>
                  setArenaStyle(e.target.value as ArenaAnnouncement["style"])
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold"
              >
                <option value="cannon">Canhão dos Caídos (Estrondo Grave)</option>
                <option value="siren">Alerta de Sirene / Emergência</option>
                <option value="weather">Mutação Climática / Perigo</option>
                <option value="decree">Comunicado Imperial Dourado</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>Título do Evento *</Label>
              <Input
                required
                value={arenaTitle}
                onChange={(e) => setArenaTitle(e.target.value)}
                className="h-8 text-xs font-bold"
              />
            </div>

            <div className="space-y-1">
              <Label>Descrição Narrativa</Label>
              <Textarea
                rows={4}
                value={arenaMessage}
                onChange={(e) => setArenaMessage(e.target.value)}
                className="text-xs"
              />
            </div>

            <Button type="submit" variant="destructive" className="w-full">
              <Megaphone className="h-4 w-4" />
              Disparar Evento na Tela de Todos
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 3. FULLSCREEN HANDOUT / CLUE PROJECTOR */}
      <Card className="border-primary/30">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-5 w-5 text-primary" />
            Projetor de Pistas &amp; Mapas
          </CardTitle>
          <CardDescription>
            Exiba documentos, cartas, fotos ou mapas na tela cheia de todos os
            jogadores simultaneamente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleProjectHandout} className="space-y-2.5">
            <div className="space-y-1">
              <Label>Título da Pista / Documento</Label>
              <Input
                value={handoutTitle}
                onChange={(e) => setHandoutTitle(e.target.value)}
                placeholder="Ex: Mapa Subterrâneo do Setor 04"
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label>Imagem (Arquivo ou URL)</Label>
              <div className="flex gap-1.5">
                <Input
                  value={handoutImg}
                  onChange={(e) => setHandoutImg(e.target.value)}
                  placeholder="https://... ou envie imagem"
                  className="h-8 text-xs"
                />
                <input
                  ref={handoutFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setHandoutImg(await fileToDataUrl(f));
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => handoutFileRef.current?.click()}
                >
                  <Camera className="h-4 w-4 text-primary" />
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Texto / Transcrição da Pista</Label>
              <Textarea
                rows={4}
                value={handoutDesc}
                onChange={(e) => setHandoutDesc(e.target.value)}
                placeholder="Conteúdo da carta, transmissão decodificada..."
                className="text-xs"
              />
            </div>

            <Button type="submit" variant="gold" className="w-full">
              <MonitorPlay className="h-4 w-4" />
              Mostrar para Todos os Jogadores
            </Button>

            {state?.activeHandout && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => projectHandout({ clear: true })}
              >
                Recolher Pista Ativa ({state.activeHandout.title})
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
