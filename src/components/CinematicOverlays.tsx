import React from "react";
import {
  AlertTriangle,
  Brain,
  CloudLightning,
  EyeOff,
  FileText,
  Flame,
  Gift,
  Heart,
  Megaphone,
  Radio,
  Sparkles,
  X,
} from "lucide-react";
import { useCampaign } from "@/context/CampaignContext";
import { CapitolCrest } from "@/components/CapitolCrest";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * Renders the 3 synchronized cinematic tabletop modals:
 * 1. Arena Event / Cannon of the Fallen / Curfew Siren / Capitol Decree
 * 2. Capitol Sponsorship Silver Parachute Supply Drop
 * 3. Fullscreen Handout / Clue / Map Projector
 */
export function CinematicOverlays() {
  const {
    session,
    state,
    activeArenaAlert,
    dismissArenaAlert,
    activeSponsorDrop,
    dismissSponsorDrop,
    dismissedHandoutId,
    dismissCurrentHandout,
    projectHandout,
  } = useCampaign();

  const isGm = session?.role === "gm";
  const handout =
    state?.activeHandout && state.activeHandout.id !== dismissedHandoutId
      ? state.activeHandout
      : null;

  return (
    <>
      {/* 1. ARENA EVENT / CANNON / SIREN BROADCAST */}
      {activeArenaAlert && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            className={cn(
              "animate-dice-pop relative w-full max-w-lg overflow-hidden rounded-2xl border-2 p-6 text-center shadow-2xl",
              activeArenaAlert.style === "siren"
                ? "border-red-500 bg-zinc-950 text-white"
                : activeArenaAlert.style === "weather"
                  ? "border-sky-400 bg-slate-950 text-white"
                  : "border-primary bg-zinc-950 text-white"
            )}
          >
            <CapitolCrest
              className={cn(
                "mx-auto h-20 w-20 mb-3",
                activeArenaAlert.style === "siren"
                  ? "text-red-500"
                  : activeArenaAlert.style === "weather"
                    ? "text-sky-400"
                    : "text-primary"
              )}
            />

            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest">
              {activeArenaAlert.style === "cannon" && (
                <>
                  <Radio className="h-3.5 w-3.5 text-primary" />
                  Canhão da Arena
                </>
              )}
              {activeArenaAlert.style === "siren" && (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                  Alerta de Emergência
                </>
              )}
              {activeArenaAlert.style === "weather" && (
                <>
                  <CloudLightning className="h-3.5 w-3.5 text-sky-400" />
                  Mutação de Ambiente
                </>
              )}
              {activeArenaAlert.style === "decree" && (
                <>
                  <Megaphone className="h-3.5 w-3.5 text-primary" />
                  Transmissão Oficial da Capital
                </>
              )}
            </div>

            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wider">
              {activeArenaAlert.title}
            </h2>

            {activeArenaAlert.message && (
              <p className="mt-2.5 text-sm sm:text-base text-zinc-300 leading-relaxed whitespace-pre-line">
                {activeArenaAlert.message}
              </p>
            )}

            <Button
              type="button"
              variant={
                activeArenaAlert.style === "siren" ? "destructive" : "default"
              }
              onClick={dismissArenaAlert}
              className="mt-6 w-full font-condensed text-base uppercase tracking-wider"
            >
              Ciente • Prosseguir
            </Button>
          </div>
        </div>
      )}

      {/* 2. CAPITOL SPONSORSHIP PARACHUTE DROP */}
      {activeSponsorDrop && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="animate-dice-pop relative w-full max-w-md overflow-hidden rounded-2xl border-2 border-primary bg-zinc-950 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary bg-primary/15 text-primary">
              <Gift className="h-8 w-8" />
            </div>

            <div className="flex items-center justify-center gap-1.5">
              <Badge variant="gold" className="uppercase tracking-widest">
                <Sparkles className="h-3 w-3" />
                Paraquedas da Capital
              </Badge>
              {activeSponsorDrop.isSecret && (
                <Badge variant="outline" className="text-amber-300 border-amber-400/50">
                  <EyeOff className="h-3 w-3" />
                  Entrega Discreta
                </Badge>
              )}
            </div>

            <h3 className="mt-2.5 font-display text-2xl font-bold text-primary">
              {activeSponsorDrop.itemName}
            </h3>
            <p className="mt-1 text-xs uppercase tracking-wider text-zinc-400">
              Destinatário:{" "}
              <strong className="text-white">
                {activeSponsorDrop.characterName}
              </strong>{" "}
              • Enviado por{" "}
              <strong className="text-primary">
                {activeSponsorDrop.sponsorName}
              </strong>
            </p>

            {activeSponsorDrop.message && (
              <blockquote className="mt-3 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm italic text-zinc-200">
                “{activeSponsorDrop.message}”
              </blockquote>
            )}

            {(activeSponsorDrop.healPv !== 0 ||
              activeSponsorDrop.restorePe !== 0 ||
              activeSponsorDrop.restoreSan !== 0) && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {activeSponsorDrop.healPv !== 0 && (
                  <Badge variant="crimson" className="font-mono">
                    <Heart className="h-3 w-3" />
                    {activeSponsorDrop.healPv > 0
                      ? `+${activeSponsorDrop.healPv}`
                      : activeSponsorDrop.healPv}{" "}
                    PV
                  </Badge>
                )}
                {activeSponsorDrop.restorePe !== 0 && (
                  <Badge variant="gold" className="font-mono">
                    <Flame className="h-3 w-3" />
                    {activeSponsorDrop.restorePe > 0
                      ? `+${activeSponsorDrop.restorePe}`
                      : activeSponsorDrop.restorePe}{" "}
                    PE
                  </Badge>
                )}
                {activeSponsorDrop.restoreSan !== 0 && (
                  <Badge variant="indigo" className="font-mono">
                    <Brain className="h-3 w-3" />
                    {activeSponsorDrop.restoreSan > 0
                      ? `+${activeSponsorDrop.restoreSan}`
                      : activeSponsorDrop.restoreSan}{" "}
                    SAN
                  </Badge>
                )}
              </div>
            )}

            <Button
              type="button"
              onClick={dismissSponsorDrop}
              className="mt-5 w-full font-condensed text-base uppercase tracking-wider"
            >
              Recolher Cápsula
            </Button>
          </div>
        </div>
      )}

      {/* 3. FULLSCREEN HANDOUT / CLUE PROJECTOR */}
      {handout && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div className="animate-dice-pop relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-primary/60 bg-card text-card-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <div>
                  <Badge variant="gold" className="text-[10px] uppercase">
                    Documento / Pista Compartilhada pelo Mestre
                  </Badge>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-foreground">
                    {handout.title}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={dismissCurrentHandout}
                aria-label="Fechar pista"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {handout.imageUrl && (
                <div className="overflow-hidden rounded-xl border border-border bg-black/40 flex justify-center">
                  <img
                    src={handout.imageUrl}
                    alt={handout.title}
                    className="max-h-[56vh] w-auto object-contain"
                  />
                </div>
              )}

              {handout.description && (
                <p className="whitespace-pre-line rounded-xl border border-border bg-background/70 p-4 text-sm leading-relaxed text-foreground">
                  {handout.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3 bg-muted/30">
              {isGm && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => projectHandout({ clear: true })}
                >
                  Encerrar Projeção para Todos
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={dismissCurrentHandout}
              >
                Fechar na Minha Tela
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
