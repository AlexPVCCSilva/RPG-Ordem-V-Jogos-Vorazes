import {
  buildOriginAbility,
  findOriginDefinition,
  SURVIVOR_ORIGINS,
  type OriginDefinition,
} from "./origins.ts";

export {
  SURVIVOR_ORIGINS,
  findOriginDefinition,
  buildOriginAbility,
  type OriginDefinition,
};

export type AttributeKey = "agi" | "for" | "int" | "pre" | "vig";

export type TrainingLevel = "none" | "T" | "V" | "E";

export interface SkillDefinition {
  id: string;
  name: string;
  attribute: AttributeKey;
}

export const ATTRIBUTE_LABELS: Record<
  AttributeKey,
  { short: string; full: string }
> = {
  agi: { short: "AGI", full: "AGILIDADE" },
  for: { short: "FOR", full: "FORÇA" },
  int: { short: "INT", full: "INTELECTO" },
  pre: { short: "PRE", full: "PRESENÇA" },
  vig: { short: "VIG", full: "VIGOR" },
};

/**
 * Exact 26 skills from the attached CAPITOL Ficha de Agente image, in exact order.
 */
export const CAPITOL_SKILLS: SkillDefinition[] = [
  { id: "acrobacia", name: "ACROBACIA", attribute: "agi" },
  { id: "adestramento", name: "ADESTRAMENTO", attribute: "pre" },
  { id: "artes", name: "ARTES", attribute: "pre" },
  { id: "atletismo", name: "ATLETISMO", attribute: "for" },
  { id: "atualidades", name: "ATUALIDADES", attribute: "int" },
  { id: "ciencias", name: "CIÊNCIAS", attribute: "int" },
  { id: "crime", name: "CRIME", attribute: "agi" },
  { id: "diplomacia", name: "DIPLOMACIA", attribute: "pre" },
  { id: "enganacao", name: "ENGANAÇÃO", attribute: "pre" },
  { id: "fortitude", name: "FORTITUDE", attribute: "vig" },
  { id: "furtividade", name: "FURTIVIDADE", attribute: "agi" },
  { id: "iniciativa", name: "INICIATIVA", attribute: "agi" },
  { id: "intimidacao", name: "INTIMIDAÇÃO", attribute: "pre" },
  { id: "intuicao", name: "INTUIÇÃO", attribute: "pre" },
  { id: "investigacao", name: "INVESTIGAÇÃO", attribute: "int" },
  { id: "luta", name: "LUTA", attribute: "for" },
  { id: "medicina", name: "MEDICINA", attribute: "int" },
  { id: "percepcao", name: "PERCEPÇÃO", attribute: "pre" },
  { id: "pontaria", name: "PONTARIA", attribute: "agi" },
  { id: "profissao", name: "PROFISSÃO", attribute: "int" },
  { id: "reflexos", name: "REFLEXOS", attribute: "agi" },
  { id: "religiao", name: "RELIGIÃO", attribute: "pre" },
  { id: "sobrevivencia", name: "SOBREVIVÊNCIA", attribute: "int" },
  { id: "tatica", name: "TÁTICA", attribute: "int" },
  { id: "tecnologia", name: "TECNOLOGIA", attribute: "int" },
  { id: "vontade", name: "VONTADE", attribute: "pre" },
];

export const PRESET_CONDITIONS = [
  "Ferido",
  "Sangrando",
  "Abalado",
  "Apavorado",
  "Exausto",
  "Fatigado",
  "Desprevenido",
  "Furtivo",
  "Atordoado",
  "Envenenado",
  "Inconsciente",
  "Morrendo",
  "Perturbado",
] as const;

export type SurvivorPathId = "Durao" | "Esperto" | "Esoterico" | "Livre";

export interface SurvivorAbility {
  id: string;
  name: string;
  path: string;
  stageRequired: number;
  peCost: number; // 0 = Passivo, >=1 = Ativável com gasto automático de PE
  rollBonus?: number; // Bônus opcional aplicado na próxima rolagem ao ativar
  description: string;
}

export const SURVIVOR_PATH_OPTIONS: {
  id: SurvivorPathId;
  label: string;
  summary: string;
}[] = [
  {
    id: "Durao",
    label: "Durão",
    summary: "Resistência física bruta, combate próximo e superação da dor.",
  },
  {
    id: "Esperto",
    label: "Esperto",
    summary: "Improviso tático, investigação, furtividade e perícias técnicas.",
  },
  {
    id: "Esoterico",
    label: "Esotérico",
    summary: "Pressentimentos aguçados, força de vontade e leitura do oculto.",
  },
  {
    id: "Livre",
    label: "Personalizada",
    summary: "Trilha livre adaptada aos Distritos e talentos exclusivos.",
  },
];

export const SURVIVOR_PRESET_ABILITIES: Omit<SurvivorAbility, "id">[] = [
  {
    name: "Empenho",
    path: "Base Sobrevivente",
    stageRequired: 1,
    peCost: 1,
    rollBonus: 2,
    description:
      "Gaste 1 PE antes de realizar um teste de perícia para receber +2 nesse teste.",
  },
  {
    name: "Pancada Desesperada",
    path: "Durão",
    stageRequired: 2,
    peCost: 1,
    rollBonus: 2,
    description:
      "Canaliza adrenalina num golpe ou manobra física, recebendo +2 no próximo teste de Luta ou Atletismo.",
  },
  {
    name: "Calejado",
    path: "Durão",
    stageRequired: 2,
    peCost: 0,
    description:
      "Passivo: Acostumado ao desgaste extremo dos Distritos; recebe +2 de resistência contra fadiga e pequenos ferimentos.",
  },
  {
    name: "Duro de Matar",
    path: "Durão",
    stageRequired: 4,
    peCost: 2,
    description:
      "Reação (2 PE): Quando sofrer dano que o reduziria a 0 PV, permanece de pé com 1 PV pela pura teimosia.",
  },
  {
    name: "Virar-se nos Trinta",
    path: "Esperto",
    stageRequired: 2,
    peCost: 1,
    rollBonus: 3,
    description:
      "Improvisa recursos sob pressão: gaste 1 PE para receber +3 no próximo teste de perícia técnica, furtiva ou de investigação.",
  },
  {
    name: "Sempre Alerta",
    path: "Esperto",
    stageRequired: 4,
    peCost: 2,
    rollBonus: 5,
    description:
      "Antecipa emboscadas: gaste 2 PE para receber +5 no próximo teste de Iniciativa, Percepção ou Reflexos.",
  },
  {
    name: "Pressentimento",
    path: "Esotérico",
    stageRequired: 2,
    peCost: 1,
    rollBonus: 3,
    description:
      "Sente perigos iminentes ou mentiras: gaste 1 PE para receber +3 em Intuição, Vontade ou Percepção.",
  },
  {
    name: "Mente Blindada",
    path: "Esotérico",
    stageRequired: 4,
    peCost: 2,
    rollBonus: 5,
    description:
      "Ergue barreiras mentais contra o terror: gaste 2 PE para receber +5 em Vontade ou reduzir perda de Sanidade em 2.",
  },
  {
    name: "Cicatrizado",
    path: "Base Sobrevivente (5º Estágio)",
    stageRequired: 5,
    peCost: 1,
    description:
      "Marcado pelo horror mas ainda de pé (Tabela 1.2): você aprendeu a suportar traumas extremos; gaste 1 PE para reduzir dano físico ou mental sofrido.",
  },
];

export interface CharacterSkillState {
  marked: boolean;
  training: TrainingLevel;
  otherBonus: number;
  /** True when this skill training is automatically granted by the chosen Origin */
  fromOrigin?: boolean;
}

export interface AttributesState {
  agi: number;
  for: number;
  int: number;
  pre: number;
  vig: number;
}

export interface CharacterWeapon {
  id: string;
  name: string;
  skillId: string; // e.g., "luta" or "pontaria"
  attackBonus: number;
  damageDice: string; // e.g., "1d8", "2d6"
  damageAttr: AttributeKey | "none";
  damageBonus: number;
  critThreat: number; // 18, 19, 20
  critMultiplier: number; // 2, 3, 4
  damageType: string; // Corte, Perfuração, Impacto, Balístico, Eletricidade
  range: string; // Corpo a corpo, Curto, Médio, Longo
  ammo?: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  spaces: number; // spaces per unit (0, 0.5, 1, 2, 3...)
  category: "0" | "I" | "II" | "III";
  notes?: string;
}

export interface CharacterSheet {
  id: string;
  playerId: string;
  characterName: string;
  playerName: string;
  concept?: string;
  origin: string;
  district: string;
  districtDetail: string;
  /** Sobrevivente Stage (1 to 5+) */
  stage: number;
  survivorPath: string;
  abilities?: SurvivorAbility[];
  weapons?: CharacterWeapon[];
  inventoryItems?: InventoryItem[];
  carryBonus?: number;
  sponsorFavor?: number; // 0 to 100 Capitol Favor / Popularity
  extraSkillSlots?: number; // Optional GM bonus skill slots
  extraAttrPoints?: number; // Optional GM bonus attribute points
  portraitUrl: string;
  appearance: string;
  statusLabel: string;
  conditions: string[];
  visibleOnTable: boolean;

  attributes: AttributesState;

  /** Current resources & optional extra modifiers on top of Sobrevivente auto-calc */
  currentPv: number;
  pvBonus: number;
  currentPe: number;
  peBonus: number;
  currentSan: number;
  sanBonus: number;

  /** Defense = 10 + AGI + defenseEquip + defenseOthers */
  defenseEquip: number;
  defenseOthers: number;

  skills: Record<string, CharacterSkillState>;
  inventoryNotes: string;
  personalNotes: string;
  updatedAt: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  username: string;
  accessCode: string; // PIN / password managed by GM
  characterId: string;
  accentColor: string;
  createdAt: string;
}

export type BondRelationType =
  | "aliado"
  | "familia"
  | "rival"
  | "mentor"
  | "divida"
  | "suspeita"
  | "inimigo"
  | "afeto";

export interface CampaignBond {
  id: string;
  sourceId: string; // characterId or npcId
  sourceType: "character" | "npc";
  sourceName: string;
  targetId: string; // characterId or npcId
  targetType: "character" | "npc";
  targetName: string;
  relationType: BondRelationType;
  intensity: number; // 1 to 5
  description: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface CampaignNpc {
  id: string;
  name: string;
  title: string;
  factionOrDistrict: string;
  status: "Ativo" | "Aliado" | "Hostil" | "Desaparecido" | "Morto" | "Vigiado";
  portraitUrl: string;
  appearance: string;
  publicSummary: string;
  gmSecrets: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface CampaignLocation {
  id: string;
  name: string;
  category: "Capital" | "Distrito" | "Arena" | "Setor" | "Refúgio" | "Outro";
  dangerLevel: "Seguro" | "Vigiado" | "Restrito" | "Hostil" | "Letal";
  controllingFaction: string;
  description: string;
  sceneImageUrl?: string;
  preferredTheme?: "none" | "dark" | "light";
  gmNotes: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface CampaignNote {
  id: string;
  title: string;
  category: "Sessão" | "Trama" | "Pista" | "Regras" | "Mundo";
  content: string;
  pinned: boolean;
  isPublic: boolean;
  updatedAt: string;
}

export interface InitiativeCombatant {
  id: string;
  name: string;
  kind: "character" | "villain";
  characterId?: string;
  npcId?: string;
  portraitUrl?: string;
  initiative: number;
  currentHp?: number;
  maxHp?: number;
  showHpToPlayers?: boolean;
  healthHint?: string; // Sanitized narrative state for players when showHpToPlayers is false
}

export interface InitiativeState {
  isActive: boolean;
  round: number;
  currentTurnIndex: number;
  combatants: InitiativeCombatant[];
}

export interface ActiveSceneState {
  title: string;
  subtitle: string;
  imageUrl: string;
  /** "dark" or "light" syncs all connected clients' theme automatically; "none" lets each user toggle freely */
  themeSync: "none" | "dark" | "light";
  /** Backdrop dim opacity percentage (35 to 92) so cards stay legible */
  overlayDim: number;
  locationId?: string;
}

export type DiceRollMode = "attribute_pool" | "sum";

export interface DiceRollEntry {
  id: string;
  rollerName: string;
  characterId?: string;
  characterName?: string;
  portraitUrl?: string;
  isGm: boolean;
  isVillain?: boolean;
  isSecret: boolean;
  label: string;
  mode: DiceRollMode;
  diceSides: number;
  diceCount: number;
  diceSet?: string[];
  notation?: string;
  keepRule?: "highest" | "lowest" | "sum";
  rolls: number[];
  selectedRoll: number;
  modifier: number;
  modifierBreakdown: string;
  total: number;
  isCritical: boolean;
  isFumble: boolean;
  createdAt: string;
}

export interface ThreatAttack {
  id: string;
  name: string;
  diceCount: number; // d20 pool
  attackBonus: number;
  damageNotation: string; // e.g., "2d6+4"
  damageType: string;
}

export interface ThreatTemplate {
  id: string;
  name: string;
  category: "Pacificador" | "Bestante" | "Autômato" | "Tributo Rival" | "Chefe";
  vd: number;
  maxHp: number;
  defense: number;
  initiativeBonus: number;
  portraitUrl?: string;
  attacks: ThreatAttack[];
  abilitiesNotes: string;
}

export const PRESET_THREATS: ThreatTemplate[] = [
  {
    id: "threat-pacificador",
    name: "Pacificador de Elite",
    category: "Pacificador",
    vd: 20,
    maxHp: 28,
    defense: 17,
    initiativeBonus: 5,
    attacks: [
      {
        id: "atk-fuzil",
        name: "Rifle de Pulso Tático",
        diceCount: 2,
        attackBonus: 7,
        damageNotation: "2d8+3",
        damageType: "Balístico",
      },
      {
        id: "atk-cassetete",
        name: "Bastão Eletrificado",
        diceCount: 2,
        attackBonus: 6,
        damageNotation: "1d8+4",
        damageType: "Impacto/Eletricidade",
      },
    ],
    abilitiesNotes:
      "Armadura Branca Reforçada (RD 2 contra corte e impacto). Atua em dupla com cobertura tática.",
  },
  {
    id: "threat-bestante",
    name: "Bestante Lupino da Arena",
    category: "Bestante",
    vd: 40,
    maxHp: 45,
    defense: 18,
    initiativeBonus: 8,
    attacks: [
      {
        id: "atk-mordida",
        name: "Mandíbula Dilacerante",
        diceCount: 3,
        attackBonus: 8,
        damageNotation: "2d10+5",
        damageType: "Perfuração/Sangramento",
      },
    ],
    abilitiesNotes:
      "Faro Genetizado (não fica desprevenido no escuro). Bote Feroz: se acertar por 5+, derruba o alvo.",
  },
  {
    id: "threat-drone",
    name: "Drone Sentinela da Capital",
    category: "Autômato",
    vd: 15,
    maxHp: 18,
    defense: 16,
    initiativeBonus: 6,
    attacks: [
      {
        id: "atk-laser",
        name: "Disparo Atordoante",
        diceCount: 2,
        attackBonus: 6,
        damageNotation: "2d6+2",
        damageType: "Energia",
      },
    ],
    abilitiesNotes:
      "Voo Silencioso. Vulnerável a ataques de Eletricidade ou hackeamento (Tecnologia DT 20).",
  },
];

export interface ExtendedChallengeState {
  isActive: boolean;
  title: string;
  description: string;
  suggestedSkills: string;
  dt: number;
  successes: number;
  requiredSuccesses: number;
  failures: number;
  maxFailures: number;
}

export interface SponsorDropEvent {
  id: string;
  characterId: string;
  characterName: string;
  sponsorName: string;
  itemName: string;
  message: string;
  healPv: number;
  restorePe: number;
  restoreSan: number;
  isSecret: boolean;
  createdAt: string;
}

export interface ArenaAnnouncement {
  id: string;
  style: "cannon" | "siren" | "weather" | "decree";
  title: string;
  message: string;
  createdAt: string;
}

export interface ActiveHandout {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderRole: "gm" | "player";
  senderPlayerId?: string;
  senderName: string;
  portraitUrl?: string;
  /** "all" = public table chat; "gm" = whisper to GM; playerId = whisper to specific player */
  recipientId: string;
  recipientName: string;
  content: string;
  createdAt: string;
}

export interface SessionLogEntry {
  id: string;
  category: "combate" | "vital" | "patrocinio" | "evento" | "sistema";
  text: string;
  createdAt: string;
}

export interface CampaignState {
  campaignName: string;
  campaignSubtitle: string;
  currentSessionLabel: string;
  allowPlayerSelfRegister?: boolean;
  activeScene?: ActiveSceneState;
  initiative?: InitiativeState;
  extendedChallenge?: ExtendedChallengeState;
  activeHandout?: ActiveHandout | null;
  latestArenaEvent?: ArenaAnnouncement | null;
  latestSponsorDrop?: SponsorDropEvent | null;
  threats?: ThreatTemplate[];
  chatMessages?: ChatMessage[];
  sessionLogs?: SessionLogEntry[];
  players: PlayerProfile[];
  characters: CharacterSheet[];
  bonds: CampaignBond[];
  npcs: CampaignNpc[];
  locations: CampaignLocation[];
  notes: CampaignNote[];
  diceHistory: DiceRollEntry[];
}

export interface AuthSession {
  token: string;
  role: "gm" | "player";
  playerId?: string;
  characterId?: string;
  displayName: string;
}

export function calculateSurvivorStats(
  attributes: AttributesState,
  stage: number,
  bonuses?: {
    origin?: string;
    pvBonus?: number;
    peBonus?: number;
    sanBonus?: number;
    defenseEquip?: number;
    defenseOthers?: number;
  }
) {
  const clampedStage = Math.max(1, Math.floor(stage || 1));
  const extraStages = clampedStage - 1;
  const originDef = findOriginDefinition(bonuses?.origin);
  const fx = originDef?.passiveEffects;

  const originPv = (fx?.pvPerStage ?? 0) * clampedStage;
  const originPe =
    (fx?.flatPeBonus ?? 0) +
    (fx?.oddStagePeBonus ? Math.floor((clampedStage - 1) / 2) : 0);
  const originSan = (fx?.sanPerStage ?? 0) * clampedStage;
  const originDefense = fx?.defenseBonus ?? 0;

  const basePv = 8 + attributes.vig + extraStages * 2 + originPv;
  const basePe = 2 + attributes.pre + extraStages * 1 + originPe;
  const rawBaseSan = 8 + extraStages * 2 + originSan;
  const baseSan = fx?.halfInitialSan
    ? Math.max(1, Math.floor(rawBaseSan / 2))
    : rawBaseSan;

  const maxPv = Math.max(1, basePv + (bonuses?.pvBonus ?? 0));
  const maxPe = Math.max(1, basePe + (bonuses?.peBonus ?? 0));
  const maxSan = Math.max(1, baseSan + (bonuses?.sanBonus ?? 0));

  const equip = bonuses?.defenseEquip ?? 0;
  const others = bonuses?.defenseOthers ?? 0;
  const defense = 10 + attributes.agi + equip + others + originDefense;

  // Tabela 1.2 (Sobrevivente): Limite de PE = 1 nos Estágios 1 a 5 (+ bônus de Origem como Universitário)
  const peLimitPerTurn =
    (clampedStage <= 5 ? 1 : clampedStage - 4) + (fx?.peLimitBonus ?? 0);

  return {
    stage: clampedStage,
    basePv,
    basePe,
    baseSan,
    maxPv,
    maxPe,
    maxSan,
    defense,
    originDefense,
    peLimitPerTurn,
  };
}

/**
 * Attribute Point Distribution Rules for Sobrevivente (Image 5 + Tabela 1.2):
 * - All 5 attributes start at 1 (base sum = 5).
 * - Receive 3 points to distribute (instead of 4).
 * - May reduce at most ONE single attribute to 0 to receive +1 extra point.
 * - At Stage 3+ (Tabela 1.2: "Aumento de atributo"), gains +1 attribute point.
 */
export function calculateSurvivorAttributeBudget(
  attributes: AttributesState,
  stage = 1,
  extraAttrPoints = 0
) {
  const vals = [
    attributes.agi,
    attributes.for,
    attributes.int,
    attributes.pre,
    attributes.vig,
  ];
  const stageBonusPoints = stage >= 3 ? 1 : 0;
  const maxAttrCap = stage >= 3 ? 4 : 3;
  const allowedTotalSum = 5 + 3 + stageBonusPoints + (Number(extraAttrPoints) || 0);
  const currentSum = vals.reduce((a, b) => a + b, 0);
  const pointsRemaining = allowedTotalSum - currentSum;
  const zeroCount = vals.filter((v) => v === 0).length;
  const negativeCount = vals.filter((v) => v < 0).length;
  const overCapCount = vals.filter((v) => v > maxAttrCap).length;

  return {
    allowedTotalSum,
    currentSum,
    pointsRemaining,
    zeroCount,
    negativeCount,
    maxAttrCap,
    canReduceAnotherToZero: zeroCount === 0,
    isValid:
      negativeCount === 0 &&
      zeroCount <= 1 &&
      pointsRemaining >= 0 &&
      overCapCount === 0,
  };
}

/**
 * Skill Slot Limiter for Sobrevivente (Image 1: "PERÍCIAS TREINADAS: Escolha 1 + Intelecto perícias"):
 * - Origin trained skills are automatic and FREE (do not consume 1 + INT slots).
 * - Class chosen skills are limited to: 1 + max(0, INT) (+ origin extra free choices like Amnésico +2).
 */
export function calculateSurvivorSkillSlots(
  intAttr: number,
  originName: string,
  skillsMap: Record<string, CharacterSkillState>,
  extraSkillSlots = 0
) {
  const originDef = findOriginDefinition(originName);
  const originFixedIds = new Set(originDef?.trainedSkills ?? []);
  const baseClassSlots = 1 + Math.max(0, Number(intAttr) || 0);
  const originExtraSlots = originDef?.extraSkillChoices ?? 0;
  const totalClassSlots = Math.max(
    1,
    baseClassSlots + originExtraSlots + (Number(extraSkillSlots) || 0)
  );

  const chosenClassSkillIds: string[] = [];
  for (const s of CAPITOL_SKILLS) {
    if (originFixedIds.has(s.id)) continue;
    const st = skillsMap[s.id];
    if (st && st.training !== "none") {
      chosenClassSkillIds.push(s.id);
    }
  }

  const usedClassSlots = chosenClassSkillIds.length;
  const remainingClassSlots = totalClassSlots - usedClassSlots;

  return {
    originDef,
    originFixedIds,
    baseClassSlots,
    originExtraSlots,
    totalClassSlots,
    usedClassSlots,
    remainingClassSlots,
    chosenClassSkillIds,
    isAtLimit: remainingClassSlots <= 0,
    isOverLimit: remainingClassSlots < 0,
  };
}

/**
 * Reconciles Origin automatic trained skills, Origin power ability, Stage 5 Cicatrizado,
 * and enforces the 1 + Intelecto skill slot cap whenever Origin, Intelecto, or Skills change.
 */
export function reconcileCharacterOriginAndSkills(params: {
  prevOrigin?: string;
  nextOrigin: string;
  nextInt: number;
  nextStage: number;
  skills: Record<string, CharacterSkillState>;
  abilities?: SurvivorAbility[];
  extraSkillSlots?: number;
  enforceSkillLimit?: boolean;
}): {
  skills: Record<string, CharacterSkillState>;
  abilities: SurvivorAbility[];
} {
  const prevOriginDef = findOriginDefinition(params.prevOrigin);
  const nextOriginDef = findOriginDefinition(params.nextOrigin);
  const prevOriginSet = new Set(prevOriginDef?.trainedSkills ?? []);
  const nextOriginSet = new Set(nextOriginDef?.trainedSkills ?? []);

  const nextSkills: Record<string, CharacterSkillState> = {};
  for (const s of CAPITOL_SKILLS) {
    const cur = params.skills[s.id] || {
      marked: false,
      training: "none" as TrainingLevel,
      otherBonus: 0,
      fromOrigin: false,
    };
    nextSkills[s.id] = { ...cur };
  }

  // 1. Remove training from skills that came exclusively from the PREVIOUS origin
  for (const s of CAPITOL_SKILLS) {
    const st = nextSkills[s.id];
    if (
      (st.fromOrigin || prevOriginSet.has(s.id)) &&
      !nextOriginSet.has(s.id) &&
      st.fromOrigin
    ) {
      nextSkills[s.id] = {
        ...st,
        marked: false,
        training: "none",
        fromOrigin: false,
      };
    }
  }

  // 2. Automatically mark & train all skills granted by the NEW origin
  for (const originSkillId of nextOriginSet) {
    const cur = nextSkills[originSkillId];
    if (cur) {
      nextSkills[originSkillId] = {
        ...cur,
        marked: true,
        training: cur.training === "none" ? "T" : cur.training,
        fromOrigin: true,
      };
    }
  }

  // Ensure non-origin skills don't carry stale fromOrigin flag
  for (const s of CAPITOL_SKILLS) {
    if (!nextOriginSet.has(s.id) && nextSkills[s.id].fromOrigin) {
      nextSkills[s.id].fromOrigin = false;
    }
  }

  // 3. Enforce 1 + Intelecto limit on non-origin trained skills if requested
  if (params.enforceSkillLimit) {
    const slotInfo = calculateSurvivorSkillSlots(
      params.nextInt,
      params.nextOrigin,
      nextSkills,
      params.extraSkillSlots ?? 0
    );
    if (slotInfo.usedClassSlots > slotInfo.totalClassSlots) {
      const excessCount = slotInfo.usedClassSlots - slotInfo.totalClassSlots;
      const toRemove = slotInfo.chosenClassSkillIds
        .slice()
        .reverse()
        .slice(0, excessCount);
      for (const remId of toRemove) {
        nextSkills[remId] = {
          ...nextSkills[remId],
          marked: false,
          training: "none",
          fromOrigin: false,
        };
      }
    }
  }

  // 4. Reconcile Origin Power ability & Stage 1 Empenho / Stage 5 Cicatrizado
  let nextAbilities = (params.abilities || []).filter(
    (a) => !a.id.startsWith("ab-origin-")
  );
  if (!nextAbilities.some((a) => a.name.toLowerCase() === "empenho")) {
    nextAbilities = [
      {
        id: "ab-empenho",
        name: "Empenho",
        path: "Base Sobrevivente",
        stageRequired: 1,
        peCost: 1,
        rollBonus: 2,
        description:
          "Gaste 1 PE antes de realizar um teste de perícia para receber +2 nesse teste.",
      },
      ...nextAbilities,
    ];
  }
  if (nextOriginDef) {
    const originAb = buildOriginAbility(nextOriginDef);
    nextAbilities = [
      nextAbilities[0],
      originAb,
      ...nextAbilities.slice(1),
    ];
  }
  if (
    params.nextStage >= 5 &&
    !nextAbilities.some((a) => a.name.toLowerCase() === "cicatrizado")
  ) {
    nextAbilities.push({
      id: "ab-cicatrizado",
      name: "Cicatrizado",
      path: "Base Sobrevivente (5º Estágio)",
      stageRequired: 5,
      peCost: 1,
      description:
        "Marcado pelo horror mas ainda de pé (Tabela 1.2): gaste 1 PE para reduzir dano físico ou mental sofrido.",
    });
  }

  return {
    skills: nextSkills,
    abilities: nextAbilities,
  };
}

/**
 * Ordem Paranormal Inventory Carry Capacity:
 * - Normal Limit = FOR > 0 ? FOR * 5 : 2 (+ optional carryBonus)
 * - Max Overload = Normal Limit * 2
 */
export function calculateCarryCapacity(
  forAttr: number,
  carryBonus = 0,
  items: InventoryItem[] = []
) {
  const baseLimit = forAttr > 0 ? forAttr * 5 : 2;
  const maxSpaces = Math.max(1, baseLimit + (Number(carryBonus) || 0));
  const overloadLimit = maxSpaces * 2;
  const usedSpaces = Number(
    items
      .reduce(
        (sum, item) =>
          sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.spaces) || 0),
        0
      )
      .toFixed(1)
  );
  return {
    usedSpaces,
    maxSpaces,
    overloadLimit,
    isOverloaded: usedSpaces > maxSpaces && usedSpaces <= overloadLimit,
    isExceeded: usedSpaces > overloadLimit,
  };
}

/**
 * Multiplies the leading dice count on critical hits (e.g. "1d8" x2 => "2d8", "2d6" x3 => "6d6")
 * and appends attribute + flat damage bonus cleanly for the 3D notation engine!
 */
export function buildWeaponDamageNotation(
  weapon: CharacterWeapon,
  attributes: AttributesState,
  isCriticalHit = false
): string {
  const mult = isCriticalHit ? Math.max(2, weapon.critMultiplier || 2) : 1;
  const cleanDice = (weapon.damageDice || "1d6").trim().toLowerCase();
  const multipliedDice = cleanDice.replace(
    /^(\d*)d(\d+)/,
    (_full, countStr, sidesStr) => {
      const baseCount = Math.max(1, parseInt(countStr || "1", 10) || 1);
      return `${baseCount * mult}d${sidesStr}`;
    }
  );
  const attrMod =
    weapon.damageAttr && weapon.damageAttr !== "none"
      ? attributes[weapon.damageAttr] || 0
      : 0;
  const totalFlat = attrMod + (Number(weapon.damageBonus) || 0);
  if (totalFlat > 0) return `${multipliedDice}+${totalFlat}`;
  if (totalFlat < 0) return `${multipliedDice}-${Math.abs(totalFlat)}`;
  return multipliedDice;
}

export function getTrainingBonus(training: TrainingLevel): number {
  switch (training) {
    case "T":
      return 5;
    case "V":
      return 10;
    case "E":
      return 15;
    default:
      return 0;
  }
}

export function getSkillTotalBonus(skill?: CharacterSkillState): number {
  if (!skill) return 0;
  return getTrainingBonus(skill.training) + (Number(skill.otherBonus) || 0);
}

export function formatAttributeDicePool(
  attributeValue: number,
  bonusDice = 0
): {
  diceCount: number;
  keepRule: "highest" | "lowest";
  display: string;
} {
  const effectiveAttr = attributeValue + bonusDice;
  if (effectiveAttr >= 1) {
    return {
      diceCount: effectiveAttr,
      keepRule: "highest",
      display: `${effectiveAttr}d20`,
    };
  }
  const penaltyCount = 2 - effectiveAttr;
  return {
    diceCount: penaltyCount,
    keepRule: "lowest",
    display: `${penaltyCount}d20 (menor)`,
  };
}

export function createDefaultSkillsMap(): Record<string, CharacterSkillState> {
  const map: Record<string, CharacterSkillState> = {};
  for (const skill of CAPITOL_SKILLS) {
    map[skill.id] = {
      marked: false,
      training: "none",
      otherBonus: 0,
    };
  }
  return map;
}

export function createDefaultAbilitiesForPath(path: string): SurvivorAbility[] {
  const base: SurvivorAbility = {
    id: "ab-empenho",
    name: "Empenho",
    path: "Base Sobrevivente",
    stageRequired: 1,
    peCost: 1,
    rollBonus: 2,
    description:
      "Gaste 1 PE antes de realizar um teste de perícia para receber +2 nesse teste.",
  };

  if (path === "Durão" || path === "Durao") {
    return [
      base,
      {
        id: "ab-pancada",
        name: "Pancada Desesperada",
        path: "Durão",
        stageRequired: 2,
        peCost: 1,
        rollBonus: 2,
        description:
          "Canaliza adrenalina num golpe físico, recebendo +2 no próximo teste de Luta ou Atletismo.",
      },
    ];
  }
  if (path === "Esperto") {
    return [
      base,
      {
        id: "ab-virarse",
        name: "Virar-se nos Trinta",
        path: "Esperto",
        stageRequired: 2,
        peCost: 1,
        rollBonus: 3,
        description:
          "Improvisa recursos sob pressão: gaste 1 PE para receber +3 no próximo teste técnico, furtivo ou de investigação.",
      },
    ];
  }
  if (path === "Esotérico" || path === "Esoterico") {
    return [
      base,
      {
        id: "ab-pressentimento",
        name: "Pressentimento",
        path: "Esotérico",
        stageRequired: 2,
        peCost: 1,
        rollBonus: 3,
        description:
          "Sente perigos iminentes: gaste 1 PE para receber +3 em Intuição, Vontade ou Percepção.",
      },
    ];
  }

  return [base];
}
