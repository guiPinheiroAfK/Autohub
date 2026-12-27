// AutoDash V4 — as cores e a luz de cada ambiente (pista × hora × névoa × clima), e quem monta a paisagem dele.
import type { Scene } from "three"
import { type Hora, LUZES, type Luz, comNevoa, misturar } from "./hora"
import { type Clima, climaDe } from "./clima"
import { cenarioRodovia } from "./cenario-rodovia"
import type { NomeAmbiente, Pista } from "./pista"
import type { Altura, Mancha } from "./cenario-pecas"
import { leitoDoRio, serra } from "./cenario-serra"
import { litoral } from "./cenario-litoral"
import { porto } from "./cenario-porto"
import { sertao } from "./cenario-sertao"
import { cidade } from "./cenario-cidade"
import { toquio } from "./cenario-toquio"
import { QUARTO, quarto } from "./cenario-quarto"
import { SUBSOLO, subsolo } from "./cenario-subsolo"

export const CEU = { zenite: 0x4f8fd6, horizonte: 0xcfe4f4, morro: 0x7f9fae, morroLonge: 0xa9c2cf }

/**
 * Clima e paisagem de cada pista. O dia claro é o do Autódromo de Teste; a Serra é fim
 * de tarde na montanha: sol baixo e quente, céu alaranjado no horizonte, serras
 * recortadas perto da pista e mata de pinheiros. Só desenho.
 *
 * Tudo o que muda de uma pista para outra mora aqui (estudo 01-cenarios.md, passo 1):
 * quem desenha lê o ambiente e não pergunta o nome da pista.
 */
export interface Ambiente extends Luz {
  /** A hora em que a pista foi desenhada (a "Da pista" do lobby). */
  hora: Exclude<Hora, "pista">
  /** A hora não muda (a Rua do Porto é sempre noite). */
  horaFixa?: boolean
  alturaMorro: [number, number]   // perto, longe (m)
  distanciaMorro: [number, number] // além do raio da pista (m)
  aspero: number                   // 0 morro redondo, 1 serra recortada
  arvores: number; copa: number; nuvens: number
  /** Textura do chão em volta da pista (o plano, a faixa até o muro e o terreno). */
  chao: "grama" | "concreto" | "areia" | "restinga" | "terra" | "taco"
  /** Forma das árvores: pinheiro (o padrão), palmeira (Litoral) ou a árvore baixa da caatinga (Sertão). */
  arvore?: "pinheiro" | "palmeira" | "caatinga"
  /** Morros de topo plano (as chapadas do Sertão). */
  chapada?: boolean
  /** Horizonte de morros (redondos ou serra, por `aspero`) ou de prédios (cidade). */
  silhueta?: "morro" | "predios"
  /** Arquibancada e boxes na reta da largada (autódromo); a rua não tem. */
  boxes?: boolean
  /** Estrada, não autódromo: sem placas no muro, postos de fiscal, bandeiras nem torcida. */
  rodovia?: boolean
  /** As duas cores do muro, em faixas de 8 m. */
  muro?: [number, number]
  /** Até quantos metros além do muro (+6) as árvores são plantadas. */
  alcanceArvores: number
  /** Pontos onde o terreno desce em vez de subir (o leito do rio da Serra). */
  vales?: (p: Pista) => { x: number; y: number }[]
  /**
   * Peças que só este ambiente tem. Devolve as áreas onde não se planta árvore; as sombras
   * pintadas das peças vão para `manchas` (uma malha só, montada no fim). `escuro`: de noite,
   * com as luzes do cenário acesas.
   */
  extras?: (s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number], escuro: boolean, clima: Clima) => ((x: number, y: number) => boolean)[]
  /** Estação e tempo (clima.ts) com que este ambiente foi montado; sem: o verão seco da pista. */
  clima?: Clima
  /** Cores das copas (cada árvore sorteia uma): a estação pinta a mata. Sem: só `copa`. */
  copas?: number[]
  /**
   * Dentro de casa (o Quarto e o Subsolo, estudo 19): sem morro, nuvem, balão, mastro de bandeira,
   * pneu empilhado e placa de patrocínio no chão; o cenário fecha as paredes e põe o chão dele no
   * lugar do terreno. A hora, a névoa e o céu do clima não mudam a luz de dentro.
   */
  interior?: boolean
  /** Pé-direito (m acima da pista) de um interior coberto: nada mais alto nasce embaixo do teto. */
  teto?: number
  /** As cores do neon que a lataria reflete (reflexo.ts): a rua de Shibuya no lugar dos morros. */
  neonNoReflexo?: readonly number[]
  /** Sem a tela de proteção em cima do muro (tela3d.ts): a rua aberta, só a barreira. */
  semTela?: boolean
  /** O portão de serviço do guincho só na altura do muro, sem as folhas de grade (posto-guincho3d.ts `montarPortoes`). */
  portaoBaixo?: boolean
  /** Sem as placas de patrocínio no muro (dono, 27/12: o Quarto fica com cara de brinquedo, não de autódromo). */
  semPlacas?: boolean
}

export const AMBIENTES: Record<NomeAmbiente, Ambiente> = {
  dia: {
    ...CEU, alturaMorro: [140, 230], distanciaMorro: [600, 900], aspero: 0,
    sol: { cor: 0xffffff, forca: 1.6, pos: [300, 500, 200] }, ceuLuz: 0xdcefff, chaoLuz: 0x3c5a2a, hemisferio: 1.6, ambiente: 0.35,
    neblina: [300, 1400], arvores: 260, copa: 0x2f6b2f, nuvem: 0xffffff, nuvens: 14,
    chao: "grama", alcanceArvores: 60, hora: "tarde",
  },
  serra: {
    zenite: 0x35558f, horizonte: 0xf3c592, morro: 0x4a6158, morroLonge: 0x8f8aa3,
    alturaMorro: [190, 420], distanciaMorro: [380, 800], aspero: 0.75,
    sol: { cor: 0xffd29e, forca: 2.1, pos: [-420, 170, 260] }, ceuLuz: 0xffe0bd, chaoLuz: 0x31452a, hemisferio: 1.25, ambiente: 0.28,
    neblina: [260, 1300], arvores: 620, copa: 0x24502e, nuvem: 0xffe4cf, nuvens: 9,
    chao: "grama", alcanceArvores: 110, vales: leitoDoRio, extras: serra, hora: "por",
  },
  // Rua do Porto à noite (estudo 01-cenarios.md e paleta de CENARIOS.md §1.2). Sem luz
  // pontual e sem tone mapping (frentes 1 e 5): a lua é o "sol" fraco e azul, o céu e o
  // hemisfério deixam a noite azul e não preta, e o que brilha (janelas, postes, neon)
  // é cor própria do material, com halo aditivo no lugar de bloom.
  porto: {
    zenite: 0x070c22, horizonte: 0x243362, morro: 0x111833, morroLonge: 0x1a2347,
    alturaMorro: [55, 110], distanciaMorro: [380, 700], aspero: 0, silhueta: "predios",
    sol: { cor: 0xa9bcff, forca: 0.75, pos: [-250, 400, 150] }, ceuLuz: 0x5b6fb0, chaoLuz: 0x2a2433, hemisferio: 1.35, ambiente: 0.45,
    neblina: [140, 820], arvores: 0, copa: 0x1d3a2a, nuvem: 0x2a3560, nuvens: 0,
    chao: "concreto", alcanceArvores: 0, boxes: false, muro: [0xb4b9c2, 0xe8eaee], extras: porto,
    // circuito de rua: sem a tela, e o portão do guincho baixo (dono, 27/12, como o Centro)
    semTela: true, portaoBaixo: true,
    hora: "noite", horaFixa: true, escuro: true,
  },
  // Rodovia (trânsito, trafego.ts): a tarde do Autódromo, sem arquibancada nem boxes, com
  // guard-rail cinza; em volta, trechos de cidade, subúrbio, campo e mata como no 2D
  // (cenario-rodovia.ts)
  rodovia: {
    ...CEU, alturaMorro: [120, 260], distanciaMorro: [500, 900], aspero: 0.2,
    sol: { cor: 0xfff1dc, forca: 1.7, pos: [350, 420, -260] }, ceuLuz: 0xdcefff, chaoLuz: 0x3c5a2a, hemisferio: 1.55, ambiente: 0.35,
    neblina: [320, 1500], arvores: 1400, copa: 0x2f6b2f, nuvem: 0xffffff, nuvens: 16,
    chao: "grama", alcanceArvores: 140, hora: "tarde", boxes: false, muro: [0xc3c8cf, 0xa7adb5], rodovia: true,
    extras: (s, p, alt, manchas, _sol, escuro) => cenarioRodovia(s, p, alt, manchas, escuro),
  },
  // Litoral ao pôr do sol (estudo 01-cenarios.md, passo 4): o sol baixo sobre o mar, à
  // direita de quem anda na Orla; ilhas baixas no horizonte (os "morros"), praia só entre a
  // Orla e o mar, e para dentro restinga verde, palmeiras e moitas de mata (dono, 18/12).
  litoral: {
    zenite: 0x3a5d9a, horizonte: 0xf7b689, morro: 0x4f6a52, morroLonge: 0x8f95a6,
    alturaMorro: [30, 75], distanciaMorro: [700, 1150], aspero: 0.25,
    sol: { cor: 0xffc690, forca: 2.0, pos: [-160, 150, 460] }, ceuLuz: 0xffdcbc, chaoLuz: 0x6a553a, hemisferio: 1.3, ambiente: 0.3,
    neblina: [300, 1500], arvores: 650, copa: 0x3f7a35, nuvem: 0xffd3bd, nuvens: 10,
    chao: "restinga", arvore: "palmeira", alcanceArvores: 150, extras: litoral, hora: "por",
  },
  // Sertão de sol a pino (estudo 15-sertao.md): sol alto e forte, céu que clareia num horizonte
  // de poeira quente, chapadas cor de barro ao longe, terra vermelha e caatinga em volta
  sertao: {
    zenite: 0x3f86d6, horizonte: 0xeadbbd, morro: 0x9a6e4c, morroLonge: 0xb79c86,
    alturaMorro: [60, 110], distanciaMorro: [650, 1050], aspero: 0.1, chapada: true,
    sol: { cor: 0xfff0d2, forca: 1.85, pos: [180, 620, -140] }, ceuLuz: 0xf3e9d6, chaoLuz: 0x8a5e3a, hemisferio: 1.5, ambiente: 0.36,
    neblina: [380, 1750], arvores: 1100, copa: 0x8a8a74, nuvem: 0xffffff, nuvens: 5,
    chao: "terra", arvore: "caatinga", alcanceArvores: 170, extras: sertao, hora: "tarde",
    copas: [0x8a8a74, 0x7d7866, 0x9a927e, 0x6e7458, 0x857a62], // a seca (COPAS_CAATINGA.verao)
  },
  // Circuito do Centro à noite (estudo 19, frente 1; "nível NFS" como régua de capricho): o céu da
  // cidade puxa para o roxo da luz dos prédios no horizonte, a lua é o "sol" fraco e frio, e o que
  // brilha (janelas, postes, letreiros, faróis) é cor própria do material, como na Rua do Porto
  cidade: {
    zenite: 0x050818, horizonte: 0x2c2350, morro: 0x0d1130, morroLonge: 0x1b1d46,
    alturaMorro: [80, 170], distanciaMorro: [320, 650], aspero: 0, silhueta: "predios",
    sol: { cor: 0xb4c4ff, forca: 0.7, pos: [220, 420, -180] }, ceuLuz: 0x5d68ad, chaoLuz: 0x2d2433, hemisferio: 1.3, ambiente: 0.42,
    neblina: [150, 900], arvores: 0, copa: 0x1d3a2a, nuvem: 0x2a2a55, nuvens: 0,
    chao: "concreto", alcanceArvores: 0, boxes: false, muro: [0x9ea3ab, 0xd3d6db], extras: cidade,
    // aberto como Shibuya (dono, 27/12: "às vezes é bom o mapa não ter grades (o centro não deveria
    // ter), passa mais realidade"): a barreira de concreto e, atrás dela, a calçada e as lojas
    semTela: true, portaoBaixo: true,
    hora: "noite", horaFixa: true, escuro: true,
  },
  // Circuito de Shibuya (estudo 22, frente 3; dono, 26/12: "cidade pique Shibuya… neon e pá"): a
  // noite de Tóquio é mais clara e mais colorida que a do Centro. O céu baixo pega o magenta e o
  // ciano dos telões (a névoa roxa fecha cedo e esconde o fim das ruas), a lua quase some, e o que
  // brilha é cor própria do material, como no Centro. A barreira é a de circuito de rua, branca e
  // vermelha
  toquio: {
    zenite: 0x0a0620, horizonte: 0x3a1f52, morro: 0x140c2e, morroLonge: 0x26184a,
    alturaMorro: [110, 230], distanciaMorro: [300, 620], aspero: 0, silhueta: "predios",
    sol: { cor: 0xc8b8ff, forca: 0.62, pos: [-200, 420, 160] }, ceuLuz: 0x7a5cc0, chaoLuz: 0x35223f, hemisferio: 1.35, ambiente: 0.44,
    neblina: [120, 760], arvores: 0, copa: 0x1d3a2a, nuvem: 0x3a2a60, nuvens: 0,
    chao: "concreto", alcanceArvores: 0, boxes: false, muro: [0xe4e6ea, 0xd3192c], extras: toquio,
    semTela: true,
    neonNoReflexo: [0xff2d95, 0x00d1ff, 0xb04bff, 0xff3f5e, 0x3fe0ff, 0xffd23f, 0xff8a1f],
    hora: "noite", horaFixa: true, escuro: true,
  },
  // Autorama do Quarto: o quarto de noite, com o abajur aceso como "sol" (luz baixa, quente e de
  // lado), a luz do teto apagada e o chão de taco devolvendo o tom de madeira. Sem névoa de verdade
  // (o quarto inteiro cabe na vista); o "horizonte" é a cor das paredes
  quarto: {
    zenite: 0x3b3346, horizonte: 0x5e4c40, morro: 0x5e4c40, morroLonge: 0x5e4c40,
    alturaMorro: [0, 0], distanciaMorro: [600, 900], aspero: 0, silhueta: "predios", interior: true, teto: QUARTO.teto,
    sol: { cor: 0xffd49a, forca: 1.55, pos: [-320, 300, 260] }, ceuLuz: 0xffe3c4, chaoLuz: 0x6a4428, hemisferio: 1.05, ambiente: 0.38,
    neblina: [700, 2200], arvores: 0, copa: 0x2f6b2f, nuvem: 0xffffff, nuvens: 0,
    chao: "taco", alcanceArvores: 0, boxes: false, muro: [0xe8561c, 0xf08a24], extras: quarto, portaoBaixo: true, semPlacas: true,
    hora: "noite", horaFixa: true,
  },
  // Garagem do Subsolo: luz fria de tubo vindo do teto (o "sol" quase a pino, branco-azulado), o
  // concreto cinza, e a névoa escura fechando o fundo do andar. Faróis acesos (escuro)
  subsolo: {
    zenite: 0x1b1e23, horizonte: 0x23272d, morro: 0x23272d, morroLonge: 0x23272d,
    alturaMorro: [0, 0], distanciaMorro: [600, 900], aspero: 0, silhueta: "predios", interior: true, teto: SUBSOLO.alto,
    sol: { cor: 0xe2efff, forca: 0.95, pos: [240, 600, 170] }, ceuLuz: 0xd2e2ff, chaoLuz: 0x3c3e43, hemisferio: 1.15, ambiente: 0.46,
    neblina: [70, 420], arvores: 0, copa: 0x2f6b2f, nuvem: 0x23272d, nuvens: 0,
    chao: "concreto", alcanceArvores: 0, boxes: false, muro: [0xf1c21b, 0x26282c], extras: subsolo, portaoBaixo: true,
    hora: "noite", horaFixa: true, escuro: true,
  },
}

/**
 * O ambiente da pista na `hora` escolhida no lobby, com ou sem névoa leve (hora.ts). A hora
 * troca só céu, luz e névoa; morros, árvores, chão e peças continuam os da pista.
 */
export function ambienteDe(p: Pista, hora: Hora = "pista", nevoa = false, clima: Clima = climaDe("pista", "seco")): Ambiente {
  const base = AMBIENTES[p.def.ambiente ?? "dia"]
  let a = base
  if (hora !== "pista" && hora !== base.hora && !base.horaFixa) {
    const { fracaoNuvens = 1, ...luz } = LUZES[hora]
    a = { ...base, estrelas: false, escuro: false, ...luz, nuvens: Math.round(base.nuvens * fracaoNuvens) }
  }
  // dentro de casa a chuva e a névoa não fecham o céu (não se vê céu); a luz é a do ambiente
  if (base.interior) return a
  a = comClima(a, clima)
  return nevoa ? comNevoa(a) : a
}

/**
 * Cores das copas por estação (dono, 08/12: "outono, inverno, verão, primavera… mais de um
 * design para cada mapa"). O verão é a mata da pista; a primavera tem cerejeiras no meio, o
 * outono mistura ferrugem, laranja e amarelo com alguns pinheiros que não mudam, o inverno
 * seco escurece, a neve deixa a mata branca.
 */
export const COPAS: Record<Clima["estacao"] | "neve", number[]> = {
  verao: [],
  primavera: [0x3f8a3a, 0x4c9a40, 0x3a7d36, 0xf2a7c3, 0xe98fb0, 0xf7c6d8],
  outono: [0xc0582a, 0xd9822b, 0xe0b13a, 0x9c3d1d, 0xb86a2a, 0x2f5a2c],
  inverno: [0x24402e, 0x2e4a36, 0x3b5240, 0x5a4b3c],
  // na neve o pinheiro é verde-escuro; a neve vai por cima (render3d.ts, a capa)
  neve: [0x1f3d2b, 0x264a33, 0x2d5238, 0x35573f],
}

/**
 * A palmeira não fica laranja no outono nem rosa na primavera: segue verde o ano todo, com
 * folhas secas (palha) no outono e no inverno e um verde mais claro e novo na primavera.
 */
export const COPAS_PALMEIRA: Record<Clima["estacao"] | "neve", number[]> = {
  verao: [],
  primavera: [0x4c8a3a, 0x5a9a42, 0x3f7a35, 0x6aa448],
  outono: [0x3f7a35, 0x4a7a32, 0x36692f, 0x447f38, 0x52803a, 0x9a8a48],
  inverno: [0x3a6a33, 0x44703a, 0x325c2e, 0x3e6634, 0x8a8250],
  neve: [0x2f5a2c, 0x36632f, 0x3f6a34],
}

/**
 * A caatinga (Sertão): cinza e marrom na seca, sem folha no inverno e no outono, uns ipês e
 * craibeiras de amarelo na primavera e **verde quando chove** (a caatinga brota com a chuva).
 */
export const COPAS_CAATINGA: Record<Clima["estacao"] | "neve" | "chuva", number[]> = {
  verao: [0x8a8a74, 0x7d7866, 0x9a927e, 0x6e7458, 0x857a62],
  primavera: [0x7e8a62, 0x6e7c50, 0x9a927e, 0xe8c22a, 0xf0d040, 0x768a5a],
  outono: [0x9a8a70, 0x8a7a62, 0xa89a82, 0x7d7262, 0x6e6a58],
  inverno: [0x8e8a80, 0x7a766c, 0x9e9a8e, 0x6c685e],
  chuva: [0x4f8a36, 0x5e9a3e, 0x447a30, 0x6aa246, 0x3d6e2c],
  neve: [0x5a5e50, 0x6a6c5e, 0x50544a],
}

/**
 * O ambiente na estação e no tempo: o tempo fecha o céu (nublado, chuva, neve), baixa o sol e
 * traz a névoa para perto; a estação pinta a mata, os morros e a luz. À noite o céu fechado
 * escurece menos (já é escuro).
 */
export function comClima(a: Ambiente, c: Clima): Ambiente {
  // verão no seco é a pista como foi desenhada: o mesmo ambiente, sem cópia
  if (c.estacao === "verao" && c.tempo === "seco") return a
  let r: Ambiente = { ...a, clima: c }
  const k = a.escuro ? 0.3 : 0.85 // quanto do céu fechado entra (de noite, pouco)
  const fechar = (zen: number, hor: number, nuvem: number, sol: number, neb: [number, number], nuvens: number, morro: number) => {
    r = {
      ...r,
      zenite: misturar(r.zenite, zen, k), horizonte: misturar(r.horizonte, hor, k), nuvem: misturar(r.nuvem, nuvem, k),
      sol: { ...r.sol, forca: r.sol.forca * sol, cor: misturar(r.sol.cor, 0xe8eef4, 0.6) },
      neblina: [Math.min(r.neblina[0], neb[0]), Math.min(r.neblina[1], neb[1])],
      nuvens: Math.max(r.nuvens, Math.round(Math.max(8, r.nuvens) * nuvens)), fracaoNuvens: undefined,
      morro: misturar(r.morro, morro, k * 0.5), morroLonge: misturar(r.morroLonge, hor, k * 0.6),
      ambiente: r.ambiente + 0.06, hemisferio: r.hemisferio * 0.92,
    }
  }
  if (c.tempo === "nublado") fechar(0x6d7a88, 0xb9c1c8, 0xc4c9cf, 0.55, [200, 1000], 1.8, 0x6c7a78)
  if (c.tempo === "chuva") fechar(0x4c5663, 0x8e98a2, 0x7f8790, 0.35, [90, 650], 2.4, 0x55605f)
  if (c.tempo === "neve") {
    fechar(0x8b97a5, 0xd6dde3, 0xe3e7ea, 0.6, [80, 600], 2, 0xe6ecf1)
    r = { ...r, chaoLuz: misturar(r.chaoLuz, 0xb8c2cc, 0.8), morro: misturar(r.morro, 0xe6ecf1, 0.65), morroLonge: misturar(r.morroLonge, 0xeef2f5, 0.7) }
  }
  // a estação: a mata, os morros de longe e um tom na luz
  const copas = a.arvore === "caatinga"
    ? COPAS_CAATINGA[c.tempo === "neve" ? "neve" : c.tempo === "chuva" ? "chuva" : c.estacao]
    : (a.arvore === "palmeira" ? COPAS_PALMEIRA : COPAS)[c.tempo === "neve" ? "neve" : c.estacao]
  if (copas.length) r = { ...r, copas }
  if (c.estacao === "outono" && c.tempo !== "neve") r = { ...r, morro: misturar(r.morro, 0x8a6a4a, 0.3), chaoLuz: misturar(r.chaoLuz, 0x5a4a2a, 0.4), sol: { ...r.sol, cor: misturar(r.sol.cor, 0xffd8a8, 0.25) } }
  if (c.estacao === "inverno" && c.tempo !== "neve") r = { ...r, morro: misturar(r.morro, 0x7d8a90, 0.35), chaoLuz: misturar(r.chaoLuz, 0x4a4f40, 0.4), sol: { ...r.sol, cor: misturar(r.sol.cor, 0xdfe9ff, 0.3) } }
  if (c.estacao === "primavera" && c.tempo !== "neve") r = { ...r, chaoLuz: misturar(r.chaoLuz, 0x4f7a32, 0.3) }
  return r
}
