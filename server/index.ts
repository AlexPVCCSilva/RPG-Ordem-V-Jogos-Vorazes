import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import { WebSocketServer, WebSocket } from "ws";
import { loadDb, saveDb, hashSecret, type StoredDatabase } from "./db.ts";
import {
  type ActiveHandout,
  type ActiveSceneState,
  type ArenaAnnouncement,
  type AuthSession,
  type CampaignBond,
  type CampaignLocation,
  type CampaignNote,
  type CampaignNpc,
  type CampaignState,
  type CharacterSheet,
  type ChatMessage,
  type DiceRollEntry,
  type ExtendedChallengeState,
  type InitiativeCombatant,
  type InitiativeState,
  type PlayerProfile,
  type SessionLogEntry,
  type SponsorDropEvent,
  type ThreatTemplate,
  ATTRIBUTE_LABELS,
  CAPITOL_SKILLS,
  calculateSurvivorAttributeBudget,
  calculateSurvivorSkillSlots,
  calculateSurvivorStats,
  createDefaultAbilitiesForPath,
  createDefaultSkillsMap,
  findOriginDefinition,
  formatAttributeDicePool,
  getSkillTotalBonus,
  getTrainingBonus,
  reconcileCharacterOriginAndSkills,
} from "../shared/rpg.ts";

const PORT = Number(process.env.PORT || 3001);

interface SessionRecord extends AuthSession {
  createdAt: number;
}

const sessions = new Map<string, SessionRecord>();

interface ConnectedClient {
  ws: WebSocket;
  session: SessionRecord | null;
}

const clients = new Set<ConnectedClient>();

/**
 * Sanitizes campaign state according to role:
 * - GM gets full state (including player accessCodes, gmSecrets, private bonds/locations/notes, secret rolls).
 * - Player gets public entities + sanitized access codes (hidden) + no GM secrets + no secret GM rolls.
 */
function computeVillainHealthHint(cur?: number, max?: number): string | undefined {
  if (cur === undefined || max === undefined || max <= 0) return undefined;
  if (cur <= 0) return "Derrotado";
  const pct = cur / max;
  if (pct <= 0.25) return "Crítico";
  if (pct <= 0.5) return "Ferido";
  if (pct < 1) return "Arranhado";
  return "Intacto";
}

function appendSessionLog(
  db: StoredDatabase,
  category: SessionLogEntry["category"],
  text: string
) {
  const entry: SessionLogEntry = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    category,
    text,
    createdAt: new Date().toISOString(),
  };
  db.state.sessionLogs = [entry, ...(db.state.sessionLogs || [])].slice(0, 120);
}

function sanitizeStateForRole(
  state: CampaignState,
  session: SessionRecord | null
): CampaignState {
  if (session?.role === "gm") {
    return state;
  }

  return {
    ...state,
    threats: [],
    latestSponsorDrop:
      state.latestSponsorDrop &&
      (!state.latestSponsorDrop.isSecret ||
        state.latestSponsorDrop.characterId === session?.characterId)
        ? state.latestSponsorDrop
        : null,
    chatMessages: (state.chatMessages || []).filter(
      (m) =>
        m.recipientId === "all" ||
        m.senderPlayerId === session?.playerId ||
        m.recipientId === session?.playerId
    ),
    initiative: state.initiative
      ? {
          ...state.initiative,
          combatants: state.initiative.combatants.map((c) => {
            if (c.kind === "villain" && !c.showHpToPlayers) {
              return {
                ...c,
                healthHint: computeVillainHealthHint(c.currentHp, c.maxHp),
                currentHp: undefined,
                maxHp: undefined,
              };
            }
            return c;
          }),
        }
      : undefined,
    players: state.players.map((p) => ({
      ...p,
      accessCode: p.id === session?.playerId ? p.accessCode : "••••",
    })),
    characters: state.characters.filter(
      (c) => c.visibleOnTable || c.id === session?.characterId
    ),
    bonds: state.bonds.filter((b) => b.isPublic),
    npcs: state.npcs
      .filter((n) => n.isPublic)
      .map((n) => ({ ...n, gmSecrets: "" })),
    locations: state.locations
      .filter((l) => l.isPublic)
      .map((l) => ({ ...l, gmNotes: "" })),
    notes: state.notes.filter((n) => n.isPublic),
    diceHistory: state.diceHistory.filter((d) => !d.isSecret),
  };
}

function broadcastState(db: StoredDatabase, eventType = "state_sync", meta?: unknown) {
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.session) {
      const payload = JSON.stringify({
        type: eventType,
        state: sanitizeStateForRole(db.state, client.session),
        onlineCount: Array.from(clients).filter((c) => c.session !== null).length,
        onlineUsers: getOnlinePresence(),
        meta,
      });
      client.ws.send(payload);
    }
  }
}

function getOnlinePresence() {
  const seen = new Map<string, { role: "gm" | "player"; displayName: string; characterId?: string }>();
  for (const client of clients) {
    if (client.session && client.ws.readyState === WebSocket.OPEN) {
      const key =
        client.session.role === "gm"
          ? "gm"
          : client.session.playerId || client.session.token;
      seen.set(key, {
        role: client.session.role,
        displayName: client.session.displayName,
        characterId: client.session.characterId,
      });
    }
  }
  return Array.from(seen.values());
}

function broadcastPresence() {
  const onlineUsers = getOnlinePresence();
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && client.session) {
      client.ws.send(
        JSON.stringify({
          type: "presence_update",
          onlineUsers,
        })
      );
    }
  }
}

function getSessionFromReq(req: Request): SessionRecord | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice("Bearer ".length).trim();
  return sessions.get(token) ?? null;
}

function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const session = getSessionFromReq(req);
  if (!session) {
    res.status(401).json({ error: "Sessão inválida ou expirada. Faça login novamente." });
    return;
  }
  (req as Request & { session: SessionRecord }).session = session;
  next();
}

function requireGm(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const session = getSessionFromReq(req);
  if (!session || session.role !== "gm") {
    res.status(403).json({ error: "Acesso restrito ao Mestre (GM)." });
    return;
  }
  (req as Request & { session: SessionRecord }).session = session;
  next();
}

function rollDie(sides: number): number {
  return crypto.randomInt(1, Math.max(2, sides) + 1);
}

const KNOWN_3D_DICE = new Set([
  "d4",
  "d6",
  "d8",
  "d9",
  "d10",
  "d12",
  "d20",
  "d100",
]);

function parseServerDiceNotation(notationRaw: string): {
  set: string[];
  constant: number;
} {
  // Exact match to DICE.parse_notation in sarahRosannaBusch/dice
  const head = (notationRaw || "").split("@")[0];
  const regex = /\s*(\d*)([a-z]+)(\d+)(\s*(\+|-)\s*(\d+))?\s*(\+|$)/gi;
  const set: string[] = [];
  let constant = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(head)) !== null) {
    const cmd = match[2].toLowerCase();
    if (cmd !== "d") continue;
    let count = match[1] === "" ? 1 : parseInt(match[1], 10);
    if (!Number.isFinite(count) || count < 1) count = 1;
    const type = `d${match[3]}`;
    if (!KNOWN_3D_DICE.has(type)) continue;
    while (count-- > 0 && set.length < 20) {
      set.push(type);
    }
    if (match[5] && match[6]) {
      const val = parseInt(match[6], 10) || 0;
      constant += match[5] === "+" ? val : -val;
    }
  }
  return { set, constant };
}

function roll3dDieType(type: string): number {
  switch (type) {
    case "d4":
      return rollDie(4);
    case "d6":
      return rollDie(6);
    case "d8":
      return rollDie(8);
    case "d9":
      return crypto.randomInt(0, 10);
    case "d10":
      return rollDie(10);
    case "d12":
      return rollDie(12);
    case "d20":
      return rollDie(20);
    case "d100":
      return crypto.randomInt(0, 10) * 10;
    default:
      return rollDie(20);
  }
}

async function startServer() {
  const initialDb = await loadDb();
  if (initialDb.sessions) {
    for (const [tok, sess] of Object.entries(initialDb.sessions)) {
      sessions.set(tok, sess);
    }
  }

  async function persistSessions() {
    const db = await loadDb();
    db.sessions = Object.fromEntries(sessions.entries());
    await saveDb(db);
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "15mb" }));

  /**
   * Public endpoint listing player login roster (names & usernames only, never codes) + campaign title
   */
  app.get("/api/public/roster", async (_req, res) => {
    const db = await loadDb();
    res.json({
      campaignName: db.state.campaignName,
      campaignSubtitle: db.state.campaignSubtitle,
      currentSessionLabel: db.state.currentSessionLabel,
      gmDisplayName: db.gmDisplayName,
      allowPlayerSelfRegister: db.state.allowPlayerSelfRegister !== false,
      players: db.state.players.map((p) => {
        const char = db.state.characters.find((c) => c.id === p.characterId);
        return {
          id: p.id,
          name: p.name,
          username: p.username,
          accentColor: p.accentColor,
          characterName: char?.characterName ?? "Sem Personagem",
          district: char?.district ?? "",
          portraitUrl: char?.portraitUrl ?? "",
        };
      }),
    });
  });

  /**
   * Public Self-Registration + Step-by-Step Sobrevivente Character Quiz Endpoint
   */
  app.post("/api/public/register", async (req, res) => {
    const db = await loadDb();
    if (db.state.allowPlayerSelfRegister === false) {
      res.status(403).json({
        error:
          "O cadastro aberto de novos jogadores foi fechado pelo Mestre. Solicite seu acesso ao GM.",
      });
      return;
    }

    const {
      playerName,
      username,
      accessCode,
      characterName,
      concept = "",
      appearance = "",
      district = "Distrito 12",
      districtDetail = "",
      portraitUrl = "",
      attributes,
      origin,
      selectedSkillIds = [],
    } = req.body as {
      playerName?: string;
      username?: string;
      accessCode?: string;
      characterName?: string;
      concept?: string;
      appearance?: string;
      district?: string;
      districtDetail?: string;
      portraitUrl?: string;
      attributes?: CharacterSheet["attributes"];
      origin?: string;
      selectedSkillIds?: string[];
    };

    if (!playerName?.trim() || !accessCode?.trim() || !characterName?.trim()) {
      res.status(400).json({
        error:
          "Preencha seu Nome, Senha/PIN de Acesso e o Nome do seu Personagem.",
      });
      return;
    }

    const cleanUsername = (
      username?.trim() ||
      playerName
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, ".")
        .replace(/^\.+|\.+$/g, "")
    ).toLowerCase();

    if (!cleanUsername) {
      res.status(400).json({ error: "Informe um nome de usuário válido." });
      return;
    }

    if (
      db.state.players.some(
        (p) => p.username.toLowerCase() === cleanUsername
      )
    ) {
      res.status(400).json({
        error: `O usuário "${cleanUsername}" já está em uso. Escolha outro nome de usuário.`,
      });
      return;
    }

    const safeAttrs: CharacterSheet["attributes"] = attributes
      ? {
          agi: Number(attributes.agi ?? 1),
          for: Number(attributes.for ?? 1),
          int: Number(attributes.int ?? 1),
          pre: Number(attributes.pre ?? 1),
          vig: Number(attributes.vig ?? 1),
        }
      : { agi: 1, for: 1, int: 1, pre: 1, vig: 1 };

    const attrBudget = calculateSurvivorAttributeBudget(safeAttrs, 1, 0);
    if (!attrBudget.isValid) {
      res.status(400).json({
        error:
          "Distribuição de atributos inválida para Sobrevivente (começa em 1, +3 pontos, máx. 1 atributo reduzido a 0, valor máximo 3).",
      });
      return;
    }

    const originDef = findOriginDefinition(origin);
    const resolvedOriginName = originDef ? originDef.name : (origin || "").trim();

    const baseSkills = createDefaultSkillsMap();
    const originSet = new Set(originDef?.trainedSkills ?? []);
    const allowedClassSlots =
      1 + Math.max(0, safeAttrs.int) + (originDef?.extraSkillChoices ?? 0);

    let usedSlots = 0;
    for (const skId of selectedSkillIds) {
      if (originSet.has(skId)) continue;
      if (baseSkills[skId] && usedSlots < allowedClassSlots) {
        baseSkills[skId] = {
          marked: true,
          training: "T",
          otherBonus: 0,
          fromOrigin: false,
        };
        usedSlots++;
      }
    }

    const reconciled = reconcileCharacterOriginAndSkills({
      nextOrigin: resolvedOriginName,
      nextInt: safeAttrs.int,
      nextStage: 1,
      skills: baseSkills,
      abilities: createDefaultAbilitiesForPath("Sobrevivente"),
      enforceSkillLimit: true,
    });

    const stats = calculateSurvivorStats(safeAttrs, 1, {
      origin: resolvedOriginName,
    });

    const playerId = `player-${crypto.randomUUID().slice(0, 8)}`;
    const characterId = `char-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    const newCharacter: CharacterSheet = {
      id: characterId,
      playerId,
      characterName: characterName.trim(),
      playerName: playerName.trim(),
      concept: concept.trim(),
      origin: resolvedOriginName,
      district: district.trim() || "Distrito 12",
      districtDetail: districtDetail.trim(),
      stage: 1,
      survivorPath: "Durão",
      abilities: reconciled.abilities,
      weapons: [],
      inventoryItems: [],
      carryBonus: 0,
      sponsorFavor: originDef?.id === "magnata" ? 50 : 35,
      extraSkillSlots: 0,
      extraAttrPoints: 0,
      portraitUrl: portraitUrl.trim(),
      appearance: appearance.trim() || concept.trim(),
      statusLabel: "Ativo",
      conditions: [],
      visibleOnTable: true,
      attributes: safeAttrs,
      currentPv: stats.maxPv,
      pvBonus: 0,
      currentPe: stats.maxPe,
      peBonus: 0,
      currentSan: stats.maxSan,
      sanBonus: 0,
      defenseEquip: 0,
      defenseOthers: 0,
      skills: reconciled.skills,
      inventoryNotes: "",
      personalNotes: concept.trim()
        ? `Conceito: ${concept.trim()}`
        : "",
      updatedAt: now,
    };

    const newPlayer: PlayerProfile = {
      id: playerId,
      name: playerName.trim(),
      username: cleanUsername,
      accessCode: accessCode.trim(),
      characterId,
      accentColor: "#C9A24D",
      createdAt: now,
    };

    db.state.players.push(newPlayer);
    db.state.characters.push(newCharacter);
    appendSessionLog(
      db,
      "sistema",
      `Novo Sobrevivente registrado: ${newCharacter.characterName} (Jogador: ${newPlayer.name} • Origem: ${resolvedOriginName || "Livre"})`
    );

    const token = crypto.randomUUID();
    const session: SessionRecord = {
      token,
      role: "player",
      playerId: newPlayer.id,
      characterId: newCharacter.id,
      displayName: newPlayer.name,
      createdAt: Date.now(),
    };
    sessions.set(token, session);
    db.sessions = Object.fromEntries(sessions.entries());

    await saveDb(db);
    broadcastState(db, "state_sync");

    res.json({
      session,
      state: sanitizeStateForRole(db.state, session),
    });
  });

  /**
   * Login endpoint for Master (GM) or Player
   */
  app.post("/api/auth/login", async (req, res) => {
    const db = await loadDb();
    const { role, usernameOrId, secret } = req.body as {
      role: "gm" | "player";
      usernameOrId?: string;
      secret?: string;
    };

    if (!secret || typeof secret !== "string") {
      res.status(400).json({ error: "Informe a senha ou código de acesso." });
      return;
    }

    if (role === "gm") {
      if (hashSecret(secret) !== db.gmPasswordHash) {
        res.status(401).json({ error: "Senha do Mestre incorreta." });
        return;
      }
      const token = crypto.randomUUID();
      const session: SessionRecord = {
        token,
        role: "gm",
        displayName: db.gmDisplayName,
        createdAt: Date.now(),
      };
      sessions.set(token, session);
      await persistSessions();
      res.json({
        session,
        state: sanitizeStateForRole(db.state, session),
      });
      return;
    }

    // Player login
    const normalizedQuery = (usernameOrId || "").trim().toLowerCase();
    const player = db.state.players.find(
      (p) =>
        p.id === usernameOrId ||
        p.username.toLowerCase() === normalizedQuery ||
        p.name.toLowerCase() === normalizedQuery
    );

    if (!player || player.accessCode.trim() !== secret.trim()) {
      res.status(401).json({
        error: "Perfil ou Código de Acesso inválido. Solicite seu PIN ao Mestre.",
      });
      return;
    }

    const token = crypto.randomUUID();
    const session: SessionRecord = {
      token,
      role: "player",
      playerId: player.id,
      characterId: player.characterId,
      displayName: player.name,
      createdAt: Date.now(),
    };
    sessions.set(token, session);
    res.json({
      session,
      state: sanitizeStateForRole(db.state, session),
    });
  });

  app.get("/api/auth/me", requireAuth, async (req, res) => {
    const db = await loadDb();
    const session = (req as Request & { session: SessionRecord }).session;
    res.json({
      session,
      state: sanitizeStateForRole(db.state, session),
      onlineUsers: getOnlinePresence(),
    });
  });

  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    const session = (req as Request & { session: SessionRecord }).session;
    sessions.delete(session.token);
    await persistSessions();
    broadcastPresence();
    res.json({ ok: true });
  });

  /**
   * Update character sheet (GM can edit any character; Player can edit their own character!)
   * Automatically recalculates Sobrevivente max PV/PE/SAN caps if needed while preserving damage deltas smoothly.
   */
  app.put("/api/characters/:id", requireAuth, async (req, res) => {
    const db = await loadDb();
    const session = (req as Request & { session: SessionRecord }).session;
    const charId = req.params.id;

    if (session.role !== "gm" && session.characterId !== charId) {
      res.status(403).json({ error: "Você só pode editar a sua própria ficha." });
      return;
    }

    const idx = db.state.characters.findIndex((c) => c.id === charId);
    if (idx === -1) {
      res.status(404).json({ error: "Ficha não encontrada." });
      return;
    }

    const prev = db.state.characters[idx];
    const prevStats = calculateSurvivorStats(prev.attributes, prev.stage, {
      origin: prev.origin,
      pvBonus: prev.pvBonus,
      peBonus: prev.peBonus,
      sanBonus: prev.sanBonus,
      defenseEquip: prev.defenseEquip,
      defenseOthers: prev.defenseOthers,
    });

    const patch = req.body as Partial<CharacterSheet>;

    const nextStage = Math.max(
      1,
      Math.min(20, Number(patch.stage ?? prev.stage) || 1)
    );
    const nextExtraAttrPoints =
      session.role === "gm"
        ? Number(patch.extraAttrPoints ?? prev.extraAttrPoints ?? 0) || 0
        : Number(prev.extraAttrPoints ?? 0) || 0;
    const nextExtraSkillSlots =
      session.role === "gm"
        ? Number(patch.extraSkillSlots ?? prev.extraSkillSlots ?? 0) || 0
        : Number(prev.extraSkillSlots ?? 0) || 0;

    // Players cannot toggle table visibility of their own character to hide from GM
    const candidateAttributes = patch.attributes
      ? {
          agi: Number(patch.attributes.agi ?? prev.attributes.agi),
          for: Number(patch.attributes.for ?? prev.attributes.for),
          int: Number(patch.attributes.int ?? prev.attributes.int),
          pre: Number(patch.attributes.pre ?? prev.attributes.pre),
          vig: Number(patch.attributes.vig ?? prev.attributes.vig),
        }
      : prev.attributes;

    // Enforce Sobrevivente attribute point rules when a Player edits attributes
    if (patch.attributes && session.role !== "gm") {
      const budget = calculateSurvivorAttributeBudget(
        candidateAttributes,
        nextStage,
        nextExtraAttrPoints
      );
      if (!budget.isValid) {
        res.status(400).json({
          error:
            budget.zeroCount > 1
              ? "Regra de Sobrevivente: você só pode reduzir um único atributo para 0."
              : budget.pointsRemaining < 0
                ? "Sem pontos de atributo disponíveis para aumentar."
                : `Valor máximo de atributo neste estágio é ${budget.maxAttrCap}.`,
        });
        return;
      }
    }
    const nextAttributes = candidateAttributes;

    const nextOrigin =
      patch.origin !== undefined ? patch.origin.trim() : prev.origin;
    const originChanged = nextOrigin !== prev.origin;

    // Merge incoming skills, then automatically reconcile Origin trained skills + 1 + Intelecto limiter!
    const mergedSkills = patch.skills
      ? { ...prev.skills, ...patch.skills }
      : prev.skills;

    // If a player manually edited skills, reject if trying to exceed 1 + INT slots
    if (patch.skills && session.role !== "gm" && !originChanged) {
      const checkSlots = calculateSurvivorSkillSlots(
        nextAttributes.int,
        nextOrigin,
        mergedSkills,
        nextExtraSkillSlots
      );
      if (checkSlots.isOverLimit) {
        res.status(400).json({
          error: `Limite de Perícias atingido (${checkSlots.totalClassSlots} = 1 + Intelecto). Aumente Intelecto ou desmarque uma perícia escolhida.`,
        });
        return;
      }
    }

    const reconciled = reconcileCharacterOriginAndSkills({
      prevOrigin: prev.origin,
      nextOrigin,
      nextInt: nextAttributes.int,
      nextStage,
      skills: mergedSkills,
      abilities: patch.abilities ?? prev.abilities,
      extraSkillSlots: nextExtraSkillSlots,
      enforceSkillLimit:
        session.role !== "gm" ||
        originChanged ||
        nextAttributes.int < prev.attributes.int,
    });

    const nextPvBonus = Number(patch.pvBonus ?? prev.pvBonus) || 0;
    const nextPeBonus = Number(patch.peBonus ?? prev.peBonus) || 0;
    const nextSanBonus = Number(patch.sanBonus ?? prev.sanBonus) || 0;
    const nextDefenseEquip = Number(patch.defenseEquip ?? prev.defenseEquip) || 0;
    const nextDefenseOthers = Number(patch.defenseOthers ?? prev.defenseOthers) || 0;

    const nextStats = calculateSurvivorStats(nextAttributes, nextStage, {
      origin: nextOrigin,
      pvBonus: nextPvBonus,
      peBonus: nextPeBonus,
      sanBonus: nextSanBonus,
      defenseEquip: nextDefenseEquip,
      defenseOthers: nextDefenseOthers,
    });

    // If max stats changed because VIG, PRE, Stage, or Bonus changed (and currentPv wasn't explicitly set in the same payload),
    // automatically adjust currentPv/currentPe/currentSan by the delta in max so raising Vigor/Stage immediately grants the gained points!
    let nextCurrentPv =
      patch.currentPv !== undefined
        ? Number(patch.currentPv)
        : prev.currentPv + (nextStats.maxPv - prevStats.maxPv);
    let nextCurrentPe =
      patch.currentPe !== undefined
        ? Number(patch.currentPe)
        : prev.currentPe + (nextStats.maxPe - prevStats.maxPe);
    let nextCurrentSan =
      patch.currentSan !== undefined
        ? Number(patch.currentSan)
        : prev.currentSan + (nextStats.maxSan - prevStats.maxSan);

    nextCurrentPv = Math.max(0, Math.min(nextStats.maxPv + 50, nextCurrentPv));
    nextCurrentPe = Math.max(0, Math.min(nextStats.maxPe + 50, nextCurrentPe));
    nextCurrentSan = Math.max(0, Math.min(nextStats.maxSan + 50, nextCurrentSan));

    const updated: CharacterSheet = {
      ...prev,
      ...patch,
      id: prev.id,
      playerId: session.role === "gm" ? (patch.playerId ?? prev.playerId) : prev.playerId,
      visibleOnTable:
        session.role === "gm"
          ? (patch.visibleOnTable ?? prev.visibleOnTable)
          : prev.visibleOnTable,
      stage: nextStage,
      origin: nextOrigin,
      extraAttrPoints: nextExtraAttrPoints,
      extraSkillSlots: nextExtraSkillSlots,
      attributes: nextAttributes,
      pvBonus: nextPvBonus,
      peBonus: nextPeBonus,
      sanBonus: nextSanBonus,
      defenseEquip: nextDefenseEquip,
      defenseOthers: nextDefenseOthers,
      currentPv: nextCurrentPv,
      currentPe: nextCurrentPe,
      currentSan: nextCurrentSan,
      skills: reconciled.skills,
      abilities: reconciled.abilities,
      updatedAt: new Date().toISOString(),
    };

    if (prev.currentPv !== nextCurrentPv) {
      const diff = nextCurrentPv - prev.currentPv;
      if (nextCurrentPv === 0 && prev.currentPv > 0) {
        appendSessionLog(
          db,
          "vital",
          `${prev.characterName} caiu a 0 PV (MORRENDO)!`
        );
      } else if (Math.abs(diff) >= 1) {
        appendSessionLog(
          db,
          "vital",
          `${prev.characterName}: PV ${diff > 0 ? `+${diff}` : diff} (${prev.currentPv} → ${nextCurrentPv}/${nextStats.maxPv})`
        );
      }
    }
    if (prev.currentSan !== nextCurrentSan) {
      const diff = nextCurrentSan - prev.currentSan;
      if (Math.abs(diff) >= 1) {
        appendSessionLog(
          db,
          "vital",
          `${prev.characterName}: SAN ${diff > 0 ? `+${diff}` : diff} (${prev.currentSan} → ${nextCurrentSan}/${nextStats.maxSan})`
        );
      }
    }

    db.state.characters[idx] = updated;
    await saveDb(db);
    broadcastState(db, "character_updated", { characterId: updated.id });
    res.json({ character: updated });
  });

  /**
   * Real-time Dice Roller endpoint (supports rolling directly from sheet attribute/skill OR manual dice expression!)
   */
  app.post("/api/dice/roll", requireAuth, async (req, res) => {
    const db = await loadDb();
    const session = (req as Request & { session: SessionRecord }).session;

    const {
      characterId,
      npcId,
      villainName,
      rollType, // "skill" | "attribute" | "manual" | "notation"
      notation: incomingNotation,
      skillId,
      attributeKey,
      bonusDice = 0,
      extraModifier = 0,
      manualSides = 20,
      manualCount = 1,
      manualMode = "sum", // "sum" | "highest" | "lowest"
      critThreat = 20,
      customLabel,
      isSecret = false,
    } = req.body as {
      characterId?: string;
      npcId?: string;
      villainName?: string;
      rollType: "skill" | "attribute" | "manual" | "notation";
      notation?: string;
      skillId?: string;
      attributeKey?: keyof CharacterSheet["attributes"];
      bonusDice?: number;
      extraModifier?: number;
      manualSides?: number;
      manualCount?: number;
      manualMode?: "sum" | "highest" | "lowest";
      critThreat?: number;
      customLabel?: string;
      isSecret?: boolean;
    };

    const targetCharId = characterId || session.characterId;
    const character = db.state.characters.find((c) => c.id === targetCharId);

    let label = customLabel?.trim() || "Rolagem Livre";
    let diceSides = 20;
    let diceCount = 1;
    let diceSet: string[] = [];
    let resolvedNotation = "";
    let keepRule: "highest" | "lowest" | "sum" = "sum";
    let mode: DiceRollEntry["mode"] = "sum";
    let modifier = Number(extraModifier) || 0;
    const breakdownParts: string[] = [];
    const rolls: number[] = [];

    if (rollType === "notation" && incomingNotation) {
      const parsed = parseServerDiceNotation(incomingNotation);
      if (parsed.set.length === 0) {
        res.status(400).json({ error: "Notação de dados inválida." });
        return;
      }
      diceSet = parsed.set;
      diceCount = parsed.set.length;
      const primarySides = parseInt(parsed.set[0].slice(1), 10) || 20;
      diceSides = primarySides;
      const allSameType = parsed.set.every((t) => t === parsed.set[0]);
      keepRule = allSameType ? manualMode : "sum";
      mode = keepRule === "sum" ? "sum" : "attribute_pool";
      modifier += parsed.constant;
      resolvedNotation = incomingNotation.trim();

      for (const t of diceSet) {
        rolls.push(roll3dDieType(t));
      }

      if (!customLabel?.trim()) {
        const ruleText =
          keepRule === "highest" && diceCount > 1
            ? " (Maior)"
            : keepRule === "lowest" && diceCount > 1
              ? " (Menor)"
              : "";
        label = `${resolvedNotation}${ruleText}`;
      }
      if (modifier !== 0) {
        breakdownParts.push(`${modifier > 0 ? "+" : ""}${modifier}`);
      }
    } else if (rollType === "skill" && character && skillId) {
      const skillDef = CAPITOL_SKILLS.find((s) => s.id === skillId);
      if (!skillDef) {
        res.status(400).json({ error: "Perícia inválida." });
        return;
      }
      const attrVal = character.attributes[skillDef.attribute];
      const pool = formatAttributeDicePool(attrVal, Number(bonusDice) || 0);
      const skillState = character.skills[skillId];
      const trainBonus = skillState ? getTrainingBonus(skillState.training) : 0;
      const otherBonus = skillState ? Number(skillState.otherBonus) || 0 : 0;
      const totalSkillBonus = getSkillTotalBonus(skillState);

      diceSides = 20;
      diceCount = Math.min(15, Math.max(1, pool.diceCount));
      diceSet = Array(diceCount).fill("d20");
      resolvedNotation = `${diceCount}d20`;
      keepRule = pool.keepRule;
      mode = "attribute_pool";
      label = `${skillDef.name} (${ATTRIBUTE_LABELS[skillDef.attribute].short})`;

      if (trainBonus !== 0 && skillState) {
        breakdownParts.push(
          `${trainBonus > 0 ? "+" : ""}${trainBonus} (Treino ${skillState.training})`
        );
      }
      if (otherBonus !== 0) {
        breakdownParts.push(`${otherBonus > 0 ? "+" : ""}${otherBonus} (Bônus)`);
      }
      if (modifier !== 0) {
        breakdownParts.push(`${modifier > 0 ? "+" : ""}${modifier} (Extra)`);
      }
      modifier += totalSkillBonus;
      for (let i = 0; i < diceCount; i++) rolls.push(rollDie(20));
    } else if (rollType === "attribute" && character && attributeKey) {
      const attrInfo = ATTRIBUTE_LABELS[attributeKey];
      const attrVal = character.attributes[attributeKey];
      const pool = formatAttributeDicePool(attrVal, Number(bonusDice) || 0);

      diceSides = 20;
      diceCount = Math.min(15, Math.max(1, pool.diceCount));
      diceSet = Array(diceCount).fill("d20");
      resolvedNotation = `${diceCount}d20`;
      keepRule = pool.keepRule;
      mode = "attribute_pool";
      label = `TESTE DE ${attrInfo.full} (${attrInfo.short})`;
      if (modifier !== 0) {
        breakdownParts.push(`${modifier > 0 ? "+" : ""}${modifier} (Mod)`);
      }
      for (let i = 0; i < diceCount; i++) rolls.push(rollDie(20));
    } else {
      diceSides = Math.min(100, Math.max(2, Number(manualSides) || 20));
      diceCount = Math.min(20, Math.max(1, Number(manualCount) || 1));
      if (diceSides === 100) {
        diceSet = [];
        for (let i = 0; i < Math.min(10, diceCount); i++) {
          diceSet.push("d100", "d9");
          const tens = crypto.randomInt(0, 10) * 10;
          const ones = crypto.randomInt(0, 10);
          rolls.push(tens, ones);
        }
        resolvedNotation = `${Math.min(10, diceCount)}d100+${Math.min(10, diceCount)}d9`;
        keepRule = "sum";
        mode = "sum";
      } else {
        const dType = KNOWN_3D_DICE.has(`d${diceSides}`)
          ? `d${diceSides}`
          : "d20";
        diceSet = Array(diceCount).fill(dType);
        resolvedNotation = `${diceCount}${dType}`;
        keepRule = manualMode;
        mode = manualMode === "sum" ? "sum" : "attribute_pool";
        for (let i = 0; i < diceCount; i++) rolls.push(rollDie(diceSides));
      }

      if (!customLabel?.trim()) {
        const modText =
          modifier !== 0 ? ` ${modifier > 0 ? "+" : "-"} ${Math.abs(modifier)}` : "";
        const ruleText =
          keepRule === "highest"
            ? " (Maior)"
            : keepRule === "lowest"
              ? " (Menor)"
              : "";
        label = `${diceCount}d${diceSides}${ruleText}${modText}`;
      }
      if (modifier !== 0) {
        breakdownParts.push(`${modifier > 0 ? "+" : ""}${modifier}`);
      }
    }

    let selectedRoll = 0;
    if (keepRule === "highest") {
      selectedRoll = Math.max(...rolls);
    } else if (keepRule === "lowest") {
      selectedRoll = Math.min(...rolls);
    } else {
      // Special tabletop case: 1d100 (00) + 1d9 (0) === 100
      if (
        diceSet.length === 2 &&
        diceSet[0] === "d100" &&
        diceSet[1] === "d9" &&
        rolls[0] === 0 &&
        rolls[1] === 0
      ) {
        selectedRoll = 100;
      } else {
        selectedRoll = rolls.reduce((acc, n) => acc + n, 0);
      }
    }

    const total = selectedRoll + modifier;
    const allD20 = diceSet.length > 0 && diceSet.every((d) => d === "d20");
    const effectiveThreat = Math.max(15, Math.min(20, Number(critThreat) || 20));
    const isCritical =
      allD20 &&
      (keepRule !== "sum" || diceCount === 1) &&
      selectedRoll >= effectiveThreat;
    const isFumble =
      allD20 &&
      (keepRule !== "sum" || diceCount === 1) &&
      selectedRoll === 1;

    const matchedNpc =
      session.role === "gm" && npcId
        ? db.state.npcs.find((n) => n.id === npcId)
        : undefined;
    const cleanVillainName =
      session.role === "gm"
        ? matchedNpc?.name || villainName?.trim() || ""
        : "";

    const resolvedActorName = cleanVillainName
      ? cleanVillainName
      : session.role === "gm" && !characterId
        ? "Mestre da Mesa"
        : character?.characterName || session.displayName;

    const resolvedPortrait = cleanVillainName
      ? matchedNpc?.portraitUrl
      : session.role === "gm" && !characterId
        ? undefined
        : character?.portraitUrl;

    const entry: DiceRollEntry = {
      id: `roll-${crypto.randomUUID()}`,
      rollerName: session.displayName,
      characterId: cleanVillainName ? undefined : character?.id,
      characterName: resolvedActorName,
      portraitUrl: resolvedPortrait,
      isGm: session.role === "gm",
      isVillain: Boolean(cleanVillainName),
      isSecret: session.role === "gm" ? Boolean(isSecret) : false,
      label,
      mode,
      diceSides,
      diceCount: rolls.length,
      diceSet,
      notation: resolvedNotation,
      keepRule,
      rolls,
      selectedRoll,
      modifier,
      modifierBreakdown: breakdownParts.join(" "),
      total,
      isCritical,
      isFumble,
      createdAt: new Date().toISOString(),
    };

    // If a character rolled INICIATIVA while combat is active or while in the tracker, auto-sync their initiative!
    if (
      rollType === "skill" &&
      skillId === "iniciativa" &&
      character &&
      !entry.isSecret &&
      db.state.initiative
    ) {
      const tracker = db.state.initiative;
      const existingIdx = tracker.combatants.findIndex(
        (c) => c.characterId === character.id
      );
      const currentActiveId =
        tracker.combatants[tracker.currentTurnIndex]?.id;

      if (existingIdx !== -1) {
        tracker.combatants[existingIdx].initiative = total;
      } else if (tracker.isActive) {
        tracker.combatants.push({
          id: `comb-${character.id}`,
          name: character.characterName,
          kind: "character",
          characterId: character.id,
          portraitUrl: character.portraitUrl,
          initiative: total,
        });
      }

      if (existingIdx !== -1 || tracker.isActive) {
        tracker.combatants.sort((a, b) => b.initiative - a.initiative);
        if (currentActiveId) {
          const newTurnIdx = tracker.combatants.findIndex(
            (c) => c.id === currentActiveId
          );
          if (newTurnIdx !== -1) tracker.currentTurnIndex = newTurnIdx;
        }
      }
    }

    db.state.diceHistory = [entry, ...db.state.diceHistory].slice(0, 80);
    await saveDb(db);
    broadcastState(db, "dice_rolled", { rollId: entry.id });
    res.json({ roll: entry });
  });

  /**
   * Spend PE automatically to activate a Sobrevivente Ability / Power directly from the sheet
   */
  app.post("/api/characters/:id/use-ability", requireAuth, async (req, res) => {
    const db = await loadDb();
    const session = (req as Request & { session: SessionRecord }).session;
    const charId = req.params.id;

    if (session.role !== "gm" && session.characterId !== charId) {
      res.status(403).json({ error: "Acesso negado para esta ficha." });
      return;
    }

    const char = db.state.characters.find((c) => c.id === charId);
    if (!char) {
      res.status(404).json({ error: "Personagem não encontrado." });
      return;
    }

    const { abilityId } = req.body as { abilityId?: string };
    const ability = (char.abilities || []).find((a) => a.id === abilityId);
    if (!ability) {
      res.status(404).json({ error: "Habilidade não encontrada na ficha." });
      return;
    }

    if (char.currentPe < ability.peCost) {
      res.status(400).json({
        error: `PE insuficiente! "${ability.name}" exige ${ability.peCost} PE (você possui ${char.currentPe} PE).`,
      });
      return;
    }

    char.currentPe = Math.max(0, char.currentPe - ability.peCost);
    char.updatedAt = new Date().toISOString();
    appendSessionLog(
      db,
      "combate",
      `${char.characterName} ativou "${ability.name}" (-${ability.peCost} PE)`
    );

    await saveDb(db);
    broadcastState(db, "ability_used", {
      characterId: char.id,
      characterName: char.characterName,
      abilityName: ability.name,
      peCost: ability.peCost,
      rollBonus: ability.rollBonus ?? 0,
    });

    res.json({
      character: char,
      ability,
    });
  });

  /**
   * GM Initiative / Turn Order Tracker Endpoints
   */
  app.put("/api/gm/initiative", requireGm, async (req, res) => {
    const db = await loadDb();
    const prevWasActive = Boolean(db.state.initiative?.isActive);
    const prevRound = db.state.initiative?.round ?? 1;
    const prevTurnIndex = db.state.initiative?.currentTurnIndex ?? 0;
    const prevTurnId =
      db.state.initiative?.combatants[prevTurnIndex]?.id;

    const patch = req.body as Partial<InitiativeState>;
    const current: InitiativeState = db.state.initiative || {
      isActive: false,
      round: 1,
      currentTurnIndex: 0,
      combatants: [],
    };

    const nextCombatants = Array.isArray(patch.combatants)
      ? patch.combatants
      : current.combatants;
    const maxIdx = Math.max(0, nextCombatants.length - 1);
    const nextTurnIndex =
      patch.currentTurnIndex !== undefined
        ? Math.max(0, Math.min(maxIdx, Number(patch.currentTurnIndex) || 0))
        : Math.min(maxIdx, current.currentTurnIndex);

    db.state.initiative = {
      isActive:
        patch.isActive !== undefined ? Boolean(patch.isActive) : current.isActive,
      round: Math.max(1, Number(patch.round ?? current.round) || 1),
      currentTurnIndex: nextTurnIndex,
      combatants: nextCombatants,
    };

    const newActiveCombatant =
      db.state.initiative.combatants[db.state.initiative.currentTurnIndex];

    const turnChanged =
      db.state.initiative.isActive &&
      Boolean(newActiveCombatant) &&
      (!prevWasActive ||
        newActiveCombatant?.id !== prevTurnId ||
        db.state.initiative.round !== prevRound ||
        db.state.initiative.currentTurnIndex !== prevTurnIndex);

    const resolvedPortrait = newActiveCombatant?.characterId
      ? db.state.characters.find((c) => c.id === newActiveCombatant.characterId)
          ?.portraitUrl || newActiveCombatant.portraitUrl
      : newActiveCombatant?.portraitUrl;

    await saveDb(db);
    broadcastState(db, "initiative_updated", {
      activeCombatantId: turnChanged ? newActiveCombatant?.id : undefined,
      activeCharacterId: turnChanged
        ? newActiveCombatant?.characterId
        : undefined,
      turnNotice: turnChanged && newActiveCombatant
        ? {
            combatantId: newActiveCombatant.id,
            name: newActiveCombatant.name,
            kind: newActiveCombatant.kind,
            characterId: newActiveCombatant.characterId,
            portraitUrl: resolvedPortrait,
            round: db.state.initiative.round,
            turnIndex: db.state.initiative.currentTurnIndex,
            totalCombatants: db.state.initiative.combatants.length,
            initiative: newActiveCombatant.initiative,
          }
        : undefined,
    });
    res.json({ initiative: db.state.initiative });
  });

  app.post("/api/gm/initiative/roll-all", requireGm, async (_req, res) => {
    const db = await loadDb();
    const existingVillains = (db.state.initiative?.combatants || []).filter(
      (c) => c.kind === "villain"
    );

    const rolledChars: InitiativeCombatant[] = db.state.characters
      .filter((c) => c.visibleOnTable)
      .map((c) => {
        const pool = formatAttributeDicePool(c.attributes.agi, 0);
        const rolls: number[] = [];
        for (let i = 0; i < pool.diceCount; i++) {
          rolls.push(rollDie(20));
        }
        const chosen =
          pool.keepRule === "highest" ? Math.max(...rolls) : Math.min(...rolls);
        const bonus = getSkillTotalBonus(c.skills.iniciativa);
        return {
          id: `comb-${c.id}`,
          name: c.characterName,
          kind: "character",
          characterId: c.id,
          portraitUrl: c.portraitUrl,
          initiative: chosen + bonus,
        };
      });

    const allCombatants = [...rolledChars, ...existingVillains].sort(
      (a, b) => b.initiative - a.initiative
    );

    db.state.initiative = {
      isActive: true,
      round: 1,
      currentTurnIndex: 0,
      combatants: allCombatants,
    };

    const first = allCombatants[0];
    await saveDb(db);
    broadcastState(db, "initiative_updated", {
      activeCombatantId: first?.id,
      activeCharacterId: first?.characterId,
      turnNotice: first
        ? {
            combatantId: first.id,
            name: first.name,
            kind: first.kind,
            characterId: first.characterId,
            portraitUrl: first.portraitUrl,
            round: 1,
            turnIndex: 0,
            totalCombatants: allCombatants.length,
            initiative: first.initiative,
          }
        : undefined,
    });
    res.json({ initiative: db.state.initiative });
  });

  /**
   * GM Scene Backdrop & Theme Sync Endpoint
   */
  app.put("/api/gm/scene", requireGm, async (req, res) => {
    const db = await loadDb();
    const prev = db.state.activeScene || {
      title: "",
      subtitle: "",
      imageUrl: "",
      themeSync: "none" as const,
      overlayDim: 68,
    };
    const patch = req.body as Partial<ActiveSceneState>;
    db.state.activeScene = {
      ...prev,
      ...patch,
      overlayDim: Math.max(
        30,
        Math.min(92, Number(patch.overlayDim ?? prev.overlayDim) || 68)
      ),
    };
    await saveDb(db);
    broadcastState(db, "scene_updated");
    res.json({ activeScene: db.state.activeScene });
  });

  app.delete("/api/dice/history", requireGm, async (_req, res) => {
    const db = await loadDb();
    db.state.diceHistory = [];
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * Real-time Chat & Private Whispers (Sussurros)
   */
  app.post("/api/chat", requireAuth, async (req, res) => {
    const db = await loadDb();
    const session = (req as Request & { session: SessionRecord }).session;
    const { recipientId = "all", content } = req.body as {
      recipientId?: string;
      content?: string;
    };

    const cleanContent = (content || "").trim();
    if (!cleanContent) {
      res.status(400).json({ error: "Mensagem vazia." });
      return;
    }

    const senderChar = session.characterId
      ? db.state.characters.find((c) => c.id === session.characterId)
      : undefined;

    let recipientName = "Mesa Geral";
    if (recipientId === "gm") {
      recipientName = "Mestre (GM)";
    } else if (recipientId !== "all") {
      const targetPlayer = db.state.players.find((p) => p.id === recipientId);
      const targetChar = db.state.characters.find(
        (c) => c.id === targetPlayer?.characterId
      );
      recipientName =
        targetChar?.characterName || targetPlayer?.name || "Jogador";
    }

    const msg: ChatMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      senderRole: session.role,
      senderPlayerId: session.playerId,
      senderName:
        session.role === "gm"
          ? "Mestre da Capital"
          : senderChar?.characterName || session.displayName,
      portraitUrl: senderChar?.portraitUrl,
      recipientId,
      recipientName,
      content: cleanContent,
      createdAt: new Date().toISOString(),
    };

    db.state.chatMessages = [...(db.state.chatMessages || []), msg].slice(-120);
    await saveDb(db);
    broadcastState(db, "chat_message", {
      messageId: msg.id,
      recipientId: msg.recipientId,
      senderPlayerId: msg.senderPlayerId,
    });
    res.json({ message: msg });
  });

  app.delete("/api/gm/chat", requireGm, async (_req, res) => {
    const db = await loadDb();
    db.state.chatMessages = [];
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * GM Bestiary / Threats CRUD + 1-Click Spawn to Initiative
   */
  app.post("/api/gm/threats", requireGm, async (req, res) => {
    const db = await loadDb();
    const body = req.body as Omit<ThreatTemplate, "id">;
    const threat: ThreatTemplate = {
      ...body,
      id: `threat-${crypto.randomUUID().slice(0, 8)}`,
      vd: Number(body.vd) || 10,
      maxHp: Math.max(1, Number(body.maxHp) || 20),
      defense: Number(body.defense) || 15,
      initiativeBonus: Number(body.initiativeBonus) || 0,
      attacks: Array.isArray(body.attacks) ? body.attacks : [],
    };
    db.state.threats = [threat, ...(db.state.threats || [])];
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ threat });
  });

  app.delete("/api/gm/threats/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    db.state.threats = (db.state.threats || []).filter(
      (t) => t.id !== req.params.id
    );
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  app.post("/api/gm/threats/:id/spawn", requireGm, async (req, res) => {
    const db = await loadDb();
    const threat = (db.state.threats || []).find(
      (t) => t.id === req.params.id
    );
    if (!threat) {
      res.status(404).json({ error: "Ameaça não encontrada no Bestiário." });
      return;
    }
    const { showHpToPlayers = false } = (req.body || {}) as {
      showHpToPlayers?: boolean;
    };
    const rolledInit = rollDie(20) + (threat.initiativeBonus || 0);
    const tracker = db.state.initiative || {
      isActive: true,
      round: 1,
      currentTurnIndex: 0,
      combatants: [],
    };
    const sameCount = tracker.combatants.filter((c) =>
      c.name.startsWith(threat.name)
    ).length;
    const spawnedName =
      sameCount > 0 ? `${threat.name} #${sameCount + 1}` : threat.name;

    const comb: InitiativeCombatant = {
      id: `villain-${crypto.randomUUID().slice(0, 8)}`,
      name: spawnedName,
      kind: "villain",
      portraitUrl: threat.portraitUrl,
      initiative: rolledInit,
      currentHp: threat.maxHp,
      maxHp: threat.maxHp,
      showHpToPlayers: Boolean(showHpToPlayers),
    };

    const nextCombatants = [...tracker.combatants, comb].sort(
      (a, b) => b.initiative - a.initiative
    );
    db.state.initiative = {
      ...tracker,
      isActive: true,
      combatants: nextCombatants,
    };
    appendSessionLog(
      db,
      "combate",
      `Ameaça "${spawnedName}" entrou no combate (Iniciativa ${rolledInit})!`
    );
    await saveDb(db);
    broadcastState(db, "initiative_updated");
    res.json({ combatant: comb, initiative: db.state.initiative });
  });

  /**
   * GM Extended Challenge / Pursuit Scene Tracker
   */
  app.put("/api/gm/challenge", requireGm, async (req, res) => {
    const db = await loadDb();
    const prev = db.state.extendedChallenge || {
      isActive: false,
      title: "Desafio Estendido",
      description: "",
      suggestedSkills: "",
      dt: 15,
      successes: 0,
      requiredSuccesses: 5,
      failures: 0,
      maxFailures: 3,
    };
    const patch = req.body as Partial<ExtendedChallengeState>;
    const next: ExtendedChallengeState = {
      ...prev,
      ...patch,
      dt: Math.max(1, Number(patch.dt ?? prev.dt) || 15),
      requiredSuccesses: Math.max(
        1,
        Number(patch.requiredSuccesses ?? prev.requiredSuccesses) || 5
      ),
      maxFailures: Math.max(
        1,
        Number(patch.maxFailures ?? prev.maxFailures) || 3
      ),
      successes: Math.max(0, Number(patch.successes ?? prev.successes) || 0),
      failures: Math.max(0, Number(patch.failures ?? prev.failures) || 0),
    };
    if (
      next.isActive &&
      next.successes >= next.requiredSuccesses &&
      prev.successes < prev.requiredSuccesses
    ) {
      appendSessionLog(
        db,
        "evento",
        `Grupo venceu o Desafio Estendido "${next.title}" (${next.successes}/${next.requiredSuccesses})!`
      );
    } else if (
      next.isActive &&
      next.failures >= next.maxFailures &&
      prev.failures < prev.maxFailures
    ) {
      appendSessionLog(
        db,
        "evento",
        `Falha no Desafio Estendido "${next.title}" (${next.failures}/${next.maxFailures} falhas)!`
      );
    }
    db.state.extendedChallenge = next;
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ extendedChallenge: next });
  });

  /**
   * GM Capitol Sponsorship Parachute Drop (Suprimento / Cápsula da Capital)
   */
  app.post("/api/gm/sponsor-drop", requireGm, async (req, res) => {
    const db = await loadDb();
    const {
      characterId,
      sponsorName = "Patrocinador Anônimo da Capital",
      itemName,
      message = "Que a sorte esteja sempre a seu favor.",
      healPv = 0,
      restorePe = 0,
      restoreSan = 0,
      addToInventory = true,
      itemSpaces = 1,
      isSecret = false,
    } = req.body as {
      characterId: string;
      sponsorName?: string;
      itemName: string;
      message?: string;
      healPv?: number;
      restorePe?: number;
      restoreSan?: number;
      addToInventory?: boolean;
      itemSpaces?: number;
      isSecret?: boolean;
    };

    const char = db.state.characters.find((c) => c.id === characterId);
    if (!char || !itemName?.trim()) {
      res.status(400).json({
        error: "Selecione o personagem e o nome do suprimento.",
      });
      return;
    }

    const stats = calculateSurvivorStats(char.attributes, char.stage, {
      origin: char.origin,
      pvBonus: char.pvBonus,
      peBonus: char.peBonus,
      sanBonus: char.sanBonus,
    });

    if (Number(healPv)) {
      char.currentPv = Math.min(
        stats.maxPv,
        Math.max(0, char.currentPv + Number(healPv))
      );
    }
    if (Number(restorePe)) {
      char.currentPe = Math.min(
        stats.maxPe,
        Math.max(0, char.currentPe + Number(restorePe))
      );
    }
    if (Number(restoreSan)) {
      char.currentSan = Math.min(
        stats.maxSan,
        Math.max(0, char.currentSan + Number(restoreSan))
      );
    }

    if (addToInventory) {
      const items = Array.isArray(char.inventoryItems)
        ? char.inventoryItems
        : [];
      items.unshift({
        id: `it-drop-${crypto.randomUUID().slice(0, 6)}`,
        name: itemName.trim(),
        quantity: 1,
        spaces: Math.max(0, Number(itemSpaces) ?? 1),
        category: "I",
        notes: `Cápsula • ${sponsorName.trim()}`,
      });
      char.inventoryItems = items;
    }

    const drop: SponsorDropEvent = {
      id: `drop-${crypto.randomUUID().slice(0, 8)}`,
      characterId: char.id,
      characterName: char.characterName,
      sponsorName: sponsorName.trim() || "Patrocinador da Capital",
      itemName: itemName.trim(),
      message: message.trim(),
      healPv: Number(healPv) || 0,
      restorePe: Number(restorePe) || 0,
      restoreSan: Number(restoreSan) || 0,
      isSecret: Boolean(isSecret),
      createdAt: new Date().toISOString(),
    };

    db.state.latestSponsorDrop = drop;
    if (!isSecret) {
      appendSessionLog(
        db,
        "patrocinio",
        `Paraquedas da Capital para ${char.characterName}: "${drop.itemName}" (${drop.sponsorName})`
      );
    }
    await saveDb(db);
    broadcastState(db, "sponsor_drop", { dropId: drop.id });
    res.json({ drop, character: char });
  });

  /**
   * GM Fullscreen Arena Event / Capitol Alert Broadcast
   */
  app.post("/api/gm/arena-event", requireGm, async (req, res) => {
    const db = await loadDb();
    const {
      style = "decree",
      title,
      message = "",
    } = req.body as {
      style?: ArenaAnnouncement["style"];
      title: string;
      message?: string;
    };
    if (!title?.trim()) {
      res.status(400).json({ error: "Informe o título do evento." });
      return;
    }
    const ev: ArenaAnnouncement = {
      id: `arena-${crypto.randomUUID().slice(0, 8)}`,
      style,
      title: title.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    db.state.latestArenaEvent = ev;
    appendSessionLog(db, "evento", `[EVENTO DA CAPITAL] ${ev.title}`);
    await saveDb(db);
    broadcastState(db, "arena_event", { eventId: ev.id });
    res.json({ arenaEvent: ev });
  });

  /**
   * GM Fullscreen Handout Projector ("Mostrar Pista/Imagem para Todos")
   */
  app.put("/api/gm/handout", requireGm, async (req, res) => {
    const db = await loadDb();
    const { clear, title, description = "", imageUrl = "" } = req.body as {
      clear?: boolean;
      title?: string;
      description?: string;
      imageUrl?: string;
    };

    if (clear || (!title?.trim() && !imageUrl?.trim())) {
      db.state.activeHandout = null;
      await saveDb(db);
      broadcastState(db, "handout_updated", { cleared: true });
      res.json({ activeHandout: null });
      return;
    }

    const handout: ActiveHandout = {
      id: `handout-${crypto.randomUUID().slice(0, 8)}`,
      title: title?.trim() || "Documento Revelado",
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      createdAt: new Date().toISOString(),
    };
    db.state.activeHandout = handout;
    appendSessionLog(
      db,
      "evento",
      `Mestre exibiu pista/documento: "${handout.title}"`
    );
    await saveDb(db);
    broadcastState(db, "handout_updated", { handoutId: handout.id });
    res.json({ activeHandout: handout });
  });

  app.delete("/api/gm/logs", requireGm, async (_req, res) => {
    const db = await loadDb();
    db.state.sessionLogs = [];
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * GM Endpoints: Create & manage Player Profiles + Characters
   */
  app.post("/api/gm/players", requireGm, async (req, res) => {
    const db = await loadDb();
    const {
      playerName,
      username,
      accessCode,
      characterName,
      origin = "",
      district = "Distrito 12",
      districtDetail = "",
      stage = 1,
      accentColor = "#C9A24D",
      portraitUrl = "",
    } = req.body as {
      playerName: string;
      username?: string;
      accessCode: string;
      characterName: string;
      origin?: string;
      district?: string;
      districtDetail?: string;
      stage?: number;
      accentColor?: string;
      portraitUrl?: string;
    };

    if (!playerName?.trim() || !accessCode?.trim() || !characterName?.trim()) {
      res.status(400).json({
        error: "Preencha Nome do Jogador, Código de Acesso (PIN) e Nome do Personagem.",
      });
      return;
    }

    const cleanUsername = (
      username?.trim() ||
      playerName
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, ".")
        .replace(/^\.+|\.+$/g, "")
    ).toLowerCase();

    if (db.state.players.some((p) => p.username.toLowerCase() === cleanUsername)) {
      res.status(400).json({
        error: `Já existe um jogador com o usuário "${cleanUsername}". Escolha outro identificador.`,
      });
      return;
    }

    const playerId = `player-${crypto.randomUUID().slice(0, 8)}`;
    const characterId = `char-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    const defaultAttrs = { agi: 1, for: 1, int: 1, pre: 1, vig: 1 };
    const cleanOrigin = origin.trim();
    const stats = calculateSurvivorStats(defaultAttrs, Number(stage) || 1, {
      origin: cleanOrigin,
    });
    const reconciled = reconcileCharacterOriginAndSkills({
      nextOrigin: cleanOrigin,
      nextInt: defaultAttrs.int,
      nextStage: stats.stage,
      skills: createDefaultSkillsMap(),
      abilities: createDefaultAbilitiesForPath("Durão"),
      enforceSkillLimit: false,
    });

    const newCharacter: CharacterSheet = {
      id: characterId,
      playerId,
      characterName: characterName.trim(),
      playerName: playerName.trim(),
      origin: cleanOrigin,
      district: district.trim(),
      districtDetail: districtDetail.trim(),
      stage: stats.stage,
      survivorPath: "Durão",
      abilities: reconciled.abilities,
      portraitUrl: portraitUrl.trim(),
      appearance: "",
      statusLabel: "Ativo",
      conditions: [],
      visibleOnTable: true,
      attributes: defaultAttrs,
      currentPv: stats.maxPv,
      pvBonus: 0,
      currentPe: stats.maxPe,
      peBonus: 0,
      currentSan: stats.maxSan,
      sanBonus: 0,
      defenseEquip: 0,
      defenseOthers: 0,
      skills: reconciled.skills,
      inventoryNotes: "",
      personalNotes: "",
      updatedAt: now,
    };

    const newPlayer: PlayerProfile = {
      id: playerId,
      name: playerName.trim(),
      username: cleanUsername,
      accessCode: accessCode.trim(),
      characterId,
      accentColor,
      createdAt: now,
    };

    db.state.players.push(newPlayer);
    db.state.characters.push(newCharacter);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ player: newPlayer, character: newCharacter });
  });

  app.put("/api/gm/players/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const idx = db.state.players.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Jogador não encontrado." });
      return;
    }
    const prev = db.state.players[idx];
    const patch = req.body as Partial<PlayerProfile>;
    const updated: PlayerProfile = {
      ...prev,
      name: patch.name?.trim() || prev.name,
      username: patch.username?.trim().toLowerCase() || prev.username,
      accessCode: patch.accessCode?.trim() || prev.accessCode,
      accentColor: patch.accentColor || prev.accentColor,
    };
    db.state.players[idx] = updated;

    // Keep playerName synced on linked character sheet
    const char = db.state.characters.find((c) => c.id === updated.characterId);
    if (char) {
      char.playerName = updated.name;
    }

    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ player: updated });
  });

  app.delete("/api/gm/players/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const player = db.state.players.find((p) => p.id === req.params.id);
    if (!player) {
      res.status(404).json({ error: "Jogador não encontrado." });
      return;
    }
    db.state.players = db.state.players.filter((p) => p.id !== player.id);
    db.state.characters = db.state.characters.filter(
      (c) => c.id !== player.characterId
    );
    db.state.bonds = db.state.bonds.filter(
      (b) => b.sourceId !== player.characterId && b.targetId !== player.characterId
    );
    // Invalidate active sessions of deleted player
    for (const [token, sess] of sessions.entries()) {
      if (sess.playerId === player.id) {
        sessions.delete(token);
      }
    }
    db.sessions = Object.fromEntries(sessions.entries());
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * GM Campaign Metadata & Password Settings
   */
  app.put("/api/gm/settings", requireGm, async (req, res) => {
    const db = await loadDb();
    const {
      campaignName,
      campaignSubtitle,
      currentSessionLabel,
      gmDisplayName,
      newGmPassword,
      allowPlayerSelfRegister,
    } = req.body as {
      campaignName?: string;
      campaignSubtitle?: string;
      currentSessionLabel?: string;
      gmDisplayName?: string;
      newGmPassword?: string;
      allowPlayerSelfRegister?: boolean;
    };

    if (campaignName?.trim()) db.state.campaignName = campaignName.trim();
    if (campaignSubtitle !== undefined)
      db.state.campaignSubtitle = campaignSubtitle.trim();
    if (currentSessionLabel !== undefined)
      db.state.currentSessionLabel = currentSessionLabel.trim();
    if (gmDisplayName?.trim()) db.gmDisplayName = gmDisplayName.trim();
    if (allowPlayerSelfRegister !== undefined) {
      db.state.allowPlayerSelfRegister = Boolean(allowPlayerSelfRegister);
    }
    if (newGmPassword?.trim()) {
      db.gmPasswordHash = hashSecret(newGmPassword.trim());
    }

    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * GM CRUD: Bonds (Laços), NPCs, Locations, Notes
   */
  app.post("/api/gm/bonds", requireGm, async (req, res) => {
    const db = await loadDb();
    const body = req.body as Omit<CampaignBond, "id" | "updatedAt">;
    const bond: CampaignBond = {
      ...body,
      id: `bond-${crypto.randomUUID().slice(0, 8)}`,
      intensity: Math.max(1, Math.min(5, Number(body.intensity) || 3)),
      updatedAt: new Date().toISOString(),
    };
    db.state.bonds.unshift(bond);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ bond });
  });

  app.put("/api/gm/bonds/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const idx = db.state.bonds.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Laço não encontrado." });
      return;
    }
    db.state.bonds[idx] = {
      ...db.state.bonds[idx],
      ...req.body,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ bond: db.state.bonds[idx] });
  });

  app.delete("/api/gm/bonds/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    db.state.bonds = db.state.bonds.filter((b) => b.id !== req.params.id);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  app.post("/api/gm/npcs", requireGm, async (req, res) => {
    const db = await loadDb();
    const body = req.body as Omit<CampaignNpc, "id" | "updatedAt">;
    const npc: CampaignNpc = {
      ...body,
      id: `npc-${crypto.randomUUID().slice(0, 8)}`,
      updatedAt: new Date().toISOString(),
    };
    db.state.npcs.unshift(npc);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ npc });
  });

  app.put("/api/gm/npcs/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const idx = db.state.npcs.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "NPC não encontrado." });
      return;
    }
    const updatedNpc: CampaignNpc = {
      ...db.state.npcs[idx],
      ...req.body,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    db.state.npcs[idx] = updatedNpc;
    // Sync bond names if NPC name changed
    for (const bond of db.state.bonds) {
      if (bond.sourceId === updatedNpc.id) bond.sourceName = updatedNpc.name;
      if (bond.targetId === updatedNpc.id) bond.targetName = updatedNpc.name;
    }
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ npc: updatedNpc });
  });

  app.delete("/api/gm/npcs/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    db.state.npcs = db.state.npcs.filter((n) => n.id !== req.params.id);
    db.state.bonds = db.state.bonds.filter(
      (b) => b.sourceId !== req.params.id && b.targetId !== req.params.id
    );
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  app.post("/api/gm/locations", requireGm, async (req, res) => {
    const db = await loadDb();
    const body = req.body as Omit<CampaignLocation, "id" | "updatedAt">;
    const location: CampaignLocation = {
      ...body,
      id: `loc-${crypto.randomUUID().slice(0, 8)}`,
      updatedAt: new Date().toISOString(),
    };
    db.state.locations.unshift(location);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ location });
  });

  app.put("/api/gm/locations/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const idx = db.state.locations.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Local não encontrado." });
      return;
    }
    db.state.locations[idx] = {
      ...db.state.locations[idx],
      ...req.body,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ location: db.state.locations[idx] });
  });

  app.delete("/api/gm/locations/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    db.state.locations = db.state.locations.filter((l) => l.id !== req.params.id);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  app.post("/api/gm/notes", requireGm, async (req, res) => {
    const db = await loadDb();
    const body = req.body as Omit<CampaignNote, "id" | "updatedAt">;
    const note: CampaignNote = {
      ...body,
      id: `note-${crypto.randomUUID().slice(0, 8)}`,
      updatedAt: new Date().toISOString(),
    };
    db.state.notes.unshift(note);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ note });
  });

  app.put("/api/gm/notes/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    const idx = db.state.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Anotação não encontrada." });
      return;
    }
    db.state.notes[idx] = {
      ...db.state.notes[idx],
      ...req.body,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ note: db.state.notes[idx] });
  });

  app.delete("/api/gm/notes/:id", requireGm, async (req, res) => {
    const db = await loadDb();
    db.state.notes = db.state.notes.filter((n) => n.id !== req.params.id);
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  /**
   * GM Full Campaign Export / Import JSON
   */
  app.get("/api/gm/export", requireGm, async (_req, res) => {
    const db = await loadDb();
    res.json({
      exportedAt: new Date().toISOString(),
      state: db.state,
    });
  });

  app.post("/api/gm/import", requireGm, async (req, res) => {
    const db = await loadDb();
    const incoming = req.body?.state as CampaignState | undefined;
    if (!incoming || !Array.isArray(incoming.characters) || !Array.isArray(incoming.players)) {
      res.status(400).json({ error: "Arquivo de backup inválido." });
      return;
    }
    db.state = incoming;
    await saveDb(db);
    broadcastState(db, "state_sync");
    res.json({ ok: true });
  });

  // Serve production frontend if built
  const distPath = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/ws")) {
        next();
        return;
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    const url = new URL(req.url || "/ws", "http://localhost");
    const token = url.searchParams.get("token") || "";
    const session = sessions.get(token) ?? null;

    const client: ConnectedClient = { ws, session };
    clients.add(client);

    if (session) {
      const db = await loadDb();
      ws.send(
        JSON.stringify({
          type: "state_sync",
          state: sanitizeStateForRole(db.state, session),
          onlineUsers: getOnlinePresence(),
        })
      );
      broadcastPresence();
    }

    ws.on("message", async (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; token?: string };
        if (msg.type === "auth" && msg.token) {
          const found = sessions.get(msg.token) ?? null;
          client.session = found;
          if (found) {
            const db = await loadDb();
            ws.send(
              JSON.stringify({
                type: "state_sync",
                state: sanitizeStateForRole(db.state, found),
                onlineUsers: getOnlinePresence(),
              })
            );
            broadcastPresence();
          }
        }
      } catch {
        // Ignore malformed ws messages
      }
    });

    ws.on("close", () => {
      clients.delete(client);
      broadcastPresence();
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[CAPITOL RPG SERVER] Rodando em http://localhost:${PORT}`);
  });

  function gracefulShutdown() {
    for (const client of wss.clients) {
      client.terminate();
    }
    wss.close();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 150).unref();
  }

  process.on("SIGTERM", gracefulShutdown);
  process.on("SIGINT", gracefulShutdown);
}

startServer().catch((err) => {
  console.error("Erro ao iniciar servidor Capitol RPG:", err);
  process.exit(1);
});
