import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  type AuthSession,
  type CampaignState,
  type CharacterSheet,
  PRESET_THREATS,
  calculateSurvivorStats,
  createDefaultAbilitiesForPath,
  createDefaultSkillsMap,
} from "../shared/rpg.ts";
import { SCENE_BACKDROP_PRESETS } from "../shared/scenePresets.ts";

export interface PersistedSession extends AuthSession {
  createdAt: number;
}

export interface StoredDatabase {
  gmPasswordHash: string;
  gmDisplayName: string;
  sessions?: Record<string, PersistedSession>;
  state: CampaignState;
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "campaign-db.json");

export function hashSecret(secret: string): string {
  return crypto
    .createHash("sha256")
    .update(`capitol-rpg::${secret.trim()}`)
    .digest("hex");
}

function makeAvatarSvgDataUri(
  initials: string,
  bgPrimary: string,
  accent: string,
  subtitle: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" fill="none">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgPrimary}"/>
        <stop offset="100%" stop-color="#090A0F"/>
      </linearGradient>
    </defs>
    <rect width="320" height="400" fill="url(#g)"/>
    <rect x="14" y="14" width="292" height="372" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.5"/>
    <circle cx="160" cy="148" r="62" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" fill="#0D0F16"/>
    <circle cx="160" cy="134" r="24" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="1.5"/>
    <path d="M116 192 C122 164, 198 164, 204 192" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.5"/>
    <text x="160" y="268" text-anchor="middle" fill="#F5F2EB" font-family="Cinzel, Georgia, serif" font-size="38" font-weight="700" letter-spacing="4">${initials}</text>
    <line x1="84" y1="288" x2="236" y2="288" stroke="${accent}" stroke-opacity="0.5" stroke-width="1"/>
    <text x="160" y="314" text-anchor="middle" fill="${accent}" font-family="sans-serif" font-size="13" font-weight="600" letter-spacing="3">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildSeedCharacter(
  params: Omit<
    CharacterSheet,
    | "currentPv"
    | "currentPe"
    | "currentSan"
    | "pvBonus"
    | "peBonus"
    | "sanBonus"
    | "updatedAt"
  >
): CharacterSheet {
  const stats = calculateSurvivorStats(params.attributes, params.stage, {
    origin: params.origin,
    defenseEquip: params.defenseEquip,
    defenseOthers: params.defenseOthers,
  });
  return {
    ...params,
    abilities:
      params.abilities ?? createDefaultAbilitiesForPath(params.survivorPath),
    pvBonus: 0,
    peBonus: 0,
    sanBonus: 0,
    currentPv: stats.maxPv,
    currentPe: stats.maxPe,
    currentSan: stats.maxSan,
    updatedAt: new Date().toISOString(),
  };
}

function createInitialDatabase(): StoredDatabase {
  const skillsKaelen = createDefaultSkillsMap();
  skillsKaelen.atletismo = { marked: true, training: "T", otherBonus: 0 };
  skillsKaelen.fortitude = { marked: true, training: "T", otherBonus: 0 };
  skillsKaelen.luta = { marked: true, training: "T", otherBonus: 0 };
  skillsKaelen.sobrevivencia = { marked: true, training: "T", otherBonus: 0 };
  skillsKaelen.intimidacao = { marked: false, training: "none", otherBonus: 2 };

  const skillsLyra = createDefaultSkillsMap();
  skillsLyra.furtividade = { marked: true, training: "T", otherBonus: 2 };
  skillsLyra.pontaria = { marked: true, training: "T", otherBonus: 0 };
  skillsLyra.percepcao = { marked: true, training: "T", otherBonus: 0 };
  skillsLyra.reflexos = { marked: true, training: "T", otherBonus: 0 };
  skillsLyra.acrobacia = { marked: true, training: "T", otherBonus: 0 };

  const skillsCassian = createDefaultSkillsMap();
  skillsCassian.tecnologia = { marked: true, training: "V", otherBonus: 0 };
  skillsCassian.investigacao = { marked: true, training: "T", otherBonus: 0 };
  skillsCassian.ciencias = { marked: true, training: "T", otherBonus: 0 };
  skillsCassian.tatica = { marked: true, training: "T", otherBonus: 0 };
  skillsCassian.enganacao = { marked: true, training: "T", otherBonus: 0 };
  skillsCassian.medicina = { marked: true, training: "T", otherBonus: 0 };

  const char1 = buildSeedCharacter({
    id: "char-kaelen",
    playerId: "player-lucas",
    characterName: "Kaelen Vance",
    playerName: "Lucas",
    origin: "Operário de Minas",
    district: "Distrito 12",
    districtDetail: "Setor Carbonífero • A Costura",
    stage: 2,
    survivorPath: "Durão",
    portraitUrl: makeAvatarSvgDataUri("KV", "#241917", "#C9A24D", "DISTRITO 12"),
    appearance:
      "19 anos, 1,83m. Ombros largos marcados pelo trabalho nas galerias profundas, cicatriz de queimadura no antebraço esquerdo e olhar atento sob cabelos escuros.",
    statusLabel: "Em Alerta",
    conditions: ["Ferido"],
    visibleOnTable: true,
    attributes: { agi: 2, for: 2, int: 1, pre: 1, vig: 2 },
    defenseEquip: 2,
    defenseOthers: 0,
    skills: skillsKaelen,
    inventoryNotes:
      "• Jaqueta reforçada de couro das minas (+2 Defesa Equip)\n• Picareta curta balanceada (1d8+FOR corte/perfuração)\n• Lanterna tática de dínamo\n• Cantil metálico + 2 rações secas\n• Medalhão de ferro da família Vance",
    personalNotes:
      "Prometeu proteger os mais novos do Distrito 12 custe o que custar. Desconfia dos Pacificadores do Setor Norte.",
  });
  char1.currentPv = 9; // Slightly wounded to showcase bar visuals

  const char2 = buildSeedCharacter({
    id: "char-lyra",
    playerId: "player-marina",
    characterName: "Lyra Thorne",
    playerName: "Marina",
    origin: "Caçadora Silenciosa",
    district: "Distrito 7",
    districtDetail: "Reserva Florestal • Serraria Alta",
    stage: 2,
    survivorPath: "Esperto",
    portraitUrl: makeAvatarSvgDataUri("LT", "#14221D", "#C9A24D", "DISTRITO 7"),
    appearance:
      "18 anos, 1,68m. Ágil e silenciosa, trança lateral castanho-avermelhada, capa impermeável verde-musgo e dedos calejados pelo arco.",
    statusLabel: "Furtiva",
    conditions: ["Furtivo"],
    visibleOnTable: true,
    attributes: { agi: 3, for: 1, int: 2, pre: 1, vig: 1 },
    defenseEquip: 1,
    defenseOthers: 1,
    skills: skillsLyra,
    inventoryNotes:
      "• Arco composto artesanal + aljava com 14 flechas\n• Faca de caça afiada (1d6+AGI)\n• Corda fina de cânhamo (15m)\n• Kit de ervas medicinais (3 usos)\n• Broche entalhado em pinho negro",
    personalNotes:
      "Conhece trilhas fora das cercas eletrificadas. Reconheceu o símbolo de Corvus nos suprimentos confiscados.",
  });

  const char3 = buildSeedCharacter({
    id: "char-cassian",
    playerId: "player-rafael",
    characterName: "Cassian Vale",
    playerName: "Rafael",
    origin: "Engenheiro de Frequências",
    district: "Distrito 3",
    districtDetail: "Complexo Industrial • Zona Leste",
    stage: 2,
    survivorPath: "Esperto",
    portraitUrl: makeAvatarSvgDataUri("CV", "#141A29", "#C9A24D", "DISTRITO 3"),
    appearance:
      "21 anos, 1,76m. Óculos de armação metálica fina, luvas isolantes desgastadas e um comunicador modificado preso ao cinto.",
    statusLabel: "Estável",
    conditions: [],
    visibleOnTable: true,
    attributes: { agi: 2, for: 0, int: 3, pre: 2, vig: 1 },
    defenseEquip: 1,
    defenseOthers: 0,
    skills: skillsCassian,
    inventoryNotes:
      "• Kit de invasão eletrônica e decodificador de rádio\n• Bastão de choque improvisado (1d6 eletricidade)\n• Kit médico compacto\n• Caderno criptografado com frequências da Capital",
    personalNotes:
      "Interceptou uma transmissão codificada da Capital mencionando o 'Protocolo Eclipse'.",
  });

  const now = new Date().toISOString();

  return {
    gmPasswordHash: hashSecret("capitol"),
    gmDisplayName: "Mestre da Capital",
    state: {
      campaignName: "ARQUIVOS DA CAPITAL",
      campaignSubtitle: "Protocolo Sobrevivente • Dossiê de Agentes & Tributos",
      currentSessionLabel: "Sessão 01 — Ecos nos Distritos",
      activeScene: {
        title: SCENE_BACKDROP_PRESETS[1].title,
        subtitle: SCENE_BACKDROP_PRESETS[1].subtitle,
        imageUrl: SCENE_BACKDROP_PRESETS[1].imageUrl,
        themeSync: "dark",
        overlayDim: 68,
        locationId: "loc-distrito-12",
      },
      initiative: {
        isActive: false,
        round: 1,
        currentTurnIndex: 0,
        combatants: [],
      },
      players: [
        {
          id: "player-lucas",
          name: "Lucas",
          username: "lucas",
          accessCode: "1201",
          characterId: "char-kaelen",
          accentColor: "#DC2626",
          createdAt: now,
        },
        {
          id: "player-marina",
          name: "Marina",
          username: "marina",
          accessCode: "0702",
          characterId: "char-lyra",
          accentColor: "#10B981",
          createdAt: now,
        },
        {
          id: "player-rafael",
          name: "Rafael",
          username: "rafael",
          accessCode: "0303",
          characterId: "char-cassian",
          accentColor: "#3B82F6",
          createdAt: now,
        },
      ],
      characters: [char1, char2, char3],
      npcs: [
        {
          id: "npc-corvus",
          name: "Seneca Corvus",
          title: "Supervisor & Estrategista da Capital",
          factionOrDistrict: "Capital",
          status: "Vigiado",
          portraitUrl: makeAvatarSvgDataUri("SC", "#281C0B", "#EAB308", "CAPITAL"),
          appearance:
            "Túnica preta estruturada com fios de ouro imperial, anel com o brasão da águia da Capital e voz impecavelmente calma.",
          publicSummary:
            "Representante direto da Capital enviado para auditar os distritos externos e selecionar sobreviventes aptos.",
          gmSecrets:
            "Está secretamente recrutando células de sobreviventes para encobrir uma falha crítica no setor subterrâneo da Arena Experimental.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "npc-maren",
          name: "Maren Holloway",
          title: "Mentora Veterana",
          factionOrDistrict: "Distrito 12",
          status: "Aliado",
          portraitUrl: makeAvatarSvgDataUri("MH", "#1E242B", "#94A3B8", "MENTORA"),
          appearance:
            "Cabelos grisalhos presos, sobretudo pesado cinza-chumbo e olhar cansado de quem já sobreviveu ao impossível.",
          publicSummary:
            "Ex-sobrevivente que orienta jovens convocados sobre como manter a mente inteira sob pressão.",
          gmSecrets:
            "Mantém um esconderijo sob a antiga estação ferroviária com mapas originais da rede elétrica de Cassian.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "npc-vane",
          name: "Comandante Vane",
          title: "Chefe dos Pacificadores",
          factionOrDistrict: "Guarnição Regional",
          status: "Hostil",
          portraitUrl: makeAvatarSvgDataUri("CV", "#2A1014", "#EF4444", "PACIFICADOR"),
          appearance:
            "Armadura tática branca e carmesim impecável, viseira espelhada e cicatriz no queixo.",
          publicSummary:
            "Responsável pelo toque de recolher e pelas patrulhas armadas entre os setores.",
          gmSecrets:
            "Possui ordens diretas para confiscar qualquer transmissor do Distrito 3. Suspeita de Cassian Vale.",
          isPublic: false,
          updatedAt: now,
        },
      ],
      bonds: [
        {
          id: "bond-1",
          sourceId: "char-kaelen",
          sourceType: "character",
          sourceName: "Kaelen Vance",
          targetId: "char-lyra",
          targetType: "character",
          targetName: "Lyra Thorne",
          relationType: "aliado",
          intensity: 4,
          description:
            "Pacto de sobrevivência firmado após escaparem juntos de uma emboscada na fronteira florestal.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "bond-2",
          sourceId: "char-cassian",
          sourceType: "character",
          sourceName: "Cassian Vale",
          targetId: "char-kaelen",
          targetType: "character",
          targetName: "Kaelen Vance",
          relationType: "divida",
          intensity: 3,
          description:
            "Kaelen tirou Cassian dos escombros durante um blecaute; Cassian jurou decodificar o arquivo da família Vance.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "bond-3",
          sourceId: "char-kaelen",
          sourceType: "character",
          sourceName: "Kaelen Vance",
          targetId: "npc-maren",
          targetType: "npc",
          targetName: "Maren Holloway",
          relationType: "mentor",
          intensity: 5,
          description:
            "Maren treinou Kaelen para resistir ao pânico e controlar o esforço físico em situações extremas.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "bond-4",
          sourceId: "char-cassian",
          sourceType: "character",
          sourceName: "Cassian Vale",
          targetId: "npc-corvus",
          targetType: "npc",
          targetName: "Seneca Corvus",
          relationType: "suspeita",
          intensity: 4,
          description:
            "Cassian descobriu a assinatura digital de Corvus nas transmissões interceptadas.",
          isPublic: false,
          updatedAt: now,
        },
      ],
      locations: [
        {
          id: "loc-capitol-hub",
          name: "Centro de Comando & Triagem da Capital",
          category: "Capital",
          dangerLevel: "Vigiado",
          controllingFaction: "Conselho da Capital",
          description:
            "Salões monumentais de mármore escuro e ouro escovado, monitorados por câmeras biométricas e guardas cerimoniais.",
          gmNotes:
            "No 4º subsolo ficam os arquivos confidenciais dos experimentos anteriores. Teste de Tecnologia DT 20 para acessar.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "loc-distrito-12",
          name: "Distrito 12 — A Costura & Galerias Antigas",
          category: "Distrito",
          dangerLevel: "Restrito",
          controllingFaction: "Guarnição de Pacificadores",
          description:
            "Casas de madeira escura cobertas por fuligem fina, cercadas pela cerca alta que separa o distrito das matas selvagens.",
          gmNotes:
            "A Galeria 7 leva direto ao abrigo de Maren Holloway sem passar pelos postos de controle.",
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "loc-setor-04",
          name: "Subestação Subterrânea 04",
          category: "Arena",
          dangerLevel: "Letal",
          controllingFaction: "Desconhecido / Isolado",
          description:
            "Complexo abandonado de túneis inundados e geradores instáveis sob a zona neutra.",
          gmNotes:
            "Local do clímax da Sessão 01. Quedas de energia a cada 3 rodadas exigem testes de Percepção ou Sobrevivência DT 15.",
          isPublic: false,
          updatedAt: now,
        },
      ],
      notes: [
        {
          id: "note-regras",
          title: "Resumo Rápido — Classe Sobrevivente",
          category: "Regras",
          content:
            "• PV Máximo: 8 + Vigor (+2 a cada novo Estágio)\n• PE Máximo: 2 + Presença (+1 a cada novo Estágio)\n• Sanidade Máxima: 8 (+2 a cada novo Estágio)\n• Defesa: 10 + Agilidade + Equipamento + Outros\n• Testes de Perícia: Rola [Atributo]d20 e escolhe o MAIOR resultado (se Atributo = 0, rola 2d20 e escolhe o MENOR), somando Bônus de Treino (T +5, V +10, E +15) + Outros.",
          pinned: true,
          isPublic: true,
          updatedAt: now,
        },
        {
          id: "note-sessao-1",
          title: "Roteiro do Mestre — Sessão 01: O Apagão",
          category: "Sessão",
          content:
            "1. Abrir cena no comboio ferroviário rumo ao posto de triagem.\n2. Blecaute súbito trava as portas blindadas — pedir Iniciativa ou Tecnologia (DT 15).\n3. Apresentar Maren Holloway entregando a chave codificada antes da chegada do Comandante Vane.",
          pinned: true,
          isPublic: false,
          updatedAt: now,
        },
      ],
      diceHistory: [
        {
          id: "roll-seed-1",
          rollerName: "Marina",
          characterId: "char-lyra",
          characterName: "Lyra Thorne",
          portraitUrl: char2.portraitUrl,
          isGm: false,
          isSecret: false,
          label: "FURTIVIDADE (AGI)",
          mode: "attribute_pool",
          diceSides: 20,
          diceCount: 3,
          keepRule: "highest",
          rolls: [11, 19, 6],
          selectedRoll: 19,
          modifier: 7,
          modifierBreakdown: "+5 (Treino T) +2 (Outros)",
          total: 26,
          isCritical: false,
          isFumble: false,
          createdAt: now,
        },
      ],
    },
  };
}

let cachedDb: StoredDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function migrateDatabaseIfNeeded(db: StoredDatabase): boolean {
  let mutated = false;
  if (!db.state.activeScene) {
    db.state.activeScene = {
      title: SCENE_BACKDROP_PRESETS[1].title,
      subtitle: SCENE_BACKDROP_PRESETS[1].subtitle,
      imageUrl: SCENE_BACKDROP_PRESETS[1].imageUrl,
      themeSync: "none",
      overlayDim: 68,
    };
    mutated = true;
  }
  if (!db.state.initiative) {
    db.state.initiative = {
      isActive: false,
      round: 1,
      currentTurnIndex: 0,
      combatants: [],
    };
    mutated = true;
  }
  if (!Array.isArray(db.state.threats)) {
    db.state.threats = [...PRESET_THREATS];
    mutated = true;
  }
  if (!db.state.extendedChallenge) {
    db.state.extendedChallenge = {
      isActive: false,
      title: "Fuga pelos Túneis do Setor 04",
      description: "Escapem da patrulha antes que as comportas se fechem.",
      suggestedSkills: "Atletismo, Furtividade ou Tecnologia",
      dt: 15,
      successes: 0,
      requiredSuccesses: 5,
      failures: 0,
      maxFailures: 3,
    };
    mutated = true;
  }
  if (!Array.isArray(db.state.chatMessages)) {
    db.state.chatMessages = [];
    mutated = true;
  }
  if (!Array.isArray(db.state.sessionLogs)) {
    db.state.sessionLogs = [
      {
        id: "log-boot",
        category: "sistema",
        text: "Arquivos da Capital inicializados e prontos para a sessão.",
        createdAt: new Date().toISOString(),
      },
    ];
    mutated = true;
  }
  for (const char of db.state.characters) {
    if (!Array.isArray(char.abilities)) {
      char.abilities = createDefaultAbilitiesForPath(
        char.survivorPath || "Sobrevivente"
      );
      mutated = true;
    }
    if (char.sponsorFavor === undefined) {
      char.sponsorFavor = 35;
      mutated = true;
    }
    if (char.carryBonus === undefined) {
      char.carryBonus = 0;
      mutated = true;
    }
    if (!Array.isArray(char.weapons)) {
      if (char.id === "char-kaelen") {
        char.weapons = [
          {
            id: "wpn-picareta",
            name: "Picareta Curta Balanceada",
            skillId: "luta",
            attackBonus: 0,
            damageDice: "1d8",
            damageAttr: "for",
            damageBonus: 0,
            critThreat: 19,
            critMultiplier: 2,
            damageType: "Perfuração/Impacto",
            range: "Corpo a corpo",
          },
        ];
      } else if (char.id === "char-lyra") {
        char.weapons = [
          {
            id: "wpn-arco",
            name: "Arco Composto Artesanal",
            skillId: "pontaria",
            attackBonus: 1,
            damageDice: "1d8",
            damageAttr: "agi",
            damageBonus: 0,
            critThreat: 19,
            critMultiplier: 3,
            damageType: "Perfuração",
            range: "Médio",
            ammo: 14,
          },
          {
            id: "wpn-faca",
            name: "Faca de Caça Afiada",
            skillId: "luta",
            attackBonus: 0,
            damageDice: "1d6",
            damageAttr: "agi",
            damageBonus: 0,
            critThreat: 19,
            critMultiplier: 2,
            damageType: "Corte",
            range: "Corpo a corpo",
          },
        ];
      } else if (char.id === "char-cassian") {
        char.weapons = [
          {
            id: "wpn-bastao",
            name: "Bastão de Choque Improvisado",
            skillId: "luta",
            attackBonus: 0,
            damageDice: "1d6",
            damageAttr: "none",
            damageBonus: 2,
            critThreat: 20,
            critMultiplier: 2,
            damageType: "Eletricidade",
            range: "Corpo a corpo",
          },
        ];
      } else {
        char.weapons = [];
      }
      mutated = true;
    }
    if (!Array.isArray(char.inventoryItems)) {
      if (char.id === "char-kaelen") {
        char.inventoryItems = [
          { id: "it-k1", name: "Jaqueta Reforçada de Couro", quantity: 1, spaces: 2, category: "I", notes: "+2 Defesa Equip" },
          { id: "it-k2", name: "Picareta Curta Balanceada", quantity: 1, spaces: 2, category: "I" },
          { id: "it-k3", name: "Lanterna Tática de Dínamo", quantity: 1, spaces: 1, category: "0" },
          { id: "it-k4", name: "Ração Seca & Cantil", quantity: 2, spaces: 0.5, category: "0" },
        ];
      } else if (char.id === "char-lyra") {
        char.inventoryItems = [
          { id: "it-l1", name: "Arco Composto + Aljava", quantity: 1, spaces: 2, category: "I" },
          { id: "it-l2", name: "Faca de Caça", quantity: 1, spaces: 1, category: "0" },
          { id: "it-l3", name: "Kit de Ervas Medicinais", quantity: 1, spaces: 1, category: "0", notes: "3 usos" },
          { id: "it-l4", name: "Corda Fina de Cânhamo (15m)", quantity: 1, spaces: 1, category: "0" },
        ];
      } else if (char.id === "char-cassian") {
        char.inventoryItems = [
          { id: "it-c1", name: "Kit de Invasão & Rádio", quantity: 1, spaces: 1, category: "I" },
          { id: "it-c2", name: "Bastão de Choque", quantity: 1, spaces: 1, category: "I" },
          { id: "it-c3", name: "Kit Médico Compacto", quantity: 1, spaces: 1, category: "0" },
        ];
      } else {
        char.inventoryItems = [];
      }
      mutated = true;
    }
  }
  return mutated;
}

const SUPABASE_URL = (process.env.SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/i, "");
const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";
const SUPABASE_ROW_ID = process.env.SUPABASE_CAMPAIGN_ID || "main-campaign";

function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function getSupabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    ...extra,
  };
  // Legacy JWT service_role keys (eyJ...) also use Authorization: Bearer;
  // New sb_secret_... keys must only use apikey (Bearer triggers Invalid JWT).
  if (!SUPABASE_KEY.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

async function loadFromSupabase(): Promise<StoredDatabase | null> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/campaign_store?id=eq.${encodeURIComponent(SUPABASE_ROW_ID)}&select=data`,
    {
      headers: getSupabaseHeaders(),
    }
  );
  if (!res.ok) {
    throw new Error(`Supabase load failed (${res.status}): ${await res.text()}`);
  }
  const rows = (await res.json()) as Array<{ data?: StoredDatabase }>;
  return rows[0]?.data ?? null;
}

async function saveToSupabase(nextDb: StoredDatabase): Promise<void> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/campaign_store?on_conflict=id`,
    {
      method: "POST",
      headers: getSupabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        id: SUPABASE_ROW_ID,
        data: nextDb,
        updated_at: new Date().toISOString(),
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Supabase save failed (${res.status}): ${await res.text()}`);
  }
}

export async function loadDb(): Promise<StoredDatabase> {
  if (cachedDb) return cachedDb;

  if (isSupabaseConfigured()) {
    try {
      const remote = await loadFromSupabase();
      if (remote) {
        cachedDb = remote;
        if (migrateDatabaseIfNeeded(cachedDb)) {
          await saveDb(cachedDb);
        }
        console.log("[DB] Loaded campaign from Supabase.");
        return cachedDb;
      }
      cachedDb = createInitialDatabase();
      await saveDb(cachedDb);
      console.log("[DB] Initialized new campaign in Supabase.");
      return cachedDb;
    } catch (err) {
      console.error("[DB] Supabase load error, falling back to local JSON:", err);
    }
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    cachedDb = JSON.parse(raw) as StoredDatabase;
    if (migrateDatabaseIfNeeded(cachedDb)) {
      await saveDb(cachedDb);
    }
    return cachedDb;
  } catch {
    cachedDb = createInitialDatabase();
    await saveDb(cachedDb);
    return cachedDb;
  }
}

export async function saveDb(nextDb: StoredDatabase): Promise<void> {
  cachedDb = nextDb;
  writeQueue = writeQueue.then(async () => {
    if (isSupabaseConfigured()) {
      try {
        await saveToSupabase(nextDb);
        return;
      } catch (err) {
        console.error("[DB] Supabase save error, saving local backup:", err);
      }
    }
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(nextDb, null, 2), "utf-8");
    await fs.rename(tmpPath, DB_PATH);
  });
  return writeQueue;
}
