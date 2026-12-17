import React, { useRef, useState } from "react";
import {
  Camera,
  Image as ImageIcon,
  MonitorPlay,
  Moon,
  Sliders,
  Sun,
  Trash2,
} from "lucide-react";
import { SCENE_BACKDROP_PRESETS } from "../../shared/scenePresets";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/primitives";
import { cn, fileToDataUrl } from "@/lib/utils";

export function SceneBackdropControl({
  onSaved,
}: {
  onSaved?: () => void;
}) {
  const { state, updateScene } = useCampaign();
  const active = state?.activeScene;

  const [title, setTitle] = useState(active?.title || "");
  const [subtitle, setSubtitle] = useState(active?.subtitle || "");
  const [imageUrl, setImageUrl] = useState(active?.imageUrl || "");
  const [themeSync, setThemeSync] = useState<"none" | "dark" | "light">(
    active?.themeSync || "dark"
  );
  const [overlayDim, setOverlayDim] = useState<number>(
    active?.overlayDim ?? 68
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function applyPreset(preset: (typeof SCENE_BACKDROP_PRESETS)[number]) {
    setTitle(preset.title);
    setSubtitle(preset.subtitle);
    setImageUrl(preset.imageUrl);
    setThemeSync(preset.recommendedTheme);
    await updateScene({
      title: preset.title,
      subtitle: preset.subtitle,
      imageUrl: preset.imageUrl,
      themeSync: preset.recommendedTheme,
      overlayDim,
    });
    onSaved?.();
  }

  async function handleSaveCustom(e: React.FormEvent) {
    e.preventDefault();
    await updateScene({
      title: title.trim() || "Cena Atual",
      subtitle: subtitle.trim(),
      imageUrl: imageUrl.trim(),
      themeSync,
      overlayDim,
    });
    onSaved?.();
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setImageUrl(dataUrl);
    await updateScene({
      title: title.trim() || file.name.replace(/\.[^.]+$/, ""),
      subtitle,
      imageUrl: dataUrl,
      themeSync,
      overlayDim,
    });
  }

  return (
    <Card className="border-primary/30">
      <CardHeader
        className={cn(
          "border-b border-border pb-3",
          onSaved && "pr-12"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MonitorPlay className="h-5 w-5 text-primary" />
              Cenário da Mesa Geral &amp; Clima Sincronizado
            </CardTitle>
            <CardDescription>
              Escolha uma arte de Distrito/Arena e sincronize o Modo Escuro ou
              Claro na tela de todos os jogadores.
            </CardDescription>
          </div>

          {active?.imageUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={async () => {
                setImageUrl("");
                await updateScene({ imageUrl: "", themeSync: "none" });
              }}
              className="text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remover Fundo
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Ready-to-use Panem / Capitol Presets */}
        <div className="space-y-2">
          <Label>Cenários Rápidos (1 Clique para Projetar na Mesa)</Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SCENE_BACKDROP_PRESETS.map((preset) => {
              const isCurrent = active?.title === preset.title;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border text-left transition-all",
                    isCurrent
                      ? "border-primary ring-2 ring-primary/50"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="relative h-24 w-full overflow-hidden">
                    <img
                      src={preset.imageUrl}
                      alt={preset.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-2.5 flex flex-col justify-end">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-condensed text-xs font-bold uppercase text-white">
                          {preset.title}
                        </span>
                        <Badge
                          variant={
                            preset.recommendedTheme === "light"
                              ? "gold"
                              : "default"
                          }
                          className="text-[9px] py-0 px-1 shrink-0"
                        >
                          {preset.recommendedTheme === "light"
                            ? "Claro"
                            : "Escuro"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Scene Image, Title & Theme Mood Sync */}
        <form
          onSubmit={handleSaveCustom}
          className="rounded-xl border border-border bg-background/60 p-3.5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Título da Cena / Ambiente</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Arena — Cornucópia Central"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label>Subtítulo / Clima Narrativo</Label>
              <Input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ex: Amanhecer gelado • Sirenes distantes"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6 space-y-1">
              <Label>Imagem de Cenário (URL ou Arquivo)</Label>
              <div className="flex gap-1.5">
                <Input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Cole URL da imagem ou envie arquivo..."
                  className="h-9 text-xs"
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  title="Enviar imagem de cenário do computador"
                  onClick={() => fileRef.current?.click()}
                >
                  <Camera className="h-4 w-4 text-primary" />
                </Button>
              </div>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <Label className="flex items-center gap-1">
                {themeSync === "light" ? (
                  <Sun className="h-3 w-3 text-primary" />
                ) : (
                  <Moon className="h-3 w-3 text-primary" />
                )}
                Sincronizar Tema
              </Label>
              <select
                value={themeSync}
                onChange={(e) =>
                  setThemeSync(e.target.value as "none" | "dark" | "light")
                }
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-semibold"
              >
                <option value="dark">Forçar Escuro (Todos)</option>
                <option value="light">Forçar Claro (Todos)</option>
                <option value="none">Livre Individual</option>
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <Label className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Sliders className="h-3 w-3" /> Contraste
                </span>
                <span className="font-mono">{overlayDim}%</span>
              </Label>
              <input
                type="range"
                min={35}
                max={92}
                value={overlayDim}
                onChange={(e) => setOverlayDim(Number(e.target.value))}
                className="h-9 w-full accent-amber-500"
              />
            </div>
          </div>

          <Button type="submit" className="w-full">
            <ImageIcon className="h-4 w-4" />
            Projetar Cenário &amp; Sincronizar Clima na Mesa Geral
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
