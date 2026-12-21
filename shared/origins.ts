import type { SurvivorAbility } from "./rpg.ts";

export interface OriginDefinition {
  id: string;
  name: string;
  summary: string;
  /** Skill IDs from CAPITOL_SKILLS automatically trained by this Origin */
  trainedSkills: string[];
  /**
   * Extra free skill choices granted when the book origin specifies "choice of GM/player"
   * (e.g. Amnésico = 2) or when one of its book skills (like Ocultismo/Pilotagem) isn't on the 26-skill sheet.
   */
  extraSkillChoices?: number;
  missingBookSkillNote?: string;
  powerName: string;
  powerPeCost: number;
  powerRollBonus?: number;
  powerDescription: string;
  /** Passive stat modifiers automatically applied by calculateSurvivorStats */
  passiveEffects?: {
    defenseBonus?: number; // Policial (+2 Defesa)
    pvPerStage?: number; // Desgarrado (+1 PV por estágio)
    flatPeBonus?: number; // Universitário (+1 PE + 1 nos estágios ímpares >= 3)
    oddStagePeBonus?: boolean; // Universitário
    peLimitBonus?: number; // Universitário (+1 Limite de PE por turno)
    sanPerStage?: number; // Vítima (+1 SAN por estágio)
    halfInitialSan?: boolean; // Cultista Arrependido (metade da Sanidade normal)
  };
}

/**
 * Complete catalog of Origins extracted directly from the uploaded rulebook pages.
 */
export const SURVIVOR_ORIGINS: OriginDefinition[] = [
  {
    id: "academico",
    name: "Acadêmico",
    summary:
      "Pesquisador ou professor universitário cujos estudos tocaram em assuntos misteriosos.",
    trainedSkills: ["ciencias", "investigacao"],
    powerName: "Saber é Poder",
    powerPeCost: 2,
    powerRollBonus: 5,
    powerDescription:
      "Quando faz um teste usando Intelecto, você pode gastar 2 PE para receber +5 nesse teste.",
  },
  {
    id: "agente_saude",
    name: "Agente de Saúde",
    summary:
      "Enfermeiro, farmacêutico, médico, psicólogo ou socorrista treinado no atendimento de emergências.",
    trainedSkills: ["intuicao", "medicina"],
    powerName: "Técnica Medicinal",
    powerPeCost: 0,
    powerDescription:
      "Sempre que cura um personagem, você adiciona seu Intelecto no total de PV curados.",
  },
  {
    id: "amnesico",
    name: "Amnésico",
    summary:
      "Perdeu a maior parte da memória; sabe apenas o próprio nome, ou nem isso.",
    trainedSkills: [],
    extraSkillChoices: 2,
    missingBookSkillNote: "+2 perícias livres (à escolha do Mestre/Jogador)",
    powerName: "Vislumbres do Passado",
    powerPeCost: 0,
    powerDescription:
      "Uma vez por sessão, pode fazer um teste de Intelecto (DT 10) para reconhecer pessoas ou lugares familiares; se passar, recebe 1d4 PE temporários e uma informação útil.",
  },
  {
    id: "artista",
    name: "Artista",
    summary:
      "Ator, músico, escritor, dançarino ou influenciador marcado por uma inspiração incomum.",
    trainedSkills: ["artes", "enganacao"],
    powerName: "Magnum Opus",
    powerPeCost: 0,
    powerRollBonus: 5,
    powerDescription:
      "Famoso por uma obra: 1x por missão, um personagem em cena o reconhece, concedendo +5 em testes de Presença e perícias de Presença contra ele.",
  },
  {
    id: "atleta",
    name: "Atleta",
    summary:
      "Competidor de esporte individual ou em equipe acostumado a superar limites físicos.",
    trainedSkills: ["acrobacia", "atletismo"],
    powerName: "110%",
    powerPeCost: 2,
    powerRollBonus: 5,
    powerDescription:
      "Quando faz um teste de perícia usando Força ou Agilidade (exceto Luta e Pontaria), pode gastar 2 PE para receber +5 nesse teste.",
  },
  {
    id: "chef",
    name: "Chef",
    summary:
      "Cozinheiro amador ou profissional capaz de preparar refeições revigorantes em qualquer lugar.",
    trainedSkills: ["fortitude", "profissao"],
    powerName: "Ingrediente Secreto",
    powerPeCost: 0,
    powerDescription:
      "Em cenas de interlúdio, ao cozinhar um prato especial, você e o grupo recebem o benefício de dois pratos.",
  },
  {
    id: "criminoso",
    name: "Criminoso",
    summary:
      "Vivia fora da lei como batedor de carteiras, contrabandista ou membro de facção.",
    trainedSkills: ["crime", "furtividade"],
    powerName: "O Crime Compensa",
    powerPeCost: 0,
    powerDescription:
      "No final de uma missão, escolha um item encontrado; na próxima missão ele não conta no seu limite de itens.",
  },
  {
    id: "cultista_arrependido",
    name: "Cultista Arrependido",
    summary:
      "Fez parte de um culto no passado, mas abriu os olhos e agora luta pelo lado certo.",
    trainedSkills: ["religiao"],
    extraSkillChoices: 1,
    missingBookSkillNote: "Religião + 1 perícia substituta de Ocultismo",
    powerName: "Traços do Outro Lado",
    powerPeCost: 0,
    powerDescription:
      "Possui um poder paranormal à escolha, porém começa com metade da Sanidade normal da classe.",
    passiveEffects: {
      halfInitialSan: true,
    },
  },
  {
    id: "desgarrado",
    name: "Desgarrado",
    summary:
      "Vivia fora das normas da sociedade; a vida sem confortos modernos o deixou mais resistente.",
    trainedSkills: ["fortitude", "sobrevivencia"],
    powerName: "Calejado (Origem)",
    powerPeCost: 0,
    powerDescription:
      "A vida dura calejou seu corpo: você recebe +1 PV adicional no 1º Estágio e a cada novo Estágio.",
    passiveEffects: {
      pvPerStage: 1,
    },
  },
  {
    id: "engenheiro",
    name: "Engenheiro",
    summary:
      "Engenheiro profissional ou inventor de garagem que coloca a mão na massa.",
    trainedSkills: ["profissao", "tecnologia"],
    powerName: "Ferramentas Favoritas",
    powerPeCost: 0,
    powerDescription:
      "Um item à sua escolha (exceto armas) conta como uma categoria abaixo para você.",
  },
  {
    id: "executivo",
    name: "Executivo",
    summary:
      "Administrador, advogado, contador ou analista acostumado a burocracia e otimização.",
    trainedSkills: ["diplomacia", "profissao"],
    powerName: "Processo Otimizado",
    powerPeCost: 2,
    powerRollBonus: 5,
    powerDescription:
      "Sempre que faz um teste de perícia durante um teste estendido ou para revisar documentos, pode pagar 2 PE para receber +5 nesse teste.",
  },
  {
    id: "magnata",
    name: "Magnata",
    summary:
      "Possui muito dinheiro, patrimônio ou influência herdada de grandes famílias.",
    trainedSkills: ["diplomacia"],
    extraSkillChoices: 1,
    missingBookSkillNote: "Diplomacia + 1 perícia substituta de Pilotagem",
    powerName: "Patrocinador",
    powerPeCost: 0,
    powerDescription:
      "Seu limite de crédito e influência com patrocinadores é sempre considerado um grau acima do atual.",
  },
  {
    id: "mercenario",
    name: "Mercenário",
    summary:
      "Soldado de aluguel experiente em escoltas, vigilância armada e confrontos diretos.",
    trainedSkills: ["iniciativa", "intimidacao"],
    powerName: "Posição de Combate",
    powerPeCost: 2,
    powerDescription:
      "No primeiro turno de cada cena de ação, você pode gastar 2 PE para receber uma ação de movimento adicional.",
  },
  {
    id: "militar",
    name: "Militar",
    summary:
      "Serviu em uma força militar com treinamento intensivo em tática e armas de fogo.",
    trainedSkills: ["pontaria", "tatica"],
    powerName: "Para Bellum",
    powerPeCost: 0,
    powerDescription:
      "Você recebe +2 em rolagens de dano com armas de fogo / disparo.",
  },
  {
    id: "operario",
    name: "Operário",
    summary:
      "Pedreiro, minerador, industriário ou operador de máquinas com visão pragmática e braçal.",
    trainedSkills: ["fortitude", "profissao"],
    powerName: "Ferramenta de Trabalho",
    powerPeCost: 0,
    powerDescription:
      "Escolha uma arma simples ou tática usada como ferramenta (ex: picareta, marreta): recebe +1 em ataque, dano e margem de ameaça com ela.",
  },
  {
    id: "policial",
    name: "Policial",
    summary:
      "Fez parte de uma força de segurança ou patrulha, treinado para manter guarda constante.",
    trainedSkills: ["percepcao", "pontaria"],
    powerName: "Patrulha",
    powerPeCost: 0,
    powerDescription: "Treinamento tático defensivo: você recebe +2 em Defesa.",
    passiveEffects: {
      defenseBonus: 2,
    },
  },
  {
    id: "religioso",
    name: "Religioso",
    summary:
      "Devoto, conselheiro ou sacerdote dedicado a auxiliar pessoas em crise espiritual.",
    trainedSkills: ["religiao", "vontade"],
    powerName: "Acalentar",
    powerPeCost: 0,
    powerDescription:
      "Recebe +5 em testes de Religião para acalmar. Quando acalma alguém, ela recupera 1d6 + sua Presença pontos de Sanidade.",
  },
  {
    id: "servidor_publico",
    name: "Servidor Público",
    summary:
      "Possuía carreira em órgão governamental lidando com atendimento e cooperação civil.",
    trainedSkills: ["intuicao", "vontade"],
    powerName: "Espírito Cívico",
    powerPeCost: 1,
    powerRollBonus: 2,
    powerDescription:
      "Sempre que faz um teste para ajudar um aliado, você pode gastar 1 PE para aumentar o bônus concedido em +2.",
  },
  {
    id: "teorico_conspiracao",
    name: "Teórico da Conspiração",
    summary:
      "Investigou a fundo segredos ocultos do governo e anomalias que ninguém mais acreditava.",
    trainedSkills: ["investigacao"],
    extraSkillChoices: 1,
    missingBookSkillNote: "Investigação + 1 perícia substituta de Ocultismo",
    powerName: "Eu Já Sabia",
    powerPeCost: 0,
    powerDescription:
      "Não se abala facilmente com anomalias: você recebe resistência a dano mental igual ao seu Intelecto.",
  },
  {
    id: "ti",
    name: "T.I.",
    summary:
      "Programador, engenheiro de software ou especialista em sistemas informatizados e redes.",
    trainedSkills: ["investigacao", "tecnologia"],
    powerName: "Motor de Busca",
    powerPeCost: 2,
    powerDescription:
      "Sempre que tiver acesso a rede/terminal, pode gastar 2 PE para substituir um teste de perícia qualquer por um teste de Tecnologia.",
  },
  {
    id: "trabalhador_rural",
    name: "Trabalhador Rural",
    summary:
      "Trabalhava no campo, florestas ou áreas isoladas como fazendeiro, pescador ou rastreador.",
    trainedSkills: ["adestramento", "sobrevivencia"],
    powerName: "Desbravador",
    powerPeCost: 2,
    powerRollBonus: 5,
    powerDescription:
      "Ao fazer um teste de Adestramento ou Sobrevivência, pode gastar 2 PE para receber +5. Não sofre penalidade em terreno difícil.",
  },
  {
    id: "trambiqueiro",
    name: "Trambiqueiro",
    summary:
      "Vivia de pequenos golpes, lábia rápida, jogatina ilegal e improviso social.",
    trainedSkills: ["crime", "enganacao"],
    powerName: "Impostor",
    powerPeCost: 2,
    powerDescription:
      "Uma vez por cena, pode gastar 2 PE para substituir um teste de perícia qualquer por um teste de Enganação.",
  },
  {
    id: "universitario",
    name: "Universitário",
    summary:
      "Estudante dedicado de faculdade com grande fôlego mental e capacidade de aprendizado.",
    trainedSkills: ["atualidades", "investigacao"],
    powerName: "Dedicação",
    powerPeCost: 0,
    powerDescription:
      "Recebe +1 PE máximo adicional (+1 nos estágios ímpares) e seu Limite de PE por turno aumenta em +1.",
    passiveEffects: {
      flatPeBonus: 1,
      oddStagePeBonus: true,
      peLimitBonus: 1,
    },
  },
  {
    id: "vitima",
    name: "Vítima",
    summary:
      "Sobreviveu a um evento traumático no passado e decidiu lutar para impedir que outros sofram o mesmo.",
    trainedSkills: ["reflexos", "vontade"],
    powerName: "Cicatrizes Psicológicas",
    powerPeCost: 0,
    powerDescription:
      "Sua mente criou casca após o trauma: você recebe +1 de Sanidade máxima no 1º Estágio e a cada novo Estágio.",
    passiveEffects: {
      sanPerStage: 1,
    },
  },
];

export function findOriginDefinition(
  originIdOrName?: string
): OriginDefinition | undefined {
  if (!originIdOrName) return undefined;
  const norm = originIdOrName
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return SURVIVOR_ORIGINS.find((o) => {
    const idMatch = o.id.toLowerCase() === norm;
    const nameNorm = o.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return idMatch || nameNorm === norm;
  });
}

export function buildOriginAbility(origin: OriginDefinition): SurvivorAbility {
  return {
    id: `ab-origin-${origin.id}`,
    name: `${origin.powerName} (${origin.name})`,
    path: `Origem • ${origin.name}`,
    stageRequired: 1,
    peCost: origin.powerPeCost,
    rollBonus: origin.powerRollBonus,
    description: origin.powerDescription,
  };
}
