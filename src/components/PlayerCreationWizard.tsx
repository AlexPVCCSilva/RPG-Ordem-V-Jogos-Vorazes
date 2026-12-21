import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Camera,
  Check,
  CheckCircle2,
  Flame,
  Heart,
  Lock,
  Minus,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  UserPlus,
} from "lucide-react";
import {
  ATTRIBUTE_LABELS,
  CAPITOL_SKILLS,
  SURVIVOR_ORIGINS,
  calculateSurvivorAttributeBudget,
  calculateSurvivorStats,
  findOriginDefinition,
  type AttributeKey,
  type AttributesState,
} from "../../shared/rpg";
import { useCampaign } from "@/context/CampaignContext";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge, Card, CardContent } from "@/components/ui/primitives";
import { cn, fileToDataUrl } from "@/lib/utils";

const STEPS = [
  { num: 1, title: "Conta & Conceito" },
  { num: 2, title: "Atributos" },
  { num: 3, title: "Origem" },
  { num: 4, title: "Perícias (1 + INT)" },
  { num: 5, title: "Dossiê Final" },
] as const;

const ATTRIBUTE_GUIDANCE: Record<AttributeKey, string> = {
  agi: "Reflexos, pontaria, furtividade, iniciativa e Defesa (10 + AGI).",
  for: "Força física, atletismo, luta corpo a corpo e capacidade de carga.",
  int: "Raciocínio, investigação, medicina, tecnologia e LIBERA +1 PERÍCIA por ponto!",
  pre: "Força de vontade, lábia, percepção, intuição e Pontos de Esforço (2 + PRE).",
  vig: "Saúde, fôlego, resistência a dor/venenos e Pontos de Vida (8 + VIG).",
};

export function PlayerCreationWizard({
  onCancel,
}: {
  onCancel: () => void;
}) {
  const { registerPlayer } = useCampaign();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Account + Concept
  const [playerName, setPlayerName] = useState("");
  const [username, setUsername] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [characterName, setCharacterName] = useState("");
  const [district, setDistrict] = useState("Distrito 12");
  const [districtDetail, setDistrictDetail] = useState("");
  const [concept, setConcept] = useState("");
  const [portraitUrl, setPortraitUrl] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Step 2: Attributes (Start all at 1, +3 points, max 1 reduced to 0)
  const [attributes, setAttributes] = useState<AttributesState>({
    agi: 1,
    for: 1,
    int: 1,
    pre: 1,
    vig: 1,
  });

  // Step 3: Origin
  const [selectedOriginId, setSelectedOriginId] = useState<string>(
    SURVIVOR_ORIGINS[0].id
  );
  const [originSearch, setOriginSearch] = useState("");

  // Step 4: Chosen Class Skills (1 + INT)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [filterByBestAttr, setFilterByBestAttr] = useState(false);

  const budget = useMemo(
    () => calculateSurvivorAttributeBudget(attributes, 1, 0),
    [attributes]
  );

  const originDef = useMemo(
    () =>
      SURVIVOR_ORIGINS.find((o) => o.id === selectedOriginId) ||
      SURVIVOR_ORIGINS[0],
    [selectedOriginId]
  );

  const originFixedSet = useMemo(
    () => new Set(originDef.trainedSkills),
    [originDef]
  );

  const maxClassSkillSlots =
    1 + Math.max(0, attributes.int) + (originDef.extraSkillChoices ?? 0);

  // Clean selectedSkills so none overlap with originFixedSet and never exceed maxClassSkillSlots
  const validSelectedSkills = useMemo(() => {
    return selectedSkills
      .filter((id) => !originFixedSet.has(id))
      .slice(0, maxClassSkillSlots);
  }, [maxClassSkillSlots, originFixedSet, selectedSkills]);

  const stats = useMemo(
    () =>
      calculateSurvivorStats(attributes, 1, {
        origin: originDef.name,
      }),
    [attributes, originDef.name]
  );

  const highestAttrVal = Math.max(
    attributes.agi,
    attributes.for,
    attributes.int,
    attributes.pre,
    attributes.vig
  );

  function handleAdjustAttribute(key: AttributeKey, delta: 1 | -1) {
    setError(null);
    const cur = attributes[key];
    const nextVal = cur + delta;
    if (nextVal < 0 || nextVal > budget.maxAttrCap) return;
    if (delta === -1 && nextVal === 0 && !budget.canReduceAnotherToZero) {
      setError(
        "Regra de Sobrevivente: você só pode reduzir um único atributo para 0."
      );
      return;
    }
    if (delta === 1 && budget.pointsRemaining <= 0) {
      setError(
        "Você já distribuiu todos os seus pontos! Reduza outro atributo se quiser realocar."
      );
      return;
    }
    const nextAttrs = { ...attributes, [key]: nextVal };
    setAttributes(nextAttrs);

    // If INT decreased, automatically trim any excess selected skills above new 1 + INT cap!
    if (key === "int" && delta === -1) {
      const newCap =
        1 + Math.max(0, nextVal) + (originDef.extraSkillChoices ?? 0);
      setSelectedSkills((prev) =>
        prev.filter((id) => !originFixedSet.has(id)).slice(0, newCap)
      );
    }
  }

  function handleSelectOrigin(nextId: string) {
    setError(null);
    setSelectedOriginId(nextId);
    const nextOrigin =
      SURVIVOR_ORIGINS.find((o) => o.id === nextId) || SURVIVOR_ORIGINS[0];
    const nextFixed = new Set(nextOrigin.trainedSkills);
    const nextCap =
      1 + Math.max(0, attributes.int) + (nextOrigin.extraSkillChoices ?? 0);
    // Automatically free any manually picked skill that the new Origin already trains!
    setSelectedSkills((prev) =>
      prev.filter((id) => !nextFixed.has(id)).slice(0, nextCap)
    );
  }

  function handleToggleClassSkill(skillId: string) {
    setError(null);
    if (originFixedSet.has(skillId)) return; // Locked by Origin!
    const already = validSelectedSkills.includes(skillId);
    if (already) {
      setSelectedSkills(validSelectedSkills.filter((id) => id !== skillId));
      return;
    }
    if (validSelectedSkills.length >= maxClassSkillSlots) {
      setError(
        `Limite de ${maxClassSkillSlots} perícias atingido (1 + Intelecto ${attributes.int}${originDef.extraSkillChoices ? ` + ${originDef.extraSkillChoices} da Origem` : ""}). Desmarque uma perícia ou aumente Intelecto.`
      );
      return;
    }
    setSelectedSkills([...validSelectedSkills, skillId]);
  }

  function goNext() {
    setError(null);
    if (step === 1) {
      if (!playerName.trim()) {
        setError("Informe seu nome de jogador.");
        return;
      }
      if (!accessCode.trim() || accessCode.trim().length < 3) {
        setError("Crie uma senha ou PIN de pelo menos 3 caracteres.");
        return;
      }
      if (!characterName.trim()) {
        setError("Dê um nome ao seu personagem Sobrevivente.");
        return;
      }
      if (!concept.trim()) {
        setError(
          "Escreva um breve conceito/descrição de quem é seu personagem hoje."
        );
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (budget.pointsRemaining > 0) {
        setError(
          `Você ainda tem ${budget.pointsRemaining} ponto(s) de atributo para distribuir!`
        );
        return;
      }
      if (!budget.isValid) {
        setError("Verifique a distribuição de atributos.");
        return;
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      if (validSelectedSkills.length < maxClassSkillSlots) {
        setError(
          `Escolha mais ${maxClassSkillSlots - validSelectedSkills.length} perícia(s) para completar suas ${maxClassSkillSlots} escolhas!`
        );
        return;
      }
      setStep(5);
    }
  }

  async function handleFinishCreation() {
    setError(null);
    setSubmitting(true);
    try {
      const autoUser =
        username.trim() ||
        playerName
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, ".")
          .replace(/^\.+|\.+$/g, "");

      await registerPlayer({
        playerName: playerName.trim(),
        username: autoUser,
        accessCode: accessCode.trim(),
        characterName: characterName.trim(),
        concept: concept.trim(),
        appearance: concept.trim(),
        district: district.trim() || "Distrito 12",
        districtDetail: districtDetail.trim(),
        portraitUrl,
        attributes,
        origin: originDef.name,
        selectedSkillIds: validSelectedSkills,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao finalizar criação."
      );
      setSubmitting(false);
    }
  }

  const filteredOrigins = SURVIVOR_ORIGINS.filter((o) => {
    if (!originSearch.trim()) return true;
    const q = originSearch.toLowerCase();
    return (
      o.name.toLowerCase().includes(q) ||
      o.summary.toLowerCase().includes(q) ||
      o.powerName.toLowerCase().includes(q)
    );
  });

  const displayedSkills = CAPITOL_SKILLS.filter((s) => {
    if (!filterByBestAttr) return true;
    return (
      originFixedSet.has(s.id) ||
      validSelectedSkills.includes(s.id) ||
      attributes[s.attribute] >= Math.max(2, highestAttrVal)
    );
  });

  return (
    <Card className="w-full border-primary/35 bg-card/95 shadow-2xl">
      <CardContent className="p-5 sm:p-7 space-y-6">
        {/* Stepper Header */}
        <div className="space-y-4 border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="gold" className="uppercase tracking-widest">
                Criação Guiada • Classe Sobrevivente (1º Estágio)
              </Badge>
              <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
                Passo {step} de 5 — {STEPS[step - 1].title}
              </h2>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="text-xs"
            >
              Voltar ao Login
            </Button>
          </div>

          {/* Progress Steps Bar */}
          <div className="grid grid-cols-5 gap-1.5">
            {STEPS.map((s) => {
              const done = step > s.num;
              const current = step === s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num < step) {
                      setError(null);
                      setStep(s.num);
                    }
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition-all",
                    current
                      ? "border-primary bg-primary/15 text-foreground"
                      : done
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-border bg-background/40 text-muted-foreground opacity-65"
                  )}
                >
                  <span className="font-mono text-[10px] font-bold uppercase">
                    {done ? "✓ Concluído" : `Etapa ${s.num}`}
                  </span>
                  <span className="truncate w-full font-condensed text-xs sm:text-sm font-bold uppercase">
                    {s.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-red-500/50 bg-red-500/15 px-4 py-3 text-xs sm:text-sm text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 1: CONTA DO JOGADOR & CONCEITO DO SOBREVIVENTE               */}
        {/* ================================================================= */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="rounded-xl border border-primary/25 bg-primary/10 p-3.5 text-xs text-muted-foreground leading-relaxed">
              <strong className="text-primary uppercase font-condensed tracking-wider text-sm block mb-0.5">
                Regra 1 — Crie um Conceito:
              </strong>
              Pense em quem é o seu personagem no dia a dia.{" "}
              <strong className="text-foreground">
                Lembre-se de que você ainda não conhece o paranormal e ainda não
                teve contato com a Ordem.
              </strong>{" "}
              Você começa como uma pessoa comum tentando sobreviver.
            </div>

            {/* Account Credentials */}
            <div className="rounded-xl border border-border bg-background/55 p-4 space-y-3">
              <p className="font-condensed text-sm font-bold uppercase tracking-wider text-primary">
                1. Crie Seu Usuário de Jogador (Para entrar depois de qualquer dispositivo)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="wiz-player-name">Seu Nome (Jogador) *</Label>
                  <Input
                    id="wiz-player-name"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ex: Gabriel"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-username">Usuário de Login</Label>
                  <Input
                    id="wiz-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      playerName
                        ? playerName.trim().toLowerCase().split(" ")[0]
                        : "Ex: gabriel"
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-pin">Sua Senha / PIN *</Label>
                  <Input
                    id="wiz-pin"
                    type="password"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value)}
                    placeholder="Crie sua senha..."
                  />
                </div>
              </div>
            </div>

            {/* Character Identity & Concept */}
            <div className="rounded-xl border border-border bg-background/55 p-4 space-y-3.5">
              <p className="font-condensed text-sm font-bold uppercase tracking-wider text-primary">
                2. Quem é o seu Personagem?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="wiz-char-name">Nome do Personagem *</Label>
                  <Input
                    id="wiz-char-name"
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    placeholder="Ex: Dante Moura"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wiz-district">Distrito / Região</Label>
                  <Input
                    id="wiz-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Ex: Distrito 12"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Arte / Retrato (Opcional)</Label>
                  <div className="flex gap-1.5">
                    <Input
                      value={portraitUrl}
                      onChange={(e) => setPortraitUrl(e.target.value)}
                      placeholder="URL ou envie foto..."
                    />
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setPortraitUrl(await fileToDataUrl(f));
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Camera className="h-4 w-4 text-primary" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="wiz-concept">
                  Conceito, Aparência &amp; Pequena Descrição *
                </Label>
                <Textarea
                  id="wiz-concept"
                  rows={4}
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder="Descreva sua ocupação atual, aparência, personalidade e rotina antes de tudo mudar..."
                />
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 2: ESCOLHA SEUS ATRIBUTOS                                    */}
        {/* ================================================================= */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 p-3.5">
              <div className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                <strong className="text-primary uppercase font-condensed tracking-wider text-sm block">
                  Regra 2 — Atributos de Sobrevivente:
                </strong>
                Todos começam em <strong className="text-foreground">1</strong>.
                Por não ter treinamento de agente, você recebe{" "}
                <strong className="text-foreground">3 pontos</strong> para
                distribuir (máx. 3 por atributo). Você pode reduzir{" "}
                <strong className="text-foreground">
                  um único atributo para 0
                </strong>{" "}
                para receber <strong className="text-foreground">+1 ponto</strong>.
              </div>

              <div className="rounded-xl border border-primary bg-card px-4 py-2 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Pontos Restantes
                </span>
                <span
                  className={cn(
                    "font-mono text-3xl font-extrabold",
                    budget.pointsRemaining === 0
                      ? "text-emerald-400"
                      : "text-primary"
                  )}
                >
                  {budget.pointsRemaining}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {(["agi", "for", "int", "pre", "vig"] as AttributeKey[]).map(
                (key) => {
                  const val = attributes[key];
                  const info = ATTRIBUTE_LABELS[key];
                  const canDec =
                    val > 1 || (val === 1 && budget.canReduceAnotherToZero);
                  const canInc =
                    val < budget.maxAttrCap && budget.pointsRemaining > 0;

                  return (
                    <div
                      key={key}
                      className={cn(
                        "flex flex-col justify-between rounded-xl border p-3.5 text-center transition-all",
                        key === "int"
                          ? "border-primary/55 bg-primary/5"
                          : "border-border bg-background/60"
                      )}
                    >
                      <div>
                        <span className="font-condensed text-xs font-bold uppercase tracking-widest text-muted-foreground">
                          {info.full}
                        </span>
                        <h3 className="font-condensed text-xl font-extrabold text-primary">
                          {info.short}
                        </h3>
                      </div>

                      <div className="my-3 flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          disabled={!canDec}
                          onClick={() => handleAdjustAttribute(key, -1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground disabled:opacity-30 hover:border-primary"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-8 font-mono text-3xl font-extrabold text-foreground">
                          {val}
                        </span>
                        <button
                          type="button"
                          disabled={!canInc}
                          onClick={() => handleAdjustAttribute(key, +1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground disabled:opacity-30 hover:border-primary"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {ATTRIBUTE_GUIDANCE[key]}
                      </p>
                    </div>
                  );
                }
              )}
            </div>

            {/* Live Preview of Derived Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-xl border border-border bg-background/50 p-3 text-xs">
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-red-400 shrink-0" />
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Vida (8 + VIG)
                  </span>
                  <strong className="font-mono text-sm">{stats.maxPv} PV</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-400 shrink-0" />
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Esforço (2 + PRE)
                  </span>
                  <strong className="font-mono text-sm">{stats.maxPe} PE</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-indigo-400 shrink-0" />
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Sanidade Inicial
                  </span>
                  <strong className="font-mono text-sm">
                    {stats.maxSan} SAN
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Defesa (10 + AGI)
                  </span>
                  <strong className="font-mono text-sm">{stats.defense}</strong>
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="text-muted-foreground block text-[10px]">
                    Perícias (1 + INT)
                  </span>
                  <strong className="font-mono text-sm text-emerald-400">
                    {1 + Math.max(0, attributes.int)} Escolhas
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 3: ESCOLHA SUA ORIGEM (AUTO-TRAINS ORIGIN SKILLS & POWER)    */}
        {/* ================================================================= */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-primary/25 bg-primary/10 p-3.5 text-xs text-muted-foreground leading-relaxed">
              <strong className="text-primary uppercase font-condensed tracking-wider text-sm block mb-0.5">
                Regra 3 — Escolha sua Origem:
              </strong>
              Como você ainda não ingressou na Ordem, sua origem representa{" "}
              <strong className="text-foreground">o que você faz hoje</strong>.
              Ao selecionar uma origem, as{" "}
              <strong className="text-primary">
                perícias dela já aparecem automaticamente treinadas (+5)
              </strong>{" "}
              na sua ficha, além do seu Poder exclusivo!
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={originSearch}
                onChange={(e) => setOriginSearch(e.target.value)}
                placeholder="Buscar origem (ex: Agente de Saúde, Engenheiro, Policial, T.I., Atleta...)"
                className="pl-9"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
              {filteredOrigins.map((orig) => {
                const selected = orig.id === selectedOriginId;
                const trainedNames = orig.trainedSkills
                  .map(
                    (id) =>
                      CAPITOL_SKILLS.find((s) => s.id === id)?.name || id
                  )
                  .join(" e ");

                return (
                  <button
                    key={orig.id}
                    type="button"
                    onClick={() => handleSelectOrigin(orig.id)}
                    className={cn(
                      "flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all space-y-2",
                      selected
                        ? "border-primary bg-primary/15 ring-1 ring-primary/50 shadow-md"
                        : "border-border bg-background/60 hover:border-primary/45"
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-condensed text-lg font-extrabold uppercase tracking-wide text-foreground">
                          {orig.name}
                        </h4>
                        {selected && (
                          <Badge variant="gold">
                            <Check className="h-3 w-3" /> Selecionada
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {orig.summary}
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-border/60 pt-2 text-xs">
                      <p className="text-emerald-400 font-semibold">
                        Perícias Automáticas:{" "}
                        <span className="text-foreground">
                          {orig.missingBookSkillNote || trainedNames}
                        </span>
                      </p>
                      <p className="text-muted-foreground">
                        <strong className="text-primary">
                          {orig.powerName}
                          {orig.powerPeCost > 0
                            ? ` (${orig.powerPeCost} PE)`
                            : ""}
                          :
                        </strong>{" "}
                        {orig.powerDescription}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 4: ESCOLHA SUAS PERÍCIAS (LIMITADOR 1 + INTELECTO)           */}
        {/* ================================================================= */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-primary/10 p-3.5">
              <div className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                <strong className="text-primary uppercase font-condensed tracking-wider text-sm block">
                  Regra 4 — Perícias Treinadas (1 + Intelecto):
                </strong>
                As perícias de{" "}
                <strong className="text-foreground">{originDef.name}</strong> já
                estão treinadas e travadas abaixo. Com{" "}
                <strong className="text-foreground">
                  Intelecto {attributes.int}
                </strong>
                , você tem direito a escolher{" "}
                <strong className="text-primary">
                  {maxClassSkillSlots} perícia(s)
                </strong>{" "}
                adicionais!
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFilterByBestAttr((v) => !v)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    filterByBestAttr
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Star className="inline h-3.5 w-3.5 mr-1" />
                  {filterByBestAttr
                    ? "Mostrando Melhores Atributos"
                    : "Filtrar Melhores Atributos"}
                </button>

                <div className="rounded-xl border border-primary bg-card px-4 py-2 text-center">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Escolhidas
                  </span>
                  <span
                    className={cn(
                      "font-mono text-xl font-extrabold",
                      validSelectedSkills.length === maxClassSkillSlots
                        ? "text-emerald-400"
                        : "text-primary"
                    )}
                  >
                    {validSelectedSkills.length} / {maxClassSkillSlots}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
              {displayedSkills.map((sk) => {
                const isFromOrigin = originFixedSet.has(sk.id);
                const isChosen = validSelectedSkills.includes(sk.id);
                const attrVal = attributes[sk.attribute];
                const isBestAttr =
                  attrVal >= Math.max(2, highestAttrVal) && attrVal > 1;
                const lockedOut =
                  !isFromOrigin &&
                  !isChosen &&
                  validSelectedSkills.length >= maxClassSkillSlots;

                return (
                  <button
                    key={sk.id}
                    type="button"
                    disabled={isFromOrigin || lockedOut}
                    onClick={() => handleToggleClassSkill(sk.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-all",
                      isFromOrigin
                        ? "border-amber-500/60 bg-amber-500/15 cursor-default"
                        : isChosen
                          ? "border-emerald-500 bg-emerald-500/15 shadow-xs"
                          : lockedOut
                            ? "border-border/50 bg-background/30 opacity-45 cursor-not-allowed"
                            : "border-border bg-background/60 hover:border-primary/50"
                    )}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px]",
                          isFromOrigin
                            ? "border-amber-400 bg-amber-500 text-black"
                            : isChosen
                              ? "border-emerald-400 bg-emerald-500 text-black"
                              : "border-border"
                        )}
                      >
                        {(isFromOrigin || isChosen) && (
                          <Check className="h-3 w-3 stroke-[3]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-condensed text-sm font-bold uppercase text-foreground flex items-center gap-1">
                          {sk.name}
                          {isBestAttr && (
                            <Star
                              className="h-3 w-3 fill-primary text-primary shrink-0"
                              aria-label="Atributo alto"
                            />
                          )}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {ATTRIBUTE_LABELS[sk.attribute].short} ({attrVal >= 1 ? `${attrVal}d20` : "2d20↓"})
                          {(isFromOrigin || isChosen) ? " + 5" : ""}
                        </p>
                      </div>
                    </div>

                    {isFromOrigin ? (
                      <Badge variant="gold" className="text-[9px] py-0 px-1.5 shrink-0">
                        <Lock className="h-2.5 w-2.5" /> Origem
                      </Badge>
                    ) : isChosen ? (
                      <Badge variant="emerald" className="text-[9px] py-0 px-1.5 shrink-0">
                        +5 [T]
                      </Badge>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 5: REVISÃO DO DOSSIÊ FINAL & CONFIRMAÇÃO                     */}
        {/* ================================================================= */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
              <div className="text-xs leading-relaxed">
                <p className="font-condensed text-base font-bold uppercase text-foreground">
                  Dossiê de Sobrevivente Pronto para Registro!
                </p>
                <p className="text-muted-foreground">
                  Confira seus dados abaixo. Ao confirmar, seu usuário será
                  criado e sua ficha automatizada já abrirá sincronizada com a
                  mesa do Mestre.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-border bg-background/60 p-4">
              <div className="md:col-span-5 space-y-2">
                <Badge variant="gold">{district || "Distrito 12"}</Badge>
                <h3 className="font-display text-2xl font-bold text-foreground">
                  {characterName}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Jogador: <strong className="text-foreground">{playerName}</strong> •
                  Origem:{" "}
                  <strong className="text-primary">{originDef.name}</strong>
                </p>
                <p className="rounded-lg border border-border bg-card/70 p-2.5 text-xs text-muted-foreground leading-relaxed">
                  {concept}
                </p>
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="grid grid-cols-5 gap-2 text-center">
                  {(["agi", "for", "int", "pre", "vig"] as AttributeKey[]).map(
                    (k) => (
                      <div
                        key={k}
                        className="rounded-lg border border-border bg-card p-2"
                      >
                        <span className="block font-condensed text-[11px] font-bold text-muted-foreground">
                          {ATTRIBUTE_LABELS[k].short}
                        </span>
                        <span className="font-mono text-xl font-extrabold text-primary">
                          {attributes[k]}
                        </span>
                      </div>
                    )
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono">
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2">
                    <span className="block text-[10px] text-red-300">PV</span>
                    <strong>{stats.maxPv}</strong>
                  </div>
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
                    <span className="block text-[10px] text-amber-300">
                      PE (Lim {stats.peLimitPerTurn})
                    </span>
                    <strong>{stats.maxPe}</strong>
                  </div>
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-2">
                    <span className="block text-[10px] text-indigo-300">SAN</span>
                    <strong>{stats.maxSan}</strong>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-2">
                    <span className="block text-[10px] text-muted-foreground">
                      DEFESA
                    </span>
                    <strong>{stats.defense}</strong>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-condensed font-bold uppercase tracking-wider text-muted-foreground">
                    Perícias Treinadas (+5):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {originDef.trainedSkills.map((id) => (
                      <Badge key={id} variant="gold">
                        {CAPITOL_SKILLS.find((s) => s.id === id)?.name} (Origem)
                      </Badge>
                    ))}
                    {validSelectedSkills.map((id) => (
                      <Badge key={id} variant="emerald">
                        {CAPITOL_SKILLS.find((s) => s.id === id)?.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Habilidades Iniciais:</strong>{" "}
                    <span className="text-primary font-semibold">Empenho</span>{" "}
                    (1 PE, +2 em teste) &amp;{" "}
                    <span className="text-primary font-semibold">
                      {originDef.powerName}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between border-t border-border pt-4">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setError(null);
                setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5);
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Etapa Anterior
            </Button>
          ) : (
            <div />
          )}

          {step < 5 ? (
            <Button type="button" onClick={goNext}>
              Próximo Passo
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={submitting}
              onClick={handleFinishCreation}
              className="font-condensed text-base uppercase tracking-wider"
            >
              <UserPlus className="h-4 w-4" />
              {submitting
                ? "Registrando Sobrevivente..."
                : "Criar Meu Usuário & Entrar na Mesa"}
              <Sparkles className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
