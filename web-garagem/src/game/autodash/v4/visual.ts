// AutoDash V4 — o desenho do carro como dado (estudo 02, passo 1; decisão C2 da consolidação).
//
// Duas coisas separadas: o que a física usa (largura, comprimento, entre-eixos, peso) fica
// em `CarroDef` (carro.ts) e não muda com nada daqui; o desenho (perfil, peças, encaixes,
// cores) fica aqui. `VisualCarro` é a receita que o jogador escolhe e que fica salva; a
// `FormaCarro` é o modelo 3D descrito em números. Sem Three: dá para testar e salvar.
//
// D2 (estudo 02, passos 2 e 3): a receita ganhou cor do detalhe, acabamento, aro, cor do
// aro e aerofólio, escolhidos na garagem do lobby. A receita padrão continua reproduzindo
// o carro de antes; V segue trocando a cor. Nada daqui entra na física (decisão C2).
import type { Secoes } from "./carroceria"

/** Pinturas: cor da carroceria e do detalhe (faixa, asa, retrovisores). */
export const PINTURAS = [
  { nome: "Vermelho corsa", corpo: 0xd11a2a, detalhe: 0x111111 },
  { nome: "Azul pista", corpo: 0x1d5fd6, detalhe: 0xf4f4f4 },
  { nome: "Amarelo", corpo: 0xf2c014, detalhe: 0x111111 },
  { nome: "Verde inglês", corpo: 0x0f5a3a, detalhe: 0xe9d9a8 },
  { nome: "Laranja", corpo: 0xf26b1d, detalhe: 0x1a1a1a },
  { nome: "Branco", corpo: 0xf0f0f0, detalhe: 0xd11a2a },
  { nome: "Preto", corpo: 0x161616, detalhe: 0xf2c014 },
  { nome: "Prata", corpo: 0xa9adb3, detalhe: 0x1d5fd6 },
  // D2: a paleta vai a 12 (as 8 de antes mantêm o índice salvo)
  { nome: "Grafite", corpo: 0x3a3e45, detalhe: 0xf26b1d },
  { nome: "Vinho", corpo: 0x6b1424, detalhe: 0xe9d9a8 },
  { nome: "Azul-petróleo", corpo: 0x0f4c5c, detalhe: 0xf4f4f4 },
  { nome: "Lilás", corpo: 0x7f77dd, detalhe: 0x161616 },
] as const

/** Acabamento da tinta: o brilho (Phong) muda, a cor não. */
export const ACABAMENTOS = [
  { id: "brilhante", nome: "Brilhante", brilho: 90, reflexo: 0x666666, refl: 0.3 },
  { id: "metalico", nome: "Metálico", brilho: 140, reflexo: -1, refl: 0.38 }, // -1: o reflexo puxa a própria cor
  { id: "fosco", nome: "Fosco", brilho: 6, reflexo: 0x161616, refl: 0.04 },
  // estudo 19 (24/12, dono: "nível NFS"): o perolizado muda de tom com o ângulo, o cromo é quase
  // só o reflexo (o céu da pista na lataria) e os flocos brilham em pontinhos (envelope.ts).
  // `refl`: quanto reflete (os três de antes seguem o REFLEXO de reflexo.ts)
  { id: "perolizado", nome: "Perolizado", brilho: 120, reflexo: -1, refl: 0.34 },
  { id: "cromo", nome: "Cromado", brilho: 240, reflexo: 0xffffff, refl: 0.8 },
  { id: "flocos", nome: "Metálico com flocos", brilho: 130, reflexo: -1, refl: 0.36 },
] as const
export type Acabamento = (typeof ACABAMENTOS)[number]["id"]

/**
 * Desenho do aro: quantos raios e quão largos; `disco` fecha o aro (sem raios). Estudo 19: os
 * raios em pares (`duplo`), o anel por fora dos raios finos (`anel`, a "malha"), os furos da roda
 * de aço (`furos`) e o aro de raios finos que deixa a pinça do freio à mostra (`pinca`).
 */
export const AROS = [
  { id: "cinco", nome: "5 raios", raios: 5, largura: 0.06, disco: false, duplo: false, anel: false, furos: 0, pinca: false },
  { id: "multi", nome: "Multirraios", raios: 10, largura: 0.028, disco: false, duplo: false, anel: false, furos: 0, pinca: false },
  { id: "tres", nome: "3 raios", raios: 3, largura: 0.1, disco: false, duplo: false, anel: false, furos: 0, pinca: false },
  { id: "disco", nome: "Disco", raios: 0, largura: 0, disco: true, duplo: false, anel: false, furos: 0, pinca: false },
  { id: "duplo", nome: "Raios duplos", raios: 5, largura: 0.026, disco: false, duplo: true, anel: false, furos: 0, pinca: false },
  { id: "malha", nome: "Malha", raios: 8, largura: 0.02, disco: false, duplo: false, anel: true, furos: 0, pinca: false },
  { id: "aco", nome: "Aço", raios: 0, largura: 0, disco: true, duplo: false, anel: false, furos: 6, pinca: false },
  { id: "pinca", nome: "Pinça à mostra", raios: 6, largura: 0.022, disco: false, duplo: false, anel: false, furos: 0, pinca: true },
] as const
export const CORES_ARO = [
  { nome: "Prata", cor: 0xc9ccd1 },
  { nome: "Grafite", cor: 0x34373c },
  { nome: "Dourado", cor: 0xc9a227 },
  { nome: "Branco", cor: 0xf0f0f0 },
  // estudo 19: as 4 de antes mantêm o índice salvo
  { nome: "Preto", cor: 0x17181a },
  { nome: "Bronze", cor: 0x9a6a32 },
  { nome: "Vermelho", cor: 0xc8102e },
  { nome: "Azul", cor: 0x2a6fd6 },
  { nome: "Verde-limão", cor: 0x8bd42a },
] as const
/** O tamanho do aro (só desenho): quanto a fração do aro no pneu cresce (o pneu fica de perfil baixo). */
export const TAMANHOS_ARO = [
  { nome: "De fábrica", cresce: 0 },
  { nome: "+1 pol.", cresce: 0.05 },
  { nome: "+2 pol.", cresce: 0.1 },
  { nome: "+3 pol.", cresce: 0.15 },
] as const
/** A pinça do freio, vista entre os raios. `null`: a de fábrica, escondida (o aro "Pinça à mostra" mostra a grafite). */
export const CORES_PINCA = [
  { nome: "De fábrica", cor: null },
  { nome: "Vermelha", cor: 0xd11a2a },
  { nome: "Amarela", cor: 0xf2c014 },
  { nome: "Azul", cor: 0x1d5fd6 },
  { nome: "Verde", cor: 0x5fc21e },
  { nome: "Laranja", cor: 0xf26b1d },
  { nome: "Preta", cor: 0x1a1a1a },
  { nome: "Prata", cor: 0xc9ccd1 },
] as const

/**
 * Aerofólio: posição sobre a forma (`FormaCarro.asa`) e o quanto muda. `null` é sem asa.
 * Só o desenho: a física do carro (pressão, arrasto) continua a do `CarroDef`.
 */
export const ASAS = [
  { id: "gt", nome: "GT", dy: 0, corda: 1, envergadura: 1, suporte: 1 },
  { id: "baixa", nome: "Baixa", dy: -0.14, corda: 0.85, envergadura: 0.9, suporte: 0.55 },
  { id: "alta", nome: "Alta", dy: 0.18, corda: 1.1, envergadura: 1.04, suporte: 1.6 },
  { id: "sem", nome: "Sem asa", dy: 0, corda: 0, envergadura: 0, suporte: 0 },
  // estudo 19: os 4 aerofólios novos têm o tipo deles (`tipo`), que manda mais que o da inspiração
  { id: "pato", nome: "Pato", dy: 0, corda: 1.4, envergadura: 1, suporte: 0, tipo: "pato" },
  { id: "pescoco", nome: "Pescoço de cisne", dy: 0.14, corda: 1.05, envergadura: 1.02, suporte: 1.3, tipo: "pescoco" },
  { id: "biplano", nome: "Dois andares", dy: 0.06, corda: 0.95, envergadura: 1, suporte: 1.2, tipo: "dupla" },
  { id: "enorme", nome: "Volta rápida", dy: 0.34, corda: 1.35, envergadura: 1.08, suporte: 2.1, tipo: "postes" },
] as const
/** O tipo de asa que a receita pede: o do aerofólio novo, ou o da inspiração do carro. */
export const tipoDaAsa = (asa: (typeof ASAS)[number], inspiracao: Estilo["asa"]): Estilo["asa"] | "pato" | "pescoco" => ("tipo" in asa ? asa.tipo : inspiracao)

/**
 * Bodykit (06/12, pedido do dono: "puramente estético"): peças a mais sobre a forma, em
 * metros. `labio`: quanto o lábio do para-choque sai à frente (0 = sem); `saia`: saias entre
 * as rodas; `alarga`: quanto o para-lama cresce (widebody); `difusor` e `canard` (aletas nos
 * cantos da frente). A física não sabe de nada disto (decisão C2).
 */
export const KITS = [
  { id: "original", nome: "Original", labio: 0, saia: false, alarga: 0, difusor: false, canard: false },
  { id: "rua", nome: "Rua", labio: 0.08, saia: true, alarga: 0, difusor: false, canard: false },
  { id: "largo", nome: "Widebody", labio: 0.1, saia: true, alarga: 0.09, difusor: true, canard: false },
  { id: "ataque", nome: "Volta rápida", labio: 0.24, saia: true, alarga: 0.05, difusor: true, canard: true },
] as const

/** Capô: liso, com tomada de ar (na cor do carro), com respiros ou de carbono. */
export const CAPOS = [
  { id: "liso", nome: "Liso" },
  { id: "tomada", nome: "Tomada de ar" },
  { id: "respiros", nome: "Respiros" },
  { id: "carbono", nome: "Carbono" },
  // estudo 19
  { id: "ressalto", nome: "Ressalto" },
  { id: "dupla", nome: "Tomada dupla" },
] as const

/**
 * As peças do kit uma a uma (estudo 19): cada uma começa em "Do kit" (o que o bodykit escolhido
 * já põe, igual ao de hoje) e pode trocar só ela. Os números são os do `KITS`.
 */
export const PARACHOQUES = [
  { nome: "Do kit", labio: -1, canard: false },
  { nome: "Liso", labio: 0, canard: false },
  { nome: "Lábio fino", labio: 0.08, canard: false },
  { nome: "Lábio largo", labio: 0.24, canard: false },
  { nome: "Com canards", labio: 0.12, canard: true },
] as const
/** Saias: 0 sem, 1 a de rua de sempre, 2 a de corrida (mais alta e mais comprida). */
export const SAIAS = [{ nome: "Do kit", saia: -1 }, { nome: "Sem", saia: 0 }, { nome: "Rua", saia: 1 }, { nome: "Corrida", saia: 2 }] as const
/** Widebody: quanto o para-lama cresce (m), como o `alarga` do kit. */
export const ALARGADORES = [{ nome: "Do kit", alarga: -1 }, { nome: "Sem", alarga: 0 }, { nome: "Leve", alarga: 0.05 }, { nome: "Largo", alarga: 0.09 }, { nome: "Extremo", alarga: 0.14 }] as const
/** Splitter: a lâmina de carbono por baixo do para-choque (m à frente dele). */
export const SPLITTERS = [{ nome: "Sem", sai: 0 }, { nome: "Curto", sai: 0.08 }, { nome: "Longo", sai: 0.17 }] as const
/** Difusor: 0 sem, 1 o de sempre, 2 o de corrida (aletas altas). */
export const DIFUSORES = [{ nome: "Do kit", difusor: -1 }, { nome: "Sem", difusor: 0 }, { nome: "Rua", difusor: 1 }, { nome: "Corrida", difusor: 2 }] as const

/** O kit que vale: o bodykit da receita com as peças trocadas uma a uma. */
export function kitDe(v: Pick<VisualCarro, "kit" | "parachoque" | "saias" | "alargador" | "difusor">) {
  const k = KITS[v.kit] ?? KITS[0], pc = PARACHOQUES[v.parachoque ?? 0] ?? PARACHOQUES[0]
  const sa = (SAIAS[v.saias ?? 0] ?? SAIAS[0]).saia, al = (ALARGADORES[v.alargador ?? 0] ?? ALARGADORES[0]).alarga, di = (DIFUSORES[v.difusor ?? 0] ?? DIFUSORES[0]).difusor
  return {
    labio: pc.labio >= 0 ? pc.labio : k.labio,
    canard: pc.labio >= 0 ? pc.canard : k.canard,
    saia: sa >= 0 ? sa : k.saia ? 1 : 0,
    alarga: al >= 0 ? al : k.alarga,
    difusor: di >= 0 ? di : k.difusor ? 1 : 0,
  }
}

/**
 * Adesivos: um desenho de lado (pintado numa textura nas duas laterais) ou as faixas de corrida
 * por cima, de ponta a ponta. A cor é a do detalhe; as chamas têm as cores delas.
 */
export const ADESIVOS = [
  { id: "nenhum", nome: "Nenhum" },
  { id: "faixas", nome: "Faixas de corrida" },
  { id: "capo", nome: "Faixa no capô" },
  { id: "lateral", nome: "Faixa lateral" },
  { id: "dois-tons", nome: "Dois tons" },
  { id: "chamas", nome: "Chamas" },
  { id: "raio", nome: "Raio" },
  { id: "xadrez", nome: "Xadrez" },
] as const
export type Adesivo = (typeof ADESIVOS)[number]["id"]

/**
 * Equipes (lote 4, pedido do dono: pinturas de equipe no jeito da F1). Todas inventadas, com
 * patrocínios inventados: nenhuma marca ou equipe de verdade. A equipe escolhida manda nas
 * cores (carroceria e detalhe) e pinta a lateral com o desenho dela, o nome e os patrocínios;
 * o número da porta continua o da receita. Os rivais correm em dupla por equipe.
 * `desenho`: flecha (do fundo para o bico), onda, diagonal (traseira pintada) ou bico (frente pintada).
 */
export const EQUIPES = [
  { id: "ipe", nome: "Escuderia Ipê", corpo: 0xe8b81a, detalhe: 0x1b3d2f, acento: 0xffffff, desenho: "flecha", patrocinios: ["CAFÉ SERRANO", "PNEUS GUARÁ"] },
  { id: "tucano", nome: "Tucano Racing", corpo: 0x151515, detalhe: 0xf26b1d, acento: 0xf2c014, desenho: "bico", patrocinios: ["GUARANÁ TURBO", "RÁDIO 98"] },
  { id: "mare", nome: "Maré Alta GP", corpo: 0x0f4c8c, detalhe: 0x34c6d8, acento: 0xffffff, desenho: "onda", patrocinios: ["SURF BRASA", "AÇAÍ NORTE"] },
  { id: "pampa", nome: "Pampa Corse", corpo: 0xb3122a, detalhe: 0xf4f4f4, acento: 0x151515, desenho: "diagonal", patrocinios: ["CHIMARRÃO SUL", "LÃ DO SUL"] },
  { id: "jaguatirica", nome: "Jaguatirica Motorsport", corpo: 0x2a2a30, detalhe: 0xe6d23a, acento: 0x18a558, desenho: "flecha", patrocinios: ["ÓLEO SABIÁ", "TELECOM ARARA"] },
  { id: "cerrado", nome: "Cerrado Racing", corpo: 0xf4f4f4, detalhe: 0x1d5fd6, acento: 0xd11a2a, desenho: "diagonal", patrocinios: ["CERÂMICA BURITI", "ENERGIA SOL"] },
  { id: "aurora", nome: "Aurora F", corpo: 0x4b2378, detalhe: 0xff6fb5, acento: 0xffffff, desenho: "onda", patrocinios: ["SORVETE POLAR", "APP CORRE"] },
  { id: "sucata", nome: "Sucata Corse", corpo: 0x6f7377, detalhe: 0xd11a2a, acento: 0xf2c014, desenho: "bico", patrocinios: ["AUTOPEÇAS 24H", "OFICINA DO ZÉ"] },
] as const
export type Equipe = (typeof EQUIPES)[number]
export type DesenhoEquipe = Equipe["desenho"]

/**
 * Estética por disciplina (estudo 14-estetica.md, 16/12): só desenho, como o resto.
 * `PAINEIS`: o jeito do número. As cores da endurance são as do ACO (vermelho Hypercar, azul
 * protótipo, laranja GT, número branco); o de rali é a placa de porta; o de stock é o número
 * grande sem placa, repetido no teto.
 */
export const PAINEIS = [
  { id: "circulo", nome: "Círculo", fundo: 0xf4f4f4, numero: 0x111111, teto: false },
  { id: "hyper", nome: "Hypercar", fundo: 0xd0102a, numero: 0xffffff, teto: false },
  { id: "prototipo", nome: "Protótipo", fundo: 0x1d4ed8, numero: 0xffffff, teto: false },
  { id: "gt", nome: "GT", fundo: 0xf27a12, numero: 0xffffff, teto: false },
  { id: "rali", nome: "Rali", fundo: 0xf4f4f4, numero: 0x111111, teto: true },
  { id: "stock", nome: "Stock", fundo: -1, numero: -1, teto: true },
] as const
/** A faixa no alto do para-brisa: a cor (-1: a do detalhe), ou nenhuma. */
export const PARABRISAS = [
  { id: "sem", nome: "Sem", cor: null },
  { id: "branca", nome: "Branca", cor: 0xf4f4f4 },
  { id: "preta", nome: "Preta", cor: 0x121212 },
  { id: "detalhe", nome: "Cor do detalhe", cor: -1 },
] as const
/** A luz dos faróis (o amarelo dos GT franceses e dos ralis antigos). */
export const FAROIS = [
  { id: "branco", nome: "Branco", cor: 0xfff6d8 },
  { id: "amarelo", nome: "Amarelo", cor: 0xffc21a },
  { id: "xenonio", nome: "Xenônio", cor: 0xd8ecff },
] as const
/** Peças a mais (podem ir várias juntas: `extras` é uma soma de bits). */
export const EXTRAS = [
  { id: "lameiros", nome: "Lameiros", bit: 1, dica: "atrás das rodas, como no rali" },
  { id: "faroletes", nome: "Faroletes", bit: 2, dica: "os faróis auxiliares do rali, na frente" },
  { id: "tomadaTeto", nome: "Tomada no teto", bit: 4, dica: "a entrada de ar do rali e do GT" },
  { id: "barbatana", nome: "Barbatana", bit: 8, dica: "a aleta da endurance, em cima da traseira" },
  { id: "ganchos", nome: "Ganchos", bit: 16, dica: "os ganchos de reboque coloridos do drift e do time attack" },
  { id: "aletas", nome: "Aletas no teto", bit: 32, dica: "os geradores de vórtice no fim do teto, do time attack" },
] as const
export type Extra = (typeof EXTRAS)[number]["id"]
export const temExtra = (v: Pick<VisualCarro, "extras">, id: Extra) => (v.extras & (EXTRAS.find((e) => e.id === id)?.bit ?? 0)) !== 0
/** A altura (m, + sobe) e a cambagem (rad) do desenho: o rali sobe; o stance desce e tomba as rodas. */
export const ALTURAS = [
  { id: "fabrica", nome: "De fábrica", dy: 0, cambagem: 0 },
  { id: "baixo", nome: "Rebaixado", dy: -0.04, cambagem: 0.02 },
  { id: "stance", nome: "Stance", dy: -0.075, cambagem: 0.09 },
  { id: "rali", nome: "Rali (alto)", dy: 0.07, cambagem: 0 },
] as const
/** As letras na lateral do pneu (uma faixa fina em volta). */
export const LETRAS_PNEU = [
  { id: "sem", nome: "Sem", cor: null },
  { id: "branca", nome: "Branca", cor: 0xf2f2f2 },
  { id: "amarela", nome: "Amarela", cor: 0xf5c518 },
] as const
/** O tom do vidro: cor, reflexo e quanto tapa quem está dentro (0 a 1; só nas malhas prontas). */
export const VIDROS = [
  { id: "fabrica", nome: "De fábrica", cor: 0x14181f, reflexo: 0x2c343c, tapa: 0.45 },
  { id: "fume", nome: "Fumê", cor: 0x07090c, reflexo: 0x1c2026, tapa: 0.78 },
  { id: "claro", nome: "Claro", cor: 0x3a4a58, reflexo: 0x4a5866, tapa: 0.3 },
  { id: "espelhado", nome: "Espelhado", cor: 0x1b2f4a, reflexo: 0x7fa8d8, tapa: 0.72 },
  // estudo 19: os níveis do fumê (os 4 de antes mantêm o índice salvo)
  { id: "fume-leve", nome: "Fumê leve", cor: 0x0c1015, reflexo: 0x22282e, tapa: 0.62 },
  { id: "limusine", nome: "Limusine", cor: 0x030405, reflexo: 0x14171b, tapa: 0.93 },
] as const
/** Os vidros do mais claro ao mais escuro (a ordem da garagem; o índice salvo é o de `VIDROS`). */
export const ORDEM_VIDROS = [2, 0, 4, 1, 5, 3] as const

/**
 * Envelopamento (estudo 19): um padrão gerado numa textura só do carro (envelope.ts), por cima da
 * pintura. `mapa`: o desenho segue o carro de ponta a ponta (as listras e as chamas saem do bico);
 * senão se repete pela lataria a cada `passo` m. As duas cores: `corA` (-1: a escolhida, ou a do
 * detalhe) e `corB`, a do miolo.
 */
export const ENVELOPES = [
  { id: "nenhum", nome: "Nenhum", mapa: false, passo: 0, corA: -1, corB: 0 },
  { id: "listras", nome: "Listras", mapa: true, passo: 0, corA: -1, corB: 0xf4f4f4 },
  { id: "camuflagem", nome: "Camuflagem", mapa: false, passo: 1.6, corA: -1, corB: 0x1c1f1a },
  { id: "chamas", nome: "Chamas", mapa: true, passo: 0, corA: 0xd8261c, corB: 0xffc21a },
  { id: "fibra", nome: "Fibra de carbono", mapa: false, passo: 0.24, corA: 0x3a3d42, corB: 0x141518 },
  { id: "rasgo", nome: "Rasgo", mapa: true, passo: 0, corA: -1, corB: 0x0b0b0c },
] as const
export type Envelope = (typeof ENVELOPES)[number]["id"]

/** O neon embaixo do carro: a cor da luz no chão, ou null (sem). */
export const NEONS = [
  { nome: "Sem", cor: null },
  { nome: "Vermelho", cor: 0xff2335 },
  { nome: "Azul", cor: 0x2a7bff },
  { nome: "Verde", cor: 0x22ff6e },
  { nome: "Roxo", cor: 0xa142ff },
  { nome: "Rosa", cor: 0xff3fbf },
  { nome: "Ciano", cor: 0x22e2ff },
  { nome: "Amarelo", cor: 0xffd11e },
  { nome: "Branco", cor: 0xe8f0ff },
] as const
/** A fumaça do pneu no burnout e no drift (particulas3d.ts), em RGB de 0 a 1: null é a branca de sempre. Tons claros: é fumaça, não tinta. */
export const FUMACAS: readonly { nome: string; cor: readonly [number, number, number] | null }[] = [
  { nome: "Branca", cor: null },
  { nome: "Preta", cor: [0.16, 0.16, 0.17] },
  { nome: "Vermelha", cor: [0.95, 0.3, 0.32] },
  { nome: "Azul", cor: [0.38, 0.6, 1] },
  { nome: "Verde", cor: [0.45, 0.95, 0.5] },
  { nome: "Roxa", cor: [0.72, 0.48, 1] },
  { nome: "Rosa", cor: [1, 0.55, 0.85] },
  { nome: "Amarela", cor: [1, 0.88, 0.35] },
  { nome: "Laranja", cor: [1, 0.62, 0.3] },
]
/** Ponteiras do escape: 0 as de fábrica (as do modelo), senão quantas saídas. */
export const PONTEIRAS = [{ nome: "De fábrica", saidas: 0 }, { nome: "Uma", saidas: 1 }, { nome: "Duas", saidas: 2 }, { nome: "Quatro", saidas: 4 }] as const
/** A placa: até 7 letras e números (o desenho da placa do Mercosul), ou vazia (sem placa, como hoje). */
export const PLACA_MAX = 7
export const limparPlaca = (t: unknown): string => (typeof t === "string" ? t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, PLACA_MAX) : "")

/** Números de porta que a garagem oferece (0 = sem número). Qualquer um de 0 a 99 é válido. */
export const NUMEROS = [0, 1, 2, 3, 4, 5, 7, 8, 9, 11, 13, 17, 21, 23, 27, 33, 46, 55, 69, 77, 86, 99] as const

/** Cores fixas das peças (as que a pintura não muda). */
export const CORES = {
  vidro: 0x14181f, pneu: 0x161616, aro: 0xc9ccd1, farol: 0xfff6d8, fantasma: 0x7dd3fc, plastico: 0x1b1b1b, carbono: 0x2a2c30, escape: 0x8a8f96,
  chama: 0xff8a2a, lanterna: 0x7a0c0c, lanternaAcesa: 0xff2222,
} as const

export type Perfil = readonly (readonly [number, number])[]

/**
 * O modelo 3D em números. Perfis: x em fração do comprimento (para a frente), y em metros.
 * Encaixes: x em metros a partir da traseira (`tras`) ou da frente, ou em fração do
 * comprimento a partir do centro do perfil; z em fração da largura da carroceria.
 */
/** Crédito de cada malha pronta (malha.ts): a licença CC BY pede o nome, o link e a licença. */
export const CREDITOS_MALHA: Record<string, { obra: string; autor: string; url: string; licenca: string; urlLicenca: string }> = {
  kitsune: {
    obra: "Nissan 350Z Low-Poly (Unmarked)", autor: "jason_silent", url: "https://skfb.ly/6RoHP",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  taifu: {
    obra: "Kei's Toyota Supra | Wangan Midnight", autor: "Streetsraker",
    url: "https://sketchfab.com/3d-models/keis-toyota-supra-wangan-midnight-ad757a6d2984423ca0f99559f1721b09",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  brasa: {
    obra: "Ferrari 812 - Low Poly Stlye", autor: "subishi",
    url: "https://sketchfab.com/3d-models/ferrari-812-low-poly-stlye-6f3a475f6d07408b849d862916a3fce2",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  sucuarana: {
    obra: "Resonanso A40", autor: "Victorkarpov",
    url: "https://sketchfab.com/3d-models/resonanso-a40-aef0df7e7d08406088c3496f49e57e56",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  hayate: {
    obra: "2003 mitsubishi eclipse", autor: "zairiqzairiqpixarcarsbfdi",
    url: "https://sketchfab.com/3d-models/2003-mitsubishi-eclipse-6b06480bdc7144a8b03a572041408138",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  faisca: {
    obra: "Volkswagen Gol GT 1984 (CL)", autor: "Lufims",
    url: "https://sketchfab.com/3d-models/volkswagen-gol-gt-1984-cl-d731d1c1b9cb4b369488e2e3af3e2522",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  raijin: {
    obra: "Low poly Nissan Skyline GT-R VIII (R32)", autor: "dxmhl",
    url: "https://sketchfab.com/3d-models/low-poly-nissan-skyline-gt-r-viii-r32-f7865db326074f28a9f08e2b0a8b6540",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  tropeiro: {
    obra: "Low poly BMW M3 E36", autor: "sebbelon",
    url: "https://sketchfab.com/3d-models/low-poly-bmw-m3-e36-84c207be5933481fa754add04f196926",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  oni: {
    obra: "Mitsubishi Lancer Evolution IX", autor: "delovoy_ilyxa",
    url: "https://sketchfab.com/3d-models/mitsubishi-lancer-evolution-ix-b31fa12b114243f6ad3511fefd14ec86",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  cangaceiro: {
    obra: "Porsche 911 S 992 Low Poly", autor: "Pavel6678",
    url: "https://sketchfab.com/3d-models/porsche-911-s-992-low-poly-16881132aa764a18ad465e2a1d27851b",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  carcara: {
    obra: "Low Poly Ford Mustang", autor: "ynesolefru",
    url: "https://sketchfab.com/3d-models/low-poly-ford-mustang-b4519356d2cc4bd09bb58c8285c3d705",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  tormenta: {
    obra: "Low Poly Chevrolet Camaro", autor: "ynesolefru",
    url: "https://sketchfab.com/3d-models/low-poly-chevrolet-camaro-21c1bab579724fd6bedb944536507e5c",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  vaqueiro: {
    obra: "1965 Chevrolet C10", autor: "Kapuriada",
    url: "https://sketchfab.com/3d-models/1965-chevrolet-c10-3d625e357197454fb4503ca1a0e7977d",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  estrela: {
    obra: "Audi R18 LMP 2016", autor: "AceDPFire",
    url: "https://sketchfab.com/3d-models/audi-r18-lmp-2016-3210b8a3f1a34ee8ac2caf817b0a2579",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
  zenite: {
    obra: "2009 Audi R15 TDI", autor: "Dave Love (Tyler_Dave)",
    url: "https://sketchfab.com/3d-models/2009-audi-r15-tdi-8be34a305ac1428581011b2d9b605de3",
    licenca: "CC BY 4.0", urlLicenca: "http://creativecommons.org/licenses/by/4.0/",
  },
}

export interface FormaCarro {
  /** Carroceria de uma malha pronta (malha.ts): troca a lataria, a cabine, os vidros e a feição. */
  malha?: string
  id: string
  perfilCorpo: Perfil
  perfilCabine: Perfil
  /** Largura da carroceria e da cabine (fração das rodas e da carroceria). */
  larguraCorpo: number
  larguraCabine: number
  chanfro: number
  chanfroCabine: number
  /** Raio e largura do pneu (m), raio do aro (fração do pneu), quantos raios. */
  roda: { raio: number; largura: number; aro: number; raios: number }
  /** Para-lama: folga sobre o pneu (m) e esticada no comprimento. */
  paraLama: { folga: number; estica: number }
  faixa: { comprimento: number; x: number; y: number; largura: number; inclina: number } | null
  asa: { x: number; y: number; corda: number; envergadura: number; suporteZ: number } | null
  saia: boolean
  difusor: boolean
  /** Alturas (m) de faróis, lanternas e escapamentos; o desenho de cada um é do `estilo`. */
  farol: { y: number }
  lanterna: { y: number }
  escape: { y: number }
  retrovisor: { x: number; y: number; z: number }
  /** O que faz reconhecer a inspiração (feicao.ts). */
  estilo: Estilo
  /**
   * Medidas do carro de verdade (07/12: "a frente tá muito longa"): comprimento de ponta a
   * ponta e balanço dianteiro (m, da roda da frente ao bico). Sem elas, o desenho tem o
   * comprimento da física e os dois balanços iguais. O entre-eixos é sempre o da física.
   */
  medidas?: { comprimento: number; frente: number }
  /**
   * A carroceria por seções (14/12, carroceria.ts): seção curva, para-lamas que saltam sobre as
   * rodas e o arco aberto na lataria. Sem isto, o perfil extrudado de sempre.
   */
  secoes?: Secoes
}

/** Comprimento do perfil (sem o chanfro) e onde fica o centro dele no chassi (x, m). */
export function corpoDoCarro(forma: FormaCarro, def: { comprimento: number; a: number; b: number }): { L: number; desloca: number } {
  const m = forma.medidas
  if (!m) return { L: def.comprimento, desloca: (def.a - def.b) / 2 }
  const L = m.comprimento - 2 * forma.chanfro
  return { L, desloca: def.a + m.frente - forma.chanfro - L / 2 }
}

/**
 * A feição (06/12, noite: "parece tudo igual"). Faróis, boca e lanternas do jeito de cada
 * inspiração; o tipo de asa; os escapamentos; onde a janela de lado é cortada pelas colunas
 * (fração do comprimento); o afinamento (bico e cauda na planta, ombro da carroceria e teto
 * da cabine caindo para dentro, em fração da largura); e o que só um carro tem.
 * `cabineVidro`: a cabine inteira de vidro (a bolha do protótipo); senão o teto é pintado.
 */
export interface Estilo {
  farol: "retangular" | "fino" | "vertical" | "redondo" | "triplo" | "angular" | "chapado" | "led"
  boca: "fenda" | "oval" | "larga" | "tres" | "bocao" | "splitter" | "central"
  lanterna: "redondas" | "barra" | "bumerangue" | "duplas" | "blocos" | "fina" | "grelha" | "led" | "coluna" | "angulo" | "fendas" | "degrau" | "ponte" | "chuva" | "tampa"
  asa: "postes" | "labio" | "arco" | "dupla"
  escape: "dois" | "um" | "duplo" | "centro" | "tres"
  colunas: readonly number[]
  afina: { nariz: number; cauda: number; ombro: number; teto: number }
  extra?: "tomadas" | "barbatana" | "respiro" | "cacamba"
  cabineVidro?: boolean
  /** A janela de lado acaba aqui (fração do comprimento); atrás, a coluna é pintada (fastback). */
  janelaAte?: number
}

/**
 * CARCARÁ (estilo Mustang S550; dono, 07/12: "muscle car, tipo Camaro e Mustang"): capô
 * comprido e alto, para-brisa recuado, teto em fastback descendo até a tampa curta com o
 * lábio. Traçado sobre a foto de lado de um Mustang GT 2015 (Wikimedia Commons, "White Ford
 * Mustang GT 5.0 (side) 2015 (2).jpg", Fiver, der Hellseher, CC BY-SA 4.0).
 */
export const CUPE: FormaCarro = {
  id: "cupe", malha: "carcara",
  perfilCorpo: [
    [0.49, 0.285], [0.5, 0.36], [0.5, 0.553], [0.499, 0.669], [0.371, 0.836], [0.257, 0.931], [0.171, 0.972], // bico e capô
    [0.091, 0.884], [-0.173, 0.947], [-0.354, 0.994], [-0.487, 0.931], // cintura subindo até a tampa
    [-0.5, 0.86], [-0.5, 0.648], [-0.5, 0.363], [-0.483, 0.333], // traseira
  ],
  perfilCabine: [[0.171, 0.972], [0.025, 1.299], [-0.074, 1.327], [-0.173, 1.267], [-0.259, 1.125], [-0.354, 0.994], [-0.173, 0.947], [0.091, 0.884]],
  larguraCorpo: 0.88,
  larguraCabine: 0.78,
  chanfro: 0.08,
  chanfroCabine: 0.06,
  roda: { raio: 0.34, largura: 0.3, aro: 0.7, raios: 5 },
  paraLama: { folga: 0.07, estica: 1.15 },
  faixa: { comprimento: 0.42, x: 0.22, y: 0.9, largura: 0.32, inclina: -0.12 },
  asa: { x: 0.15, y: 1.0, corda: 0.3, envergadura: 0.92, suporteZ: 0.26 },
  saia: false,
  difusor: false,
  farol: { y: 0.68 },
  lanterna: { y: 0.86 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.085, y: 0.98, z: 0.55 },
  estilo: {
    farol: "angular", boca: "larga", lanterna: "grelha", asa: "labio", escape: "dois", colunas: [-0.133], janelaAte: -0.24,
    afina: { nariz: 0.08, cauda: 0.05, ombro: 0.03, teto: 0.24 },
  },
  medidas: { comprimento: 4.784, frente: 0.93 },
  // por seções (14/12): ombro mais quadrado, quadril de trás largo, domo no meio do capô e o bico
  // de tubarão pouco arredondado
  secoes: { paraLama: [0.05, 0.08], paraLamaComprido: [1.6, 2.0], cintura: 0.5, ombro: 3.5, saia: 0.95, vale: -0.025, quina: [0.14, 0.16] },
}

/**
 * TORMENTA (estilo Camaro de sexta geração; dono, 07/12): cintura alta, vidros baixos e
 * estreitos, capô comprido e teto curto caindo até a tampa com o lábio. Traçado sobre a foto
 * de lado de um Camaro VI (Wikimedia Commons, "Chevrolet Camaro VI 02 China 2019-03-13.jpg",
 * Navigator84, CC BY-SA 4.0).
 */
export const CUNHA: FormaCarro = {
  id: "cunha", malha: "tormenta",
  perfilCorpo: [
    [0.49, 0.261], [0.5, 0.361], [0.5, 0.651], [0.476, 0.78], [0.352, 0.878], [0.247, 0.939], [0.179, 0.961], // bico e capô
    [0.089, 0.914], [-0.121, 0.932], [-0.329, 0.997], [-0.495, 1.022], // cintura alta subindo até a tampa
    [-0.5, 0.92], [-0.5, 0.795], [-0.5, 0.506], [-0.474, 0.351], // traseira
  ],
  perfilCabine: [[0.179, 0.961], [0.052, 1.241], [-0.031, 1.284], [-0.143, 1.277], [-0.241, 1.133], [-0.329, 0.997], [-0.121, 0.932], [0.089, 0.914]],
  larguraCorpo: 0.88,
  larguraCabine: 0.76,
  chanfro: 0.08,
  chanfroCabine: 0.06,
  roda: { raio: 0.34, largura: 0.32, aro: 0.72, raios: 5 },
  paraLama: { folga: 0.07, estica: 1.15 },
  faixa: { comprimento: 0.36, x: 0.24, y: 0.9, largura: 0.3, inclina: -0.1 },
  asa: { x: 0.3, y: 1.12, corda: 0.3, envergadura: 0.92, suporteZ: 0.3 },
  saia: false,
  difusor: false,
  farol: { y: 0.77 },
  lanterna: { y: 0.9 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.097, y: 1.04, z: 0.55 },
  estilo: {
    farol: "fino", boca: "larga", lanterna: "fina", asa: "labio", escape: "duplo", colunas: [-0.125], janelaAte: -0.21,
    afina: { nariz: 0.08, cauda: 0.04, ombro: 0.06, teto: 0.22 },
  },
  medidas: { comprimento: 4.784, frente: 0.886 },
}

/**
 * ZÊNITE: protótipo de pista aberto. Carroceria baixa, para-lamas altos, bolha de cockpit
 * pequena e recuada, traseira comprida e asa alta sobre suportes.
 */
export const PROTOTIPO: FormaCarro = {
  id: "prototipo", malha: "zenite",
  perfilCorpo: [
    [0.5, 0.22], [0.5, 0.36], [0.42, 0.48], [0.3, 0.6], [0.15, 0.66], // bico
    [-0.1, 0.7], [-0.4, 0.74], [-0.5, 0.7], [-0.5, 0.4], [-0.46, 0.24], // cauda baixando
  ],
  perfilCabine: [[0.12, 0.665], [0.02, 0.92], [-0.1, 0.97], [-0.2, 0.95], [-0.32, 0.75], [-0.05, 0.69]],
  larguraCorpo: 0.9,
  larguraCabine: 0.5,
  chanfro: 0.1,
  chanfroCabine: 0.08,
  roda: { raio: 0.33, largura: 0.34, aro: 0.72, raios: 6 },
  paraLama: { folga: 0.06, estica: 1.25 },
  faixa: { comprimento: 0.3, x: 0.28, y: 0.6, largura: 0.24, inclina: -0.25 },
  asa: { x: 0.18, y: 1.02, corda: 0.45, envergadura: 0.95, suporteZ: 0.22 },
  saia: true,
  difusor: true,
  farol: { y: 0.42 },
  lanterna: { y: 0.6 },
  escape: { y: 0.36 },
  retrovisor: { x: 0.12, y: 0.78, z: 0.6 },
  estilo: {
    farol: "led", boca: "splitter", lanterna: "led", asa: "postes", escape: "centro", colunas: [],
    afina: { nariz: 0.16, cauda: 0.04, ombro: 0.06, teto: 0.3 }, extra: "barbatana", cabineVidro: true,
  },
}

/** Base dos carros de rua: sem saia nem difusor de pista, para-lama justo, roda menor. */
const DE_RUA = {
  larguraCorpo: 0.86, larguraCabine: 0.84, chanfro: 0.08, chanfroCabine: 0.06,
  roda: { raio: 0.32, largura: 0.27, aro: 0.66, raios: 5 }, paraLama: { folga: 0.07, estica: 1.12 },
  saia: false, difusor: false,
} as const

/** RAIJIN (estilo R32): cupê quadrado de três volumes, capô reto, para-brisa em pé, porta-malas curto com asinha. */
export const QUADRADO: FormaCarro = {
  ...DE_RUA, id: "quadrado", malha: "raijin",
  // traçado sobre a foto de lado de um GT-R R32 (Wikimedia Commons, "Skyline r32.jpg",
  // Accord14, CC BY-SA 4.0): bico comprido e quadrado, capô que sobe até o para-brisa em pé,
  // cintura reta e porta-malas curto
  perfilCorpo: [
    [0.49, 0.271], [0.5, 0.44], [0.5, 0.58], [0.488, 0.657], [0.426, 0.771], [0.321, 0.847], [0.211, 0.892], [0.154, 0.904], // bico e capô
    [0.011, 0.841], [-0.269, 0.841], [-0.354, 0.873], [-0.48, 0.815], // cintura e porta-malas
    [-0.5, 0.666], [-0.5, 0.56], [-0.5, 0.4], [-0.493, 0.296], // traseira
  ],
  perfilCabine: [[0.154, 0.904], [0.025, 1.236], [-0.09, 1.28], [-0.205, 1.267], [-0.24, 1.223], [-0.305, 1.051], [-0.354, 0.873], [-0.269, 0.841], [0.011, 0.841]],
  chanfro: 0.08, chanfroCabine: 0.06, saia: true,
  roda: { raio: 0.32, largura: 0.27, aro: 0.66, raios: 6 },
  faixa: { comprimento: 0.24, x: 0.3, y: 0.83, largura: 0.22, inclina: -0.1 },
  asa: { x: 0.42, y: 1.0, corda: 0.26, envergadura: 0.9, suporteZ: 0.32 },
  farol: { y: 0.66 },
  lanterna: { y: 0.68 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.06, y: 0.95, z: 0.56 },
  estilo: {
    farol: "retangular", boca: "fenda", lanterna: "redondas", asa: "postes", escape: "um", colunas: [-0.17], janelaAte: -0.27,
    afina: { nariz: 0.03, cauda: 0.02, ombro: 0.03, teto: 0.12 },
  },
  medidas: { comprimento: 4.545, frente: 1.12 },
}

/** HAYATE (estilo Eclipse): cupê arredondado, nariz baixo, bolha de vidro descendo até a tampa traseira e asa alta. */
export const ARREDONDADO: FormaCarro = {
  ...DE_RUA, id: "arredondado", malha: "hayate",
  // montado pelas medidas do Eclipse 1997 (4,375 m, entre-eixos 2,51 m, 1,31 m de altura) e
  // pela foto 3/4 de IFCAR (Wikimedia Commons, "2nd-Mitsubishi-Eclipse.jpg", domínio público):
  // não há foto de lado limpa do 2G no Commons. Bico baixo e comprido, para-brisa deitado,
  // teto que cai em vidro até a tampa alta
  perfilCorpo: [
    [0.5, 0.28], [0.5, 0.44], [0.49, 0.52], [0.436, 0.6], [0.289, 0.71], [0.151, 0.8], // nariz baixo e capô
    [-0.098, 0.84], [-0.288, 0.88], [-0.406, 0.91], [-0.48, 0.9], // cintura subindo até a tampa
    [-0.5, 0.8], [-0.5, 0.6], [-0.5, 0.4], [-0.49, 0.3], // traseira
  ],
  perfilCabine: [[0.151, 0.8], [-0.027, 1.21], [-0.086, 1.25], [-0.157, 1.23], [-0.276, 1.08], [-0.406, 0.91], [-0.288, 0.88], [-0.098, 0.84]],
  chanfro: 0.08, chanfroCabine: 0.06,
  faixa: { comprimento: 0.22, x: 0.3, y: 0.69, largura: 0.24, inclina: -0.15 },
  asa: { x: 0.2, y: 1.08, corda: 0.3, envergadura: 0.9, suporteZ: 0.3 },
  farol: { y: 0.55 },
  lanterna: { y: 0.8 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.1, y: 0.92, z: 0.56 },
  estilo: {
    farol: "fino", boca: "oval", lanterna: "barra", asa: "postes", escape: "um", colunas: [-0.18], janelaAte: -0.32,
    afina: { nariz: 0.14, cauda: 0.06, ombro: 0.1, teto: 0.22 },
  },
  medidas: { comprimento: 4.375, frente: 0.97 },
}

/** KITSUNE (estilo 350Z): capô comprido, cabine recuada, teto em arco até a traseira curta e alta. */
export const LONGO: FormaCarro = {
  ...DE_RUA, id: "longo", malha: "kitsune",
  // traçado sobre a foto de lado de um 350Z 2003 (Wikimedia Commons, TeEmKah, CC BY-SA 4.0):
  // bico curto, capô que sobe até o para-brisa, teto em arco que desce direto até o pato
  perfilCorpo: [
    [0.496, 0.245], [0.5, 0.35], [0.5, 0.56], [0.479, 0.62], [0.385, 0.719], [0.263, 0.802], [0.168, 0.845], // nariz e capô
    [0.082, 0.876], [-0.109, 0.932], [-0.195, 0.945], [-0.451, 0.95], // cintura subindo até a tampa
    [-0.476, 0.94], [-0.494, 0.86], [-0.5, 0.7], [-0.5, 0.42], [-0.488, 0.3], [-0.47, 0.254], // traseira: o pato, a tampa caindo e o para-choque recolhido
  ],
  perfilCabine: [[0.168, 0.845], [-0.014, 1.235], [-0.071, 1.265], [-0.166, 1.213], [-0.262, 1.104], [-0.36, 1.017], [-0.451, 0.95], [-0.195, 0.945], [-0.109, 0.932], [0.082, 0.876]],
  chanfro: 0.08, chanfroCabine: 0.06, larguraCorpo: 0.9, larguraCabine: 0.78,
  roda: { raio: 0.32, largura: 0.29, aro: 0.7, raios: 5 }, paraLama: { folga: 0.06, estica: 1.2 },
  faixa: { comprimento: 0.3, x: 0.25, y: 0.8, largura: 0.2, inclina: -0.1 },
  asa: { x: 0.12, y: 1.1, corda: 0.22, envergadura: 0.86, suporteZ: 0.28 },
  farol: { y: 0.6 },
  lanterna: { y: 0.76 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.12, y: 1.0, z: 0.56 },
  estilo: {
    farol: "vertical", boca: "central", lanterna: "bumerangue", asa: "labio", escape: "dois", colunas: [-0.12], janelaAte: -0.2,
    // a cauda afina mais (dono, 11/12: "a traseira do KITSUNE tem que ficar igual 350Z"): a tampa
    // estreita entre os para-lamas largos, os quadris do carro
    afina: { nariz: 0.1, cauda: 0.2, ombro: 0.03, teto: 0.24 },
  },
  medidas: { comprimento: 4.315, frente: 0.67 },
  // por seções (14/12): para-lama da frente alto, o quadril de trás mais largo e comprido, capô
  // fundo entre os para-lamas, ombro redondo
  secoes: { paraLama: [0.06, 0.085], paraLamaComprido: [1.15, 2.1], cintura: 0.5, ombro: 5, saia: 0.95, vale: 0.02, quina: [0.07, 0.16] },
}

/** TAIFU (estilo Supra): comprido e liso, nariz redondo, bolha de vidro e asa em arco bem alta. */
export const LISO: FormaCarro = {
  ...DE_RUA, id: "liso", malha: "taifu",
  // traçado sobre a foto de lado de um JZA80 RZ (Wikimedia Commons, "Toyota E-JZA80 Supra RZ
  // (20122615530)"): bico comprido e baixo, cintura reta, vigia longa até a tampa curta
  perfilCorpo: [
    [0.5, 0.238], [0.5, 0.42], [0.495, 0.56], [0.486, 0.6], [0.46, 0.662], [0.396, 0.725], [0.273, 0.804], [0.152, 0.859], // nariz e capô
    [-0.123, 0.871], [-0.199, 0.879], [-0.367, 0.938], // cintura e tampa
    [-0.472, 0.875], [-0.488, 0.773], [-0.5, 0.623], [-0.5, 0.45], [-0.489, 0.404], // traseira
  ],
  perfilCabine: [[0.152, 0.859], [0.03, 1.148], [-0.042, 1.211], [-0.132, 1.203], [-0.199, 1.148], [-0.276, 1.069], [-0.367, 0.938], [-0.199, 0.879], [-0.123, 0.871]],
  chanfro: 0.08, chanfroCabine: 0.06, larguraCorpo: 0.9,
  roda: { raio: 0.33, largura: 0.29, aro: 0.68, raios: 5 },
  faixa: { comprimento: 0.26, x: 0.3, y: 0.75, largura: 0.22, inclina: -0.12 },
  asa: { x: 0.32, y: 1.2, corda: 0.28, envergadura: 0.98, suporteZ: 0.42 },
  farol: { y: 0.6 },
  lanterna: { y: 0.76 },
  escape: { y: 0.32 },
  retrovisor: { x: 0.08, y: 0.93, z: 0.56 },
  estilo: {
    farol: "triplo", boca: "oval", lanterna: "duplas", asa: "arco", escape: "duplo", colunas: [-0.127], janelaAte: -0.2,
    afina: { nariz: 0.15, cauda: 0.06, ombro: 0.03, teto: 0.22 },
  },
  medidas: { comprimento: 4.52, frente: 0.91 },
  // por seções (14/12): tudo redondo, o ombro mais macio dos três e o nariz bem arredondado
  secoes: { paraLama: [0.05, 0.08], paraLamaComprido: [1.7, 2.2], cintura: 0.48, ombro: 2.6, saia: 0.93, vale: 0.02, quina: [0.3, 0.26] },
}

/** ONI (estilo Evo): sedã de quatro portas, alto e quadrado, porta-malas reto e asa enorme. */
export const SEDA: FormaCarro = {
  ...DE_RUA, id: "seda", malha: "oni",
  // traçado sobre a foto de lado de um Evo IX (Wikimedia Commons, "EVO9.jpg", Accord14,
  // CC BY-SA 4.0; um pouco de 3/4, corrigido pelo chão inclinado): bico comprido, capô alto,
  // cabine alta de sedã e porta-malas curto e alto sob a asa
  perfilCorpo: [
    [0.5, 0.293], [0.5, 0.496], [0.5, 0.6], [0.49, 0.66], [0.403, 0.787], [0.302, 0.868], [0.241, 0.895], // bico e capô
    [0.156, 0.836], [-0.091, 0.877], [-0.301, 0.903], [-0.373, 0.988], [-0.486, 0.912], // cintura e porta-malas
    [-0.5, 0.781], [-0.5, 0.452], [-0.49, 0.33], // traseira
  ],
  perfilCabine: [[0.241, 0.895], [0.051, 1.35], [-0.086, 1.391], [-0.217, 1.346], [-0.282, 1.15], [-0.373, 0.988], [-0.301, 0.903], [-0.091, 0.877], [0.156, 0.836]],
  chanfro: 0.08, chanfroCabine: 0.06, saia: true,
  roda: { raio: 0.32, largura: 0.27, aro: 0.7, raios: 6 },
  faixa: { comprimento: 0.24, x: 0.3, y: 0.85, largura: 0.2, inclina: -0.08 },
  asa: { x: 0.44, y: 1.24, corda: 0.4, envergadura: 0.96, suporteZ: 0.32 },
  farol: { y: 0.64 },
  lanterna: { y: 0.77 },
  escape: { y: 0.32 },
  retrovisor: { x: 0.17, y: 0.97, z: 0.56 },
  estilo: {
    farol: "angular", boca: "bocao", lanterna: "blocos", asa: "dupla", escape: "um", colunas: [-0.097], janelaAte: -0.29,
    afina: { nariz: 0.04, cauda: 0.02, ombro: 0.04, teto: 0.12 }, extra: "respiro",
  },
  medidas: { comprimento: 4.49, frente: 1.08 },
}

/**
 * FAÍSCA (11/12): hatch curto de duas portas, sem inspiração de foto (o carro é inventado).
 * Capô curto e inclinado, para-brisa adiantado, teto reto até a tampa quase em pé
 * com o aerofólio no alto. Medidas de hatch compacto: 4,1 m, balanço dianteiro de 0,92 m.
 */
export const HATCH: FormaCarro = {
  ...DE_RUA, id: "hatch", malha: "faisca",
  perfilCorpo: [
    [0.5, 0.3], [0.5, 0.5], [0.482, 0.63], [0.41, 0.74], [0.31, 0.81], [0.23, 0.85], // bico alto e capô curto
    [-0.2, 0.89], [-0.44, 0.93], [-0.49, 0.9], // cintura subindo até a tampa
    [-0.5, 0.78], [-0.5, 0.6], [-0.5, 0.42], [-0.49, 0.3], // traseira reta
  ],
  perfilCabine: [[0.23, 0.85], [0.01, 1.33], [-0.31, 1.38], [-0.4, 1.33], [-0.47, 1.03], [-0.44, 0.93], [-0.2, 0.89]],
  chanfro: 0.08, chanfroCabine: 0.06,
  roda: { raio: 0.3, largura: 0.24, aro: 0.66, raios: 4 },
  faixa: { comprimento: 0.16, x: 0.36, y: 0.8, largura: 0.22, inclina: -0.25 },
  asa: { x: 0.3, y: 1.36, corda: 0.16, envergadura: 0.8, suporteZ: 0.3 },
  farol: { y: 0.64 },
  lanterna: { y: 0.82 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.1, y: 0.95, z: 0.54 },
  estilo: {
    farol: "angular", boca: "larga", lanterna: "coluna", asa: "labio", escape: "um", colunas: [-0.1],
    afina: { nariz: 0.06, cauda: 0.03, ombro: 0.05, teto: 0.1 },
  },
  medidas: { comprimento: 4.1, frente: 0.92 },
}

/**
 * TROPEIRO (11/12): sedã de três volumes dos anos 90, inventado. Capô comprido e baixo,
 * cabine de quatro portas com o teto reto, porta-malas comprido com um lábio discreto; faróis
 * retangulares e as lanternas em L dobrando as quinas. 4,6 m, balanço dianteiro de 0,9 m.
 */
export const TRES_VOLUMES: FormaCarro = {
  ...DE_RUA, id: "tres-volumes", malha: "tropeiro",
  perfilCorpo: [
    [0.5, 0.3], [0.5, 0.48], [0.49, 0.6], [0.44, 0.69], [0.32, 0.77], [0.2, 0.82], // bico e capô comprido
    [-0.1, 0.87], [-0.28, 0.9], [-0.33, 0.95], [-0.47, 0.96], // cintura e porta-malas
    [-0.5, 0.86], [-0.5, 0.6], [-0.5, 0.45], [-0.49, 0.32], // traseira
  ],
  perfilCabine: [[0.2, 0.82], [0.03, 1.3], [-0.13, 1.35], [-0.22, 1.32], [-0.3, 1.1], [-0.33, 0.95], [-0.28, 0.9], [-0.1, 0.87]],
  chanfro: 0.08, chanfroCabine: 0.06,
  roda: { raio: 0.32, largura: 0.25, aro: 0.68, raios: 5 },
  faixa: { comprimento: 0.26, x: 0.32, y: 0.79, largura: 0.22, inclina: -0.12 },
  asa: { x: 0.12, y: 1.0, corda: 0.12, envergadura: 0.86, suporteZ: 0.3 },
  farol: { y: 0.62 },
  lanterna: { y: 0.8 },
  escape: { y: 0.3 },
  retrovisor: { x: 0.13, y: 0.94, z: 0.55 },
  estilo: {
    farol: "retangular", boca: "tres", lanterna: "angulo", asa: "labio", escape: "dois", colunas: [-0.06],
    afina: { nariz: 0.03, cauda: 0.02, ombro: 0.04, teto: 0.12 },
  },
  medidas: { comprimento: 4.6, frente: 0.9 },
}

/**
 * SUÇUARANA (11/12): GT de motor central, inventado. Bico baixo e curto, cabine adiantada e
 * baixa, a tampa do motor comprida atrás dela subindo até a traseira alta com o lábio; as
 * lanternas em fendas, três riscos de cada lado. 4,55 m, balanço dianteiro de 1,0 m.
 */
export const MEIO: FormaCarro = {
  id: "meio", malha: "sucuarana",
  perfilCorpo: [
    [0.5, 0.28], [0.5, 0.44], [0.48, 0.55], [0.38, 0.66], [0.26, 0.74], [0.17, 0.78], // bico baixo e capô curto
    [0.0, 0.82], [-0.2, 0.86], [-0.38, 0.92], [-0.49, 0.96], // cintura subindo pela tampa do motor
    [-0.5, 0.86], [-0.5, 0.6], [-0.5, 0.45], [-0.48, 0.3], // traseira
  ],
  perfilCabine: [[0.17, 0.78], [0.02, 1.13], [-0.16, 1.19], [-0.25, 1.14], [-0.38, 0.92], [-0.2, 0.86], [0.0, 0.82]],
  larguraCorpo: 0.9,
  larguraCabine: 0.72,
  chanfro: 0.08,
  chanfroCabine: 0.06,
  roda: { raio: 0.34, largura: 0.32, aro: 0.74, raios: 10 },
  paraLama: { folga: 0.06, estica: 1.18 },
  faixa: { comprimento: 0.3, x: 0.2, y: 0.76, largura: 0.28, inclina: -0.18 },
  asa: { x: 0.14, y: 1.04, corda: 0.18, envergadura: 0.9, suporteZ: 0.3 },
  saia: true,
  difusor: true,
  farol: { y: 0.62 },
  lanterna: { y: 0.86 },
  escape: { y: 0.34 },
  retrovisor: { x: 0.1, y: 0.94, z: 0.56 },
  estilo: {
    // asa em arco (14/12, com a malha do A40, inspirado no F40): a asa larga que sai do fim dos para-lamas
    farol: "fino", boca: "tres", lanterna: "fendas", asa: "arco", escape: "centro", colunas: [-0.14], janelaAte: -0.2,
    afina: { nariz: 0.1, cauda: 0.04, ombro: 0.08, teto: 0.24 }, extra: "tomadas",
  },
  medidas: { comprimento: 4.55, frente: 1.0 },
}

/**
 * BRASA (11/12): GT de motor dianteiro, inventado. Capô muito comprido com o V12 atrás do eixo,
 * cabine recuada e fastback que cai até a traseira curta e alta; lanternas em degrau nas quinas.
 * 4,7 m, balanço dianteiro de 0,95 m.
 */
export const GRAN: FormaCarro = {
  id: "gran", malha: "brasa",
  perfilCorpo: [
    [0.5, 0.28], [0.5, 0.46], [0.48, 0.58], [0.4, 0.68], [0.25, 0.76], [0.08, 0.81], // bico e capô comprido
    [-0.08, 0.84], [-0.3, 0.88], [-0.44, 0.93], [-0.49, 0.92], // cintura e traseira curta
    [-0.5, 0.82], [-0.5, 0.58], [-0.5, 0.44], [-0.48, 0.3],
  ],
  perfilCabine: [[0.08, 0.81], [-0.07, 1.2], [-0.2, 1.25], [-0.3, 1.18], [-0.44, 0.93], [-0.3, 0.88], [-0.08, 0.84]],
  larguraCorpo: 0.9, larguraCabine: 0.74, chanfro: 0.08, chanfroCabine: 0.06,
  roda: { raio: 0.34, largura: 0.31, aro: 0.74, raios: 7 },
  paraLama: { folga: 0.06, estica: 1.16 },
  faixa: { comprimento: 0.4, x: 0.28, y: 0.79, largura: 0.26, inclina: -0.1 },
  asa: { x: 0.08, y: 0.98, corda: 0.14, envergadura: 0.88, suporteZ: 0.3 },
  saia: true, difusor: true,
  farol: { y: 0.64 },
  lanterna: { y: 0.84 },
  escape: { y: 0.32 },
  retrovisor: { x: -0.06, y: 0.95, z: 0.56 },
  estilo: {
    farol: "fino", boca: "larga", lanterna: "degrau", asa: "labio", escape: "duplo", colunas: [-0.22], janelaAte: -0.36,
    afina: { nariz: 0.08, cauda: 0.04, ombro: 0.06, teto: 0.22 }, extra: "respiro",
  },
  medidas: { comprimento: 4.7, frente: 0.95 },
}

/**
 * CANGACEIRO (11/12): GT de motor traseiro, inventado. Bico curto e baixo entre os para-lamas
 * altos, cabine pequena e o teto que cai numa curva só até a tampa do motor, com a asa em cima;
 * faróis redondos e a lanterna em ponte, um risco ligando as duas. 4,5 m, balanço de 0,95 m.
 */
export const GOTA: FormaCarro = {
  id: "gota", malha: "cangaceiro",
  perfilCorpo: [
    [0.5, 0.3], [0.5, 0.46], [0.47, 0.6], [0.36, 0.7], [0.22, 0.77], [0.15, 0.79], // bico curto entre os para-lamas
    [-0.05, 0.82], [-0.25, 0.86], [-0.42, 0.88], [-0.49, 0.84], // tampa do motor caindo
    [-0.5, 0.72], [-0.5, 0.55], [-0.49, 0.42], [-0.46, 0.3],
  ],
  perfilCabine: [[0.15, 0.79], [0.02, 1.18], [-0.12, 1.24], [-0.24, 1.17], [-0.4, 0.9], [-0.25, 0.86], [-0.05, 0.82]],
  larguraCorpo: 0.9, larguraCabine: 0.72, chanfro: 0.1, chanfroCabine: 0.08,
  roda: { raio: 0.34, largura: 0.31, aro: 0.74, raios: 5 },
  paraLama: { folga: 0.06, estica: 1.2 },
  faixa: { comprimento: 0.3, x: 0.3, y: 0.76, largura: 0.24, inclina: -0.2 },
  asa: { x: 0.36, y: 1.12, corda: 0.26, envergadura: 0.9, suporteZ: 0.28 },
  saia: true, difusor: true,
  farol: { y: 0.66 },
  lanterna: { y: 0.76 },
  escape: { y: 0.32 },
  retrovisor: { x: 0.08, y: 0.94, z: 0.56 },
  estilo: {
    farol: "redondo", boca: "tres", lanterna: "ponte", asa: "postes", escape: "centro", colunas: [-0.12], janelaAte: -0.3,
    afina: { nariz: 0.1, cauda: 0.06, ombro: 0.08, teto: 0.26 },
  },
  medidas: { comprimento: 4.5, frente: 0.95 },
}

/**
 * ESTRELA (11/12): protótipo de cabine fechada, inventado (o ZÊNITE é o aberto). Bico baixo e
 * comprido, cabine de vidro adiantada no meio, a cauda comprida com a barbatana e a asa larga;
 * atrás, a luz de chuva no meio e dois riscos nas pontas. 4,75 m, balanço de 1,05 m.
 */
export const LMP: FormaCarro = {
  id: "lmp", malha: "estrela",
  perfilCorpo: [
    [0.5, 0.22], [0.5, 0.34], [0.43, 0.46], [0.32, 0.56], [0.18, 0.64], // bico
    [-0.05, 0.7], [-0.3, 0.74], [-0.46, 0.76], [-0.5, 0.72], [-0.5, 0.42], [-0.47, 0.24], // cauda comprida
  ],
  perfilCabine: [[0.14, 0.64], [0.03, 0.96], [-0.1, 1.03], [-0.2, 1.0], [-0.33, 0.74], [-0.05, 0.7]],
  larguraCorpo: 0.92, larguraCabine: 0.56, chanfro: 0.1, chanfroCabine: 0.08,
  roda: { raio: 0.34, largura: 0.34, aro: 0.74, raios: 10 },
  paraLama: { folga: 0.05, estica: 1.28 },
  faixa: { comprimento: 0.3, x: 0.3, y: 0.58, largura: 0.24, inclina: -0.2 },
  asa: { x: 0.44, y: 1.0, corda: 0.4, envergadura: 0.98, suporteZ: 0.2 },
  saia: true, difusor: true,
  farol: { y: 0.42 },
  lanterna: { y: 0.62 },
  escape: { y: 0.36 },
  retrovisor: { x: 0.14, y: 0.8, z: 0.62 },
  estilo: {
    farol: "led", boca: "splitter", lanterna: "chuva", asa: "postes", escape: "um", colunas: [],
    afina: { nariz: 0.18, cauda: 0.04, ombro: 0.06, teto: 0.32 }, extra: "barbatana", cabineVidro: true,
  },
  medidas: { comprimento: 4.75, frente: 1.05 },
}

/**
 * VAQUEIRO (12/12): picape média de cabine simples dos anos 80, inventada. Capô comprido e reto,
 * para-brisa em pé, cabine curta e a caçamba aberta (as laterais e a tampa são peças a mais,
 * feicao.ts "cacamba"), com o santo-antônio e o tambor de combustível. 4,75 m.
 */
export const PICAPE_MEDIA: FormaCarro = {
  ...DE_RUA, id: "picape", malha: "vaqueiro",
  perfilCorpo: [
    [0.49, 0.34], [0.5, 0.46], [0.5, 0.66], [0.49, 0.78], [0.44, 0.85], [0.3, 0.89], [0.18, 0.91], // frente reta e capô
    [0.0, 0.9], [-0.12, 0.9], [-0.15, 0.62], [-0.46, 0.62], // a cintura e o assoalho da caçamba
    [-0.49, 0.6], [-0.5, 0.5], [-0.5, 0.42], [-0.49, 0.34],
  ],
  perfilCabine: [[0.18, 0.91], [0.07, 1.38], [0.02, 1.43], [-0.09, 1.43], [-0.125, 1.38], [-0.14, 0.92], [0.0, 0.9]],
  larguraCorpo: 0.9, larguraCabine: 0.86, chanfro: 0.06, chanfroCabine: 0.05,
  roda: { raio: 0.35, largura: 0.34, aro: 0.6, raios: 5 },
  paraLama: { folga: 0.06, estica: 1.1 },
  faixa: { comprimento: 0.24, x: 0.32, y: 0.9, largura: 0.34, inclina: -0.06 },
  asa: null,
  farol: { y: 0.7 },
  lanterna: { y: 0.78 },
  escape: { y: 0.34 },
  retrovisor: { x: 0.13, y: 1.02, z: 0.56 },
  estilo: {
    farol: "retangular", boca: "bocao", lanterna: "tampa", asa: "labio", escape: "um", colunas: [],
    afina: { nariz: 0.02, cauda: 0, ombro: 0.02, teto: 0.1 }, extra: "cacamba",
  },
  medidas: { comprimento: 4.75, frente: 0.88 },
}

export const FORMAS: readonly FormaCarro[] = [CUPE, CUNHA, PROTOTIPO, QUADRADO, ARREDONDADO, LONGO, LISO, SEDA, HATCH, TRES_VOLUMES, MEIO, GRAN, GOTA, LMP, PICAPE_MEDIA]

/** A forma é do carro, não da garagem (06/12): cada carro com o seu desenho. */
export const FORMA_DO_CARRO: Readonly<Record<string, string>> = {
  carcara: CUPE.id, tormenta: CUNHA.id, zenite: PROTOTIPO.id,
  raijin: QUADRADO.id, hayate: ARREDONDADO.id, kitsune: LONGO.id, taifu: LISO.id, oni: SEDA.id, faisca: HATCH.id, tropeiro: TRES_VOLUMES.id, sucuarana: MEIO.id, brasa: GRAN.id, cangaceiro: GOTA.id, estrela: LMP.id, vaqueiro: PICAPE_MEDIA.id,
}
export const formaDoCarro = (idCarro: string) => FORMA_DO_CARRO[idCarro] ?? CUPE.id

/** A receita: o que o jogador escolheu para um carro. Pequena, só índices e ids. */
export interface VisualCarro {
  forma: string
  /** Cor da carroceria (índice de `PINTURAS`; V troca). */
  pintura: number
  /** Cor do detalhe (faixa, asa, retrovisores): índice de `PINTURAS` (o `corpo`), ou -1 = o par da pintura. */
  detalhe: number
  acabamento: Acabamento
  aro: number      // índice de AROS
  corAro: number   // índice de CORES_ARO
  asa: number      // índice de ASAS
  kit: number      // índice de KITS
  capo: number     // índice de CAPOS
  adesivo: number  // índice de ADESIVOS
  /** Só em memória, nunca gravado: o adesivo do patrocinador da carreira (prova.ts `adesivo`). */
  patrocinador?: { texto: string; cor: number; fundo: number }
  /** Número na porta (0 a 99; 0 = sem). */
  numero: number
  /** Pintura de equipe: índice de `EQUIPES`, ou -1 = nenhuma (vale a cor e o adesivo). */
  equipe: number
  // estudo 14 (16/12): estética por disciplina
  painel: number     // índice de PAINEIS
  parabrisa: number  // índice de PARABRISAS
  farol: number      // índice de FAROIS
  extras: number     // soma dos bits de EXTRAS
  altura: number     // índice de ALTURAS
  letraPneu: number  // índice de LETRAS_PNEU
  vidro: number      // índice de VIDROS
  // estudo 19 (24/12): opcionais. Ausente é o de fábrica, e a receita salva antes deles lê igual
  tamanhoAro?: number  // índice de TAMANHOS_ARO
  corPinca?: number    // índice de CORES_PINCA
  parachoque?: number  // índice de PARACHOQUES
  saias?: number       // índice de SAIAS
  alargador?: number   // índice de ALARGADORES
  splitter?: number    // índice de SPLITTERS
  difusor?: number     // índice de DIFUSORES
  /** Duas cores: a do teto (índice de PINTURAS), ou -1 = a mesma do carro. */
  pinturaTeto?: number
  envelope?: number    // índice de ENVELOPES
  /** A cor do envelope: índice de PINTURAS, ou -1 = a do desenho (ou a do detalhe). */
  corEnvelope?: number
  neon?: number        // índice de NEONS
  fumaca?: number      // índice de FUMACAS
  ponteiras?: number   // índice de PONTEIRAS
  placa?: string       // limparPlaca; "" = sem placa
}

/** Os campos do estudo 19 e o de fábrica de cada um: igual ao carro de antes deles. */
export interface Estetica19 {
  tamanhoAro: number; corPinca: number; parachoque: number; saias: number; alargador: number; splitter: number; difusor: number
  pinturaTeto: number; envelope: number; corEnvelope: number; neon: number; fumaca: number; ponteiras: number; placa: string
}
export const ESTETICA19_PADRAO: Readonly<Estetica19> = {
  tamanhoAro: 0, corPinca: 0, parachoque: 0, saias: 0, alargador: 0, splitter: 0, difusor: 0,
  pinturaTeto: -1, envelope: 0, corEnvelope: -1, neon: 0, fumaca: 0, ponteiras: 0, placa: "",
}
/** Quantas opções cada campo numérico do estudo 19 tem: [menor índice válido, total]. */
const FAIXAS19: Record<Exclude<keyof Estetica19, "placa">, readonly [number, number]> = {
  tamanhoAro: [0, TAMANHOS_ARO.length], corPinca: [0, CORES_PINCA.length], parachoque: [0, PARACHOQUES.length], saias: [0, SAIAS.length],
  alargador: [0, ALARGADORES.length], splitter: [0, SPLITTERS.length], difusor: [0, DIFUSORES.length], pinturaTeto: [-1, PINTURAS.length],
  envelope: [0, ENVELOPES.length], corEnvelope: [-1, PINTURAS.length], neon: [0, NEONS.length], fumaca: [0, FUMACAS.length], ponteiras: [0, PONTEIRAS.length],
}
/** Os campos do estudo 19 da receita, com o de fábrica no que faltar. */
export const estetica19 = (v: VisualCarro): Estetica19 => ({ ...ESTETICA19_PADRAO, ...novos19(v) })

/** Os campos do estudo 19 válidos e fora do de fábrica (o de fábrica não vai na receita: a velha lê igual). */
function novos19(o: Partial<Record<keyof VisualCarro, unknown>>): Partial<Estetica19> {
  const r: Partial<Estetica19> = {}
  for (const [k, [min, max]] of Object.entries(FAIXAS19) as [Exclude<keyof Estetica19, "placa">, readonly [number, number]][]) {
    const x = o[k]
    if (typeof x === "number" && Number.isInteger(x) && x >= min && x < max && x !== ESTETICA19_PADRAO[k]) r[k] = x
  }
  const placa = limparPlaca(o.placa)
  if (placa) r.placa = placa
  return r
}

/**
 * A estética sorteada de um rival (estudo 19): rodas, acabamento, teto, envelope, vidro, neon,
 * ponteiras e fumaça variados pela `semente` (a mesma semente, o mesmo carro). Só desenho, e
 * dentro das 7 chamadas do rival (sem placa nem pinça: modelo.ts).
 */
export function esteticaSorteada(semente: number): Partial<VisualCarro> {
  let s = (Math.floor(Math.abs(semente) * 2654435761) >>> 0) || 1
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 }
  const um = (n: number) => Math.floor(rnd() * n)
  const quando = (p: number, n: () => number, senao: number) => (rnd() < p ? n() : senao)
  return normalizarVisual({
    ...VISUAL_PADRAO,
    aro: um(AROS.length), corAro: um(CORES_ARO.length), tamanhoAro: um(TAMANHOS_ARO.length),
    acabamento: (["brilhante", "metalico", "perolizado", "flocos", "fosco", "brilhante"] as const)[um(6)],
    pinturaTeto: quando(0.2, () => um(PINTURAS.length), -1),
    envelope: quando(0.25, () => 1 + um(ENVELOPES.length - 1), 0),
    vidro: um(VIDROS.length), neon: quando(0.2, () => 1 + um(NEONS.length - 1), 0),
    ponteiras: um(PONTEIRAS.length), fumaca: quando(0.3, () => 1 + um(FUMACAS.length - 1), 0),
  })
}

/** Os campos novos da estética (estudo 14) no padrão: quem não os tem (receitas velhas, prontos) fica assim. */
type CamposEstetica = "painel" | "parabrisa" | "farol" | "extras" | "altura" | "letraPneu" | "vidro"
export const ESTETICA_PADRAO: Readonly<Pick<VisualCarro, CamposEstetica>> = { painel: 0, parabrisa: 0, farol: 0, extras: 0, altura: 0, letraPneu: 0, vidro: 0 }

export const VISUAL_PADRAO: Readonly<VisualCarro> = { forma: CUPE.id, pintura: 0, detalhe: -1, acabamento: "brilhante", aro: 0, corAro: 0, asa: 0, kit: 0, capo: 0, adesivo: 0, numero: 0, equipe: -1, ...ESTETICA_PADRAO }

/** Visuais prontos para a garagem (receitas completas, sem a forma). */
type Receita = Omit<VisualCarro, "forma">
const pronto = (nome: string, disciplina: string | null, v: Omit<VisualCarro, "forma" | CamposEstetica> & Partial<Pick<VisualCarro, CamposEstetica>>, dica = "") =>
  ({ nome, disciplina, dica, visual: { ...ESTETICA_PADRAO, ...v } as Receita })
const bits = (...ids: Extra[]) => ids.reduce((n, id) => n | (EXTRAS.find((e) => e.id === id)?.bit ?? 0), 0)

/**
 * Visuais prontos para a garagem (receitas completas, sem a forma). Os com `disciplina` são os
 * estilos do estudo 14: cada um com o que identifica a categoria de longe.
 */
export const PRONTOS: readonly { nome: string; disciplina: string | null; dica: string; visual: Receita }[] = [
  pronto("Le Mans Hypercar", "Endurance", { pintura: 5, detalhe: 0, acabamento: "brilhante", aro: 3, corAro: 1, asa: 2, kit: 3, capo: 3, adesivo: 1, numero: 7, equipe: -1, painel: 1, parabrisa: 3, farol: 0, extras: bits("barbatana"), altura: 1, vidro: 1 }, "painel vermelho, barbatana e aero de protótipo"),
  pronto("GT Endurance", "Endurance", { pintura: 5, detalhe: 4, acabamento: "brilhante", aro: 1, corAro: 1, asa: 0, kit: 3, capo: 2, adesivo: 4, numero: 92, equipe: -1, painel: 3, parabrisa: 1, farol: 1, extras: bits("ganchos"), altura: 1 }, "painel laranja, faróis amarelos e faixa no para-brisa"),
  pronto("Rali", "Rali", { pintura: 1, detalhe: 5, acabamento: "brilhante", aro: 0, corAro: 3, asa: 1, kit: 1, capo: 2, adesivo: 3, numero: 7, equipe: -1, painel: 4, parabrisa: 1, farol: 1, extras: bits("lameiros", "faroletes", "tomadaTeto"), altura: 3 }, "placa de porta, lameiros, faroletes e carro alto"),
  pronto("Drift", "Drift", { pintura: 11, detalhe: 6, acabamento: "brilhante", aro: 2, corAro: 2, asa: 2, kit: 2, capo: 3, adesivo: 6, numero: 0, equipe: -1, parabrisa: 2, extras: bits("ganchos"), altura: 2, letraPneu: 1, vidro: 1 }, "stance com cambagem, widebody e letras no pneu"),
  pronto("Stock", "Stock", { pintura: 2, detalhe: 0, acabamento: "brilhante", aro: 3, corAro: 1, asa: 3, kit: 1, capo: 0, adesivo: 4, numero: 46, equipe: -1, painel: 5, parabrisa: 2, altura: 1 }, "número grande na porta e no teto"),
  pronto("Volta rápida", "Volta rápida", { pintura: 8, detalhe: 4, acabamento: "fosco", aro: 1, corAro: 1, asa: 2, kit: 3, capo: 3, adesivo: 6, numero: 21, equipe: -1, painel: 0, parabrisa: 2, extras: bits("ganchos", "tomadaTeto"), altura: 1, letraPneu: 2 }, "asa alta, canards, ganchos e letras amarelas"),
  pronto("Clássico", null, { pintura: 0, detalhe: -1, acabamento: "brilhante", aro: 0, corAro: 0, asa: 0, kit: 0, capo: 0, adesivo: 0, numero: 0, equipe: -1 }),
  pronto("Furtivo", null, { pintura: 6, detalhe: 8, acabamento: "fosco", aro: 3, corAro: 1, asa: 1, kit: 1, capo: 3, adesivo: 0, numero: 0, equipe: -1, vidro: 1, altura: 1 }),
  pronto("Prata e ouro", null, { pintura: 7, detalhe: 6, acabamento: "metalico", aro: 1, corAro: 2, asa: 2, kit: 0, capo: 0, adesivo: 3, numero: 0, equipe: -1 }),
  pronto("Rua", null, { pintura: 1, detalhe: 5, acabamento: "metalico", aro: 2, corAro: 3, asa: 3, kit: 1, capo: 1, adesivo: 2, numero: 0, equipe: -1, altura: 1 }),
  pronto("Widebody", null, { pintura: 2, detalhe: 6, acabamento: "brilhante", aro: 1, corAro: 1, asa: 2, kit: 2, capo: 3, adesivo: 7, numero: 0, equipe: -1, altura: 2 }),
  pronto("Anos 70", null, { pintura: 6, detalhe: 4, acabamento: "brilhante", aro: 0, corAro: 2, asa: 3, kit: 0, capo: 1, adesivo: 5, numero: 0, equipe: -1, farol: 1 }),
  // estudo 19: os de rua da noite (neon, envelope, rodas grandes, placa)
  pronto("Noite na cidade", null, { pintura: 6, detalhe: 11, acabamento: "perolizado", aro: 7, corAro: 4, asa: 1, kit: 1, capo: 0, adesivo: 0, numero: 0, equipe: -1, vidro: 5, altura: 1, neon: 4, envelope: 1, corEnvelope: 11, corPinca: 1, tamanhoAro: 2, fumaca: 5, placa: "DSH2412" }),
  pronto("Tuner", null, { pintura: 2, detalhe: 6, acabamento: "flocos", aro: 4, corAro: 4, asa: 5, kit: 2, capo: 4, adesivo: 0, numero: 0, equipe: -1, alargador: 4, splitter: 2, saias: 3, difusor: 3, ponteiras: 3, altura: 2, corPinca: 2, tamanhoAro: 3, pinturaTeto: 6, neon: 6, fumaca: 7, placa: "TUN3R00" }),
  // estudo 22: os quatro carros da abertura (abertura.ts), de noite em Shibuya, prontos para a garagem
  pronto("Shibuya · Tufão azul", null, { pintura: 1, detalhe: 5, acabamento: "perolizado", aro: 4, corAro: 4, asa: 7, kit: 2, capo: 3, adesivo: 6, numero: 0, equipe: -1, alargador: 4, splitter: 2, saias: 3, difusor: 3, ponteiras: 2, altura: 2, corPinca: 2, tamanhoAro: 3, neon: 6, envelope: 5, corEnvelope: 6, fumaca: 3, vidro: 5, farol: 2, extras: bits("ganchos", "aletas"), letraPneu: 1, placa: "TAIFU22" }, "o da abertura: widebody extremo, asa de volta rápida, neon ciano"),
  pronto("Shibuya · Raposa laranja", null, { pintura: 4, detalhe: 6, acabamento: "flocos", aro: 2, corAro: 4, asa: 5, kit: 2, capo: 4, adesivo: 0, numero: 0, equipe: -1, alargador: 3, splitter: 1, saias: 2, difusor: 2, ponteiras: 3, altura: 2, corPinca: 6, tamanhoAro: 2, neon: 7, envelope: 3, corEnvelope: 6, fumaca: 8, vidro: 1, extras: bits("ganchos"), placa: "K1TSUNE" }, "o da abertura: chamas no flanco, pescoço de cisne, neon amarelo"),
  pronto("Shibuya · Trovão branco", null, { pintura: 5, detalhe: 0, acabamento: "brilhante", aro: 3, corAro: 6, asa: 6, kit: 3, capo: 3, adesivo: 1, numero: 0, equipe: -1, alargador: 3, splitter: 2, saias: 3, difusor: 3, ponteiras: 2, altura: 1, corPinca: 1, tamanhoAro: 2, neon: 1, envelope: 1, corEnvelope: 0, fumaca: 2, vidro: 4, farol: 2, extras: bits("aletas", "tomadaTeto"), letraPneu: 1, placa: "RA1J1N" }, "o da abertura: time attack branco e vermelho, dois andares de asa"),
  pronto("Shibuya · Demônio roxo", null, { pintura: 11, detalhe: 6, acabamento: "cromo", aro: 5, corAro: 4, asa: 4, kit: 2, capo: 5, adesivo: 0, numero: 0, equipe: -1, alargador: 4, splitter: 1, saias: 3, difusor: 2, ponteiras: 3, altura: 2, corPinca: 4, tamanhoAro: 3, pinturaTeto: 6, neon: 4, envelope: 4, fumaca: 5, vidro: 5, extras: bits("ganchos"), placa: "0N1NITE" }, "o da abertura: cromado lilás, capô de carbono, neon roxo"),
]

/** Carro de hoje (o CARCARÁ de `carros.ts`); a receita é guardada pelo id do carro, não do acerto. */
export const ID_CARRO_PADRAO = "carcara"

export const formaDe = (v: VisualCarro): FormaCarro => FORMAS.find((f) => f.id === v.forma) ?? CUPE
export const pinturaDe = (v: VisualCarro) => PINTURAS[((v.pintura % PINTURAS.length) + PINTURAS.length) % PINTURAS.length]
/** A equipe da receita, ou null. */
export const equipeDe = (v: VisualCarro): Equipe | null => (v.equipe >= 0 ? (EQUIPES[v.equipe] ?? null) : null)

/** Cores finais da receita: corpo, detalhe (o escolhido, o par da pintura ou os da equipe), aro e acabamento. */
export function coresDe(v: VisualCarro) {
  const pt = pinturaDe(v), eq = equipeDe(v)
  return {
    corpo: eq ? eq.corpo : pt.corpo,
    detalhe: eq ? eq.detalhe : v.detalhe >= 0 && v.detalhe < PINTURAS.length ? PINTURAS[v.detalhe].corpo : pt.detalhe,
    aro: (CORES_ARO[v.corAro] ?? CORES_ARO[0]).cor,
    acabamento: ACABAMENTOS.find((a) => a.id === v.acabamento) ?? ACABAMENTOS[0],
  }
}

/** Lê uma receita de qualquer coisa: campo ausente ou fora da faixa vira o padrão. */
export function normalizarVisual(x: unknown): VisualCarro {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Record<keyof VisualCarro, unknown>>
  const forma = typeof o.forma === "string" && FORMAS.some((f) => f.id === o.forma) ? o.forma : VISUAL_PADRAO.forma
  const n = o.pintura
  const pintura = typeof n === "number" && Number.isInteger(n) && n >= 0 && n < PINTURAS.length ? n : VISUAL_PADRAO.pintura
  const indice = (x: unknown, max: number, padrao: number, min = 0) => (typeof x === "number" && Number.isInteger(x) && x >= min && x < max ? x : padrao)
  const acabamento = ACABAMENTOS.some((a) => a.id === o.acabamento) ? (o.acabamento as Acabamento) : VISUAL_PADRAO.acabamento
  return {
    forma, pintura, detalhe: indice(o.detalhe, PINTURAS.length, VISUAL_PADRAO.detalhe, -1), acabamento,
    aro: indice(o.aro, AROS.length, VISUAL_PADRAO.aro), corAro: indice(o.corAro, CORES_ARO.length, VISUAL_PADRAO.corAro), asa: indice(o.asa, ASAS.length, VISUAL_PADRAO.asa),
    kit: indice(o.kit, KITS.length, VISUAL_PADRAO.kit), capo: indice(o.capo, CAPOS.length, VISUAL_PADRAO.capo),
    adesivo: indice(o.adesivo, ADESIVOS.length, VISUAL_PADRAO.adesivo), numero: indice(o.numero, 100, VISUAL_PADRAO.numero),
    equipe: indice(o.equipe, EQUIPES.length, VISUAL_PADRAO.equipe, -1),
    painel: indice(o.painel, PAINEIS.length, 0), parabrisa: indice(o.parabrisa, PARABRISAS.length, 0), farol: indice(o.farol, FAROIS.length, 0),
    extras: typeof o.extras === "number" && Number.isInteger(o.extras) && o.extras >= 0 && o.extras < 2 ** EXTRAS.length ? o.extras : 0,
    altura: indice(o.altura, ALTURAS.length, 0), letraPneu: indice(o.letraPneu, LETRAS_PNEU.length, 0), vidro: indice(o.vidro, VIDROS.length, 0),
    ...novos19(o),
  }
}

// ---------- onde fica salvo ----------
// Um objeto só para todos os carros: { v: 1, carros: { [idCarro]: VisualCarro } }.
// A chave antiga (só o índice da pintura) é lida uma vez, quando a nova ainda não existe.
// Até 05/12 a receita ia para "autodash_v4_carro", a mesma chave do carro escolhido
// (salvos.ts): trocar a pintura apagava o carro, e trocar o carro apagava as pinturas. A
// chave agora é própria; a receita que estiver na chave dividida ainda é lida uma vez.
export const CHAVE_VISUAL = "autodash_v4_visual"
export const CHAVE_VISUAL_DIVIDIDA = "autodash_v4_carro"
export const CHAVE_PINTURA_ANTIGA = "autodash_v4_pintura"

type Armazem = Pick<Storage, "getItem" | "setItem">
interface Salvo { v: 1; carros: Record<string, VisualCarro> }

function armazemPadrao(): Armazem | null {
  try { return globalThis.localStorage ?? null } catch { return null }
}

function lerTudo(a: Armazem): Salvo {
  let bruto: unknown = null
  try { const t = a.getItem(CHAVE_VISUAL) ?? a.getItem(CHAVE_VISUAL_DIVIDIDA); bruto = t ? JSON.parse(t) : null } catch { bruto = null }
  const carros: Record<string, VisualCarro> = {}
  const c = (bruto as { carros?: unknown } | null)?.carros
  if (c && typeof c === "object") for (const [id, v] of Object.entries(c)) carros[id] = normalizarVisual(v)
  return { v: 1, carros }
}

/** A cor de fábrica de cada carro (índice em PINTURAS), até o jogador pintar: a fila do lobby não fica toda vermelha. */
const COR_DE_FABRICA: Record<string, number> = {
  carcara: 0, tormenta: 8, sucuarana: 2, brasa: 4, cangaceiro: 7, zenite: 3, estrela: 1,
  raijin: 7, hayate: 5, kitsune: 4, taifu: 1, faisca: 5, tropeiro: 6, oni: 2, vaqueiro: 9,
}

/** O carro como sai da fábrica: a receita padrão com a cor de fábrica dele (o botão "De fábrica" da garagem). */
export function visualDeFabrica(idCarro: string): VisualCarro {
  return normalizarVisual({ ...VISUAL_PADRAO, forma: formaDoCarro(idCarro), pintura: COR_DE_FABRICA[idCarro] ?? 0 })
}

/** A receita salva do carro `idCarro` (ou o padrão, com a pintura antiga se houver). */
export function lerVisual(idCarro = ID_CARRO_PADRAO, a: Armazem | null = armazemPadrao()): VisualCarro {
  const forma = formaDoCarro(idCarro)
  if (!a) return { ...VISUAL_PADRAO, forma }
  const salvo = lerTudo(a).carros[idCarro]
  if (salvo) return { ...salvo, forma }
  let antiga: string | null = null
  try { antiga = a.getItem(CHAVE_PINTURA_ANTIGA) } catch { /* sem armazém */ }
  return normalizarVisual({ ...VISUAL_PADRAO, forma, pintura: antiga === null ? COR_DE_FABRICA[idCarro] : Number(antiga) })
}

/** Guarda a receita do carro `idCarro` sem mexer na dos outros. Falha calada (vale só nesta visita). */
export function salvarVisual(idCarro: string, v: VisualCarro, a: Armazem | null = armazemPadrao()) {
  if (!a) return
  try {
    const tudo = lerTudo(a)
    tudo.carros[idCarro] = normalizarVisual(v)
    a.setItem(CHAVE_VISUAL, JSON.stringify(tudo))
  } catch { /* cheio ou bloqueado */ }
}
