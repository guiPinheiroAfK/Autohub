// AutoDash V4 — som sintetizado (Web Audio, sem arquivo de áudio).
//
// Camadas: motor (três osciladores no giro, saturados e filtrados pelo gás), admissão,
// pneu cantando, vento que cresce com a velocidade, ronco da zebra, grama raspando,
// e os golpes curtos: batida no muro, estalo na troca de marcha e o pipoco do escape
// tirando o pé em giro alto. Tudo passa por um compressor para não estourar.
//
// O navegador só deixa tocar som depois de um gesto de quem joga: o jogo cria isto na
// primeira tecla, qualquer uma (rodada 5: antes só nascia nas teclas de ação, e quem
// só pilotava com W/A/S/D nunca ouvia nada).
//
// O ronco vem do motor do AutoDash antigo (../audio.ts): modelo físico por pulsos num
// AudioWorklet misturado com gravações reais (public/autodash/som, créditos em
// CREDITOS.md). A V4 só usa a classe, sem mudar nada nela. Os osciladores daqui ficam
// de reserva para quando ela não sobe (sem Web Audio completo).
import { AudioBus } from "../audio"
import { CREDITO_GRAVACAO, ENGINE_PROFILES, GRAVACAO_DO_PERFIL } from "../sound/profiles"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Carro, velocidade } from "./carro"
import { estouroNaReducao, somDaZebra } from "./efeitos-carro"
import { type OuvirPlateia, SomDaPlateia } from "./plateia"
import { type Escuta, SaidaDeFora, agudosDeFora, doppler, ganhoDeFora } from "./som-de-fora"
import { pneuNoChao } from "./som-pneu"
import { type PneuDeFora, VOZES, VozDoPneu, vozesDeFora } from "./som-pneus"
import type { SomDaEquipe } from "./equipe3d"
import { type Ouvido, SomDoBox } from "./som-do-box"
import { SomDosGuinchos } from "./som-guincho"
import type { SomDoGuincho } from "./resgate3d"

/** Motores que a V4 oferece (perfis do som antigo que cobrem o giro do carro de teste). */
export const MOTORES_V4 = ["v8-plano", "i6-corrida", "boxer6", "v10", "v12", "i4", "i4-turbo", "i6", "v6", "v8-cruzado", "v8-cruzado-ford", "i4-pequeno", "i6-aspirado", "v6-biturbo"] as const
export type MotorV4 = (typeof MOTORES_V4)[number]

/** Nome e crédito da gravação do motor, para o HUD. */
export function descreverMotor(id: MotorV4): { nome: string; credito: string } {
  const g = GRAVACAO_DO_PERFIL[id]
  return { nome: NOME_NA_V4[id] ?? ENGINE_PROFILES[id]?.nome ?? id, credito: g ? CREDITO_GRAVACAO[g.banco] ?? "" : "" }
}
/** Nomes que a V4 mostra diferente do motor antigo (só marcas inventadas na tela). */
const NOME_NA_V4: Partial<Record<MotorV4, string>> = { "v8-cruzado-ford": "V8 cruzado aspirado, de giro baixo" }

/** O que o mundo diz ao som em cada quadro, além do carro. */
export interface Ambiente {
  gas: number; zebra: number; grama: number; impacto: number
  /** Rodas na brita (0..1): o raspar da grama, mais alto e mais áspero. */
  brita?: number
  /** Raspando no muro (m/s ao longo dele, 0 longe): o chiado do metal. */
  raspa?: number
  /** Ar contra o carro (m/s): a velocidade mais o vento. Sem isso, a velocidade. */
  ar?: number
  /** Jogo ou replay pausado: o carro congela no meio da derrapagem e o pneu tem de calar. */
  parado?: boolean
  /** A prancha do assoalho raspando no chão (0..1, efeitos-carro.ts): chiado de metal e estalos. */
  assoalho?: number
  /** Pedrinhas da brita batendo por baixo do carro (0..1, efeitos-carro.ts). */
  pedras?: number
  /** No que bateu (bordas.ts): o concreto range lataria e quebra fibra; os pneus abafam. */
  barreira?: "concreto" | "pneus"
}

/**
 * A pancada em camadas (dono, 27/12: "falta de batidas mais agressivas"), pela força da batida
 * (bordas.ts forcaDaBatida, 0..1). O baque grave de sempre toca em qualquer toque; acima de
 * `lataria` entra o metal amassando (estalos de ruído médio espalhados em ~0,3 s e o "clang"
 * de parciais desafinadas da chapa); acima de `fibra`, a fibra estilhaçando (crepitar agudo) e
 * os cacos caindo no chão até ~1 s depois. Nos pneus o metal cai pela metade e entra o abafado
 * da borracha: um "tum" grave longo e dois quiques surdos da pilha.
 */
export const PANCADA = { lataria: 0.12, fibra: 0.3, estalos: 7, cacos: 9, clang: [430, 1170, 2390] as const }

/** Volumes de cada camada (0..1 no mestre). */
/**
 * Volumes de cada camada (0..1 no mestre). `turbo` é o ar da turbina (ruído filtrado: rende bem
 * menos que um tom no mesmo ganho, por isso o número maior que o do assobio antigo, 0,045);
 * `flutter` é o "tu-tu-tu" do compressor tirando o pé com pressão.
 */
export const MIXAGEM = { mestre: 0.9, motor: 0.32, admissao: 0.12, pneu: 0.5, pneuFora: 0.5, vento: 0.14, zebra: 0.5, grama: 0.35, batida: 0.9, raspa: 0.32, troca: 0.35, pipoco: 0.5, alivio: 0.22, rival: 0.18, rivalGravado: 0.8, buzina: 0.22, sirene: 0.12, evento: 0.3, torcida: 0.3, zebraChocalho: 0.3, drs: 0.32, eletrico: 0.07, turbo: 0.3, flutter: 0.34, nitro: 0.16, estouro: 0.52, assoalho: 0.22, pedra: 0.1 }

const entre = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
/** 0 na turbina pequena (enche cedo), 1 na grande (`entra` alto, enche tarde). */
const turbinaGrande = (entra: number) => entre((entra - 2000) / 2000)

/**
 * A turbina de verdade (dono, 26/12: "o som do turbo tá uma MERDA, é só um zumbido eterno").
 * O zumbido era o pé no fundo com a pressão cheia (quase o jogo todo): o eixo parava em 1, o ar
 * passava por dois passa-bandas estreitos (Q até 5,5 e 8,8: quase um tom) num centro que mal
 * mexia, e o assobio (triângulo e seno batendo) ficava sempre aceso por cima. Agora:
 * - o eixo (0..1) gira atrasado da pressão: sobe em ~0,5 s (`sobe`), desce mais devagar (`desce`);
 * - abaixo de `cala` do eixo nada soa (cruzeiro, pressão baixa), cheio a partir de `cheio`;
 * - o corpo é AR: ruído em passa-bandas largos (`q` baixo) que abrem com o eixo e o giro;
 * - o que se ouve é o ENCHER (`enche`, a velocidade do eixo subindo): com a pressão parada o ar
 *   fica em `firme`, enchendo sobe até `firme + spool`; sem pé cai na hora para `solto` (o eixo
 *   desenrolando, baixinho);
 * - o assobio é um seno só, bem baixo (`assobio`, absoluto), que acende enchendo e fica em
 *   `assobioFirme` disso com a pressão parada; o tom segue o eixo (e um pouco o giro).
 * A turbina grande (`entra` alto) é mais grave e um pouco mais cheia.
 */
export const TURBO_SOM = {
  sobe: 0.2, desce: 0.5,
  cala: 0.3, cheio: 0.85,
  centro: { min: 600, max: 2700 }, q: { min: 0.8, max: 2.2 }, harmonico: 2.1, segundo: 0.35,
  /** Quanto a turbina grande baixa o tom e sobe o volume. */
  grandeGrave: 0.3, grandeCheio: 0.5,
  firme: 0.25, spool: 0.95, solto: 0.12,
  /** Velocidade do eixo (por s) que conta como enchendo cheio (o eixo sobe de 0 a 1 em ~0,5 s). */
  enche: 2.5,
  assobio: 0.05, assobioFirme: 0.35, assobioHz: { min: 2000, max: 6000 },
  /** O ar nunca fica parado: a variação lenta (fração do volume e do tom) e o tempo dela (s). */
  vaga: { volume: 0.18, tom: 0.025, s: 0.7 },
}

/** Um passo do eixo da turbina (0..1) rumo à pressão; sobe mais rápido do que desce. */
export function passoDoEixo(eixo: number, pressao: number, dt: number): number {
  const alvo = entre(Number.isFinite(pressao) ? pressao : 0), e = entre(Number.isFinite(eixo) ? eixo : 0)
  if (!(dt > 0) || !Number.isFinite(dt)) return e
  const tau = alvo > e ? TURBO_SOM.sobe : TURBO_SOM.desce
  return entre(e + (alvo - e) * (1 - Math.exp(-dt / tau)))
}

/** Quanto o eixo está enchendo (0..1) pela velocidade dele (por s); descendo ou parado, 0. */
export const enchendo = (velocidadeDoEixo: number) => entre((Number.isFinite(velocidadeDoEixo) ? velocidadeDoEixo : 0) / TURBO_SOM.enche)

/** O estado da turbina no som: o eixo (passoDoEixo), quanto enche (0..1, enchendo) e o pé suavizado. */
export interface EstadoDaTurbina { eixo: number; enche: number; pe: number }

/**
 * Um quadro da turbina: o eixo segue a pressão; o enchendo sobe rápido (60 ms) e solta devagar
 * (250 ms); o pé desce em 40 ms (tirou, o ar cai na hora) e sobe em 80 ms.
 */
export function passoDaTurbina(s: EstadoDaTurbina, pressao: number, gas: number, dt: number) {
  if (!(dt > 0) || !Number.isFinite(dt)) return
  const antes = s.eixo
  s.eixo = passoDoEixo(s.eixo, pressao, dt)
  const alvo = enchendo((s.eixo - antes) / dt)
  s.enche += (alvo - s.enche) * (1 - Math.exp(-dt / (alvo > s.enche ? 0.06 : 0.25)))
  const g = entre(Number.isFinite(gas) ? gas : 0)
  s.pe += (g - s.pe) * (1 - Math.exp(-dt / (g > s.pe ? 0.08 : 0.04)))
}

export interface SomDaTurbina {
  /** Centro (Hz) e Q do passa-banda do ar; o segundo fica em centro × TURBO_SOM.harmonico. */
  centro: number; q: number
  /** Ganho do ar (0..~1,8, vezes MIXAGEM.turbo) e do assobio (absoluto, vezes MIXAGEM.turbo). */
  ganhoAr: number; ganhoAssobio: number
  /** Tom do assobio. */
  hz: number
}

/** 0 abaixo de `a`, 1 acima de `b`, curva suave no meio. */
const suave = (x: number, a: number, b: number) => { const k = entre((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/**
 * O som da turbina pelo eixo (0..1, passoDoEixo), a pressão, o giro, onde ela enche (`entra`), o
 * pé (`gas`, já suavizado), quanto ela está enchendo (`enche`, 0..1) e o corte do motor. O rotor
 * gira com o eixo e com o giro dentro da faixa do turbo (o tom sobe com a marcha e cai na troca).
 */
export function somDoTurbo(eixo: number, pressao: number, rpm: number, entra: number, gas: number, enche = 0, corte = 7400): SomDaTurbina {
  const f = (x: number) => (Number.isFinite(x) ? x : 0)
  const T = TURBO_SOM, e = entre(f(eixo)), p = entre(f(pressao)), g = entre(f(gas)), sp = entre(f(enche))
  const ent = f(entra), grande = turbinaGrande(ent)
  const giro = entre((f(rpm) - ent) / Math.max(500, f(corte) - ent))
  const rotor = e * (0.55 + 0.45 * giro)
  const grave = 1 - T.grandeGrave * grande
  const centro = (T.centro.min + (T.centro.max - T.centro.min) * rotor) * grave
  const q = T.q.min + (T.q.max - T.q.min) * rotor
  const porta = suave(e, T.cala, T.cheio)
  const pe = T.solto + (1 - T.solto) * g
  const ganhoAr = porta * pe * (T.firme + T.spool * sp) * (0.75 + 0.25 * p) * (1 + T.grandeCheio * grande)
  const ganhoAssobio = T.assobio * porta * porta * (0.1 + 0.9 * g) * (T.assobioFirme + (1 - T.assobioFirme) * sp)
  const hz = (T.assobioHz.min + (T.assobioHz.max - T.assobioHz.min) * rotor) * grave
  return { centro, q, ganhoAr, ganhoAssobio, hz }
}

/**
 * O "tu-tu-tu" do compressor tirando o pé com pressão (o ar volta pela turbina e ela engasga):
 * abaixo de `limiar` nada; acima, de `pulsos.min` a `pulsos.max` batidas, `hz` por segundo (a
 * grande bate mais devagar), cada uma `decai` da anterior. `forca` 0..1 (vezes MIXAGEM.flutter).
 * Com a pressão lá em cima, ainda um "pssh" curto (`pssh`, o alívio de motor.ts).
 */
export const FLUTTER = { limiar: 0.4, pulsos: { min: 4, max: 8 }, hz: { pequena: 17, grande: 12.5 }, decai: 0.78, corte: { min: 650, max: 1200 } }

export function flutterDoTurbo(pressao: number, entra: number): { pulsos: number; hz: number; forca: number; corte: number } {
  const F = FLUTTER, p = Number.isFinite(pressao) ? pressao : 0
  const grande = turbinaGrande(Number.isFinite(entra) ? entra : 0)
  if (p < F.limiar) return { pulsos: 0, hz: F.hz.pequena, forca: 0, corte: F.corte.min }
  const k = entre((p - F.limiar) / (1 - F.limiar))
  return {
    pulsos: Math.round(F.pulsos.min + (F.pulsos.max - F.pulsos.min) * k),
    hz: F.hz.pequena + (F.hz.grande - F.hz.pequena) * grande,
    forca: (0.45 + 0.55 * k) * (1 + 0.3 * grande),
    corte: F.corte.max - (F.corte.max - F.corte.min) * grande,
  }
}

/**
 * O punta-tacco da redução no jogo (dono, 26/12: "o punta-taco só achei feio no Zênite"). Nos
 * outros carros a redução segue como sempre (o gravado corta a ignição e estala, os pipocos do
 * giro). O ZÊNITE reduz a cada ~0,35 s na freada forte (câmbio de 0,07 s, marchas curtas,
 * freio de protótipo), sempre caindo a ~78% do corte num V10 agudo: o corte do gravado, o
 * estalo e 3 pipocos a cada redução viravam uma metralhadora (o ESTRELA tem o mesmo ritmo,
 * mas num V6 biturbo grave e mais baixo no giro, e o dono achou bom: fica como está). Nos `motores` daqui (o V10 dele) a
 * redução é a acelerada curta do calcanhar: carga `carga` pela troca e mais `alem` s, sem o
 * corte; e uma redução a menos de `respiro` s da anterior estoura um pipoco só, mais baixo
 * (`seguido` do volume).
 */
export const BLIP = { motores: ["v10"] as readonly MotorV4[], alem: 0.06, carga: 0.65, respiro: 0.5, seguido: 0.6 }

/** A redução deste motor é com o punta-tacco (BLIP)? */
export const puntaTaccoNoMotor = (motor: MotorV4) => BLIP.motores.includes(motor)

/**
 * Quantos pipocos (e o volume, 0..1) a redução estoura com o punta-tacco: os de
 * estouroNaReducao (`n`), mas um só e mais baixo se a anterior foi a menos de `respiro` s.
 */
export function pipocosDoPunta(n: number, desdeAAnterior: number): { n: number; volume: number } {
  if (!(n > 0)) return { n: 0, volume: 0 }
  return desdeAAnterior < BLIP.respiro ? { n: 1, volume: BLIP.seguido } : { n, volume: 1 }
}

/**
 * Os pipocos de tirar o pé em giro alto (dono, 26/12: o turbo "acaba influenciando também os
 * pops"): a partir de `giro` × corte. Aspirado: 2 a 4, secos. Turbo: o combustível que sobra
 * com a pressão estoura no escape quente (um anti-lag de rua): 3 a 9, mais fortes com a
 * pressão. Espaço irregular de `espaco` s; cada um é um estouro de ruído grave (`hz`) e um
 * baque (`grave`, seno), mais um estalo agudo (`estalo` do volume).
 */
export const PIPOCOS = {
  giro: 0.68, espaco: { min: 0.04, max: 0.14 }, hz: { min: 120, max: 400 }, grave: { min: 60, max: 90 },
  aspirado: { min: 2, max: 4, forca: 0.75 }, turbo: { min: 3, max: 9, forca: 1.15 }, estalo: 0.35,
}

export interface Pipoco { em: number; forca: number; hz: number; grave: number }

/** A rajada (pura: `sorteio` dá 0..1; Math.random no jogo, fixo nos testes). Vazia abaixo do giro. */
export function rajadaDePipocos(rpm: number, rpmCorte: number, pressao: number, turbo: boolean, sorteio: () => number = Math.random): Pipoco[] {
  const P = PIPOCOS
  if (!(rpmCorte > 0) || !Number.isFinite(rpm)) return []
  const u = rpm / rpmCorte
  if (u < P.giro) return []
  const k = entre((u - P.giro) / (1 - P.giro)), p = turbo ? entre(Number.isFinite(pressao) ? pressao : 0) : 0
  const r = () => entre(sorteio() || 0)
  const n = turbo
    ? P.turbo.min + Math.round((P.turbo.max - P.turbo.min) * entre(0.3 * k + 0.7 * p) * (0.75 + 0.25 * r()))
    : P.aspirado.min + Math.round((P.aspirado.max - P.aspirado.min) * (0.5 * k + 0.5 * r()))
  const base = turbo ? P.turbo.forca * (0.6 + 0.4 * p) : P.aspirado.forca
  const saida: Pipoco[] = []
  let em = 0.01
  for (let i = 0; i < n; i++) {
    saida.push({
      em,
      forca: base * (0.75 + 0.25 * r()) * (1 - 0.5 * (i / Math.max(1, n))),
      hz: P.hz.min + (P.hz.max - P.hz.min) * r() * (turbo ? 0.8 : 1),
      grave: P.grave.min + (P.grave.max - P.grave.min) * r(),
    })
    em += P.espaco.min + (P.espaco.max - P.espaco.min) * r()
  }
  return saida
}

/**
 * O rival perto do giro do jogador (dono, 11/12, ABERTO.md: "mixagem dos rivais, frequências
 * que se somam"): dois motores quase no mesmo tom batem (o volume sobe e desce devagar, o
 * "uá-uá") e um some dentro do outro. Até um semitom de distância (comparando também uma
 * oitava acima e abaixo, as ordens do motor), o rival é empurrado para longe do tom do jogador
 * (até `desvio` cents) e baixa até `ganho`: fica um motor à parte, que se ouve chegando.
 */
export const SEPARAR_RIVAL = { desvio: 70, ganho: 0.6 }

/** Fator de volume e desvio (cents) do rival, pelos giros dos dois. Longe de um semitom: 1 e 0. */
export function separarDoJogador(rpmRival: number, rpmJogador: number): { ganho: number; cents: number } {
  if (rpmRival <= 0 || rpmJogador <= 0) return { ganho: 1, cents: 0 }
  const oitavas = Math.log2(rpmRival / rpmJogador)
  // distância em semitons até a oitava mais perto (0, ±1): o tom igual ou uma ordem acima/abaixo
  const resto = oitavas - Math.round(oitavas), semitons = Math.abs(resto) * 12
  const perto = Math.max(0, 1 - semitons)
  if (perto === 0) return { ganho: 1, cents: 0 }
  const lado = resto >= 0 ? 1 : -1
  return { ganho: 1 - (1 - SEPARAR_RIVAL.ganho) * perto, cents: lado * SEPARAR_RIVAL.desvio * perto }
}

/**
 * Momentos da corrida que pedem um som próprio (dono, 07/12: "alguns efeitos sonoros quando
 * acontece coisas específicas"): o corte de caminho (a sirene curta da direção de prova),
 * ganhar e perder posição, a última volta (o sino), a bandeirada (a torcida) e a vitória.
 */
export type EventoSom = "corte" | "ganhou" | "perdeu" | "ultima" | "chegada" | "vitoria"

/** As notas de cada evento: frequência (Hz), início e duração (s), onda. Sem arquivo de áudio. */
export const NOTAS_EVENTO: Record<Exclude<EventoSom, "chegada">, { f: number; em: number; dur: number; onda: OscillatorType }[]> = {
  corte: [{ f: 150, em: 0, dur: 0.22, onda: "square" }, { f: 118, em: 0.26, dur: 0.3, onda: "square" }],
  ganhou: [{ f: 660, em: 0, dur: 0.09, onda: "triangle" }, { f: 990, em: 0.08, dur: 0.16, onda: "triangle" }],
  perdeu: [{ f: 523, em: 0, dur: 0.1, onda: "triangle" }, { f: 392, em: 0.09, dur: 0.2, onda: "triangle" }],
  ultima: [{ f: 1318, em: 0, dur: 1.1, onda: "sine" }, { f: 1318, em: 0.45, dur: 1.2, onda: "sine" }],
  vitoria: [{ f: 523, em: 0, dur: 0.14, onda: "sawtooth" }, { f: 659, em: 0.14, dur: 0.14, onda: "sawtooth" }, { f: 784, em: 0.28, dur: 0.14, onda: "sawtooth" }, { f: 1046, em: 0.42, dur: 0.6, onda: "sawtooth" }],
}

/** Curva de saturação (tanh): dá o "rasgado" do motor em vez de um zumbido limpo. */
function curvaSaturacao(forca: number): Float32Array<ArrayBuffer> {
  const n = 1024, c = new Float32Array(n)
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * forca) / Math.tanh(forca) }
  return c
}

export class SomMotor {
  private ctx: AudioContext
  private mestre: GainNode
  /** Os dois grupos do volume (opcoes.ts): motores (o meu e o do rival) e o resto. */
  private motores: GainNode
  private efeitos: GainNode
  private somBox: SomDoBox
  /** O caminhão do guincho: diesel, bipe de ré, guincho e correntes (som-guincho.ts). */
  private somGuincho: SomDosGuinchos
  private ruido: AudioBuffer
  private somPlateia: SomDaPlateia
  // motor
  private osc: OscillatorNode[] = []
  private filtro: BiquadFilterNode
  private ganhoMotor: GainNode
  private admBanda: BiquadFilterNode
  private ganhoAdm: GainNode
  // chão e ar
  /** O canto do meu pneu (som-pneus.ts). */
  private vozPneu: VozDoPneu
  /** O canto dos outros carros (só o filme da abertura manda: pneusDeFora), nascem no primeiro. */
  private vozesFora: VozDoPneu[] = []
  /**
   * × o canto dos pneus (o meu e o dos outros). 1 no jogo; o filme da abertura sobe (dono, 26/12:
   * "não tem som de pneu mesmo": no filme, com a trilha por cima, o pneu é parte da cena).
   */
  realcePneu = 1
  /**
   * Redução como punta-tacco (BLIP): null segue o motor (puntaTaccoNoMotor, só o V10 do ZÊNITE);
   * true ou false manda. O filme desliga (o piloto dele já acelera na redução).
   */
  blipNaReducao: boolean | null = null
  private blipAte = 0
  /** A hora da última redução (para o respiro dos pipocos) e o motor que está soando. */
  private reduziuEm = -1
  private motorId: MotorV4
  private ventoFiltro: BiquadFilterNode
  private ganhoVento: GainNode
  private zebraOsc: OscillatorNode
  private ganhoZebra: GainNode
  /** O chocalho da zebra: ruído recortado pela mesma batida dos blocos (fica mais marcada). */
  private ganhoChocalho: GainNode
  private ganhoGrama: GainNode
  private ganhoRaspa: GainNode
  private raspaBanda: BiquadFilterNode
  // estado para os golpes
  private marchaAntes = 1
  private gasAntes = 0
  private bus: AudioBus | null = null
  // rival mais perto: um motor sintetizado simples, com distância, lado e Doppler
  private rivalOsc: OscillatorNode[] = []
  private rivalFiltro: BiquadFilterNode
  private rivalGanho: GainNode
  private rivalPan: StereoPannerNode
  private rivalCarga: GainNode
  private rivalAdm: BiquadFilterNode
  private rivalAdmGanho: GainNode
  private rivalMarcha = 0
  private rivalGas = 0
  private rivalPipocos = 0
  private rpmJogador = 0
  /** Onde o meu carro está para a câmera (som-de-fora.ts); null: de perto. */
  private escutaEu: Escuta | null = null
  private saidaEu: SaidaDeFora | null = null
  /** O que o meu carro faz soar fora do motor (pneu, vento, chão, muro): longe da câmera, baixa junto. */
  private doCarro: GainNode
  /** O rival mais perto no motor gravado (nasce no primeiro rival que soa) e o perfil dele. */
  private busRival: AudioBus | null = null
  private saidaRival: SaidaDeFora | null = null
  private motorRival: MotorV4 | null = null
  private rivalFalhou = false
  mudo = false
  private alivios = 0
  private eletrico: { o: OscillatorNode; o2: OscillatorNode; g: GainNode } | null = null
  /** O assobio da turbina (nasce no primeiro carro com turbo) e o chiado do nitro (no primeiro com garrafa). */
  private turbina: { b1: BiquadFilterNode; b2: BiquadFilterNode; g1: GainNode; g2: GainNode; o1: OscillatorNode; ga: GainNode } | null = null
  /** A turbina (passoDaTurbina), a hora do último quadro e o pé armado para o flutter. */
  private tur: EstadoDaTurbina = { eixo: 0, enche: 0, pe: 0 }
  /** A variação lenta do ar (-1..1) e o alvo dela. */
  private vaga = 0
  private vagaAlvo = 0
  private vagaAte = 0
  private tAntes = -1
  private pressaoAntes = 0
  private flutterArmado = false
  /** Onde os pipocos e estouros passam: uma saturação leve (o estalo rasgado, não um "puf"). */
  private escape: GainNode
  private chiadoNitro: { f: BiquadFilterNode; g: GainNode } | null = null
  private nitroAntes = false

  constructor(motor: MotorV4 = MOTORES_V4[0]) {
    this.motorId = motor
    try {
      const bus = new AudioBus()
      bus.ensure()
      bus.stopMusic() // a trilha synthwave é do jogo antigo
      bus.setProfile(ENGINE_PROFILES[motor])
      this.bus = bus
      this.saidaEu = SaidaDeFora.de(bus)
    } catch { this.bus = null }
    const ctx = new AudioContext()
    this.ctx = ctx
    if (ctx.state === "suspended") void ctx.resume()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.15
    comp.connect(ctx.destination)
    this.mestre = ctx.createGain(); this.mestre.gain.value = MIXAGEM.mestre; this.mestre.connect(comp)
    this.motores = ctx.createGain(); this.motores.connect(this.mestre)
    this.efeitos = ctx.createGain(); this.efeitos.connect(this.mestre)
    this.doCarro = ctx.createGain(); this.doCarro.connect(this.efeitos)
    const satEscape = ctx.createWaveShaper(); satEscape.curve = curvaSaturacao(2.4)
    this.escape = ctx.createGain(); this.escape.connect(satEscape).connect(this.efeitos)

    const n = ctx.sampleRate * 2
    this.ruido = ctx.createBuffer(1, n, ctx.sampleRate)
    const d = this.ruido.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    this.somBox = new SomDoBox(ctx, this.efeitos, `${import.meta.env.BASE_URL ?? "/"}autodash/som/`)
    this.somGuincho = new SomDosGuinchos(ctx, this.efeitos)
    const fonteRuido = () => { const s = ctx.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.start(ctx.currentTime, Math.random() * 1.5); return s }
    this.somPlateia = new SomDaPlateia(ctx, this.efeitos, `${import.meta.env.BASE_URL ?? "/"}autodash/som/`)

    // motor: explosões (4 cilindros: giro ÷ 30), meia ordem (o ronco grave) e a segunda
    // ordem um pouco desafinada; saturação e um passa-baixa que abre com o gás
    const sat = ctx.createWaveShaper(); sat.curve = curvaSaturacao(3.2); sat.oversample = "2x"
    this.filtro = ctx.createBiquadFilter(); this.filtro.type = "lowpass"; this.filtro.Q.value = 2.5
    this.ganhoMotor = ctx.createGain(); this.ganhoMotor.gain.value = 0
    for (const [tipo, g, det] of [["sawtooth", 0.55, 0], ["square", 0.45, 0], ["sawtooth", 0.22, 9]] as const) {
      const o = ctx.createOscillator(); o.type = tipo; o.detune.value = det
      const og = ctx.createGain(); og.gain.value = g
      o.connect(og).connect(sat); o.start(); this.osc.push(o)
    }
    sat.connect(this.filtro).connect(this.ganhoMotor).connect(this.motores)
    // admissão: chiado que acompanha o giro e só aparece com o pé embaixo
    this.admBanda = ctx.createBiquadFilter(); this.admBanda.type = "bandpass"; this.admBanda.Q.value = 1.4
    this.ganhoAdm = ctx.createGain(); this.ganhoAdm.gain.value = 0
    fonteRuido().connect(this.admBanda).connect(this.ganhoAdm).connect(this.motores)

    // pneu: a borracha raspando e o fio de tom que treme (som-pneus.ts)
    this.vozPneu = new VozDoPneu(ctx, this.ruido, this.doCarro)

    // vento: ruído grave que clareia com a velocidade
    this.ventoFiltro = ctx.createBiquadFilter(); this.ventoFiltro.type = "lowpass"; this.ventoFiltro.Q.value = 0.7
    this.ganhoVento = ctx.createGain(); this.ganhoVento.gain.value = 0
    fonteRuido().connect(this.ventoFiltro).connect(this.ganhoVento).connect(this.doCarro)

    // zebra: batidas na frequência dos blocos passando (um quadrado grave e abafado)
    this.zebraOsc = ctx.createOscillator(); this.zebraOsc.type = "square"
    const zf = ctx.createBiquadFilter(); zf.type = "lowpass"; zf.frequency.value = 260
    this.ganhoZebra = ctx.createGain(); this.ganhoZebra.gain.value = 0
    this.zebraOsc.connect(zf).connect(this.ganhoZebra).connect(this.doCarro); this.zebraOsc.start()
    // o chocalho (dono, 18/12: "som de zebra mais marcado"): ruído médio que a mesma onda
    // quadrada liga e desliga (0..1 no ganho do portão), o "trrrr" dos pneus nos blocos
    const zb = ctx.createBiquadFilter(); zb.type = "bandpass"; zb.frequency.value = 750; zb.Q.value = 1.3
    const portao = ctx.createGain(); portao.gain.value = 0.5
    const fundo = ctx.createGain(); fundo.gain.value = 0.5
    this.zebraOsc.connect(fundo).connect(portao.gain)
    this.ganhoChocalho = ctx.createGain(); this.ganhoChocalho.gain.value = 0
    fonteRuido().connect(zb).connect(portao).connect(this.ganhoChocalho).connect(this.doCarro)
    zf.frequency.value = 320

    // rival (dono, 08/12: "o som do motor deles… parece que não tem nada acontecendo, sempre
    // aquele zumbido"): a mesma receita do motor do jogador sem o gravado. Três ordens com
    // saturação, passa-baixa que abre com o gás, chiado de admissão com o pé embaixo, a queda
    // na troca de marcha e os pipocos ao tirar o pé; volume pela distância e lado no estéreo
    const satR = ctx.createWaveShaper(); satR.curve = curvaSaturacao(2.6); satR.oversample = "2x"
    this.rivalFiltro = ctx.createBiquadFilter(); this.rivalFiltro.type = "lowpass"; this.rivalFiltro.frequency.value = 900; this.rivalFiltro.Q.value = 2
    this.rivalGanho = ctx.createGain(); this.rivalGanho.gain.value = 0
    this.rivalCarga = ctx.createGain(); this.rivalCarga.gain.value = 0.6
    this.rivalPan = ctx.createStereoPanner()
    for (const [tipo, g, det] of [["sawtooth", 0.5, 0], ["square", 0.4, 0], ["sawtooth", 0.2, 11]] as const) {
      const o = ctx.createOscillator(); o.type = tipo; o.detune.value = det
      const og = ctx.createGain(); og.gain.value = g
      o.connect(og).connect(satR); o.start(); this.rivalOsc.push(o)
    }
    satR.connect(this.rivalFiltro).connect(this.rivalCarga).connect(this.rivalGanho)
    this.rivalAdm = ctx.createBiquadFilter(); this.rivalAdm.type = "bandpass"; this.rivalAdm.Q.value = 1.4
    this.rivalAdmGanho = ctx.createGain(); this.rivalAdmGanho.gain.value = 0
    fonteRuido().connect(this.rivalAdm).connect(this.rivalAdmGanho).connect(this.rivalGanho)
    this.rivalGanho.connect(this.rivalPan).connect(this.motores)

    // grama: ruído grave raspando
    const gf = ctx.createBiquadFilter(); gf.type = "lowpass"; gf.frequency.value = 380
    this.ganhoGrama = ctx.createGain(); this.ganhoGrama.gain.value = 0
    fonteRuido().connect(gf).connect(this.ganhoGrama).connect(this.doCarro)

    // raspando no muro: ruído agudo e estreito (metal no concreto), que sobe com a velocidade
    this.raspaBanda = ctx.createBiquadFilter(); this.raspaBanda.type = "bandpass"; this.raspaBanda.frequency.value = 1800; this.raspaBanda.Q.value = 2.5
    const rg = ctx.createBiquadFilter(); rg.type = "lowpass"; rg.frequency.value = 520
    this.ganhoRaspa = ctx.createGain(); this.ganhoRaspa.gain.value = 0
    const rr = fonteRuido(); rr.connect(this.raspaBanda).connect(this.ganhoRaspa); rr.connect(rg).connect(this.ganhoRaspa)
    this.ganhoRaspa.connect(this.doCarro)
  }

  /** Um golpe curto de ruído filtrado (batida, estalo, pipoco), `em` s depois de agora. */
  private golpe(tipo: BiquadFilterType, freq: number, volume: number, duracao: number, grave = 0, em = 0) {
    if (this.mudo || volume <= 0) return
    const ctx = this.ctx, t = ctx.currentTime + em
    const s = ctx.createBufferSource(); s.buffer = this.ruido
    const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = 1.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + duracao)
    s.connect(f).connect(g).connect(this.efeitos)
    s.start(t, Math.random()); s.stop(t + duracao + 0.05)
    if (grave > 0) { // o baque: um seno que cai de tom
      const o = ctx.createOscillator(); o.type = "sine"
      o.frequency.setValueAtTime(grave, t); o.frequency.exponentialRampToValueAtTime(grave * 0.4, t + duracao)
      const og = ctx.createGain(); og.gain.setValueAtTime(volume, t); og.gain.exponentialRampToValueAtTime(0.001, t + duracao)
      o.connect(og).connect(this.efeitos); o.start(t); o.stop(t + duracao + 0.05)
    }
  }

  /** As camadas da pancada (PANCADA) por cima do baque, com a força `f` (0..1). */
  private pancada(f: number, pneus: boolean) {
    const P = PANCADA, v = MIXAGEM.batida
    if (this.mudo || f < P.lataria) return
    const metal = pneus ? 0.5 : 1, k = (f - P.lataria) / (1 - P.lataria)
    // a lataria amassando: estalos médios que se atropelam, mais e mais longos quanto maior a pancada
    const n = Math.round(2 + P.estalos * k)
    for (let j = 0; j < n; j++) {
      const em = 0.3 * k * (j / n) ** 1.4 + 0.01 * Math.random()
      this.golpe("bandpass", 500 + 1900 * Math.random(), v * metal * (0.35 + 0.5 * k) * (1 - 0.6 * j / n), 0.05 + 0.08 * Math.random(), 0, em)
    }
    // a chapa: parciais desafinadas que soam e morrem (o "clang" da batida no concreto)
    if (!pneus) for (const hz of P.clang) this.tom(hz * (0.94 + 0.12 * Math.random()), v * 0.16 * k, 0.25 + 0.35 * k)
    if (pneus) {
      // a borracha: o "tum" grave e longo e a pilha quicando duas vezes
      this.golpe("lowpass", 240, v * (0.6 + 0.4 * k), 0.45 + 0.3 * k, 48)
      this.golpe("lowpass", 320, v * 0.45 * k, 0.16, 62, 0.13 + 0.03 * Math.random())
      this.golpe("lowpass", 300, v * 0.3 * k, 0.14, 58, 0.27 + 0.05 * Math.random())
    }
    if (f < P.fibra) return
    // a fibra de carbono estilhaçando: um crepitar agudo e curto
    const kf = (f - P.fibra) / (1 - P.fibra)
    this.golpe("highpass", 4200, v * (0.4 + 0.4 * kf), 0.12 + 0.12 * kf)
    for (let j = 0; j < 4 + 6 * kf; j++) this.golpe("highpass", 3000 + 5000 * Math.random(), v * 0.25 * (0.5 + 0.5 * Math.random()), 0.02, 0, 0.02 + 0.18 * Math.random())
    // e os cacos caindo no asfalto até ~1 s depois
    for (let j = 0; j < Math.round(P.cacos * kf); j++) this.golpe("bandpass", 2500 + 4000 * Math.random(), v * 0.12 * (0.4 + 0.6 * Math.random()), 0.03, 0, 0.35 + 0.8 * Math.random())
  }

  /** Um tom curto que morre (`hz`, `volume`, `duracao` s): a chapa vibrando na pancada. */
  private tom(hz: number, volume: number, duracao: number) {
    if (this.mudo || volume <= 0) return
    const ctx = this.ctx, t = ctx.currentTime
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.97, t + duracao)
    const g = ctx.createGain(); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + duracao)
    o.connect(g).connect(this.efeitos); o.start(t); o.stop(t + duracao + 0.05)
  }

  /**
   * Um pipoco cheio do escape, `em` s depois de agora: o estouro de ruído grave (`hz`), um
   * estalo agudo curto por cima e o baque (seno em `grave` que cai em 30 ms), tudo pela
   * saturação do escape. Serve aos pipocos de tirar o pé e aos estouros da redução.
   */
  private pipoco(volume: number, hz: number, grave: number, em = 0) {
    if (this.mudo || volume <= 0) return
    const ctx = this.ctx, t = ctx.currentTime + em, dur = 0.06 + 0.04 * Math.random()
    const s = ctx.createBufferSource(); s.buffer = this.ruido
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = hz; bp.Q.value = 0.9
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1900
    const ge = ctx.createGain()
    ge.gain.setValueAtTime(volume * PIPOCOS.estalo, t); ge.gain.exponentialRampToValueAtTime(0.001, t + 0.018)
    s.connect(bp).connect(g).connect(this.escape); s.connect(hp).connect(ge).connect(this.escape)
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03)
    const o = ctx.createOscillator(); o.type = "sine"
    o.frequency.setValueAtTime(grave, t); o.frequency.exponentialRampToValueAtTime(grave * 0.5, t + 0.03)
    const og = ctx.createGain(); og.gain.setValueAtTime(volume * 1.1, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.035)
    o.connect(og).connect(this.escape); o.start(t); o.stop(t + 0.06)
  }

  /** O flutter (flutterDoTurbo): ruído grave num portão que bate `pulsos` vezes, cada um mais fraco. */
  private flutter(f: ReturnType<typeof flutterDoTurbo>, volume: number) {
    if (this.mudo || f.pulsos <= 0 || volume <= 0) return
    const ctx = this.ctx, t = ctx.currentTime + 0.005, passo = 1 / f.hz, fim = t + f.pulsos * passo * 1.1 + 0.05
    const s = ctx.createBufferSource(); s.buffer = this.ruido
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2.2
    lp.frequency.setValueAtTime(f.corte, t); lp.frequency.exponentialRampToValueAtTime(f.corte * 0.6, fim)
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t)
    let a = volume, t0 = t
    for (let k = 0; k < f.pulsos; k++) {
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(a, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t0 + passo * 0.7)
      a *= FLUTTER.decai
      t0 += passo * (0.92 + 0.16 * Math.random()) // nem toda batida cai certinha
    }
    s.connect(lp).connect(g).connect(this.doCarro)
    s.start(t, Math.random() * 1.5); s.stop(fim + 0.05)
  }

  /** Chamado a cada quadro com o estado do carro e do chão. */
  atualizar(c: Carro, a: Ambiente) {
    const ctx = this.ctx, t = ctx.currentTime, cb = c.cambio, v = velocidade(c)
    if (ctx.state === "suspended") void ctx.resume()
    const mudo = this.mudo ? 0 : 1
    const set = (p: AudioParam, x: number, tau: number) => p.setTargetAtTime(x, t, tau)

    // motor: o gravado (AudioBus) quando existe; os osciladores daqui são a reserva
    const punta = this.blipNaReducao ?? puntaTaccoNoMotor(this.motorId)
    const reduziu = punta && cb.marcha > 0 && cb.marcha < this.marchaAntes && v > 3
    if (reduziu) this.blipAte = t + c.def.motor.troca + BLIP.alem
    const blip = t < this.blipAte
    const f = cb.rpm / 30, carga = blip ? Math.max(a.gas, BLIP.carga) : cb.trocando > 0 ? 0.25 : a.gas
    this.rpmJogador = cb.rpm
    const proprio = this.bus ? 0 : 1
    // de fora, o tom do meu motor também sobe chegando e cai passando pela câmera
    this.bus?.engine(cb.rpm * (this.escutaEu ? doppler(this.escutaEu.aproxima) : 1), carga, false, true, cb.cortou, 0, cb.trocando > 0 && !blip)
    set(this.osc[0].frequency, f, 0.012); set(this.osc[1].frequency, f / 2, 0.012); set(this.osc[2].frequency, f * 2, 0.012)
    set(this.filtro.frequency, 380 + carga * 3200 + cb.rpm * 0.25, 0.025)
    const nivel = cb.cortou ? 0.25 : cb.trocando > 0 && !blip ? 0.45 : 0.55 + 0.45 * carga
    set(this.ganhoMotor.gain, proprio * mudo * MIXAGEM.motor * nivel, 0.015)
    set(this.admBanda.frequency, 600 + cb.rpm * 0.4, 0.03)
    set(this.ganhoAdm.gain, proprio * mudo * MIXAGEM.admissao * carga * (cb.rpm / 7600), 0.03)
    // híbrido (carro.ts): o zunido do motor elétrico, que sobe com a velocidade (só quando empurra)
    if (c.def.hibrido) {
      if (!this.eletrico) {
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain()
        o.type = "triangle"; o2.type = "sine"; g.gain.value = 0
        o.connect(g); o2.connect(g); g.connect(this.doCarro); o.start(); o2.start()
        this.eletrico = { o, o2, g }
      }
      const e = this.eletrico, hz = 520 + v * 38
      set(e.o.frequency, hz, 0.05); set(e.o2.frequency, hz * 2.01, 0.05)
      set(e.g.gain, mudo * MIXAGEM.eletrico * (c.eletrico ?? 0), 0.08)
    } else if (this.eletrico) set(this.eletrico.g.gain, 0, 0.05)
    // turbo (motor.ts): o ar da turbina enchendo (spool) num eixo que gira atrasado da pressão;
    // o que soa é o encher e o pé, não a pressão parada (somDoTurbo, TURBO_SOM)
    const tb = c.def.motor.turbo, pressaoDeAntes = this.pressaoAntes // a de antes de tirar o pé
    const dt = this.tAntes < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.tAntes))
    this.tAntes = t
    if (tb) {
      if (!this.turbina) {
        const s = ctx.createBufferSource(); s.buffer = this.ruido; s.loop = true
        const b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), g1 = ctx.createGain(), g2 = ctx.createGain()
        b1.type = "bandpass"; b2.type = "bandpass"; g1.gain.value = 0; g2.gain.value = 0
        s.connect(b1).connect(g1).connect(this.doCarro); s.connect(b2).connect(g2).connect(this.doCarro); s.start(ctx.currentTime, Math.random() * 1.5)
        // o assobio: um seno só (o triângulo de antes tinha harmônicos que furavam o ouvido)
        const o1 = ctx.createOscillator(), ga = ctx.createGain()
        o1.type = "sine"; ga.gain.value = 0
        o1.connect(ga); ga.connect(this.doCarro); o1.start()
        this.turbina = { b1, b2, g1, g2, o1, ga }
      }
      const tur = this.tur
      passoDaTurbina(tur, cb.pressao, a.gas, dt)
      if (dt > 0) {
        // a variação lenta: um alvo novo a cada ~`vaga.s`, seguido devagar
        if (t >= this.vagaAte) { this.vagaAlvo = Math.random() * 2 - 1; this.vagaAte = t + TURBO_SOM.vaga.s * (0.6 + 0.8 * Math.random()) }
        this.vaga += (this.vagaAlvo - this.vaga) * (1 - Math.exp(-dt / TURBO_SOM.vaga.s))
      }
      const st = somDoTurbo(tur.eixo, cb.pressao, cb.rpm, tb.entra, tur.pe, tur.enche, c.def.motor.rpmCorte), tu = this.turbina
      const vol = mudo * MIXAGEM.turbo * (1 + TURBO_SOM.vaga.volume * this.vaga), tom = 1 + TURBO_SOM.vaga.tom * this.vaga
      set(tu.b1.frequency, st.centro * tom, 0.05); set(tu.b1.Q, st.q, 0.08)
      set(tu.b2.frequency, st.centro * TURBO_SOM.harmonico * tom, 0.05); set(tu.b2.Q, st.q * 1.3, 0.08)
      set(tu.g1.gain, vol * st.ganhoAr, 0.03); set(tu.g2.gain, vol * st.ganhoAr * TURBO_SOM.segundo, 0.03)
      set(tu.o1.frequency, st.hz * tom, 0.04)
      set(tu.ga.gain, vol * st.ganhoAssobio, 0.03)
      // tirou o pé com pressão: o compressor engasga (flutter, "tu-tu-tu"); o pssh fica para o alívio
      if (a.gas > 0.5) this.flutterArmado = true
      else if (this.flutterArmado && a.gas < 0.15) {
        this.flutterArmado = false
        this.flutter(flutterDoTurbo(pressaoDeAntes, tb.entra), MIXAGEM.flutter)
      }
      this.pressaoAntes = cb.pressao
    } else {
      this.tur = { eixo: 0, enche: 0, pe: 0 }; this.flutterArmado = false
      if (this.turbina) { const tu = this.turbina; set(tu.g1.gain, 0, 0.05); set(tu.g2.gain, 0, 0.05); set(tu.ga.gain, 0, 0.05) }
    }
    // nitro (nitro.ts): abrindo, o "pssh" da válvula; aberto, o chiado do gás entrando na admissão
    if (c.def.nitro) {
      if (!this.chiadoNitro) {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
        s.buffer = this.ruido; s.loop = true; f.type = "bandpass"; f.Q.value = 1.4; g.gain.value = 0
        s.connect(f).connect(g).connect(this.doCarro); s.start()
        this.chiadoNitro = { f, g }
      }
      const aceso = !!c.nitroAceso
      if (aceso && !this.nitroAntes && !this.mudo) this.golpe("highpass", 3600, MIXAGEM.nitro * 1.4, 0.18)
      set(this.chiadoNitro.f.frequency, 2600 + cb.rpm * 0.15, 0.05)
      set(this.chiadoNitro.g.gain, mudo * MIXAGEM.nitro * (aceso ? 1 : 0), aceso ? 0.03 : 0.12)
      this.nitroAntes = aceso
    } else if (this.chiadoNitro) { set(this.chiadoNitro.g.gain, 0, 0.05); this.nitroAntes = false }

    // pneu: quando soa é com som-pneu.ts; a saída é um pouco mais lenta, para a patinada que pisca não picotar
    // o tom sobe com a borracha arrastando mais rápido (de lado, patinando ou travada)
    const pn = pneuNoChao(c), canta = a.parado ? 0 : pn.canta
    this.vozPneu.soar(mudo * MIXAGEM.pneu * this.realcePneu * canta * (a.grama > 0.9 ? 0.2 : 1), pn.desliza)

    // vento: pelo ar relativo (vento contra assobia mais)
    const kmh = (a.ar ?? v) * 3.6
    // (dono, 31/12: passou de 170 km/h "o vento se mistura e estraga tudo, fica todo clipado"):
    // medido, a saída não estoura; era o vento abrindo até ~2,7 kHz, um chiado largo só 5 dB abaixo
    // do motor, que soa como distorção por cima dele. Agora fica um sopro grave (até ~1,1 kHz) e
    // mais baixo, que cresce devagar no alto
    set(this.ventoFiltro.frequency, 220 + kmh * 3.2, 0.1)
    set(this.ganhoVento.gain, mudo * MIXAGEM.vento * Math.min(1, (kmh / 260) ** 2), 0.1)

    // zebra (blocos de 3 m: duas batidas por bloco): o baque grave e o chocalho por cima; e a grama
    const zb = somDaZebra(v, a.parado ? 0 : a.zebra)
    set(this.zebraOsc.frequency, zb.hz, 0.03)
    set(this.ganhoZebra.gain, mudo * MIXAGEM.zebra * zb.ganho, 0.02)
    set(this.ganhoChocalho.gain, mudo * MIXAGEM.zebraChocalho * zb.ganho, 0.02)
    set(this.ganhoGrama.gain, mudo * MIXAGEM.grama * Math.min(1.8, a.grama + 1.8 * (a.brita ?? 0)) * Math.min(1, v / 10), 0.05)

    // raspagem no muro: contínua, pela velocidade ao longo dele; a prancha do assoalho no chão
    // usa o mesmo chiado, mais agudo e mais baixo (titânio no asfalto, não lataria no concreto)
    const raspa = forcaDaRaspa(a.raspa ?? 0), prancha = a.parado ? 0 : a.assoalho ?? 0
    const chiado = Math.max(MIXAGEM.raspa * Math.sqrt(raspa), MIXAGEM.assoalho * Math.sqrt(prancha))
    set(this.ganhoRaspa.gain, mudo * chiado, 0.03)
    set(this.raspaBanda.frequency, raspa > prancha ? 1300 + 1700 * raspa : 2600 + 900 * prancha, 0.05)
    // estalos: a prancha batendo e as pedrinhas da brita no assoalho (cliques curtos e agudos)
    if (!a.parado && prancha > 0 && Math.random() < 0.25 * prancha) this.golpe("highpass", 3200 + Math.random() * 1500, MIXAGEM.assoalho * 0.8, 0.025)
    const pedras = a.parado ? 0 : a.pedras ?? 0
    if (pedras > 0 && Math.random() < 0.4 * pedras) this.golpe("bandpass", 1800 + Math.random() * 2400, MIXAGEM.pedra * (0.5 + Math.random() * 0.5), 0.02)

    // golpes: volume pela força da batida até 25 m/s (antes saturava em 12), com um mínimo
    // para o toque leve ainda soar
    if (a.impacto > 0.3) {
      const pneus = a.barreira === "pneus"
      this.golpe("lowpass", (pneus ? 260 : 380) + 400 * Math.sqrt(forcaDaBatida(a.impacto)), MIXAGEM.batida * (0.15 + 0.85 * Math.min(1, a.impacto / 25)), 0.2 + 0.3 * Math.min(1, a.impacto / 25), pneus ? 55 : 70)
      this.pancada(forcaDaBatida(a.impacto), pneus)
      if (a.impacto > 6 && !this.mudo) this.bus?.crash()
    }
    if (cb.marcha !== this.marchaAntes) {
      // o gravado corta a ignição e estala sozinho (na redução com punta-tacco, não: o pé está no acelerador)
      const reducao = cb.marcha > 0 && cb.marcha < this.marchaAntes
      if (this.bus) { if (!this.mudo && !(punta && reducao)) this.bus.shift() }
      else if (cb.marcha > this.marchaAntes && a.gas > 0.5) this.golpe("bandpass", 350, MIXAGEM.troca, 0.09, 110)
      // a redução com o giro lá em cima estoura no escape (render3d acende a chama junto):
      // uma rajada de pipocos graves e cheios (com o baque), cada um mais fraco, espaçados
      // como o motor engasgando
      // (com o punta-tacco, reduzindo em seguida, um pipoco só: pipocosDoPunta)
      let n = estouroNaReducao(this.marchaAntes, cb.marcha, cb.rpm, c.def.motor.rpmCorte, v), vol = 1
      if (punta && reducao) {
        const pp = pipocosDoPunta(n, this.reduziuEm < 0 ? Infinity : t - this.reduziuEm)
        n = pp.n; vol = pp.volume
      }
      if (reducao) this.reduziuEm = t
      let em = 0.02
      for (let k = 0; k < n; k++) {
        this.pipoco(MIXAGEM.estouro * vol * (1 - k * 0.13), 140 + Math.random() * 160, PIPOCOS.grave.min + Math.random() * (PIPOCOS.grave.max - PIPOCOS.grave.min), em)
        em += 0.045 + Math.random() * 0.05
      }
    }
    this.marchaAntes = cb.marcha
    // tirou o pé em giro alto: a rajada de pipocos (rajadaDePipocos). O aspirado gravado já tem
    // os dele; o turbo estoura por cima mesmo com o gravado (o combustível que sobra da pressão)
    if (this.gasAntes > 0.6 && a.gas < 0.1 && (!this.bus || tb)) {
      const rajada = rajadaDePipocos(cb.rpm, c.def.motor.rpmCorte, tb ? pressaoDeAntes : 0, !!tb)
      const vol = MIXAGEM.pipoco * (this.bus ? 0.75 : 1)
      for (const pp of rajada) this.pipoco(vol * pp.forca, pp.hz, pp.grave, pp.em)
    }
    this.gasAntes = a.gas
    // o turbo aliviou (motor.ts): o "pssh" da válvula, curto e arejado (o grosso é o flutter)
    if (cb.alivios !== this.alivios) { this.golpe("highpass", 3200, MIXAGEM.alivio, 0.16); this.alivios = cb.alivios }
  }

  /**
   * A asa móvel (efeitos-carro.ts passoDRS): abrindo, o atuador e a aba batendo no batente (dois
   * cliques, o segundo com um baque); fechando, um clack só, mais seco. A física não muda.
   */
  drs(tipo: "abre" | "fecha") {
    const v = MIXAGEM.drs
    if (tipo === "abre") { this.golpe("bandpass", 1700, v * 0.7, 0.035); this.golpe("bandpass", 950, v, 0.06, 170, 0.07) }
    else this.golpe("bandpass", 1300, v, 0.045, 210)
  }

  /** Sinal curto de cronometragem: setor recorde, melhor volta, volta fechada. */
  aviso(tipo: "roxo" | "melhor" | "volta") {
    if (this.mudo || !this.bus) return
    if (tipo === "melhor") this.bus.levelUp()
    else if (tipo === "roxo") this.bus.pickup()
    else this.bus.score()
  }

  /**
   * O rival mais perto: giro do motor dele, distância (m), velocidade com que se aproxima
   * (m/s, > 0 chegando: o tom sobe, Doppler) e lado (-1 esquerda .. 1 direita). Null cala.
   */
  rival(r: { rpm: number; dist: number; aproxima: number; lado: number; gas?: number; marcha?: number; trocando?: boolean; cortou?: boolean; motor?: MotorV4 } | null) {
    const t = this.ctx.currentTime
    if (!r || this.mudo) { this.rivalGanho.gain.setTargetAtTime(0, t, 0.1); this.saidaRival?.posicionar(null, 0); this.rivalMarcha = 0; return }
    const set = (p: AudioParam, x: number, tau: number) => p.setTargetAtTime(x, t, tau)
    const dop = doppler(r.aproxima)
    const sep = separarDoJogador(r.rpm * dop, this.rpmJogador)
    const gas = r.gas ?? 1, carga = r.trocando ? 0.2 : gas
    // o motor gravado, como o meu (dono, 15/12: "o som dos NPCs fica clipando ou abelhudo")
    const bus = this.motorDoRival(r.motor)
    if (bus && this.saidaRival) {
      this.rivalGanho.gain.setTargetAtTime(0, t, 0.05)
      bus.engine(r.rpm * dop * 2 ** (sep.cents / 1200), carga, false, true, !!r.cortou, 0, !!r.trocando)
      if (r.marcha !== undefined && this.rivalMarcha && r.marcha > this.rivalMarcha && gas > 0.5) bus.shift()
      this.rivalMarcha = r.marcha ?? 0
      this.saidaRival.posicionar(r, MIXAGEM.rivalGravado * sep.ganho)
      return
    }
    const f = (r.rpm / 30) * dop * 2 ** (sep.cents / 1200)
    set(this.rivalOsc[0].frequency, f, 0.02); set(this.rivalOsc[1].frequency, f / 2, 0.02); set(this.rivalOsc[2].frequency, f * 2, 0.02)
    const perto = ganhoDeFora(r.dist)
    // longe, o ar come os agudos; perto e com o pé embaixo, ele abre
    set(this.rivalFiltro.frequency, Math.min(agudosDeFora(r.dist), 300 + carga * 2400 + r.rpm * 0.2), 0.03)
    set(this.rivalCarga.gain, r.cortou ? 0.3 : r.trocando ? 0.35 : 0.5 + 0.5 * carga, 0.02)
    set(this.rivalAdm.frequency, 600 + r.rpm * 0.4, 0.03)
    set(this.rivalAdmGanho.gain, 0.35 * carga * (r.rpm / 7600), 0.03)
    set(this.rivalGanho.gain, MIXAGEM.rival * perto * sep.ganho, 0.05)
    set(this.rivalPan.pan, Math.max(-1, Math.min(1, r.lado)) * 0.8, 0.05)
    // a troca: um estalo seco; tirou o pé em giro alto: pipocos (só perto, senão não se ouve)
    const vol = MIXAGEM.rival * perto
    if (r.marcha !== undefined && this.rivalMarcha && r.marcha > this.rivalMarcha && gas > 0.5) this.golpe("bandpass", 330, vol * 1.6, 0.08, 100)
    this.rivalMarcha = r.marcha ?? 0
    if (this.rivalGas > 0.6 && gas < 0.1 && r.rpm > 5000) this.rivalPipocos = 2 + Math.floor(Math.random() * 3)
    if (this.rivalPipocos > 0 && Math.random() < 0.15) { this.rivalPipocos--; this.golpe("bandpass", 170 + Math.random() * 120, vol * 2, 0.07, 85) }
    this.rivalGas = gas
  }

  /**
   * O AudioBus do rival, criado no primeiro rival que soa (no contra o relógio ele nem nasce) e
   * com o perfil do carro dele. null se o Web Audio não deixa: fica o sintetizado.
   */
  private motorDoRival(motor: MotorV4 | undefined): AudioBus | null {
    this.criarBusDoRival()
    const id = motor ?? MOTORES_V4[0]
    if (this.busRival && id !== this.motorRival) { this.busRival.setProfile(ENGINE_PROFILES[id]); this.motorRival = id; this.noRival.add(id) }
    return this.busRival
  }
  private criarBusDoRival(): AudioBus | null {
    if (!this.busRival && !this.rivalFalhou) {
      try {
        const bus = new AudioBus()
        bus.ensure()
        bus.stopMusic()
        this.saidaRival = SaidaDeFora.de(bus)
        if (!this.saidaRival) throw new Error("sem saída")
        this.busRival = bus
        this.volumes(this.nivel)
      } catch { this.rivalFalhou = true; this.busRival = null; this.saidaRival = null }
    }
    return this.busRival
  }
  /** Os motores cujo banco gravado já foi para o AudioBus do rival (ele nunca solta um banco). */
  private readonly noRival = new Set<MotorV4>()

  /**
   * Quem pode soar nesta prova (os rivais e o meu carro, o motor de quem não diz o dele). O
   * AudioBus do motor antigo guarda cada banco que carregou até fechar (3 a 11 MB cada, já em
   * PCM): com um motor que saiu da prova (outra pista, outro carro, outra classe) o do rival fecha
   * e nasce de novo no próximo rival que soar, só com os bancos de agora.
   */
  motoresDaCorrida(ids: readonly MotorV4[]) {
    if (this.busRival && ![...this.noRival].every((m) => ids.includes(m))) {
      this.busRival.dispose()
      this.busRival = null; this.saidaRival = null; this.motorRival = null; this.noRival.clear()
    }
    // os bancos de todos os motores da prova já na largada (só com rival: sozinho, nem nasce)
    if (ids.length < 2) return
    const bus = this.criarBusDoRival()
    if (!bus) return
    const novos = [...new Set(ids)].filter((m) => !this.noRival.has(m))
    for (const m of novos) this.noRival.add(m)
    void bus.precarregar(novos.map((m) => ENGINE_PROFILES[m]))
  }

  /**
   * Onde o meu carro está para a câmera (OuvidoDaCamera). De perto (atrás, de dentro) nada muda;
   * de longe o motor gravado e os sons do carro baixam, abafam e vão para o lado dele.
   */
  /**
   * Os pneus dos outros carros cantando (o filme da abertura: todo carro que vai de lado se ouve),
   * cada um do lado e na distância dele; os `VOZES` mais altos soam. Lista vazia cala todos.
   */
  pneusDeFora(lista: readonly PneuDeFora[]) {
    const mudo = this.mudo ? 0 : 1, vs = vozesDeFora(lista, MIXAGEM.pneuFora * this.realcePneu * mudo)
    while (this.vozesFora.length < Math.min(VOZES, vs.length)) this.vozesFora.push(new VozDoPneu(this.ctx, this.ruido, this.efeitos))
    this.vozesFora.forEach((v, k) => { const p = vs[k]; if (p) v.soar(p.nivel, p.desliza, p.agudos, p.lado); else v.soar(0, 0) })
  }

  ouvir(e: Escuta | null) {
    this.escutaEu = e
    this.saidaEu?.posicionar(e)
    this.doCarro.gain.setTargetAtTime(ganhoDeFora(e?.dist ?? 0), this.ctx.currentTime, 0.04)
  }

  /**
   * Buzina curta de um rival (estudo 12): duas ondas quadradas desafinadas, 0,35 s, mais
   * baixa de longe e do lado dele (-1 esquerda .. 1 direita).
   */
  buzina(dist: number, lado: number, grave = 1) {
    if (this.mudo) return
    const c = this.ctx, t = c.currentTime, g = c.createGain(), pan = c.createStereoPanner(), filtro = c.createBiquadFilter()
    filtro.type = "lowpass"; filtro.frequency.value = 2200
    pan.pan.value = Math.max(-1, Math.min(1, lado)) * 0.8
    const v = MIXAGEM.buzina / (1 + (dist / 15) ** 2)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 0.36)
    g.connect(filtro).connect(pan).connect(this.efeitos)
    for (const f of [415 * grave, 494 * grave]) { const o = c.createOscillator(); o.type = "square"; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.4) }
  }

  /** A buzina do jogador: toca enquanto ele segura (osciladores criados na primeira vez). */
  private minhaBuzina: GainNode | null = null
  buzinar(sim: boolean) {
    if (!sim && !this.minhaBuzina) return
    const c = this.ctx, t = c.currentTime
    if (!this.minhaBuzina) {
      const g = c.createGain(), f = c.createBiquadFilter()
      f.type = "lowpass"; f.frequency.value = 2600
      g.gain.value = 0
      for (const hz of [392, 466, 494]) { const o = c.createOscillator(); o.type = "square"; o.frequency.value = hz; const m = c.createGain(); m.gain.value = 0.6; o.connect(m).connect(g); o.start() }
      g.connect(f).connect(this.efeitos)
      this.minhaBuzina = g
    }
    this.minhaBuzina.gain.setTargetAtTime(sim && !this.mudo ? MIXAGEM.buzina : 0, t, sim ? 0.008 : 0.03)
  }

  /** A sirene da viatura mais perto (policia.ts): um tom que sobe e desce, pela distância e o lado. Null cala. */
  private aSirene: { g: GainNode; pan: StereoPannerNode; f: BiquadFilterNode } | null = null
  sirene(r: { dist: number; lado: number } | null) {
    if (!r && !this.aSirene) return
    const c = this.ctx, t = c.currentTime
    if (!this.aSirene) {
      const g = c.createGain(), pan = c.createStereoPanner(), f = c.createBiquadFilter(), o = c.createOscillator(), lfo = c.createOscillator(), amp = c.createGain()
      g.gain.value = 0; f.type = "lowpass"; f.frequency.value = 2400
      o.type = "sawtooth"; o.frequency.value = 950; lfo.type = "triangle"; lfo.frequency.value = 0.45; amp.gain.value = 420
      lfo.connect(amp).connect(o.frequency); o.connect(f).connect(g).connect(pan).connect(this.efeitos); o.start(); lfo.start()
      this.aSirene = { g, pan, f }
    }
    const s = this.aSirene, v = !r || this.mudo ? 0 : MIXAGEM.sirene / (1 + (r.dist / 35) ** 2)
    s.g.gain.setTargetAtTime(v, t, 0.1)
    if (r) { s.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, r.lado)) * 0.7, t, 0.1); s.f.frequency.setTargetAtTime(Math.max(700, 2600 - r.dist * 12), t, 0.1) }
  }

  /** O disparo do radar: dois cliques secos e agudos. */
  radar() { this.golpe("highpass", 3500, 0.35, 0.05); this.golpe("bandpass", 1800, 0.25, 0.12) }

  /** O relé da seta: um estalinho seco, mais agudo ao acender. */
  rele(acende: boolean) {
    if (this.mudo) return
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain()
    o.type = "square"; o.frequency.value = acende ? 1500 : 1050
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.025)
    o.connect(g).connect(this.efeitos); o.start(t); o.stop(t + 0.03)
  }

  /** Semáforo da largada: cada luz, o apagar e a largada perfeita (sons do AudioBus). */
  semaforo(tipo: "luz" | "vai" | "perfeita") {
    if (this.mudo || !this.bus) return
    if (tipo === "luz") this.bus.semaphoreRed()
    else if (tipo === "vai") this.bus.semaphoreGreen()
    else this.bus.perfectLaunch()
  }

  /**
   * O paraquedas da arrancada: o estalo do pino e o pano enchendo (ruído grave que cresce e
   * assenta num ronco de vento).
   */
  paraquedas() {
    if (this.mudo) return
    const c = this.ctx, t = c.currentTime
    const s = c.createBufferSource(); s.buffer = this.ruido
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(300, t + 1.2)
    const g = c.createGain(), v = MIXAGEM.evento
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.linearRampToValueAtTime(v * 0.25, t + 0.08)
    g.gain.linearRampToValueAtTime(v * 0.8, t + 0.5); g.gain.linearRampToValueAtTime(0, t + 1.6)
    s.connect(f).connect(g).connect(this.efeitos); s.start(t, Math.random()); s.stop(t + 1.7)
  }

  /** Um dos momentos da corrida (EventoSom). A bandeirada é a torcida: ruído que cresce e some. */
  evento(tipo: EventoSom) {
    if (this.mudo) return
    const c = this.ctx, t = c.currentTime
    if (tipo === "chegada") {
      const s = c.createBufferSource(); s.buffer = this.ruido; s.loop = true
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 0.7
      // o "aaah" da arquibancada: a banda passeia um pouco, como vozes
      f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1400, t + 1.2); f.frequency.linearRampToValueAtTime(1000, t + 3)
      const g = c.createGain(), v = MIXAGEM.torcida
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + 1.8); g.gain.linearRampToValueAtTime(0, t + 3.2)
      s.connect(f).connect(g).connect(this.efeitos); s.start(t, Math.random()); s.stop(t + 3.3)
      return
    }
    const sino = tipo === "ultima"
    for (const n of NOTAS_EVENTO[tipo]) {
      const o = c.createOscillator(), g = c.createGain(), t0 = t + n.em, v = MIXAGEM.evento * (n.onda === "square" || n.onda === "sawtooth" ? 0.5 : 1)
      o.type = n.onda; o.frequency.value = n.f
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.01)
      // o sino morre devagar; o resto é curto e seco
      if (sino) g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur)
      else { g.gain.setValueAtTime(v, t0 + n.dur * 0.7); g.gain.linearRampToValueAtTime(0, t0 + n.dur) }
      o.connect(g).connect(this.efeitos); o.start(t0); o.stop(t0 + n.dur + 0.05)
      if (sino) { // o harmônico do sino (2,76× a nota) dá o metal
        const h = c.createOscillator(), hg = c.createGain(); h.frequency.value = n.f * 2.76
        hg.gain.setValueAtTime(v * 0.3, t0); hg.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur * 0.5)
        h.connect(hg).connect(this.efeitos); h.start(t0); h.stop(t0 + n.dur)
      }
    }
  }

  /** A plateia ouvida da câmera neste quadro (plateia.ts); null: não há (estrada, sem torcida). */
  plateia(o: OuvirPlateia | null) { this.somPlateia.quadro(o, this.mudo) }

  /** Os barulhos da equipe do box neste quadro (equipe3d.ts), ouvidos da câmera. */
  box(sons: readonly SomDaEquipe[], ouvido: Ouvido) { if (sons.length) this.somBox.tocar(sons, ouvido, this.mudo) }
  /** Os guinchos em cena (todo quadro, mesmo sem nenhum: assim as vozes de quem saiu se soltam). */
  guincho(sons: readonly SomDoGuincho[], ouvido: Ouvido) { this.somGuincho.tocar(sons, ouvido, this.mudo) }

  alternar() { this.mudo = !this.mudo; this.calar() }

  /**
   * Menu de pausa (dono, 19/12: "quando a gente aperta o Esc seria bom se o jogo ficasse
   * quieto"): tudo some, motor gravado, rivais, plateia e box, e volta como estava ao continuar.
   */
  private emPausa = false
  pausar(sim: boolean) { if (sim !== this.emPausa) { this.emPausa = sim; this.calar() } }

  private calar() {
    const quieto = this.mudo || this.emPausa
    this.bus?.setMuted(quieto); this.busRival?.setMuted(quieto)
    this.volumes(this.nivel)
  }

  private acustica = "aberto"
  /** Onde o carro está: o motor ecoa no túnel e embaixo do viaduto (rodovia). */
  ambiente(tipo: "aberto" | "fechado" | "tunel") {
    if (tipo === this.acustica || !this.bus) return
    this.acustica = tipo
    this.bus.ambiente(tipo)
  }

  private nivel = { geral: 1, motor: 1, efeitos: 1 }
  /** Volumes de 0 a 1 (opcoes.ts). O motor gravado é do AudioBus, que tem a saída dele. */
  volumes(v: { geral: number; motor: number; efeitos: number }) {
    this.nivel = { geral: v.geral, motor: v.motor, efeitos: v.efeitos }
    const t = this.ctx.currentTime
    this.mestre.gain.setTargetAtTime(this.emPausa ? 0 : MIXAGEM.mestre * v.geral, t, 0.02)
    this.motores.gain.setTargetAtTime(v.motor, t, 0.02)
    this.efeitos.gain.setTargetAtTime(v.efeitos, t, 0.02)
    // o AudioBus é do motor antigo e só sabe ligar e desligar: o ganho de saída dele (0,5) é
    // ajustado por fora, e o mudo, que o reescreve, chama isto de novo
    for (const bus of [this.bus, this.busRival]) {
      const saida = (bus as unknown as { master?: GainNode | null } | null)?.master
      if (saida && !this.mudo && !this.emPausa) saida.gain.value = 0.5 * v.geral * v.motor
    }
  }

  /**
   * Troca o motor (só o som; a física é a mesma). O AudioBus nunca solta um banco gravado: em vez
   * de pôr o perfil novo no mesmo (que seguia com o banco do carro de antes, 3 a 11 MB), fecha o
   * velho e abre um novo, ligado como o do começo (saída, acústica, mudo e volumes).
   */
  trocarMotor(id: MotorV4) {
    this.motorId = id
    if (!this.bus) return
    let bus: AudioBus | null = null
    try {
      bus = new AudioBus()
      bus.ensure()
      bus.stopMusic()
      bus.setProfile(ENGINE_PROFILES[id])
      const saida = SaidaDeFora.de(bus)
      if (!saida) throw new Error("sem saída")
      this.bus.dispose()
      this.bus = bus; this.saidaEu = saida
      if (this.acustica !== "aberto") bus.ambiente(this.acustica as "fechado" | "tunel")
      this.calar()
    } catch {
      // sem um contexto novo, fica no de sempre (como antes)
      bus?.dispose()
      this.bus.setProfile(ENGINE_PROFILES[id])
    }
  }

  /**
   * Quantas vezes o áudio atrasou e tocou buraco (o estalo; Chrome, `AudioContext.playbackStats`),
   * somando os contextos (o meu, o motor e o dos rivais). null onde o navegador não conta.
   */
  buracos(): number | null {
    const ctxs = [this.ctx, (this.bus as unknown as { ctx?: AudioContext | null } | null)?.ctx, (this.busRival as unknown as { ctx?: AudioContext | null } | null)?.ctx]
    let n: number | null = null
    for (const c of ctxs) {
      const st = (c as (AudioContext & { playbackStats?: { underrunEvents: number } }) | null | undefined)?.playbackStats
      if (st) n = (n ?? 0) + st.underrunEvents
    }
    return n
  }
  fechar() { void this.ctx.close(); this.bus?.dispose(); this.busRival?.dispose() }
}
