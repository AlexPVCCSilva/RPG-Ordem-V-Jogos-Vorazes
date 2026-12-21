import React, { useState } from "react";
import {
  Crown,
  KeyRound,
  ShieldCheck,
  UserCheck,
  Users,
  AlertCircle,
  Sun,
  Moon,
  ChevronRight,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useCampaign } from "@/context/CampaignContext";
import { CapitolCrest } from "@/components/CapitolCrest";
import { PlayerCreationWizard } from "@/components/PlayerCreationWizard";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function LoginView() {
  const {
    roster,
    loginAsGm,
    loginAsPlayer,
    theme,
    toggleTheme,
  } = useCampaign();

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    roster?.players[0]?.id || ""
  );
  const [manualUsername, setManualUsername] = useState("");
  const [playerPin, setPlayerPin] = useState("");
  const [gmPassword, setGmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);

  const players = roster?.players ?? [];
  const allowSelfRegister = roster?.allowPlayerSelfRegister !== false;
  const effectivePlayerId = selectedPlayerId || players[0]?.id || "";

  async function handlePlayerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const identifier = manualUsername.trim() || effectivePlayerId;
    if (!identifier) {
      setError("Selecione seu perfil ou digite seu nome de usuário.");
      return;
    }
    if (!playerPin.trim()) {
      setError("Digite seu Código de Acesso (PIN) fornecido pelo Mestre.");
      return;
    }
    setSubmitting(true);
    try {
      await loginAsPlayer(identifier, playerPin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na autenticação.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGmSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!gmPassword.trim()) {
      setError("Informe a senha de comando do Mestre.");
      return;
    }
    setSubmitting(true);
    try {
      await loginAsGm(gmPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Senha incorreta.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground flex flex-col justify-between">
      {/* Subtle Architectural Capitol Radial Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(201, 162, 77, 0.22), transparent 58%)",
        }}
      />

      {/* Top Utility Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <CapitolCrest className="h-10 w-10 text-primary" />
          <div>
            <p className="font-display text-sm font-bold tracking-[0.22em] text-primary">
              CAPITOL ARCHIVES
            </p>
            <p className="text-xs text-muted-foreground">
              Sistema Integrado de Mesa • Classe Sobrevivente
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          aria-label="Alternar tema claro ou escuro"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-4 w-4 text-primary" />
              <span>Modo Claro</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-primary" />
              <span>Modo Escuro</span>
            </>
          )}
        </Button>
      </header>

      {/* Main Centered Portal */}
      {creatingAccount ? (
        <main className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 flex-1">
          <PlayerCreationWizard onCancel={() => setCreatingAccount(false)} />
        </main>
      ) : (
      <main className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12 lg:items-center">
        {/* Left Column: Campaign Identity */}
        <section className="lg:col-span-5 flex flex-col items-center text-center lg:items-start lg:text-left space-y-5">
          <div className="relative flex items-center justify-center rounded-2xl border border-primary/30 bg-card/70 p-5 shadow-xl">
            <CapitolCrest className="h-28 w-28 text-primary" />
          </div>

          <div className="space-y-2">
            <Badge variant="gold" className="uppercase tracking-widest">
              {roster?.currentSessionLabel || "Sessão Ativa"}
            </Badge>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wider text-foreground">
              {roster?.campaignName || "ARQUIVOS DA CAPITAL"}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              {roster?.campaignSubtitle ||
                "Gerenciamento em tempo real de Dossiês de Sobreviventes, Rolagens Compartilhadas e Controle da Mesa."}
            </p>
          </div>
        </section>

        {/* Right Column: Login Card */}
        <section className="lg:col-span-7">
          <Card className="border-primary/25 shadow-2xl">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-2xl flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Identificação de Acesso
              </CardTitle>
              <CardDescription>
                Escolha seu perfil de Jogador para abrir sua Ficha de Sobrevivente
                ou acesse o Painel do Mestre.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-5">
              <Tabs
                defaultValue="player"
                onValueChange={() => setError(null)}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="player">
                    <Users className="h-4 w-4" />
                    Sou Jogador (Player)
                  </TabsTrigger>
                  <TabsTrigger value="gm">
                    <Crown className="h-4 w-4" />
                    Sou o Mestre (GM)
                  </TabsTrigger>
                </TabsList>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-center gap-2.5 rounded-lg border border-destructive/50 bg-destructive/15 px-3.5 py-2.5 text-sm text-red-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{error}</span>
                  </div>
                )}

                {/* PLAYER LOGIN TAB */}
                <TabsContent value="player">
                  {allowSelfRegister && (
                    <div className="mb-4 rounded-xl border border-primary/40 bg-primary/10 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-condensed text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 shrink-0" />
                          Novo Jogador na Campanha?
                        </p>
                        <p className="text-xs text-muted-foreground leading-snug">
                          Crie seu usuário e monte sua ficha de Sobrevivente no Quiz passo a passo (Conceito, Atributos, Origem e Perícias).
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="gold"
                        size="sm"
                        onClick={() => {
                          setError(null);
                          setCreatingAccount(true);
                        }}
                        className="shrink-0 cursor-pointer"
                      >
                        <UserPlus className="h-4 w-4" />
                        Criar Conta &amp; Ficha
                      </Button>
                    </div>
                  )}

                  <form onSubmit={handlePlayerSubmit} className="space-y-4">
                    {players.length > 0 && (
                      <div className="space-y-2">
                        <Label>Selecione seu Perfil na Mesa</Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                          {players.map((p) => {
                            const isSelected =
                              !manualUsername && effectivePlayerId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setSelectedPlayerId(p.id);
                                  setManualUsername("");
                                  setError(null);
                                }}
                                className={cn(
                                  "flex items-center gap-3 rounded-lg border p-2.5 text-left transition-all duration-150",
                                  isSelected
                                    ? "border-primary bg-primary/15 shadow-sm"
                                    : "border-border bg-background/50 hover:border-primary/40 hover:bg-accent/50"
                                )}
                              >
                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-border bg-muted flex items-center justify-center">
                                  {p.portraitUrl ? (
                                    <img
                                      src={p.portraitUrl}
                                      alt={p.characterName}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <UserCheck className="h-5 w-5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-condensed text-base font-bold uppercase tracking-wide text-foreground">
                                    {p.characterName}
                                  </p>
                                  <p className="truncate text-xs text-muted-foreground">
                                    Jogador: <strong className="text-foreground">{p.name}</strong>
                                    {p.district ? ` • ${p.district}` : ""}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="player-username">
                          Ou Usuário (opcional)
                        </Label>
                        <Input
                          id="player-username"
                          type="text"
                          placeholder="Ex: lucas"
                          value={manualUsername}
                          onChange={(e) => setManualUsername(e.target.value)}
                          autoComplete="username"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="player-pin">
                          Código de Acesso (PIN)
                        </Label>
                        <Input
                          id="player-pin"
                          type="password"
                          placeholder="Código do Mestre"
                          value={playerPin}
                          onChange={(e) => setPlayerPin(e.target.value)}
                          autoComplete="current-password"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      disabled={submitting}
                    >
                      <KeyRound className="h-4 w-4" />
                      {submitting
                        ? "Autenticando Dossiê..."
                        : "Acessar Minha Ficha & Mesa"}
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </form>
                </TabsContent>

                {/* GM LOGIN TAB */}
                <TabsContent value="gm">
                  <form onSubmit={handleGmSubmit} className="space-y-4">
                    <div className="rounded-lg border border-primary/25 bg-primary/10 p-3.5 text-xs text-muted-foreground leading-relaxed">
                      O <strong className="text-primary">Painel do Mestre</strong>{" "}
                      concede controle absoluto para criar perfis de jogadores,
                      editar fichas e barras de PV/PE/SAN em tempo real, realizar
                      rolagens abertas ou secretas e gerenciar Laços, NPCs,
                      Distritos/Locais e Anotações da campanha.
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="gm-password">
                        Senha de Comando do Mestre
                      </Label>
                      <Input
                        id="gm-password"
                        type="password"
                        placeholder="Digite a senha do Mestre..."
                        value={gmPassword}
                        onChange={(e) => setGmPassword(e.target.value)}
                        autoComplete="current-password"
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      disabled={submitting}
                    >
                      <Crown className="h-4 w-4" />
                      {submitting
                        ? "Liberando Terminal da Capital..."
                        : "Entrar como Mestre da Mesa"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </section>
      </main>
      )}

      <footer className="relative z-10 py-4 text-center text-xs text-muted-foreground">
        CAPITOL • Ficha Automatizada Classe Sobrevivente &amp; Mesa Compartilhada em Tempo Real
      </footer>
    </div>
  );
}
