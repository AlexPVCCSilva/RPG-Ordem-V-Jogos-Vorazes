import React, { useState } from "react";
import {
  Box,
  ChevronRight,
  Crown,
  Dices,
  FileSpreadsheet,
  Flame,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  Skull,
  Sun,
  Swords,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { CampaignProvider, useCampaign } from "@/context/CampaignContext";
import { CapitolCrest } from "@/components/CapitolCrest";
import { LoginView } from "@/components/LoginView";
import { SurvivorSheet } from "@/components/SurvivorSheet";
import { SharedTableView } from "@/components/SharedTableView";
import { GmDashboardView } from "@/components/GmDashboardView";
import { Dice3DPageView } from "@/components/Dice3DPageView";
import { DiceRollOverlay } from "@/components/DiceRollOverlay";
import { GlobalDice3DOverlay } from "@/components/GlobalDice3DOverlay";
import { TableChatDrawer } from "@/components/TableChatDrawer";
import { CinematicOverlays } from "@/components/CinematicOverlays";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type ActiveWorkspaceTab = "sheet" | "table" | "dice3d" | "gm";

function MainWorkspace() {
  const {
    session,
    state,
    wsConnected,
    latestToastRoll,
    dismissToastRoll,
    abilityNotice,
    dismissAbilityNotice,
    turnNotice,
    dismissTurnNotice,
    updateInitiative,
    chatOpen,
    setChatOpen,
    unreadChatCount,
    overlay3dDice,
    toggleOverlay3dDice,
    theme,
    toggleTheme,
    soundMuted,
    toggleSoundMuted,
    logout,
    loading,
  } = useCampaign();

  const isGm = session?.role === "gm";
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab | null>(null);
  const [gmSelectedCharId, setGmSelectedCharId] = useState<string>("");
  const [dice3dTriggerCount, setDice3dTriggerCount] = useState<number>(0);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
        <CapitolCrest className="h-20 w-20 text-primary animate-pulse" />
        <p className="font-condensed text-sm uppercase tracking-[0.25em] text-muted-foreground">
          Carregando Arquivos da Capital...
        </p>
      </div>
    );
  }

  if (!session || !state) {
    return <LoginView />;
  }

  const resolvedTab: ActiveWorkspaceTab =
    activeTab ?? (isGm ? "gm" : "sheet");

  const activeCharacter = isGm
    ? state.characters.find((c) => c.id === gmSelectedCharId) ||
      state.characters[0]
    : state.characters.find((c) => c.id === session.characterId);

  function openCharacterInSheetTab(characterId: string) {
    if (isGm) {
      setGmSelectedCharId(characterId);
    }
    setActiveTab("sheet");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleBottomRollButtonClick() {
    if (resolvedTab === "dice3d") {
      setDice3dTriggerCount((c) => c + 1);
    } else {
      setActiveTab("dice3d");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const initiative = state.initiative;
  const currentTurnCombatant =
    initiative?.isActive && initiative.combatants.length > 0
      ? initiative.combatants[
          Math.min(
            initiative.currentTurnIndex,
            initiative.combatants.length - 1
          )
        ]
      : undefined;
  const isMyTurnNow =
    Boolean(currentTurnCombatant?.characterId) &&
    currentTurnCombatant?.characterId === session.characterId;

  async function handleGlobalNextTurn() {
    if (!isGm || !initiative || initiative.combatants.length === 0) return;
    const nextIdx =
      (initiative.currentTurnIndex + 1) % initiative.combatants.length;
    const nextRound = nextIdx === 0 ? initiative.round + 1 : initiative.round;
    await updateInitiative({
      isActive: true,
      currentTurnIndex: nextIdx,
      round: nextRound,
    });
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left Identity */}
          <div className="flex items-center gap-3">
            <CapitolCrest className="h-10 w-10 text-primary shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-wider text-foreground">
                  {state.campaignName}
                </h1>
                <Badge
                  variant={isGm ? "gold" : "emerald"}
                  className="uppercase text-[10px]"
                >
                  {isGm ? "Mestre (GM)" : `Jogador: ${session.displayName}`}
                </Badge>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{state.currentSessionLabel}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  {wsConnected ? (
                    <>
                      <Wifi className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">
                        Ao Vivo
                      </span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-amber-400" />
                      <span className="text-amber-400">Reconectando...</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Center Primary Navigation (Desktop) */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1"
          >
            {isGm && (
              <button
                type="button"
                onClick={() => setActiveTab("gm")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                  resolvedTab === "gm"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Crown className="h-4 w-4" />
                <span>Painel do Mestre</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("sheet")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                resolvedTab === "sheet"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{isGm ? "Editor de Fichas" : "Minha Ficha"}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("table")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                resolvedTab === "table"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Mesa Geral</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("dice3d")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                resolvedTab === "dice3d"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Dices className="h-4 w-4" />
              <span>Dados 3D</span>
            </button>
          </nav>

          {/* Right Quick Utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant={chatOpen ? "default" : "outline"}
              size="sm"
              onClick={() => setChatOpen(!chatOpen)}
              title="Abrir Chat da Mesa & Sussurros Secretos"
              className="relative"
            >
              <MessageSquare className="h-4 w-4 text-primary" />
              <span className="hidden lg:inline">Chat</span>
              {unreadChatCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white">
                  {unreadChatCount}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant={overlay3dDice ? "gold" : "outline"}
              size="icon"
              onClick={toggleOverlay3dDice}
              title={
                overlay3dDice
                  ? "Dados 3D sobre a tela ATIVADOS (clique para usar apenas card 2D)"
                  : "Ativar Dados 3D rolando por cima da Ficha/Mesa"
              }
              aria-label="Alternar dados 3D sobre a tela"
            >
              <Box className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleSoundMuted}
              aria-label={
                soundMuted
                  ? "Ativar efeitos sonoros de dados"
                  : "Silenciar efeitos sonoros de dados"
              }
              title={
                soundMuted
                  ? "Som desativado (clique para ativar)"
                  : "Som de dados ativado (clique para silenciar)"
              }
            >
              {soundMuted ? (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              ) : (
                <Volume2 className="h-4 w-4 text-primary" />
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Alternar tema claro ou escuro"
              title={
                state.activeScene?.themeSync !== "none" && isGm
                  ? "Alternar e sincronizar Modo Claro/Escuro para toda a mesa"
                  : "Alternar Modo Claro/Escuro"
              }
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-primary" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={logout}
              title="Encerrar sessão"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Persistent Active Combat Turn Bar (visible across all tabs when combat is active) */}
      {initiative?.isActive && currentTurnCombatant && (
        <div
          className={cn(
            "border-b px-4 py-2 transition-colors",
            isMyTurnNow
              ? "border-emerald-500/50 bg-emerald-500/15"
              : currentTurnCombatant.kind === "villain"
                ? "border-red-500/40 bg-red-500/10"
                : "border-primary/35 bg-primary/10"
          )}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  isMyTurnNow
                    ? "emerald"
                    : currentTurnCombatant.kind === "villain"
                      ? "crimson"
                      : "gold"
                }
                className="font-mono uppercase"
              >
                <Swords className="h-3 w-3" />
                Rodada {initiative.round}
              </Badge>
              <span className="font-condensed text-sm sm:text-base font-bold uppercase tracking-wide text-foreground">
                {isMyTurnNow
                  ? `É A SUA VEZ AGORA, ${currentTurnCombatant.name}!`
                  : `Vez de: ${currentTurnCombatant.name}`}
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-muted-foreground">
                (Turno {initiative.currentTurnIndex + 1}/
                {initiative.combatants.length})
              </span>
            </div>

            {isGm && (
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={handleGlobalNextTurn}
                className="h-7 px-2.5 text-xs"
              >
                Avançar Turno
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 pb-24 md:pb-6 sm:px-6">
        {resolvedTab === "gm" && isGm && (
          <GmDashboardView onOpenCharacterSheet={openCharacterInSheetTab} />
        )}

        {resolvedTab === "sheet" && (
          <div className="space-y-5">
            {isGm && state.characters.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card/85 px-4 py-3">
                <span className="font-condensed text-sm font-bold uppercase tracking-wider text-primary">
                  Inspecionando / Editando Ficha do Jogador:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {state.characters.map((c) => {
                    const selected = activeCharacter?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setGmSelectedCharId(c.id)}
                        className={cn(
                          "rounded-md border px-3 py-1.5 font-condensed text-sm font-bold uppercase tracking-wide transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {c.characterName} ({c.playerName})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeCharacter ? (
              <SurvivorSheet character={activeCharacter} />
            ) : (
              <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
                Nenhuma ficha de personagem vinculada. Crie um perfil de jogador
                no Painel do Mestre.
              </div>
            )}
          </div>
        )}

        {resolvedTab === "table" && (
          <SharedTableView onInspectCharacter={openCharacterInSheetTab} />
        )}

        {resolvedTab === "dice3d" && (
          <Dice3DPageView externalTriggerCount={dice3dTriggerCount} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar with Prominent "Rolar Dados" Button */}
      <nav
        aria-label="Navegação rápida mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-card/95 px-2 py-2 backdrop-blur-md md:hidden"
      >
        {isGm && (
          <button
            type="button"
            onClick={() => setActiveTab("gm")}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1 text-[11px] font-semibold",
              resolvedTab === "gm" ? "text-primary" : "text-muted-foreground"
            )}
          >
            <Crown className="h-4 w-4" />
            <span>Mestre</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("sheet")}
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1 text-[11px] font-semibold",
            resolvedTab === "sheet" ? "text-primary" : "text-muted-foreground"
          )}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>{isGm ? "Fichas" : "Ficha"}</span>
        </button>

        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={handleBottomRollButtonClick}
          className={cn(
            "h-10 rounded-full px-4 font-condensed text-sm uppercase tracking-wider shadow-lg",
            resolvedTab === "dice3d" && "ring-2 ring-white/60"
          )}
        >
          <Dices className="h-4 w-4" />
          Rolar Dados
        </Button>

        <button
          type="button"
          onClick={() => setActiveTab("table")}
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-md px-2.5 py-1 text-[11px] font-semibold",
            resolvedTab === "table" ? "text-primary" : "text-muted-foreground"
          )}
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Mesa</span>
        </button>
      </nav>

      {/* Live Ability PE Spend Toast */}
      {abilityNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 bottom-20 md:bottom-6 z-40 max-w-xs rounded-xl border border-amber-500/50 bg-card/95 px-4 py-3 shadow-xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400 shrink-0" />
              <div className="text-xs">
                <p className="font-condensed text-sm font-bold uppercase text-foreground">
                  {abilityNotice.characterName} • {abilityNotice.abilityName}
                </p>
                <p className="text-muted-foreground">
                  Gastou{" "}
                  <strong className="font-mono text-amber-400">
                    -{abilityNotice.peCost} PE
                  </strong>
                  {abilityNotice.rollBonus
                    ? ` (+${abilityNotice.rollBonus} no teste)`
                    : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissAbilityNotice}
              aria-label="Fechar aviso de habilidade"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Global Turn Banner Toast (pops up for everyone when GM advances turn) */}
      {turnNotice && (
        <div
          role="status"
          aria-live="assertive"
          className="fixed left-1/2 top-20 z-50 w-[92vw] max-w-md -translate-x-1/2 animate-dice-pop"
        >
          <div
            className={cn(
              "relative flex items-center gap-3.5 rounded-2xl border-2 bg-card/95 p-3.5 pr-10 shadow-2xl backdrop-blur-md",
              turnNotice.characterId &&
                turnNotice.characterId === session.characterId
                ? "border-emerald-500 shadow-emerald-500/25"
                : turnNotice.kind === "villain"
                  ? "border-red-500 shadow-red-500/25"
                  : "border-primary shadow-primary/25"
            )}
          >
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted flex items-center justify-center">
              {turnNotice.portraitUrl ? (
                <img
                  src={turnNotice.portraitUrl}
                  alt={turnNotice.name}
                  className="h-full w-full object-cover"
                />
              ) : turnNotice.kind === "villain" ? (
                <Skull className="h-6 w-6 text-red-400" />
              ) : (
                <Swords className="h-6 w-6 text-primary" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={
                    turnNotice.characterId &&
                    turnNotice.characterId === session.characterId
                      ? "emerald"
                      : turnNotice.kind === "villain"
                        ? "crimson"
                        : "gold"
                  }
                  className="font-mono text-[10px] py-0 uppercase"
                >
                  Rodada {turnNotice.round} • Turno {turnNotice.turnIndex + 1}/
                  {turnNotice.totalCombatants}
                </Badge>
              </div>
              <p className="mt-0.5 truncate font-display text-base sm:text-lg font-bold tracking-wide text-foreground">
                {turnNotice.characterId &&
                turnNotice.characterId === session.characterId
                  ? `SUA VEZ! (${turnNotice.name})`
                  : `VEZ DE: ${turnNotice.name.toUpperCase()}`}
              </p>
            </div>

            <button
              type="button"
              onClick={dismissTurnNotice}
              aria-label="Fechar aviso de turno"
              className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Global Transparent 3D Dice Overlay over Ficha / Mesa / GM Panel */}
      <GlobalDice3DOverlay
        roll={resolvedTab !== "dice3d" ? latestToastRoll : null}
      />

      {/* Live Animated Die Result Card (shown alongside 3D dice on Ficha/Mesa/GM) */}
      {latestToastRoll && resolvedTab !== "dice3d" && (
        <DiceRollOverlay
          roll={latestToastRoll}
          onDismiss={dismissToastRoll}
        />
      )}

      {/* Slide-Over Table Chat & Private Whispers Drawer */}
      <TableChatDrawer />

      {/* Synchronized Fullscreen Arena Events, Capitol Parachute Drops & Handout Projector */}
      <CinematicOverlays />
    </div>
  );
}

export default function App() {
  return (
    <CampaignProvider>
      <MainWorkspace />
    </CampaignProvider>
  );
}
