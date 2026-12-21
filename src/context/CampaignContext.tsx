import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  ActiveSceneState,
  ArenaAnnouncement,
  AttributeKey,
  AuthSession,
  CampaignState,
  CharacterSheet,
  DiceRollEntry,
  ExtendedChallengeState,
  InitiativeState,
  SponsorDropEvent,
  SurvivorAbility,
} from "../../shared/rpg";
import {
  playAbilitySpendSound,
  playCannonBoomSound,
  playParachuteChimeSound,
  playSirenAlertSound,
  playTurnAlertSound,
  playWhisperSound,
} from "@/lib/soundEffects";

export interface PublicRosterPlayer {
  id: string;
  name: string;
  username: string;
  accentColor: string;
  characterName: string;
  district: string;
  portraitUrl: string;
}

export interface PublicRosterInfo {
  campaignName: string;
  campaignSubtitle: string;
  currentSessionLabel: string;
  gmDisplayName: string;
  allowPlayerSelfRegister?: boolean;
  players: PublicRosterPlayer[];
}

export interface PlayerRegistrationPayload {
  playerName: string;
  username: string;
  accessCode: string;
  characterName: string;
  concept: string;
  appearance: string;
  district: string;
  districtDetail: string;
  portraitUrl: string;
  attributes: CharacterSheet["attributes"];
  origin: string;
  selectedSkillIds: string[];
}

export interface OnlinePresenceUser {
  role: "gm" | "player";
  displayName: string;
  characterId?: string;
}

export interface AbilityUsedNotice {
  characterId: string;
  characterName: string;
  abilityName: string;
  peCost: number;
  rollBonus: number;
}

export interface TurnBannerNotice {
  combatantId: string;
  name: string;
  kind: "character" | "villain";
  characterId?: string;
  portraitUrl?: string;
  round: number;
  turnIndex: number;
  totalCombatants: number;
  initiative: number;
}

interface RollRequestPayload {
  characterId?: string;
  npcId?: string;
  villainName?: string;
  rollType: "skill" | "attribute" | "manual" | "notation";
  notation?: string;
  skillId?: string;
  attributeKey?: AttributeKey;
  bonusDice?: number;
  extraModifier?: number;
  manualSides?: number;
  manualCount?: number;
  manualMode?: "sum" | "highest" | "lowest";
  critThreat?: number;
  customLabel?: string;
  isSecret?: boolean;
}

interface CampaignContextValue {
  session: AuthSession | null;
  state: CampaignState | null;
  roster: PublicRosterInfo | null;
  onlineUsers: OnlinePresenceUser[];
  wsConnected: boolean;
  latestToastRoll: DiceRollEntry | null;
  dismissToastRoll: () => void;
  abilityNotice: AbilityUsedNotice | null;
  dismissAbilityNotice: () => void;
  turnNotice: TurnBannerNotice | null;
  dismissTurnNotice: () => void;
  activeArenaAlert: ArenaAnnouncement | null;
  dismissArenaAlert: () => void;
  activeSponsorDrop: SponsorDropEvent | null;
  dismissSponsorDrop: () => void;
  dismissedHandoutId: string | null;
  dismissCurrentHandout: () => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  unreadChatCount: number;
  overlay3dDice: boolean;
  toggleOverlay3dDice: () => void;
  theme: "dark" | "light";
  toggleTheme: () => void;
  soundMuted: boolean;
  toggleSoundMuted: () => void;
  sheetPaperMode: "paper" | "tactical";
  toggleSheetPaperMode: () => void;
  loading: boolean;
  loginAsGm: (password: string) => Promise<void>;
  loginAsPlayer: (usernameOrId: string, accessCode: string) => Promise<void>;
  registerPlayer: (payload: PlayerRegistrationPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshRoster: () => Promise<void>;
  updateCharacter: (
    characterId: string,
    patch: Partial<CharacterSheet>
  ) => Promise<void>;
  useAbility: (
    characterId: string,
    abilityId: string
  ) => Promise<SurvivorAbility>;
  updateInitiative: (patch: Partial<InitiativeState>) => Promise<void>;
  rollAllInitiative: () => Promise<void>;
  updateScene: (patch: Partial<ActiveSceneState>) => Promise<void>;
  updateChallenge: (patch: Partial<ExtendedChallengeState>) => Promise<void>;
  sendChatMessage: (recipientId: string, content: string) => Promise<void>;
  projectHandout: (payload: {
    clear?: boolean;
    title?: string;
    description?: string;
    imageUrl?: string;
  }) => Promise<void>;
  rollDice: (payload: RollRequestPayload) => Promise<DiceRollEntry>;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
}

const CampaignContext = createContext<CampaignContextValue | null>(null);

const SESSION_STORAGE_KEY = "capitol_rpg_session_token";
const THEME_STORAGE_KEY = "capitol_rpg_theme";
const SHEET_MODE_STORAGE_KEY = "capitol_rpg_sheet_mode";
const SOUND_MUTED_STORAGE_KEY = "capitol_rpg_sound_muted";
const OVERLAY_3D_STORAGE_KEY = "capitol_rpg_overlay_3d";

export function CampaignProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [state, setState] = useState<CampaignState | null>(null);
  const [roster, setRoster] = useState<PublicRosterInfo | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<OnlinePresenceUser[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [latestToastRoll, setLatestToastRoll] = useState<DiceRollEntry | null>(
    null
  );
  const [abilityNotice, setAbilityNotice] = useState<AbilityUsedNotice | null>(
    null
  );
  const [turnNotice, setTurnNotice] = useState<TurnBannerNotice | null>(null);
  const [activeArenaAlert, setActiveArenaAlert] =
    useState<ArenaAnnouncement | null>(null);
  const [activeSponsorDrop, setActiveSponsorDrop] =
    useState<SponsorDropEvent | null>(null);
  const [dismissedHandoutId, setDismissedHandoutId] = useState<string | null>(
    null
  );
  const [chatOpen, setChatOpenState] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [overlay3dDice, setOverlay3dDice] = useState<boolean>(() => {
    const saved = localStorage.getItem(OVERLAY_3D_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  });
  const [loading, setLoading] = useState(true);

  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" ? "light" : "dark";
  });

  const [soundMuted, setSoundMuted] = useState<boolean>(() => {
    return localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === "true";
  });

  const [sheetPaperMode, setSheetPaperMode] = useState<"paper" | "tactical">(
    () => {
      const saved = localStorage.getItem(SHEET_MODE_STORAGE_KEY);
      return saved === "tactical" ? "tactical" : "paper";
    }
  );

  const tokenRef = useRef<string | null>(
    localStorage.getItem(SESSION_STORAGE_KEY)
  );
  const toastTimerRef = useRef<number | null>(null);
  const abilityTimerRef = useRef<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const lastShownRollIdRef = useRef<string | null>(null);
  const soundMutedRef = useRef<boolean>(soundMuted);
  soundMutedRef.current = soundMuted;
  const chatOpenRef = useRef<boolean>(chatOpen);
  chatOpenRef.current = chatOpen;

  const setChatOpen = useCallback((open: boolean) => {
    setChatOpenState(open);
    if (open) setUnreadChatCount(0);
  }, []);

  const toggleOverlay3dDice = useCallback(() => {
    setOverlay3dDice((prev) => {
      const next = !prev;
      localStorage.setItem(OVERLAY_3D_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const dismissArenaAlert = useCallback(() => {
    setActiveArenaAlert(null);
  }, []);

  const dismissSponsorDrop = useCallback(() => {
    setActiveSponsorDrop(null);
  }, []);

  const dismissCurrentHandout = useCallback(() => {
    if (state?.activeHandout?.id) {
      setDismissedHandoutId(state.activeHandout.id);
    }
  }, [state?.activeHandout?.id]);

  // Sync theme with activeScene.themeSync when GM sets a synchronized scene mood ("dark" | "light")
  const sceneThemeSync = state?.activeScene?.themeSync;
  useEffect(() => {
    if (sceneThemeSync === "dark" || sceneThemeSync === "light") {
      setTheme(sceneThemeSync);
    }
  }, [sceneThemeSync]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleSoundMuted = useCallback(() => {
    setSoundMuted((prev) => {
      const next = !prev;
      localStorage.setItem(SOUND_MUTED_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const dismissToastRoll = useCallback(() => {
    setLatestToastRoll(null);
  }, []);

  const dismissAbilityNotice = useCallback(() => {
    setAbilityNotice(null);
  }, []);

  const dismissTurnNotice = useCallback(() => {
    setTurnNotice(null);
  }, []);

  const showRollToast = useCallback((roll: DiceRollEntry) => {
    if (lastShownRollIdRef.current === roll.id) {
      return;
    }
    lastShownRollIdRef.current = roll.id;
    setLatestToastRoll(roll);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setLatestToastRoll(null);
    }, 6500);
  }, []);

  const showAbilityToast = useCallback((notice: AbilityUsedNotice) => {
    setAbilityNotice(notice);
    playAbilitySpendSound(soundMutedRef.current);
    if (abilityTimerRef.current) {
      window.clearTimeout(abilityTimerRef.current);
    }
    abilityTimerRef.current = window.setTimeout(() => {
      setAbilityNotice(null);
    }, 4500);
  }, []);

  const showTurnToast = useCallback((notice: TurnBannerNotice) => {
    setTurnNotice(notice);
    if (turnTimerRef.current) {
      window.clearTimeout(turnTimerRef.current);
    }
    turnTimerRef.current = window.setTimeout(() => {
      setTurnNotice(null);
    }, 5500);
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init?: RequestInit): Promise<T> => {
      const headers = new Headers(init?.headers || {});
      if (!headers.has("Content-Type") && init?.body) {
        headers.set("Content-Type", "application/json");
      }
      if (tokenRef.current) {
        headers.set("Authorization", `Bearer ${tokenRef.current}`);
      }

      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Erro HTTP ${res.status}`);
      }
      return data as T;
    },
    []
  );

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    // If the GM clicks the global theme toggle while scene mood sync is active, also sync it to the table!
    if (
      session?.role === "gm" &&
      state?.activeScene &&
      state.activeScene.themeSync !== "none"
    ) {
      apiFetch("/api/gm/scene", {
        method: "PUT",
        body: JSON.stringify({ themeSync: nextTheme }),
      }).catch(() => {});
    }
  }, [apiFetch, session?.role, state?.activeScene, theme]);

  const toggleSheetPaperMode = useCallback(() => {
    setSheetPaperMode((prev) => {
      const next = prev === "paper" ? "tactical" : "paper";
      localStorage.setItem(SHEET_MODE_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const refreshRoster = useCallback(async () => {
    try {
      const info = await apiFetch<PublicRosterInfo>("/api/public/roster");
      setRoster(info);
    } catch {
      // Server may still be starting
    }
  }, [apiFetch]);

  useEffect(() => {
    let active = true;
    async function boot() {
      await refreshRoster();
      const savedToken = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!savedToken) {
        if (active) setLoading(false);
        return;
      }
      tokenRef.current = savedToken;
      try {
        const data = await apiFetch<{
          session: AuthSession;
          state: CampaignState;
          onlineUsers: OnlinePresenceUser[];
        }>("/api/auth/me");
        if (active) {
          setSession(data.session);
          setState(data.state);
          setOnlineUsers(data.onlineUsers || []);
        }
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        tokenRef.current = null;
      } finally {
        if (active) setLoading(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, [apiFetch, refreshRoster]);

  useEffect(() => {
    if (!session?.token) {
      setWsConnected(false);
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    function connect() {
      if (unmounted || !session?.token) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(
        session.token
      )}`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.state) {
            setState(payload.state);
            if (payload.onlineUsers) {
              setOnlineUsers(payload.onlineUsers);
            }

            if (payload.type === "dice_rolled" && payload.meta?.rollId) {
              const rolledEntry = (
                payload.state.diceHistory as DiceRollEntry[]
              )?.find((r) => r.id === payload.meta.rollId);
              if (rolledEntry) {
                showRollToast(rolledEntry);
              }
            } else if (
              payload.type === "ability_used" &&
              payload.meta?.abilityName
            ) {
              showAbilityToast(payload.meta as AbilityUsedNotice);
            } else if (
              payload.type === "initiative_updated" &&
              payload.meta?.turnNotice
            ) {
              const notice = payload.meta.turnNotice as TurnBannerNotice;
              showTurnToast(notice);
              if (
                notice.characterId &&
                notice.characterId === session.characterId
              ) {
                playTurnAlertSound(soundMutedRef.current);
              }
            } else if (
              payload.type === "arena_event" &&
              payload.state.latestArenaEvent
            ) {
              const ev = payload.state.latestArenaEvent as ArenaAnnouncement;
              setActiveArenaAlert(ev);
              if (ev.style === "cannon") {
                playCannonBoomSound(soundMutedRef.current);
              } else {
                playSirenAlertSound(soundMutedRef.current);
              }
            } else if (
              payload.type === "sponsor_drop" &&
              payload.state.latestSponsorDrop
            ) {
              const drop = payload.state.latestSponsorDrop as SponsorDropEvent;
              setActiveSponsorDrop(drop);
              playParachuteChimeSound(soundMutedRef.current);
            } else if (payload.type === "handout_updated") {
              if (!payload.meta?.cleared) {
                setDismissedHandoutId(null);
              }
            } else if (payload.type === "chat_message") {
              const visibleMsgs = payload.state.chatMessages || [];
              const newest = visibleMsgs[visibleMsgs.length - 1];
              if (newest?.id === payload.meta?.messageId) {
                if (!chatOpenRef.current) {
                  setUnreadChatCount((c) => c + 1);
                }
                if (newest.recipientId !== "all") {
                  playWhisperSound(soundMutedRef.current);
                }
              }
            }
          } else if (
            payload.type === "presence_update" &&
            payload.onlineUsers
          ) {
            setOnlineUsers(payload.onlineUsers);
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [
    session?.characterId,
    session?.token,
    showAbilityToast,
    showRollToast,
    showTurnToast,
  ]);

  const loginAsGm = useCallback(
    async (password: string) => {
      const data = await apiFetch<{
        session: AuthSession;
        state: CampaignState;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ role: "gm", secret: password }),
      });
      tokenRef.current = data.session.token;
      localStorage.setItem(SESSION_STORAGE_KEY, data.session.token);
      setSession(data.session);
      setState(data.state);
    },
    [apiFetch]
  );

  const loginAsPlayer = useCallback(
    async (usernameOrId: string, accessCode: string) => {
      const data = await apiFetch<{
        session: AuthSession;
        state: CampaignState;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          role: "player",
          usernameOrId,
          secret: accessCode,
        }),
      });
      tokenRef.current = data.session.token;
      localStorage.setItem(SESSION_STORAGE_KEY, data.session.token);
      setSession(data.session);
      setState(data.state);
    },
    [apiFetch]
  );

  const registerPlayer = useCallback(
    async (payload: PlayerRegistrationPayload) => {
      const data = await apiFetch<{
        session: AuthSession;
        state: CampaignState;
      }>("/api/public/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      tokenRef.current = data.session.token;
      localStorage.setItem(SESSION_STORAGE_KEY, data.session.token);
      setSession(data.session);
      setState(data.state);
    },
    [apiFetch]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }
    tokenRef.current = null;
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setState(null);
    await refreshRoster();
  }, [apiFetch, refreshRoster]);

  const updateCharacter = useCallback(
    async (characterId: string, patch: Partial<CharacterSheet>) => {
      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          characters: prev.characters.map((c) =>
            c.id === characterId ? { ...c, ...patch } : c
          ),
        };
      });

      const res = await apiFetch<{ character: CharacterSheet }>(
        `/api/characters/${characterId}`,
        {
          method: "PUT",
          body: JSON.stringify(patch),
        }
      );

      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          characters: prev.characters.map((c) =>
            c.id === characterId ? res.character : c
          ),
        };
      });
    },
    [apiFetch]
  );

  const useAbility = useCallback(
    async (
      characterId: string,
      abilityId: string
    ): Promise<SurvivorAbility> => {
      const res = await apiFetch<{
        character: CharacterSheet;
        ability: SurvivorAbility;
      }>(`/api/characters/${characterId}/use-ability`, {
        method: "POST",
        body: JSON.stringify({ abilityId }),
      });

      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          characters: prev.characters.map((c) =>
            c.id === characterId ? res.character : c
          ),
        };
      });
      return res.ability;
    },
    [apiFetch]
  );

  const updateInitiative = useCallback(
    async (patch: Partial<InitiativeState>) => {
      const res = await apiFetch<{ initiative: InitiativeState }>(
        "/api/gm/initiative",
        {
          method: "PUT",
          body: JSON.stringify(patch),
        }
      );
      setState((prev) =>
        prev ? { ...prev, initiative: res.initiative } : prev
      );
    },
    [apiFetch]
  );

  const rollAllInitiative = useCallback(async () => {
    const res = await apiFetch<{ initiative: InitiativeState }>(
      "/api/gm/initiative/roll-all",
      { method: "POST" }
    );
    setState((prev) => (prev ? { ...prev, initiative: res.initiative } : prev));
  }, [apiFetch]);

  const updateScene = useCallback(
    async (patch: Partial<ActiveSceneState>) => {
      const res = await apiFetch<{ activeScene: ActiveSceneState }>(
        "/api/gm/scene",
        {
          method: "PUT",
          body: JSON.stringify(patch),
        }
      );
      setState((prev) =>
        prev ? { ...prev, activeScene: res.activeScene } : prev
      );
    },
    [apiFetch]
  );

  const updateChallenge = useCallback(
    async (patch: Partial<ExtendedChallengeState>) => {
      const res = await apiFetch<{ extendedChallenge: ExtendedChallengeState }>(
        "/api/gm/challenge",
        {
          method: "PUT",
          body: JSON.stringify(patch),
        }
      );
      setState((prev) =>
        prev ? { ...prev, extendedChallenge: res.extendedChallenge } : prev
      );
    },
    [apiFetch]
  );

  const sendChatMessage = useCallback(
    async (recipientId: string, content: string) => {
      await apiFetch("/api/chat", {
        method: "POST",
        body: JSON.stringify({ recipientId, content }),
      });
    },
    [apiFetch]
  );

  const projectHandout = useCallback(
    async (payload: {
      clear?: boolean;
      title?: string;
      description?: string;
      imageUrl?: string;
    }) => {
      await apiFetch("/api/gm/handout", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    [apiFetch]
  );

  const rollDice = useCallback(
    async (payload: RollRequestPayload): Promise<DiceRollEntry> => {
      const res = await apiFetch<{ roll: DiceRollEntry }>("/api/dice/roll", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showRollToast(res.roll);
      return res.roll;
    },
    [apiFetch, showRollToast]
  );

  return (
    <CampaignContext.Provider
      value={{
        session,
        state,
        roster,
        onlineUsers,
        wsConnected,
        latestToastRoll,
        dismissToastRoll,
        abilityNotice,
        dismissAbilityNotice,
        turnNotice,
        dismissTurnNotice,
        activeArenaAlert,
        dismissArenaAlert,
        activeSponsorDrop,
        dismissSponsorDrop,
        dismissedHandoutId,
        dismissCurrentHandout,
        chatOpen,
        setChatOpen,
        unreadChatCount,
        overlay3dDice,
        toggleOverlay3dDice,
        theme,
        toggleTheme,
        soundMuted,
        toggleSoundMuted,
        sheetPaperMode,
        toggleSheetPaperMode,
        loading,
        loginAsGm,
        loginAsPlayer,
        registerPlayer,
        logout,
        refreshRoster,
        updateCharacter,
        useAbility,
        updateInitiative,
        rollAllInitiative,
        updateScene,
        updateChallenge,
        sendChatMessage,
        projectHandout,
        rollDice,
        apiFetch,
      }}
    >
      {children}
    </CampaignContext.Provider>
  );
}

export function useCampaign() {
  const ctx = useContext(CampaignContext);
  if (!ctx) {
    throw new Error("useCampaign deve ser usado dentro de CampaignProvider");
  }
  return ctx;
}
