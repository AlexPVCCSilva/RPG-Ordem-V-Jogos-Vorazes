import React, { useRef, useState } from "react";
import {
  Brain,
  Camera,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileEdit,
  Flame,
  Gift,
  Heart,
  KeyRound,
  MapPin,
  Minus,
  MonitorPlay,
  Network,
  Pin,
  Plus,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldAlert,
  Skull,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import {
  CAPITOL_SKILLS,
  PRESET_CONDITIONS,
  SURVIVOR_ORIGINS,
  calculateSurvivorStats,
  type BondRelationType,
  type CampaignBond,
  type CampaignLocation,
  type CampaignNote,
  type CampaignNpc,
  type CharacterSheet,
  type PlayerProfile,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { BondsGraph } from "@/components/BondsGraph";
import { SceneBackdropControl } from "@/components/SceneBackdropControl";
import {
  GmBestiaryPanel,
  GmCapitolEventsPanel,
} from "@/components/GmOperationsPanel";
import { SCENE_BACKDROP_PRESETS } from "../../shared/scenePresets";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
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
import { fileToDataUrl } from "@/lib/utils";

interface GmDashboardViewProps {
  onOpenCharacterSheet: (characterId: string) => void;
}

export function GmDashboardView({
  onOpenCharacterSheet,
}: GmDashboardViewProps) {
  const { state, updateCharacter, updateScene, projectHandout, apiFetch } =
    useCampaign();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Create Player Modal State
  const [newPlayerOpen, setNewPlayerOpen] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPin, setNewPin] = useState(() =>
    String(Math.floor(1000 + Math.random() * 9000))
  );
  const [newCharName, setNewCharName] = useState("");
  const [newDistrict, setNewDistrict] = useState("Distrito 12");
  const [newOrigin, setNewOrigin] = useState("");
  const [newStage, setNewStage] = useState(1);

  // Edit Player Credentials Dialog
  const [editingPlayer, setEditingPlayer] = useState<PlayerProfile | null>(
    null
  );

  // Bond Form State
  const [bondSource, setBondSource] = useState("");
  const [bondTarget, setBondTarget] = useState("");
  const [bondType, setBondType] = useState<BondRelationType>("aliado");
  const [bondIntensity, setBondIntensity] = useState(3);
  const [bondDesc, setBondDesc] = useState("");
  const [bondPublic, setBondPublic] = useState(true);

  // NPC Form State
  const [npcName, setNpcName] = useState("");
  const [npcTitle, setNpcTitle] = useState("");
  const [npcFaction, setNpcFaction] = useState("Capital");
  const [npcStatus, setNpcStatus] = useState<CampaignNpc["status"]>("Ativo");
  const [npcPortrait, setNpcPortrait] = useState("");
  const [npcPublicSummary, setNpcPublicSummary] = useState("");
  const [npcGmSecrets, setNpcGmSecrets] = useState("");
  const [npcIsPublic, setNpcIsPublic] = useState(true);
  const npcFileRef = useRef<HTMLInputElement | null>(null);

  // Location Form State
  const [locName, setLocName] = useState("");
  const [locCategory, setLocCategory] =
    useState<CampaignLocation["category"]>("Distrito");
  const [locDanger, setLocDanger] =
    useState<CampaignLocation["dangerLevel"]>("Vigiado");
  const [locFaction, setLocFaction] = useState("");
  const [locDesc, setLocDesc] = useState("");
  const [locGmNotes, setLocGmNotes] = useState("");
  const [locIsPublic, setLocIsPublic] = useState(true);

  // Note Form State
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] =
    useState<CampaignNote["category"]>("Sessão");
  const [noteContent, setNoteContent] = useState("");
  const [notePinned, setNotePinned] = useState(false);
  const [noteIsPublic, setNoteIsPublic] = useState(false);
  const [noteSearch, setNoteSearch] = useState("");

  // Settings State
  const [campName, setCampName] = useState(state?.campaignName || "");
  const [campSub, setCampSub] = useState(state?.campaignSubtitle || "");
  const [sessLabel, setSessLabel] = useState(state?.currentSessionLabel || "");
  const [allowSelfReg, setAllowSelfReg] = useState(
    state?.allowPlayerSelfRegister !== false
  );
  const [newGmPass, setNewGmPass] = useState("");
  const importInputRef = useRef<HTMLInputElement | null>(null);

  if (!state) return null;

  function notify(msg: string) {
    setStatusFeedback(msg);
    window.setTimeout(() => setStatusFeedback(null), 3500);
  }

  // Combined entities for Bonds dropdowns
  const allBondEntities = [
    ...state.characters.map((c) => ({
      id: c.id,
      name: c.characterName,
      type: "character" as const,
      tag: `Jogador (${c.district || "Agente"})`,
    })),
    ...state.npcs.map((n) => ({
      id: n.id,
      name: n.name,
      type: "npc" as const,
      tag: `NPC (${n.factionOrDistrict || n.title})`,
    })),
  ];

  async function handleCreatePlayer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/gm/players", {
        method: "POST",
        body: JSON.stringify({
          playerName: newPlayerName,
          username: newUsername,
          accessCode: newPin,
          characterName: newCharName,
          district: newDistrict,
          origin: newOrigin,
          stage: newStage,
        }),
      });
      setNewPlayerName("");
      setNewUsername("");
      setNewPin(String(Math.floor(1000 + Math.random() * 9000)));
      setNewCharName("");
      setNewOrigin("");
      setNewPlayerOpen(false);
      notify("Perfil de jogador e ficha de Sobrevivente criados com sucesso!");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao criar jogador.");
    }
  }

  async function handleSaveEditedPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlayer) return;
    await apiFetch(`/api/gm/players/${editingPlayer.id}`, {
      method: "PUT",
      body: JSON.stringify(editingPlayer),
    });
    setEditingPlayer(null);
    notify("Credenciais do jogador atualizadas.");
  }

  async function handleDeletePlayer(player: PlayerProfile) {
    if (
      !window.confirm(
        `Tem certeza que deseja remover o perfil de ${player.name} e sua ficha vinculada?`
      )
    ) {
      return;
    }
    await apiFetch(`/api/gm/players/${player.id}`, { method: "DELETE" });
    notify(`Perfil de ${player.name} removido.`);
  }

  function copyPlayerCredentials(player: PlayerProfile, char?: CharacterSheet) {
    const text = `CAPITOL RPG — Acesso de Jogador\nLink: ${window.location.origin}\nPersonagem: ${char?.characterName || "-"}\nUsuário: ${player.username}\nCódigo PIN: ${player.accessCode}`;
    navigator.clipboard.writeText(text);
    setCopiedId(player.id);
    window.setTimeout(() => setCopiedId(null), 2200);
  }

  async function handleCreateBond(e: React.FormEvent) {
    e.preventDefault();
    const srcId = bondSource || allBondEntities[0]?.id;
    const tgtId = bondTarget || allBondEntities[1]?.id;
    const src = allBondEntities.find((x) => x.id === srcId);
    const tgt = allBondEntities.find((x) => x.id === tgtId);
    if (!src || !tgt || src.id === tgt.id) {
      notify("Selecione dois personagens/NPCs distintos para criar um Laço.");
      return;
    }
    await apiFetch("/api/gm/bonds", {
      method: "POST",
      body: JSON.stringify({
        sourceId: src.id,
        sourceType: src.type,
        sourceName: src.name,
        targetId: tgt.id,
        targetType: tgt.type,
        targetName: tgt.name,
        relationType: bondType,
        intensity: bondIntensity,
        description: bondDesc.trim() || "Vínculo estabelecido em campanha.",
        isPublic: bondPublic,
      } satisfies Omit<CampaignBond, "id" | "updatedAt">),
    });
    setBondDesc("");
    notify("Laço registrado na rede da campanha!");
  }

  async function handleCreateNpc(e: React.FormEvent) {
    e.preventDefault();
    if (!npcName.trim()) return;
    await apiFetch("/api/gm/npcs", {
      method: "POST",
      body: JSON.stringify({
        name: npcName.trim(),
        title: npcTitle.trim(),
        factionOrDistrict: npcFaction.trim(),
        status: npcStatus,
        portraitUrl: npcPortrait.trim(),
        appearance: "",
        publicSummary: npcPublicSummary.trim(),
        gmSecrets: npcGmSecrets.trim(),
        isPublic: npcIsPublic,
      } satisfies Omit<CampaignNpc, "id" | "updatedAt">),
    });
    setNpcName("");
    setNpcTitle("");
    setNpcPortrait("");
    setNpcPublicSummary("");
    setNpcGmSecrets("");
    notify("NPC adicionado aos arquivos da campanha.");
  }

  async function handleCreateLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!locName.trim()) return;
    await apiFetch("/api/gm/locations", {
      method: "POST",
      body: JSON.stringify({
        name: locName.trim(),
        category: locCategory,
        dangerLevel: locDanger,
        controllingFaction: locFaction.trim(),
        description: locDesc.trim(),
        gmNotes: locGmNotes.trim(),
        isPublic: locIsPublic,
      } satisfies Omit<CampaignLocation, "id" | "updatedAt">),
    });
    setLocName("");
    setLocFaction("");
    setLocDesc("");
    setLocGmNotes("");
    notify("Local / Distrito cadastrado.");
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    await apiFetch("/api/gm/notes", {
      method: "POST",
      body: JSON.stringify({
        title: noteTitle.trim(),
        category: noteCategory,
        content: noteContent.trim(),
        pinned: notePinned,
        isPublic: noteIsPublic,
      } satisfies Omit<CampaignNote, "id" | "updatedAt">),
    });
    setNoteTitle("");
    setNoteContent("");
    notify("Anotação salva no caderno da campanha.");
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/gm/settings", {
      method: "PUT",
      body: JSON.stringify({
        campaignName: campName,
        campaignSubtitle: campSub,
        currentSessionLabel: sessLabel,
        allowPlayerSelfRegister: allowSelfReg,
        newGmPassword: newGmPass.trim() || undefined,
      }),
    });
    setNewGmPass("");
    notify("Configurações da campanha salvas!");
  }

  async function handleExportBackup() {
    const data = await apiFetch<{ exportedAt: string; state: unknown }>(
      "/api/gm/export"
    );
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `capitol-rpg-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const incomingState = parsed.state || parsed;
      await apiFetch("/api/gm/import", {
        method: "POST",
        body: JSON.stringify({ state: incomingState }),
      });
      notify("Backup importado e sincronizado com toda a mesa!");
    } catch {
      notify("Falha ao importar arquivo JSON.");
    }
  }

  const sortedNotes = [...state.notes]
    .filter((n) => {
      if (!noteSearch.trim()) return true;
      const q = noteSearch.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="space-y-6">
      {/* GM Command Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/35 bg-card/90 px-5 py-4 shadow-lg">
        <div>
          <Badge variant="gold" className="uppercase tracking-widest">
            Terminal Exclusivo do Mestre (GM)
          </Badge>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-foreground">
            Controle Geral da Mesa &amp; Mundo
          </h2>
          <p className="text-xs text-muted-foreground">
            Todas as alterações de PV, PE, Sanidade, fichas e revelações de
            Laços/NPCs refletem instantaneamente na tela dos jogadores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={newPlayerOpen} onOpenChange={setNewPlayerOpen}>
            <DialogTrigger asChild>
              <Button variant="default">
                <UserPlus className="h-4 w-4" />
                Novo Perfil de Jogador
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Perfil de Jogador &amp; Ficha</DialogTitle>
                <DialogDescription>
                  Cria o acesso individual do jogador e inicializa sua Ficha
                  Automatizada da classe Sobrevivente.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreatePlayer} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="np-player">Nome do Jogador *</Label>
                    <Input
                      id="np-player"
                      required
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      placeholder="Ex: Beatriz"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="np-user">Usuário de Login</Label>
                    <Input
                      id="np-user"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="Auto-gerado se vazio"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="np-pin">Código PIN de Acesso *</Label>
                    <div className="flex gap-1.5">
                      <Input
                        id="np-pin"
                        required
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        className="font-mono font-bold"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        title="Sortear novo PIN"
                        onClick={() =>
                          setNewPin(
                            String(Math.floor(1000 + Math.random() * 9000))
                          )
                        }
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="np-stage">Estágio Inicial (Sobrevivente)</Label>
                    <Input
                      id="np-stage"
                      type="number"
                      min={1}
                      max={10}
                      value={newStage}
                      onChange={(e) =>
                        setNewStage(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="np-char">Nome do Personagem *</Label>
                  <Input
                    id="np-char"
                    required
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    placeholder="Ex: Elena Sterling"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="np-dist">Distrito</Label>
                    <Input
                      id="np-dist"
                      value={newDistrict}
                      onChange={(e) => setNewDistrict(e.target.value)}
                      placeholder="Ex: Distrito 4"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="np-orig">Origem (Regra Sobrevivente)</Label>
                    <select
                      id="np-orig"
                      value={newOrigin}
                      onChange={(e) => setNewOrigin(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="">— Selecionar Origem —</option>
                      {SURVIVOR_ORIGINS.map((o) => {
                        const skillsText = [
                          ...o.trainedSkills.map(
                            (sid) =>
                              CAPITOL_SKILLS.find((s) => s.id === sid)?.name ||
                              sid
                          ),
                          ...(o.extraSkillChoices
                            ? [`+${o.extraSkillChoices} livre(s)`]
                            : []),
                        ].join(", ");
                        return (
                          <option key={o.id} value={o.name}>
                            {o.name} ({skillsText})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <Button type="submit" className="w-full">
                  <UserPlus className="h-4 w-4" />
                  Criar Jogador &amp; Ficha Sobrevivente
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {statusFeedback && (
        <div className="rounded-lg border border-primary/50 bg-primary/15 px-4 py-2.5 text-sm font-medium text-primary">
          {statusFeedback}
        </div>
      )}

      {/* GM MAIN TABS */}
      <Tabs defaultValue="players" className="w-full">
        <TabsList className="flex flex-wrap h-auto w-full justify-start">
          <TabsTrigger value="players">
            <Users className="h-4 w-4" />
            Jogadores &amp; Barras ({state.players.length})
          </TabsTrigger>
          <TabsTrigger value="bestiary">
            <Skull className="h-4 w-4" />
            Bestiário ({(state.threats ?? []).length})
          </TabsTrigger>
          <TabsTrigger value="capitol">
            <Gift className="h-4 w-4" />
            Capital, Arena &amp; Pistas
          </TabsTrigger>
          <TabsTrigger value="bonds">
            <Network className="h-4 w-4" />
            Laços ({state.bonds.length})
          </TabsTrigger>
          <TabsTrigger value="npcs">
            <ShieldAlert className="h-4 w-4" />
            NPCs ({state.npcs.length})
          </TabsTrigger>
          <TabsTrigger value="locations">
            <MapPin className="h-4 w-4" />
            Locais &amp; Distritos ({state.locations.length})
          </TabsTrigger>
          <TabsTrigger value="notes">
            <ScrollText className="h-4 w-4" />
            Anotações ({state.notes.length})
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4" />
            Campanha &amp; Backup
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bestiary">
          <GmBestiaryPanel onNotify={notify} />
        </TabsContent>

        <TabsContent value="capitol">
          <GmCapitolEventsPanel onNotify={notify} />
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 1: JOGADORES, CREDENCIAIS & CONTROLE DE BARRAS EM TEMPO REAL  */}
        {/* ================================================================= */}
        <TabsContent value="players" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.players.map((player) => {
              const char = state.characters.find(
                (c) => c.id === player.characterId
              );
              if (!char) return null;

              const stats = calculateSurvivorStats(
                char.attributes,
                char.stage,
                {
                  origin: char.origin,
                  pvBonus: char.pvBonus,
                  peBonus: char.peBonus,
                  sanBonus: char.sanBonus,
                  defenseEquip: char.defenseEquip,
                  defenseOthers: char.defenseOthers,
                }
              );

              return (
                <Card key={player.id} className="border-border">
                  <CardHeader className="border-b border-border pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 overflow-hidden rounded-lg border border-border bg-muted shrink-0">
                          {char.portraitUrl && (
                            <img
                              src={char.portraitUrl}
                              alt={char.characterName}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <CardTitle className="text-xl">
                            {char.characterName}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground">
                            Jogador:{" "}
                            <strong className="text-foreground">
                              {player.name}
                            </strong>{" "}
                            • Usuário:{" "}
                            <code className="rounded bg-muted px-1 font-mono text-primary">
                              {player.username}
                            </code>{" "}
                            • PIN:{" "}
                            <code className="rounded bg-muted px-1 font-mono text-primary">
                              {player.accessCode}
                            </code>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => copyPlayerCredentials(player, char)}
                          title="Copiar usuário e PIN para enviar ao jogador"
                        >
                          {copiedId === player.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Acesso
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Editar nome/usuário/PIN do jogador"
                          onClick={() => setEditingPlayer(player)}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title={
                            char.visibleOnTable
                              ? "Visível na Mesa Geral (clique para ocultar)"
                              : "Oculto na Mesa Geral (clique para exibir)"
                          }
                          onClick={() =>
                            updateCharacter(char.id, {
                              visibleOnTable: !char.visibleOnTable,
                            })
                          }
                        >
                          {char.visibleOnTable ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          title="Excluir perfil de jogador"
                          onClick={() => handleDeletePlayer(player)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-3.5">
                    {/* Quick Real-Time PV / PE / SAN Sliders & Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* PV Control */}
                      <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-red-400">
                          <span className="flex items-center gap-1">
                            <Heart className="h-3 w-3" /> PV
                          </span>
                          <span className="font-mono text-foreground">
                            {char.currentPv}/{stats.maxPv}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          {[-5, -1, +1, +5].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() =>
                                updateCharacter(char.id, {
                                  currentPv: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxPv + 30,
                                      char.currentPv + d
                                    )
                                  ),
                                })
                              }
                              className="flex-1 rounded border border-border bg-background/80 py-0.5 font-mono text-[11px] font-bold hover:bg-accent"
                            >
                              {d > 0 ? `+${d}` : d}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* PE Control */}
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                          <span className="flex items-center gap-1">
                            <Flame className="h-3 w-3" /> PE
                          </span>
                          <span className="font-mono text-foreground">
                            {char.currentPe}/{stats.maxPe}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          {[-2, -1, +1, +2].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() =>
                                updateCharacter(char.id, {
                                  currentPe: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxPe + 20,
                                      char.currentPe + d
                                    )
                                  ),
                                })
                              }
                              className="flex-1 rounded border border-border bg-background/80 py-0.5 font-mono text-[11px] font-bold hover:bg-accent"
                            >
                              {d > 0 ? `+${d}` : d}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* SAN Control */}
                      <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-indigo-400">
                          <span className="flex items-center gap-1">
                            <Brain className="h-3 w-3" /> SAN
                          </span>
                          <span className="font-mono text-foreground">
                            {char.currentSan}/{stats.maxSan}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          {[-3, -1, +1, +3].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() =>
                                updateCharacter(char.id, {
                                  currentSan: Math.max(
                                    0,
                                    Math.min(
                                      stats.maxSan + 20,
                                      char.currentSan + d
                                    )
                                  ),
                                })
                              }
                              className="flex-1 rounded border border-border bg-background/80 py-0.5 font-mono text-[11px] font-bold hover:bg-accent"
                            >
                              {d > 0 ? `+${d}` : d}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Quick Conditions Toggles */}
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                        Condições:
                      </span>
                      {PRESET_CONDITIONS.slice(0, 8).map((cond) => {
                        const active = char.conditions.includes(cond);
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? char.conditions.filter((c) => c !== cond)
                                : [...char.conditions, cond];
                              updateCharacter(char.id, { conditions: next });
                            }}
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-red-500/60 bg-red-500/20 text-red-300"
                                : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {cond}
                          </button>
                        );
                      })}
                    </div>

                    {/* Footer Actions: Stage Stepper + Full Rest + Open Full Sheet */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground font-semibold">
                            Estágio:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCharacter(char.id, {
                                stage: Math.max(1, char.stage - 1),
                              })
                            }
                            className="rounded border border-border p-1 hover:bg-accent"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono font-bold px-1">
                            {char.stage}º
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCharacter(char.id, {
                                stage: Math.min(10, char.stage + 1),
                              })
                            }
                            className="rounded border border-border p-1 hover:bg-accent"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 text-primary" />
                          <span className="text-muted-foreground font-semibold">
                            Favor:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCharacter(char.id, {
                                sponsorFavor: Math.max(
                                  0,
                                  (char.sponsorFavor ?? 35) - 5
                                ),
                              })
                            }
                            className="rounded border border-border p-1 hover:bg-accent"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono font-bold text-primary px-1">
                            {char.sponsorFavor ?? 35}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCharacter(char.id, {
                                sponsorFavor: Math.min(
                                  100,
                                  (char.sponsorFavor ?? 35) + 5
                                ),
                              })
                            }
                            className="rounded border border-border p-1 hover:bg-accent"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() =>
                            updateCharacter(char.id, {
                              currentPv: stats.maxPv,
                              currentPe: stats.maxPe,
                              currentSan: stats.maxSan,
                              conditions: [],
                            })
                          }
                        >
                          Restaurar 100%
                        </Button>

                        <Button
                          type="button"
                          variant="gold"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => onOpenCharacterSheet(char.id)}
                        >
                          <FileEdit className="h-3.5 w-3.5" />
                          Editar Ficha Completa
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Edit Player Credentials Modal */}
          <Dialog
            open={Boolean(editingPlayer)}
            onOpenChange={(open) => !open && setEditingPlayer(null)}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar Credenciais do Jogador</DialogTitle>
                <DialogDescription>
                  Altere o nome, usuário ou PIN de acesso deste jogador.
                </DialogDescription>
              </DialogHeader>
              {editingPlayer && (
                <form onSubmit={handleSaveEditedPlayer} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Nome do Jogador</Label>
                    <Input
                      value={editingPlayer.name}
                      onChange={(e) =>
                        setEditingPlayer({
                          ...editingPlayer,
                          name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Usuário</Label>
                    <Input
                      value={editingPlayer.username}
                      onChange={(e) =>
                        setEditingPlayer({
                          ...editingPlayer,
                          username: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Código PIN de Acesso</Label>
                    <Input
                      value={editingPlayer.accessCode}
                      onChange={(e) =>
                        setEditingPlayer({
                          ...editingPlayer,
                          accessCode: e.target.value,
                        })
                      }
                      className="font-mono font-bold"
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    Salvar Credenciais
                  </Button>
                </form>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 2: LAÇOS ENTRE PERSONAGENS & NPCs (VISUAL GRAPH + CRUD)       */}
        {/* ================================================================= */}
        <TabsContent value="bonds" className="space-y-5">
          <BondsGraph
            characters={state.characters}
            npcs={state.npcs}
            bonds={state.bonds}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Create Bond Form */}
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Criar Novo Laço</CardTitle>
                <CardDescription>
                  Conecte dois personagens ou NPCs e defina se o vínculo já é
                  conhecido pela mesa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateBond} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Origem do Laço</Label>
                    <select
                      value={bondSource || allBondEntities[0]?.id || ""}
                      onChange={(e) => setBondSource(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                    >
                      {allBondEntities.map((ent) => (
                        <option key={ent.id} value={ent.id}>
                          {ent.name} — {ent.tag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label>Destino do Laço</Label>
                    <select
                      value={bondTarget || allBondEntities[1]?.id || ""}
                      onChange={(e) => setBondTarget(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                    >
                      {allBondEntities.map((ent) => (
                        <option key={ent.id} value={ent.id}>
                          {ent.name} — {ent.tag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Natureza do Laço</Label>
                      <select
                        value={bondType}
                        onChange={(e) =>
                          setBondType(e.target.value as BondRelationType)
                        }
                        className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        <option value="aliado">Aliado</option>
                        <option value="familia">Família / Sangue</option>
                        <option value="mentor">Mentor / Protegido</option>
                        <option value="divida">Dívida de Vida</option>
                        <option value="afeto">Afeto / Lealdade</option>
                        <option value="suspeita">Suspeita / Segredo</option>
                        <option value="rival">Rivalidade</option>
                        <option value="inimigo">Inimigo / Ameaça</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label>Intensidade (1 a 5)</Label>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={bondIntensity}
                        onChange={(e) =>
                          setBondIntensity(Number(e.target.value) || 3)
                        }
                        className="h-9 font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Descrição do Vínculo</Label>
                    <Textarea
                      rows={3}
                      value={bondDesc}
                      onChange={(e) => setBondDesc(e.target.value)}
                      placeholder="História, promessa, tensão ou segredo entre ambos..."
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={bondPublic}
                      onChange={(e) => setBondPublic(e.target.checked)}
                    />
                    Revelar este Laço para todos os jogadores na Mesa Geral
                  </label>

                  <Button type="submit" className="w-full">
                    <Plus className="h-4 w-4" />
                    Registrar Laço
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Bonds List */}
            <div className="lg:col-span-7 space-y-3">
              {state.bonds.map((bond) => (
                <Card key={bond.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-condensed text-base font-bold uppercase text-foreground">
                        {bond.sourceName} ↔ {bond.targetName}
                      </span>
                      <Badge variant="gold" className="uppercase text-[10px]">
                        {bond.relationType} • Nv.{bond.intensity}
                      </Badge>
                      {!bond.isPublic && (
                        <Badge variant="outline" className="text-[10px]">
                          Secreto (GM)
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          apiFetch(`/api/gm/bonds/${bond.id}`, {
                            method: "PUT",
                            body: JSON.stringify({ isPublic: !bond.isPublic }),
                          })
                        }
                      >
                        {bond.isPublic ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-emerald-400" />
                            Público
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Oculto
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          apiFetch(`/api/gm/bonds/${bond.id}`, {
                            method: "DELETE",
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {bond.description}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 3: NPCs DA CAMPANHA                                           */}
        {/* ================================================================= */}
        <TabsContent value="npcs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Cadastrar NPC</CardTitle>
                <CardDescription>
                  Mentores, Pacificadores, Idealizadores da Capital, aliados e
                  ameaças.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateNpc} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Nome do NPC *</Label>
                      <Input
                        required
                        value={npcName}
                        onChange={(e) => setNpcName(e.target.value)}
                        placeholder="Ex: Haymitch Vane"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Papel / Título</Label>
                      <Input
                        value={npcTitle}
                        onChange={(e) => setNpcTitle(e.target.value)}
                        placeholder="Ex: Mentor do Distrito 9"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Distrito / Facção</Label>
                      <Input
                        value={npcFaction}
                        onChange={(e) => setNpcFaction(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Status</Label>
                      <select
                        value={npcStatus}
                        onChange={(e) =>
                          setNpcStatus(
                            e.target.value as CampaignNpc["status"]
                          )
                        }
                        className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        <option value="Ativo">Ativo</option>
                        <option value="Aliado">Aliado</option>
                        <option value="Vigiado">Vigiado</option>
                        <option value="Hostil">Hostil</option>
                        <option value="Desaparecido">Desaparecido</option>
                        <option value="Morto">Morto</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Retrato (URL ou Arquivo)</Label>
                    <div className="flex gap-2">
                      <Input
                        value={npcPortrait}
                        onChange={(e) => setNpcPortrait(e.target.value)}
                        placeholder="https://... ou envie arquivo"
                      />
                      <input
                        ref={npcFileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setNpcPortrait(await fileToDataUrl(f));
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => npcFileRef.current?.click()}
                      >
                        <Camera className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Descrição Pública (visível se revelado)</Label>
                    <Textarea
                      rows={2}
                      value={npcPublicSummary}
                      onChange={(e) => setNpcPublicSummary(e.target.value)}
                      placeholder="O que os jogadores sabem sobre este NPC..."
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>Segredos Exclusivos do Mestre (Oculto)</Label>
                    <Textarea
                      rows={2}
                      value={npcGmSecrets}
                      onChange={(e) => setNpcGmSecrets(e.target.value)}
                      placeholder="Motivações reais, traições, estatísticas de combate..."
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={npcIsPublic}
                      onChange={(e) => setNpcIsPublic(e.target.checked)}
                    />
                    Visível aos jogadores na Mesa Geral
                  </label>

                  <Button type="submit" className="w-full">
                    <Plus className="h-4 w-4" />
                    Adicionar NPC
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="lg:col-span-7 grid grid-cols-1 gap-3">
              {state.npcs.map((npc) => (
                <Card key={npc.id} className="p-4">
                  <div className="flex items-start gap-3.5">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted flex items-center justify-center">
                      {npc.portraitUrl ? (
                        <img
                          src={npc.portraitUrl}
                          alt={npc.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Users className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-condensed text-lg font-bold uppercase text-foreground">
                            {npc.name}
                          </h4>
                          <p className="text-xs text-primary font-medium">
                            {npc.title}
                            {npc.factionOrDistrict
                              ? ` • ${npc.factionOrDistrict}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <Badge
                            variant={
                              npc.status === "Hostil"
                                ? "crimson"
                                : npc.status === "Aliado"
                                  ? "emerald"
                                  : "outline"
                            }
                          >
                            {npc.status}
                          </Badge>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            title="Mostrar retrato e descrição pública deste NPC na tela cheia de todos"
                            onClick={() => {
                              projectHandout({
                                title: `${npc.name} — ${npc.title}`,
                                description: npc.publicSummary,
                                imageUrl: npc.portraitUrl,
                              });
                              notify(`Exibindo "${npc.name}" para os jogadores!`);
                            }}
                          >
                            <MonitorPlay className="h-3.5 w-3.5 text-primary" />
                            Tela
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              apiFetch(`/api/gm/npcs/${npc.id}`, {
                                method: "PUT",
                                body: JSON.stringify({
                                  isPublic: !npc.isPublic,
                                }),
                              })
                            }
                          >
                            {npc.isPublic ? (
                              <>
                                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                                Revelado
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Secreto
                              </>
                            )}
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              apiFetch(`/api/gm/npcs/${npc.id}`, {
                                method: "DELETE",
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {npc.publicSummary && (
                        <p className="text-xs text-muted-foreground">
                          <strong className="text-foreground">Público:</strong>{" "}
                          {npc.publicSummary}
                        </p>
                      )}
                      {npc.gmSecrets && (
                        <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200/90">
                          <strong>Segredo GM:</strong> {npc.gmSecrets}
                        </p>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 4: LOCAIS, CIDADE, DISTRITOS & PROJETOR DE CENÁRIO            */}
        {/* ================================================================= */}
        <TabsContent value="locations" className="space-y-5">
          <SceneBackdropControl
            onSaved={() =>
              notify("Cenário e clima sincronizados na Mesa Geral!")
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">
                  Novo Local, Cidade ou Distrito
                </CardTitle>
                <CardDescription>
                  Mapeie setores da Capital, Distritos, Arenas e refúgios.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateLocation} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Nome do Local / Distrito *</Label>
                    <Input
                      required
                      value={locName}
                      onChange={(e) => setLocName(e.target.value)}
                      placeholder="Ex: Distrito 8 — Fábrica Têxtil Central"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Categoria</Label>
                      <select
                        value={locCategory}
                        onChange={(e) =>
                          setLocCategory(
                            e.target.value as CampaignLocation["category"]
                          )
                        }
                        className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        <option value="Capital">Capital</option>
                        <option value="Distrito">Distrito</option>
                        <option value="Arena">Arena</option>
                        <option value="Setor">Setor Urbano</option>
                        <option value="Refúgio">Refúgio</option>
                        <option value="Outro">Outro</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label>Nível de Risco</Label>
                      <select
                        value={locDanger}
                        onChange={(e) =>
                          setLocDanger(
                            e.target.value as CampaignLocation["dangerLevel"]
                          )
                        }
                        className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        <option value="Seguro">Seguro</option>
                        <option value="Vigiado">Vigiado</option>
                        <option value="Restrito">Restrito</option>
                        <option value="Hostil">Hostil</option>
                        <option value="Letal">Letal</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Facção / Autoridade no Controle</Label>
                    <Input
                      value={locFaction}
                      onChange={(e) => setLocFaction(e.target.value)}
                      placeholder="Ex: Pacificadores da Capital"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>Descrição de Ambiente (Pública se revelado)</Label>
                    <Textarea
                      rows={2}
                      value={locDesc}
                      onChange={(e) => setLocDesc(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>Notas Secretas &amp; Perigos (Apenas GM)</Label>
                    <Textarea
                      rows={2}
                      value={locGmNotes}
                      onChange={(e) => setLocGmNotes(e.target.value)}
                      placeholder="Armadilhas, DTs de testes, passagens ocultas..."
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={locIsPublic}
                      onChange={(e) => setLocIsPublic(e.target.checked)}
                    />
                    Revelar local aos jogadores na Mesa Geral
                  </label>

                  <Button type="submit" className="w-full">
                    <Plus className="h-4 w-4" />
                    Cadastrar Local
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="lg:col-span-7 space-y-3">
              {state.locations.map((loc) => (
                <Card key={loc.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-condensed text-lg font-bold uppercase text-foreground">
                        {loc.name}
                      </h4>
                      {loc.controllingFaction && (
                        <p className="text-xs text-primary">
                          Controle: {loc.controllingFaction}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          loc.dangerLevel === "Letal" ||
                          loc.dangerLevel === "Hostil"
                            ? "crimson"
                            : "gold"
                        }
                      >
                        {loc.category} • {loc.dangerLevel}
                      </Badge>

                      <Button
                        type="button"
                        variant="gold"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        title="Projetar este Local como Cenário Atual da Mesa Geral"
                        onClick={async () => {
                          const fallbackPreset =
                            loc.category === "Capital"
                              ? SCENE_BACKDROP_PRESETS[0]
                              : loc.category === "Arena"
                                ? SCENE_BACKDROP_PRESETS[4]
                                : SCENE_BACKDROP_PRESETS[1];
                          await updateScene({
                            title: loc.name,
                            subtitle: loc.description,
                            imageUrl:
                              loc.sceneImageUrl || fallbackPreset.imageUrl,
                            themeSync:
                              loc.preferredTheme ||
                              fallbackPreset.recommendedTheme,
                            locationId: loc.id,
                          });
                          notify(`"${loc.name}" projetado na Mesa Geral!`);
                        }}
                      >
                        <MonitorPlay className="h-3.5 w-3.5" />
                        Projetar
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          apiFetch(`/api/gm/locations/${loc.id}`, {
                            method: "PUT",
                            body: JSON.stringify({ isPublic: !loc.isPublic }),
                          })
                        }
                      >
                        {loc.isPublic ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          apiFetch(`/api/gm/locations/${loc.id}`, {
                            method: "DELETE",
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {loc.description && (
                    <p className="text-xs text-muted-foreground">
                      {loc.description}
                    </p>
                  )}
                  {loc.gmNotes && (
                    <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200/90">
                      <strong>Notas GM:</strong> {loc.gmNotes}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 5: ANOTAÇÕES DA CAMPANHA                                      */}
        {/* ================================================================= */}
        <TabsContent value="notes">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Nova Anotação / Pista</CardTitle>
                <CardDescription>
                  Registre roteiros de sessão, segredos de trama ou compartilhe
                  handouts e regras com a mesa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateNote} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Título *</Label>
                    <Input
                      required
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Ex: Transmissão Interceptada #04"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>Categoria</Label>
                    <select
                      value={noteCategory}
                      onChange={(e) =>
                        setNoteCategory(
                          e.target.value as CampaignNote["category"]
                        )
                      }
                      className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                    >
                      <option value="Sessão">Roteiro de Sessão</option>
                      <option value="Trama">Trama Principal</option>
                      <option value="Pista">Pista / Handout</option>
                      <option value="Mundo">Lore / Mundo</option>
                      <option value="Regras">Regras da Mesa</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label>Conteúdo *</Label>
                    <Textarea
                      required
                      rows={5}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Escreva os detalhes da anotação..."
                    />
                  </div>

                  <div className="flex flex-col gap-2 text-xs font-medium">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={notePinned}
                        onChange={(e) => setNotePinned(e.target.checked)}
                      />
                      Fixar anotação no topo
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={noteIsPublic}
                        onChange={(e) => setNoteIsPublic(e.target.checked)}
                      />
                      Compartilhar no Mural Público da Mesa Geral
                    </label>
                  </div>

                  <Button type="submit" className="w-full">
                    <Edit3 className="h-4 w-4" />
                    Salvar Anotação
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="lg:col-span-7 space-y-3">
              <Input
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Pesquisar anotações da campanha..."
              />

              {sortedNotes.map((note) => (
                <Card key={note.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {note.pinned && (
                        <Pin className="h-3.5 w-3.5 text-primary" />
                      )}
                      <h4 className="font-condensed text-lg font-bold uppercase text-foreground">
                        {note.title}
                      </h4>
                      <Badge variant="gold">{note.category}</Badge>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        title="Exibir esta anotação/pista em tela cheia para toda a mesa"
                        onClick={() => {
                          projectHandout({
                            title: note.title,
                            description: note.content,
                          });
                          notify(`Pista "${note.title}" projetada para todos!`);
                        }}
                      >
                        <MonitorPlay className="h-3.5 w-3.5 text-primary" />
                        Tela
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          apiFetch(`/api/gm/notes/${note.id}`, {
                            method: "PUT",
                            body: JSON.stringify({ isPublic: !note.isPublic }),
                          })
                        }
                      >
                        {note.isPublic ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-emerald-400" />
                            Pública
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Privada GM
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          apiFetch(`/api/gm/notes/${note.id}`, {
                            method: "DELETE",
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-xs text-muted-foreground leading-relaxed">
                    {note.content}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ================================================================= */}
        {/* TAB 6: CONFIGURAÇÕES DA CAMPANHA, SENHA DO MESTRE & BACKUP JSON   */}
        {/* ================================================================= */}
        <TabsContent value="settings">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Identidade da Campanha &amp; Segurança</CardTitle>
                <CardDescription>
                  Personalize o cabeçalho da mesa e a senha de comando do
                  Mestre.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-3.5">
                  <div className="space-y-1">
                    <Label>Título da Campanha</Label>
                    <Input
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Subtítulo</Label>
                    <Input
                      value={campSub}
                      onChange={(e) => setCampSub(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Rótulo da Sessão Atual</Label>
                    <Input
                      value={sessLabel}
                      onChange={(e) => setSessLabel(e.target.value)}
                    />
                  </div>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-background/60 p-3 text-xs">
                    <input
                      type="checkbox"
                      checked={allowSelfReg}
                      onChange={(e) => setAllowSelfReg(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-amber-500"
                    />
                    <span>
                      <strong className="text-foreground block">
                        Permitir Autocadastro de Jogadores (Quiz de Criação)
                      </strong>
                      <span className="text-muted-foreground">
                        Exibe o botão &ldquo;Criar Conta &amp; Ficha&rdquo; na tela de Login para que novos players criem seu próprio usuário e montem o personagem passo a passo.
                      </span>
                    </span>
                  </label>
                  <div className="space-y-1">
                    <Label>Nova Senha do Mestre (deixe em branco para manter)</Label>
                    <Input
                      type="password"
                      value={newGmPass}
                      onChange={(e) => setNewGmPass(e.target.value)}
                      placeholder="Nova senha..."
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    Salvar Configurações
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Backup &amp; Restauração Completa</CardTitle>
                <CardDescription>
                  Todos os dados já são salvos automaticamente em disco em tempo
                  real. Use abaixo para exportar ou restaurar um arquivo{" "}
                  <code className="font-mono">.json</code> completo da campanha.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleExportBackup}
                >
                  <Download className="h-4 w-4 text-primary" />
                  Exportar Campanha Completa (.JSON)
                </Button>

                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 text-primary" />
                  Importar Backup de Campanha (.JSON)
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
