// AutoDash V4 — física do carro em planta (ADR 0016). Unidades SI.
//
// Modelo de bicicleta: o carro tem posição, direção (psi), velocidade de frente
// (vx) e de lado (vy) no próprio corpo, e giro (r). Cada eixo tem um pneu com pico
// e queda (Pacejka simplificado) e um círculo de atrito: força para frear ou
// acelerar e força para virar disputam a mesma aderência. A carga muda de eixo
// com a aceleração. Linha, ponto de freada e deriva saem daqui, sem regra especial.

import { DRS_FISICA, arrastoDoDRS } from "./drs"
import type { Capotagem } from "./capotar"
import { type Pneu, aderenciaDoPneu, aquecimentoDoCarro, gastar } from "./pneus"
import { DANO, DE_FABRICA, type Dano, type Durabilidade, arrastoDano, destruido, fatorDoFreio, gastarPecas, gripEixo, motorDano, puxaDano } from "./dano"
import { type Nitro, passoNitro } from "./nitro"
import { type Cambio, EMBREAGEM, LIMITADOR, type MotorDef, MOTOR_TESTE, novoCambio, passoMotor, reducao, vMaxLimitador } from "./motor"

export const G = 9.81

/**
 * Diferencial aberto (CarroDef.diferencial): bitola como fração da largura, e o mínimo do eixo
 * que sobra com a roda de dentro no ar (ela ainda gira a outra um pouco).
 */
export const ABERTO = { bitola: 0.85, minimo: 0.3 }
/**
 * Diferencial travado (a peça "Diferencial", preparacao.ts; 24/12): as duas rodas do eixo com motor
 * giram juntas. Na curva a de fora quer andar mais que a de dentro (o giro × a bitola), e o pneu
 * raspa contra isso: um momento contra o giro do carro, de até `momento` × a aderência do eixo ×
 * meia bitola, cheio quando a diferença chega a `cheio` (fração da velocidade). Com o eixo
 * patinando (no drift, no gás) as duas já escorregam e ele some: o carro segura o drift.
 */
export const TRAVADO = { momento: 0.12, cheio: 0.08 }
export const HZ = 240 // passos de física por segundo (fixo: tempo e fantasma não dependem da máquina)

/** 0..1 com começo e fim macios (0 abaixo de 0, 1 acima de 1). */
const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }

export interface CarroDef {
  id: string
  nome: string
  massa: number      // kg
  inercia: number    // kg·m² no eixo vertical
  a: number          // m do centro de massa ao eixo dianteiro
  b: number          // m do centro de massa ao eixo traseiro
  altura: number     // m do centro de massa (transferência de carga)
  mu: number         // aderência de pico do pneu no asfalto
  equilibrio: number // aderência de trás ÷ da frente (> 1 sai de frente: mais fácil de segurar)
  motor: MotorDef    // curva de torque e marchas (motor.ts)
  cda: number        // m² (arrasto = ½·ρ·CdA·v²)
  cla: number        // m² (pressão aerodinâmica = ½·ρ·ClA·v², empurra o carro no chão)
  aeroFrente: number // fração da pressão aerodinâmica no eixo da frente
  freio: number      // força máxima de freio em g
  freioFrente: number // fração do freio na dianteira
  /** Quanto o pneu gasta a mais (a pressão do acerto fino, preparacao.ts); sem ele, 1. */
  gastaPneu?: number
  esterco: number    // rad, maior ângulo do volante parado
  /**
   * Direção assistida respeita o círculo de atrito: freando forte, o giro pedido fica no
   * que sobra do pneu. Sem isso, com muita aderência o carro roda no fim de uma freada
   * virando (laboratório de acertos, ESTUDO-CURVA-V4.md).
   */
  circuloNaAssistida?: boolean
  /**
   * Fração da força do motor na frente (06/12, classe Rua): 0 é tração traseira (sem dizer,
   * todos os carros de antes), 1 dianteira, entre os dois integral. A frente que puxa gasta
   * o pneu que viraria: o carro sai de frente acelerando, e não de traseira.
   */
  tracaoFrente?: number
  /** Aderência de lado que sobra atrás com o freio de mão puxado (0,6 se não disser; o acerto de drift solta mais). */
  maoLat?: number
  /** Freio de mão com gás não corta a tração atrás (acerto de drift: segurar Shift + gás gira). */
  maoComGas?: boolean
  /**
   * Pneu de arrancada "sabão" (dono, 09/12): atrás a aderência começa em `mu` (fração) com o
   * carro parado e sobe até a inteira em `ate` m/s; dali em diante gruda. Só o carro preparado.
   */
  sabao?: { mu: number; ate: number }
  /** Já sai preparado para a arrancada (a picape): `preparado` (arrancada.ts) não mexe nele. */
  preparada?: boolean
  /**
   * Diferencial do eixo de tração (11/12): "autoblocante" (sem dizer, todos os de antes) leva a
   * força às duas rodas; "aberto" leva só o que a roda de dentro aguenta, e na curva ela
   * descarrega: acelerando de lado a roda de dentro patina e o carro não sai (ABERTO).
   */
  diferencial?: "aberto" | "autoblocante"
  /** Por cima do autoblocante, o eixo com motor travado (TRAVADO). Sem dizer, nada muda. */
  diferencialTravado?: boolean
  /** O nitro (nitro.ts, a peça "Nitro"): a garrafa. Sem ele, nada muda. */
  nitro?: Nitro
  /**
   * A suspensão da peça (preparacao.ts): a rolagem da carroceria e o pulo na zebra, frações das de
   * fábrica. Só o desenho lê (suspensao3d.ts/render3d.ts); a física já vem na `altura` e no `equilibrio`.
   */
  suspensao?: { rolagem: number; pulo: number }
  /** O híbrido (preparacao.ts, a peça "Híbrido"): o motor elétrico e a bateria. Sem ele, nada muda. */
  hibrido?: Hibrido
  /**
   * A resistência das peças (dano.ts `Durabilidade`, estudo 22): o freio, o motor e a lataria da
   * preparação. Só vale com o dano ligado; sem dizer, a de fábrica (`DE_FABRICA`).
   */
  durabilidade?: Durabilidade
  largura: number    // m (desenho e muro)
  comprimento: number
}

/**
 * O híbrido (dono, 24/12: "algo tipo aquele motor elétrico da F1 que ajuda em alta"): o motor
 * elétrico soma `kw` de potência constante, então a força na roda é a potência ÷ a velocidade.
 * Em baixa o motor a combustão já sobra (e o pneu é o limite); em alta, nas marchas longas, ele
 * dá pouca força e o elétrico faz diferença. A bateria (`kj`) gasta `kw` por segundo usando e
 * recarrega na freada (até `recupera` kW) e um pouco tirando o pé.
 */
export interface Hibrido { kw: number; kj: number; recupera: number }
export const HIBRIDO = {
  /** m/s abaixo dos quais o elétrico não empurra (a potência ÷ velocidade cresceria sem fim). */
  minimo: 8,
  /** Fração do `recupera` tirando o pé (sem frear), a partir de `vRecupera` m/s. */
  soltando: 0.15, vRecupera: 4,
}

/**
 * O carro do protótipo: tração traseira, ~270 km/h, pneu de pista.
 * Playtest de 04/12: saía de traseira só de tirar o pé e freava pouco. A traseira
 * ganhou margem (equilíbrio 1,22, centro de massa mais baixo) e o freio, força.
 * Playtest de 04/12, depois do vídeo do Roblox: "o volante não vira, tá faltando
 * ângulo". Com a direção assistida o carro já fazia a curva no limite do pneu; o que
 * faltava era limite. Pneu mais macio (aderência 1,5 → 1,6) e asa de GT3 (ClA 2,2 →
 * 3,0 m²): a mesma curva fecha 5–10% mais (a 100 km/h, raio 53 → 48 m; a 160 km/h,
 * 122 → 110 m). Com 1,65 ou mais o carro gira demais freando na curva (sensacao.test).
 */
export const CARRO_TESTE: CarroDef = {
  id: "proto-gt", nome: "PROTÓTIPO GT",
  massa: 1350, inercia: 1900, a: 1.15, b: 1.45, altura: 0.40,
  mu: 1.6, equilibrio: 1.22, motor: MOTOR_TESTE, cda: 0.85, cla: 3.0, aeroFrente: 0.42,
  freio: 2.0, freioFrente: 0.68, esterco: 0.55,
  largura: 1.9, comprimento: 4.4,
}

// Pneu: pico em ~0,15 rad e queda até ~60% da força com o pneu de lado.
export const PNEU = { B: 10, C: 1.6, picoRad: 1.5 / 10 }
/** Força lateral normalizada (0..1 no pico) pelo ângulo de deriva do pneu. */
export const formaPneu = (alfa: number) => Math.sin(PNEU.C * Math.atan(PNEU.B * alfa))

/** Eixo saturado (o motor ou o freio pedem além do pneu, ou a roda patinando): a força cai e quase não sobra para virar. */
const SATURADO = { longitudinal: 0.9, lateral: 0.35 }

/**
 * A roda com motor gira por conta própria (dono, 15/12: "o carro fica na inércia", "o giro não se
 * mantém", "o launch e o clutch kick parecem não fazer nada"). Antes o giro do motor seguia a
 * velocidade do carro: a roda nunca girava mais que o chão, então o tranco da embreagem e a
 * largada viravam só um empurrão, e o freio de mão só tirava força de lado. Agora, como no carro
 * de verdade:
 * - a roda com motor tem velocidade própria (`Carro.vRoda`): o motor que passa do que o pneu
 *   segura acelera a roda (motor e rodas juntos, pelas inércias `motor` e `rodas`, kg·m²) e o
 *   giro segue a roda. Patinando, o eixo fica saturado (`SATURADO`) até a roda voltar para
 *   perto do chão (`kPico` de patinada, ou `pega` m/s). No 180° ela segue girando para a frente
 *   e o pneu empurra contra o carro que ainda anda para trás;
 * - soltar a embreagem junta o motor e as rodas: o giro a mais se reparte pelas inércias
 *   (clutch kick e controle de largada), e a roda sai patinando se passar do chão;
 * - o freio de mão trava a roda de trás e o pneu raspa (`deslizando`): a força vai contra o
 *   escorregamento da banda, então de lado sobra pouco e o carro perde velocidade;
 * - `tc`: até onde o controle de tração corta o motor com a roda patinando (abaixo do atrito
 *   de deslizamento, `desliza`, para ela voltar).
 * Só nos carros de tração num eixo; os 4×4 seguem o modelo antigo.
 */
export const RODA = { desliza: 0.9, kPico: 0.1, motor: 0.25, rodas: 2.4, pega: 0.3, tc: 0.7 }

// o resultado de `deslizando`, no objeto de rascunho: o passo é de 240 Hz por carro, e quem lê
// usa na hora (estudo 20)
const DESLIZA = { fx: 0, fy: 0, s: 0 }

/**
 * Força do pneu escorregando para a frente e de lado ao mesmo tempo (a roda a `vRoda`; travada, 0):
 * o escorregamento de cada lado medido contra o do pico (`kPico` para a frente, `PNEU.picoRad` de
 * lado), como nos simuladores. A força vai contra esse escorregamento; cresce até o pico e, além
 * dele, cai para o atrito de deslizamento (`desliza`). Travada andando reto, quase nada sobra de lado.
 */
function deslizando(cap: number, vFrente: number, vLado: number, vRoda: number) {
  const k = (vRoda - vFrente) / Math.max(Math.abs(vFrente), Math.abs(vRoda), 0.5)
  const sx = k / RODA.kPico, sy = vLado / Math.max(Math.abs(vFrente), 0.5) / PNEU.picoRad, s = hipot(sx, sy)
  DESLIZA.s = s
  if (s < 1e-6) { DESLIZA.fx = 0; DESLIZA.fy = 0; return DESLIZA }
  const f = cap * (s <= 1 ? Math.sin(s * Math.PI / 2) : 1 - (1 - RODA.desliza) * Math.min(1, (s - 1) / 2))
  DESLIZA.fx = f * sx / s; DESLIZA.fy = -f * sy / s
  return DESLIZA
}

const RPM = 60 / (2 * Math.PI)

/** Soltou a embreagem: o motor e as rodas se juntam, e o giro a mais vai para a roda. */
function juntarEmbreagem(c: Carro, vRola: number) {
  const m = c.def.motor, cb = c.cambio, k = reducao(m, cb.marcha), r = m.raioRoda
  // (o volante do motor mais leve da peça "Embreagem" tem menos giro para dar: motor.ts, `volante`)
  const vMotor = cb.rpm / RPM / k * r, im = (m.volante ? RODA.motor * m.volante : RODA.motor) * k * k
  cb.rpmSoltou = cb.rpm
  const v = (im * vMotor + RODA.rodas * c.vRoda!) / (im + RODA.rodas)
  if (v > c.vRoda!) { c.vRoda = v; if (v - vRola > RODA.pega) c.girando = true }
  cb.rpm = Math.max(m.rpmLenta, Math.abs(c.vRoda!) / r * k * RPM)
}

/** `agua`: chão molhado ou com neve (clima.ts); o pneu (pneus.ts) agarra conforme o composto. */
// rolamento em m/s²; `molhado` (0..1): quanto da água o pneu sente (sem: 1 com `agua`, o
// molhado de sempre; o "Vai chover" de clima.ts vai de 0 a 1 enquanto a pista molha)
export interface Superficie { mu: number; rolamento: number; agua?: "chuva" | "neve"; molhado?: number }

export const ASFALTO: Superficie = { mu: 1, rolamento: 0.12 }
export const GRAMA: Superficie = { mu: 0.55, rolamento: 1.6 }
/** Caixa de brita: segura pouco e afunda as rodas; para o carro em poucas dezenas de metros. */
export const BRITA: Superficie = { mu: 0.45, rolamento: 7.5 } // ~0,75 g sem frear

export interface Comando {
  volante: number   // -1..1 (> 0 à esquerda), fração do maior ângulo nesta velocidade
  angulo?: number   // rad das rodas pedido direto (direção assistida, controle.ts); manda sobre `volante`
  gas: number       // 0..1
  freio: number     // 0..1
  mao: boolean      // freio de mão (solta a traseira; não trava de vez)
  /** Embreagem apertada (motor.ts, EMBREAGEM): o motor solta das rodas. */
  embreagem?: boolean
  /** Ajudas (padrão ligadas): o controle de tração e o ABS cortam o pedido no que o pneu aguenta. */
  tc?: boolean
  abs?: boolean
  /** O corte de estabilidade do controle de tração (sem dizer, ligado; o TC leve desliga). */
  estabilidade?: boolean
  /** Usa o motor elétrico do híbrido (sem `def.hibrido`, nada). */
  ers?: boolean
  /** Abre o nitro (nitro.ts; sem `def.nitro`, nada). */
  nitro?: boolean
  /** Controle de largada (motor.ts, LARGADA): parado com freio e gás, o giro fica no de largada. */
  lancar?: boolean
  /**
   * Trava de linha (burnout da arrancada, dono 23/12): a frente fica presa no freio, a traseira
   * solta e o motor gira as rodas de trás no gás, com o pneu molhado da caixa (`TRAVA_LINHA`).
   */
  travaLinha?: boolean
}

/** Trava de linha: a caixa de burnout molha o pneu de trás, que agarra `agua` do seco. */
export const TRAVA_LINHA = { agua: 0.6 }

export interface Carro {
  def: CarroDef
  x: number; y: number; psi: number
  vx: number; vy: number; r: number
  delta: number     // ângulo real das rodas
  ax: number        // aceleração de frente do passo anterior (carga)
  ay: number        // aceleração de lado (desenho: rolagem da carroceria)
  // leitura para o desenho, o HUD e o motivo do erro
  alfaF: number; alfaR: number      // deriva dos pneus (rad)
  usoF: number; usoR: number        // fração da aderência usada (> 1 = saturado)
  travouF: boolean; patinouR: boolean
  /**
   * Pneu quente do burnout (arrancada.ts, `esquentarPneu`), 0..1: a fração do pneu frio da
   * arrancada (`sabao`) que ele tira. Sem burnout, o pneu frio de sempre.
   */
  quente?: number
  /** A traseira travada no freio de mão, raspando (RODA). Só leitura: o som e o replay. */
  travouR?: boolean
  fyF: number; fyR: number          // força lateral do passo anterior (as ajudas leem)
  ajudou: boolean                   // TC ou ABS cortou neste passo (luz no HUD)
  cambio: Cambio
  /** m² de arrasto a mais: o paraquedas da arrancada aberto (arrancada.ts). Sem ele, nada muda. */
  paraquedas?: number
  /** 0..1: o vácuo de quem vai logo à frente (disputa.ts `vacuoAtras`). Sem ele, nada muda. */
  vacuo?: number
  /** Composto e desgaste (pneus.ts), só na corrida com voltas. Sem ele, nada muda. */
  pneu?: Pneu
  /** Dano das batidas (dano.ts), só na corrida com voltas. Sem ele, nada muda. */
  dano?: Dano
  /** m/s da banda do pneu da roda com motor (RODA); sem dizer, a do carro. */
  vRoda?: number
  /** A roda com motor está patinando (RODA): o giro segue ela, não o carro. */
  girando?: boolean
  /** A velocidade de rolar do passo anterior (RODA), para ver o carro teleportado. */
  vRolou?: number
  /** Capotando ou capotado (capotar.ts); null andando nas rodas. Sempre presente (o rebobinar volta). */
  capota?: Capotagem | null
  /** s caindo da beirada (beirada.ts); null na pista. Sempre presente (o rebobinar volta). */
  queda?: number | null
  /** Litros no tanque (COMBUSTIVEL; só com a regra do combustível ligada). Sem ele, o tanque não conta. */
  combustivel?: number
  /** A temperatura do motor (MOTOR_QUENTE; só com o dano ligado): 1 é o limite, acima perde força. */
  motorCalor?: number
  /** O multiplicador do consumo na pista (`escalaDoCombustivel`). */
  escalaCombustivel?: number
  /** A asa móvel aberta (drs.ts): menos arrasto e menos pressão atrás. Quem abre é o jogo. */
  drs?: boolean
  /** kJ na bateria do híbrido (só com `def.hibrido`). */
  bateria?: number
  /** 0..1: quanto o motor elétrico empurrou neste passo (HUD e som). */
  eletrico?: number
  /** s de nitro na garrafa (só com `def.nitro`). */
  nitro?: number
  /** O nitro abriu neste passo: a chama azul no escape (o desenho lê), o chiado (som.ts) e o HUD. */
  nitroAceso?: boolean
}

/**
 * Vácuo (pedido do dono, 08/12: os rivais não ultrapassavam). Logo atrás de outro carro o ar
 * já vem andando: o arrasto cai até `arrasto` e a asa perde até `carga` da pressão (o "ar
 * sujo", que segura quem vem colado na curva). Com o mesmo carro, é o vácuo que deixa o de
 * trás emparelhar na reta.
 */
export const VACUO = { arrasto: 0.3, carga: 0.25 }

export function novoCarro(def: CarroDef, x = 0, y = 0, psi = 0): Carro {
  return { def, x, y, psi, vx: 0, vy: 0, r: 0, delta: 0, ax: 0, ay: 0, alfaF: 0, alfaR: 0, usoF: 0, usoR: 0, travouF: false, patinouR: false, fyF: 0, fyR: 0, ajudou: false, cambio: novoCambio(false, def.motor.rpmLenta), capota: null, queda: null, ...(def.hibrido ? { bateria: def.hibrido.kj, eletrico: 0 } : {}), ...(def.nitro ? { nitro: def.nitro.carga, nitroAceso: false } : {}) }
}

/**
 * O combustível (pacote do carro, 24/12; regra da corrida, desligada de início): o motor gasta
 * pela potência que entrega (`gPorKwh`, o consumo específico de um motor a gasolina: ~0,5 L/km
 * de pista no KITSUNE, ~0,6 num GT). A corrida do jogo é curta, então o consumo vem multiplicado
 * pela pista (`escalaDoCombustivel`): uma volta de qualquer pista gasta uns `porVolta` L no carro
 * da Rua (o GT, mais). Cada litro pesa `kgPorLitro` e o carro pesado acelera menos (os 60 L do
 * tanque cheio são 45 kg). Seco, o motor morre (o híbrido ainda empurra). O box põe o que falta
 * para o fim da prova, a `vazao` L/s.
 */
export const COMBUSTIVEL = { kgPorLitro: 0.75, gPorKwh: 250, tanque: 60, porVolta: 6, porKm: 0.5, lenta: 8, vazao: 6, sobra: 0.5, reserva: 1.5 }

/** O multiplicador do consumo numa pista de `comprimento` m (uma volta, ~`porVolta` L). */
export const escalaDoCombustivel = (comprimento: number) => COMBUSTIVEL.porVolta / (COMBUSTIVEL.porKm * Math.max(0.5, comprimento / 1000))

/**
 * O motor que sofre (pacote do carro, 24/12; só com o dano ligado, a regra das batidas): no
 * limitador ele esquenta (`esquenta` por s: ~17 s batendo no corte), abaixo de `giro` do corte
 * esfria, e no meio fica como está. Acima de 1 perde força (`perde` por unidade); o HUD avisa.
 * O câmbio automático troca antes do corte: só quem segura a marcha sofre.
 */
export const MOTOR_QUENTE = { esquenta: 0.06, esfria: 0.03, giro: 0.85, perde: 0.35, max: 1.6, corte: 150 }
/**
 * O motor forte esquenta mais rápido no limitador (estudo 22): `esquenta` × (1 + `porGasto` × (o
 * gasto da peça − 1)), até `teto` vezes. O de fábrica (gasto 1), o mesmo de sempre.
 */
export const CALOR_DO_FORTE = { porGasto: 0.1, teto: 2 }

/** O fator da força pela temperatura do motor (1 até o limite). */
export const fatorDoCalor = (c: Carro) => (c.motorCalor && c.motorCalor > 1 ? 1 - MOTOR_QUENTE.perde * (c.motorCalor - 1) : 1)

/** O fator da força do motor pelo peso do combustível (1 com o tanque vazio ou sem a regra). */
export const fatorDoPeso = (c: Carro) => (c.combustivel ? c.def.massa / (c.def.massa + c.combustivel * COMBUSTIVEL.kgPorLitro) : 1)

/** Gasta o combustível de `kw` kW por `dt` s (`lenta`: kW que o motor gasta só girando). */
export function gastarCombustivel(c: Carro, kw: number, dt: number) {
  if (c.combustivel === undefined || c.combustivel <= 0) return
  const C = COMBUSTIVEL
  c.combustivel = Math.max(0, c.combustivel - (Math.max(kw, 0) + C.lenta) * C.gPorKwh * (c.escalaCombustivel ?? 1) / 3.6e6 / C.kgPorLitro * dt)
}

/** Os litros para `voltas` voltas (mais a `sobra` de uma volta), no máximo o tanque. */
export const litrosPara = (voltas: number) => Math.min(COMBUSTIVEL.tanque, (Math.max(0, voltas) + COMBUSTIVEL.sobra) * COMBUSTIVEL.porVolta * 1.25)


/**
 * Um passo do híbrido: com `usa` e o pé no gás, a força (N) que o motor elétrico soma na roda
 * (até o limitador de velocidade); freando ou soltando, recarrega a bateria.
 */
export function passoHibrido(c: Carro, usa: boolean, gas: number, freio: number, v: number, dt: number): number {
  const h = c.def.hibrido
  if (!h || c.bateria === undefined) return 0
  c.eletrico = 0
  if (freio > 0.05 || gas < 0.05) {
    if (v > HIBRIDO.vRecupera) c.bateria = Math.min(h.kj, c.bateria + h.recupera * (freio > 0.05 ? freio : HIBRIDO.soltando) * dt)
    return 0
  }
  const lim = vMaxLimitador(c.def.motor)
  if (!usa || c.bateria <= 0 || v < HIBRIDO.minimo || v >= lim - LIMITADOR.antes || c.cambio.re || c.cambio.trocando > 0) return 0
  const kw = h.kw * gas
  c.bateria = Math.max(0, c.bateria - kw * dt)
  c.eletrico = gas
  return (kw * 1000) / v
}

export const velocidade = (c: Carro) => Math.hypot(c.vx, c.vy)
/** Ângulo entre para onde o carro aponta e para onde ele vai (rad, > 0 = a traseira saiu para a direita). */
export const deriva = (c: Carro) => (Math.hypot(c.vx, c.vy) > 1 ? Math.atan2(c.vy, c.vx) : 0)
/** Deriva de quem vê (HUD, som, fumaça, câmera): de ré, andar de costas não é escorregar. */
export const escorrega = (c: Carro) => (c.cambio.re && c.vx < 0 && Math.hypot(c.vx, c.vy) > 1 ? Math.atan2(-c.vy, -c.vx) : deriva(c))

const RHO = 1.2 // kg/m³

/**
 * Aceleração máxima que o pneu dá (m/s²) a `v` m/s: aderência vezes o peso mais a
 * pressão aerodinâmica. Playtest de 04/12 (rodada 5): com 1,24 g de carro de rua o
 * volante "não virava" a 140 km/h (raio mínimo de 124 m). Carro de pista tem asa: a
 * 100 km/h ganha ~9% de carga, a 200 km/h ~37%; vira e freia mais quanto mais rápido.
 */
export const aderencia = (def: CarroDef, v: number, carga = 1) =>
  def.mu * G * (carga + 0.5 * RHO * def.cla * v * v / (def.massa * G))

/**
 * Relevo sob o carro (pista.ts `z`, `inclina`, `kv`). Sem ele o chão é plano e a física
 * é a mesma de antes do relevo (o Autódromo de Teste).
 * - `rampa`: gravidade ao longo do chão no plano da pista (m/s², para onde puxa): na
 *   subida segura o carro, na descida empurra (e a freada fica mais longa);
 * - `carga`: peso aparente pela curva vertical, 1 no plano. No fundo de um vale o carro
 *   é esmagado no chão (> 1, mais aderência); na crista fica leve (< 1, menos).
 */
export interface Chao { rampaX: number; rampaY: number; carga: number }

/**
 * O chão na amostra da pista: rampa pela inclinação (dh/ds) na direção da pista e carga
 * por v²·kv/g (kv = d²h/ds², > 0 no vale), com a velocidade ao longo da pista.
 */
export function chaoEm(inclina: number, kv: number, rumo: number, vAoLongo: number, em?: Chao): Chao {
  const sen = inclina / Math.sqrt(1 + inclina * inclina) // seno do ângulo da rampa
  if (em) {
    em.rampaX = -G * sen * Math.cos(rumo); em.rampaY = -G * sen * Math.sin(rumo)
    em.carga = Math.max(0.15, Math.min(2.2, Math.sqrt(1 - sen * sen) + vAoLongo * vAoLongo * kv / G))
    return em
  }
  return {
    rampaX: -G * sen * Math.cos(rumo), rampaY: -G * sen * Math.sin(rumo),
    carga: Math.max(0.15, Math.min(2.2, Math.sqrt(1 - sen * sen) + vAoLongo * vAoLongo * kv / G)),
  }
}

/**
 * Maior ângulo das rodas nesta velocidade: em baixa, o batente; em alta, o que
 * leva o pneu dianteiro um pouco além do pico numa curva no limite. Com o volante
 * no fundo o carro faz a curva mais fechada que o pneu aguenta, e não mais.
 */
export function estercoMax(def: CarroDef, v: number): number {
  const L = def.a + def.b
  return Math.min(def.esterco, PNEU.picoRad * 1.2 + L * aderencia(def, v) / Math.max(v * v, 1))
}

/**
 * Ângulo de roda de uma curva no limite a `v` m/s (rad): a geometria (L/R) mais uns 35%
 * do pico de deriva do pneu. É a régua do desenho e do HUD: playtest de 04/12, "o volante
 * não vira, tá faltando ângulo". A 160 km/h a curva no limite pede só ~4° de roda, que
 * medidos contra o batente de 31° mal mexiam a barra e a roda na tela.
 */
export function anguloNoLimite(def: CarroDef, v: number): number {
  const L = def.a + def.b
  return Math.min(def.esterco, PNEU.picoRad * 0.35 + L * aderencia(def, v) / Math.max(v * v, 1))
}

/** Fração do ângulo da curva no limite em que a roda está (> 1 = além do limite ou contraesterço forte). */
export const fracaoDoLimite = (c: Carro) => c.delta / anguloNoLimite(c.def, velocidade(c))

const RAPIDEZ_VOLANTE = 2.6 // rad/s das rodas

/**
 * Vento de lado: área lateral vezes coeficiente (m²) e onde a força age, à frente do
 * centro de massa (m). O carro de lado empurra mais ar que de frente, e o centro de
 * pressão à frente faz o vento de través virar o nariz para longe dele.
 */
export const VENTO_LATERAL = { cya: 2.4, xcp: 0.25 }

/** Vento no mundo (m/s, x e y do plano da pista): para onde o ar anda. */
export interface Ar { x: number; y: number }

/**
 * Math.hypot de dois números, a mesma conta do V8 (Chrome e Node; builtins/math.tq: normaliza pelo
 * maior e soma os quadrados), bit a bit: conferido em 20 milhões de pares e nos casos de borda
 * (0, −0, infinito, NaN, subnormais). O Math.hypot de verdade é uma rotina à parte que cria uma
 * lista e um número novos a cada chamada; no passo de 240 Hz eram três por carro (estudo 20).
 * Noutro motor (Firefox, Safari) o Math.hypot deles pode diferir disto no último bit.
 */
function hipot(a: number, b: number) {
  const x = Math.abs(a), y = Math.abs(b)
  if (x === Infinity || y === Infinity) return Infinity
  if (x !== x || y !== y) return NaN
  const m = x > y ? x : y
  if (m === 0) return 0
  const p = x / m, q = y / m
  return Math.sqrt(p * p + q * q) * m
}

// O que sobra do círculo de atrito com a curva (0,97·√(cap² − fy²)), quanto o ABS guarda para ela
// (o maior entre |fy| e 70% do pneu na medida do volante) e o círculo de atrito de cada eixo vão
// por extenso dentro do passoCarro (estudo 20: como funções soltas, cada chamada punha os números
// em caixas novas do V8 a cada passo de 240 Hz; antes ainda, eram setas, três objetos por passo).

/** A força de um eixo no passo: para a frente (`fx`), o que sobra de lado (`lat`) e se saturou. */
interface Eixo { fx: number; lat: number; sat: boolean }
// os dois eixos de rascunho (o passo é de um carro por vez; nada guarda estes objetos)
const EIXO_F: Eixo = { fx: 0, lat: 0, sat: false }, EIXO_R: Eixo = { fx: 0, lat: 0, sat: false }

/** Avança o carro um passo de 1/HZ s. */
export function passoCarro(c: Carro, cmd: Comando, sup: Superficie, dt = 1 / HZ, vento: Ar | null = null, chao: Chao | null = null) {
  const d = c.def, m = d.massa, L = d.a + d.b
  const vel = hipot(c.vx, c.vy)            // rapidez, para onde for (de lado também)
  // ar contra o carro, no corpo: a velocidade do carro menos a do vento. Sem vento é a
  // própria velocidade (a física fica igual à de antes do vento).
  const cps = Math.cos(c.psi), sps = Math.sin(c.psi)
  const wx = vento ? vento.x * cps + vento.y * sps : 0, wy = vento ? -vento.x * sps + vento.y * cps : 0
  // sem vento o ar é a própria rapidez (c.vx − 0 é c.vx: o mesmo número, sem outro Math.hypot)
  const ux = c.vx - wx, uy = c.vy - wy, ar = vento ? hipot(ux, uy) : vel
  const frente = c.vx >= 0 ? 1 : -1        // andando de ré (rodou): o volante age ao contrário
  // caixa de direção: as rodas vão até o alvo numa rapidez fixa. Contra a derrapagem
  // (volante para o lado da deriva) o limite cresce com o ângulo: dá para segurar a traseira.
  // (as contas pequenas vão por extenso no passo: chamadas soltas aqui punham cada número numa
  // caixa nova do V8, ~1,6 KB por passo de 240 Hz; estudo 20. Mesmas contas, na mesma ordem)
  const vol = Math.max(-1, Math.min(1, cmd.volante)), beta = vel > 1 ? Math.atan2(c.vy, c.vx) : 0 // deriva(c)
  const eMax = Math.min(d.esterco, PNEU.picoRad * 1.2 + L * (d.mu * G * (1 + 0.5 * RHO * d.cla * vel * vel / (m * G))) / Math.max(vel * vel, 1)) // estercoMax(d, vel)
  const contra = vol !== 0 && Math.sign(vol) === Math.sign(beta) ? Math.min(1.2, Math.abs(beta)) * 1.2 : 0
  // dano (dano.ts): o lado batido, a roda torta e o pneu furado puxam o volante. O puxão é uma
  // fração do volante que a velocidade deixa (no máximo DANO.puxaMax): antes era um ângulo fixo,
  // e a 150 km/h isso era quase o volante todo, impossível de segurar no teclado (dono, 09/12)
  const puxa = c.dano ? Math.max(-DANO.puxaMax, Math.min(DANO.puxaMax, puxaDano(c.dano) / d.esterco)) * Math.min(d.esterco, eMax) : 0
  const alvo = (cmd.angulo !== undefined ? Math.max(-d.esterco, Math.min(d.esterco, cmd.angulo)) : vol * Math.min(d.esterco, eMax + contra)) + puxa
  c.delta += Math.max(-RAPIDEZ_VOLANTE * dt, Math.min(RAPIDEZ_VOLANTE * dt, alvo - c.delta))

  // carga por eixo, com a aceleração do passo anterior
  const adPneu = c.pneu ? aderenciaDoPneu(c.pneu, sup) : 1 // uma vez só: o `mu` e os dois eixos usam
  const mu = d.mu * sup.mu * adPneu
  const transf = m * c.ax * d.altura / L
  const vac = c.vacuo ?? 0
  const aero = 0.5 * RHO * d.cla * ar * ar * (1 - VACUO.carga * vac)
  // asa aberta (drs.ts): a aba de trás deita e a traseira perde parte da pressão
  const atras = c.drs ? 1 - DRS_FISICA.carga : 1
  // relevo: o peso que aperta o pneu no chão muda na crista e no vale (a asa não)
  const peso = m * G * (chao ? chao.carga : 1)
  const fzF = Math.max(0.1 * m * G, peso * d.b / L - transf + aero * d.aeroFrente)
  const fzR = Math.max(0.1 * m * G, peso * d.a / L + transf + aero * (1 - d.aeroFrente) * atras)
  // pneu furado e roda torta tiram aderência do eixo deles (dano.ts)
  // e o desgaste de cada eixo (pneus.ts): o `mu` leva a média do carro; o eixo, a diferença para ela
  const pF = c.pneu ? aderenciaDoPneu(c.pneu, sup, true) / adPneu : 1, pR = c.pneu ? aderenciaDoPneu(c.pneu, sup, false) / adPneu : 1
  // (só puxando: freando, o pneu frio parava o carro depois do estágio e ele queimava)
  const frio = d.sabao ? d.sabao.mu + (1 - d.sabao.mu) * Math.min(1, c.quente ?? 0) : 1
  const sabao = d.sabao && cmd.gas > 0 && (cmd.freio === 0 || cmd.travaLinha) ? frio + (1 - frio) * suave(vel / d.sabao.ate) : 1
  const capF = mu * pF * fzF * (c.dano ? gripEixo(c.dano, true) : 1)
  const capR = mu * pR * d.equilibrio * fzR * sabao * (c.dano ? gripEixo(c.dano, false) : 1) * (cmd.travaLinha ? TRAVA_LINHA.agua : 1)

  // pedidos longitudinais por eixo (N, > 0 empurra para frente do carro)
  const anda = Math.abs(c.vx) > 0.3
  // destruído (dano.ts): o carro morto vai parando sozinho, como o piloto que encosta e espera o
  // guincho (antes ele seguia rolando, e o guindaste o pegava onde ele quebrou: dono, 09/12)
  const pede = c.dano && destruido(c.dano) ? Math.max(cmd.freio, DANO.parando) : cmd.freio
  // a pastilha gasta e o disco quente (dano.ts, estudo 22): só com o dano ligado; inteiro e frio, × 1
  const dur = c.dano ? d.durabilidade ?? DE_FABRICA : null
  const freio = anda ? pede * d.freio * m * G * Math.sign(c.vx) * (dur ? fatorDoFreio(c.dano!, dur) : 1) : 0 // freio segura para onde o carro anda
  // motor e câmbio (sem gás o motor segura: freio-motor)
  // com a embreagem apertada o gás chega ao motor mesmo freando: no grid (preso no freio até a
  // verde) dá para subir o giro e largar soltando a embreagem
  // de lado a roda de trás gira na velocidade do carro, não só na parte dela para a frente
  // (dono, 08/12: "o carro parece que tem sabão nas rodas… faz clutch kick e nada"): sem isso,
  // a 70° de deriva o motor caía para a lenta na 3ª, não empurrava e o tranco não tinha giro.
  // Vale também sem gás: só com gás, tirar o pé no meio do drift fazia o câmbio ler o giro baixo
  // e descer da 3ª para a 1ª; o gás voltava com o motor no corte (dono: "o carro voltou a ser manco")
  // Nos de tração num eixo essa é a roda rolando, e ela tem giro próprio acima disso (RODA)
  const vRola = c.vx > 0 && Math.abs(beta) > 0.15 ? vel : c.vx
  const tf = d.tracaoFrente ?? 0
  const umEixo = (tf === 0 || tf === 1) && !c.cambio.re
  // um salto de velocidade num passo só (carro posto no grid, no resgate, batida forte) solta a roda
  const salto = c.vRolou !== undefined && Math.abs(vRola - c.vRolou) > 4
  if (!umEixo || c.vRoda === undefined || salto) c.girando = false
  if (!c.girando) c.vRoda = vRola // rolando, a roda acompanha o chão
  c.vRolou = vRola
  const vMotor = umEixo ? c.vRoda! : vRola
  // a frente amassada tira força do motor; destruído, o motor morre (dano.ts)
  // controle de largada: o motor gira solto no giro de largada (como a embreagem apertada) e, ao
  // soltar o freio, a embreagem "solta" de uma vez (o tranco do motor.ts, EMBREAGEM)
  const lancar = !!cmd.lancar && !cmd.embreagem && !c.cambio.comEmbreagem
  c.cambio.lancando = lancar
  const embreado = !!cmd.embreagem || lancar
  if (c.cambio.embreagem && !embreado) { if (umEixo) juntarEmbreagem(c, vRola); else c.cambio.rpmSoltou = c.cambio.rpm }
  const seco = c.combustivel !== undefined && c.combustivel <= 0
  const gasDoMotor = seco ? 0 : lancar ? 1 : cmd.freio > 0 && !cmd.embreagem && !cmd.travaLinha ? 0 : cmd.gas
  const forcaMotor = passoMotor(d.motor, c.cambio, vMotor, gasDoMotor, dt, Math.abs(beta) > 0.15, embreado, umEixo, vRola) * (c.dano ? motorDano(c.dano) : 1)
  if (c.combustivel !== undefined) gastarCombustivel(c, forcaMotor * Math.max(vMotor, 0) / 1000, dt)
  if (c.dano) {
    const Q = MOTOR_QUENTE, noCorte = gasDoMotor > 0.5 && c.cambio.rpm >= d.motor.rpmCorte - Q.corte
    const forte = dur!.motor === 1 ? 1 : Math.min(CALOR_DO_FORTE.teto, 1 + CALOR_DO_FORTE.porGasto * (dur!.motor - 1))
    const muda = noCorte ? Q.esquenta * forte : c.cambio.rpm < Q.giro * d.motor.rpmCorte ? -Q.esfria : 0
    c.motorCalor = Math.min(Q.max, Math.max(0, (c.motorCalor ?? 0) + muda * dt))
  }
  // o nitro (nitro.ts): com o botão e o pé no fundo, o torque cresce enquanto a garrafa tem gás
  const comNitro = d.nitro ? forcaMotor * passoNitro(c, d.nitro, !!cmd.nitro && !embreado, gasDoMotor, beta, dt) : forcaMotor
  const fPeso = c.combustivel ? d.massa / (d.massa + c.combustivel * COMBUSTIVEL.kgPorLitro) : 1 // fatorDoPeso(c)
  const fCalor = c.motorCalor && c.motorCalor > 1 ? 1 - MOTOR_QUENTE.perde * (c.motorCalor - 1) : 1 // fatorDoCalor(c)
  const motor = comNitro * fPeso * fCalor
    + (d.hibrido ? passoHibrido(c, !!cmd.ers && !embreado, cmd.freio > 0 ? 0 : cmd.gas, cmd.freio, Math.max(0, c.vx), dt) : 0)
  let pedeF = -freio * d.freioFrente + motor * tf
  let pedeR = (cmd.travaLinha ? 0 : -freio * (1 - d.freioFrente)) + motor * (1 - tf)
  // diferencial aberto: o eixo empurra no máximo o dobro do que a roda de dentro aguenta, e ela
  // perde carga com a curva (transferência ay·h/(g·bitola/2)); de reta, nada muda
  if (d.diferencial === "aberto" && motor > 0) {
    const dentro = Math.max(ABERTO.minimo, 1 - 2 * Math.abs(c.ay) * d.altura / (G * d.largura * ABERTO.bitola))
    if (tf > 0 && pedeF > 0) pedeF = Math.min(pedeF, dentro * capF)
    if (tf < 1 && pedeR > 0) pedeR = Math.min(pedeR, dentro * capR)
  }
  // freio de mão: freia a traseira e tira 40% da aderência de lado dela, sem travar
  // de vez. Um toque solta a traseira; segurar muito roda (playtest: travar roda sempre).
  let maoLat = 1
  // No acerto de drift, com gás o freio de mão só solta a traseira: o motor segue empurrando
  // (playtest 07/12: segurando Shift + gás no zerinho o carro ficava parado).
  const maoSoSolta = d.maoComGas && cmd.gas > 0.3
  // nos de tração num eixo o freio de mão trava a traseira e ela raspa (RODA, `deslizando`)
  const travaTras = umEixo && cmd.mao && anda && !maoSoSolta
  if (cmd.mao && (anda || maoSoSolta) && !travaTras) {
    if (!maoSoSolta) pedeR = Math.min(pedeR, 0) - 0.3 * capR * Math.sign(c.vx)
    maoLat = d.maoLat ?? 0.6
  }
  // clutch kick (motor.ts, EMBREAGEM) nos 4×4: no tranco, empurrando, a roda de trás patina e solta de lado
  if (c.cambio.kick > 0 && motor > 0 && anda) maoLat = Math.min(maoLat, EMBREAGEM.soltaTraseira)
  // ajudas: o pedido para no que sobra do círculo de atrito com a curva
  c.ajudou = false
  // (sobraDoPneu e guardaDoAbs por extenso: as mesmas contas, uma vez cada)
  // (de ré não: andando para trás o carro está "a 180°" e o freio de trás empurra para a frente)
  if (cmd.tc !== false && pedeR > 0 && !c.cambio.re) {
    const sR = 0.97 * Math.sqrt(Math.max(0, capR * capR - c.fyR * c.fyR))
    if (pedeR > sR) { pedeR = sR; c.ajudou = true }
    // controle de estabilidade: traseira saindo além de ~5°, o motor corta para segurar
    const b = Math.abs(beta)
    if (cmd.estabilidade !== false && b > 0.09 && Math.abs(c.vx) > 3) {
      const k = Math.max(0.1, 1 - (b - 0.09) * 6)
      pedeR *= k; if (tf > 0 && pedeF > 0) pedeF *= k
      c.ajudou = true
    }
  }
  // tração na frente: o controle de tração também segura a roda da frente
  if (cmd.tc !== false && tf > 0 && pedeF > 0 && !c.cambio.re) {
    const sF = 0.97 * Math.sqrt(Math.max(0, capF * capF - c.fyF * c.fyF))
    if (pedeF > sF) { pedeF = sF; c.ajudou = true }
  }
  if (cmd.abs !== false && cmd.freio > 0) {
    // o ABS guarda aderência para a curva na medida do volante: dá para frear virando
    // (playtest: freando, o carro não virava, porque o freio usava o pneu inteiro)
    const gF = Math.max(Math.abs(c.fyF), capF * 0.7 * Math.abs(vol)), sF = 0.97 * Math.sqrt(Math.max(0, capF * capF - gF * gF))
    if (Math.abs(pedeF) > sF) { pedeF = Math.sign(pedeF) * sF; c.ajudou = true }
    // atrás o ABS corta antes (como o repartidor de freio): a traseira nunca trava e o
    // carro não roda freando. Com o freio de mão puxado, a traseira fica com ele (o freio
    // de mão não desliga o ABS da frente: no playtest a frente travava com Shift e S juntos)
    const gR = Math.max(Math.abs(c.fyR), capR * 0.7 * Math.abs(vol)), sR = 0.8 * (0.97 * Math.sqrt(Math.max(0, capR * capR - gR * gR)))
    if (!cmd.mao && !cmd.travaLinha && Math.abs(pedeR) > sR) { pedeR = Math.sign(pedeR) * sR; c.ajudou = true }
  }

  // a roda com motor (RODA): o controle de tração corta mais com ela patinando, para ela voltar
  const trasMotor = tf === 0, capM = trasMotor ? capR : capF
  if (umEixo && c.girando && cmd.tc !== false) {
    const corte = RODA.tc * capM
    if (trasMotor && pedeR > corte) { pedeR = corte; c.ajudou = true }
    if (!trasMotor && pedeF > corte) { pedeF = corte; c.ajudou = true }
  }
  const pedeM = trasMotor ? pedeR : pedeF
  if (umEixo && !c.girando && pedeM > capM && !(trasMotor && travaTras)) c.girando = true
  // engatado e com gás, o motor não gira para trás: andando de costas (depois de rodar), a roda
  // com motor gira para a frente e o pneu raspa contra o carro até ele parar
  if (umEixo && pedeM > 0 && c.vx < -RODA.pega && !(trasMotor && travaTras)) { c.girando = true; c.vRoda = Math.max(c.vRoda!, 0) }
  // círculo de atrito (eixoEm por extenso), nos eixos de rascunho
  const eF = EIXO_F, eR = EIXO_R
  if (Math.abs(pedeF) <= capF) { eF.fx = pedeF; eF.lat = Math.sqrt(capF * capF - pedeF * pedeF); eF.sat = false }
  else { eF.fx = Math.sign(pedeF) * capF * SATURADO.longitudinal; eF.lat = capF * SATURADO.lateral; eF.sat = true }
  if (Math.abs(pedeR) <= capR) { eR.fx = pedeR; eR.lat = Math.sqrt(capR * capR - pedeR * pedeR); eR.sat = false }
  else { eR.fx = Math.sign(pedeR) * capR * SATURADO.longitudinal; eR.lat = capR * SATURADO.lateral; eR.sat = true }
  // patinando, o eixo com motor fica saturado (`SATURADO`) enquanto a roda gira mais que o chão,
  // mesmo que o motor já não peça além do pneu: a força vai no sentido em que a roda escorrega
  if (umEixo && c.girando && !(trasMotor && travaTras)) {
    const cap = trasMotor ? capR : capF, sobra = c.vRoda! - vRola
    const sat = trasMotor ? eR : eF
    sat.fx = (Math.abs(sobra) > 0.01 ? Math.sign(sobra) : Math.sign(pedeM)) * cap * SATURADO.longitudinal; sat.lat = cap * SATURADO.lateral; sat.sat = true
  }
  // trava de linha: a frente presa no freio segura o que a traseira empurra (atrito parado), até
  // o que o pneu da frente aguenta; passou disso, o carro vai andando com a roda girando
  if (cmd.travaLinha) {
    const segura = Math.min(capF, Math.max(0, eR.fx + m * c.vx / dt))
    eF.fx = -segura; eF.lat = Math.sqrt(Math.max(0, capF * capF - segura * segura)); eF.sat = false
  }
  // freio de mão puxado: a roda de trás trava e o pneu raspa (RODA), de lado na banda de trás
  const desR = travaTras ? deslizando(capR, c.vx, c.vy - d.b * c.r, 0) : null
  c.travouF = eF.sat && cmd.freio > 0
  c.patinouR = eR.sat || !!desR
  c.travouR = !!desR

  // deriva de cada pneu: velocidade de lado da roda contra a de frente (vale de ré também)
  let fyF = 0, fyR = 0
  if (vel > 1.5) {
    const vxa = Math.max(Math.abs(c.vx), 0.5)
    const alfaF = Math.atan2(c.vy + d.a * c.r, vxa) - c.delta * frente, alfaR = Math.atan2(c.vy - d.b * c.r, vxa)
    c.alfaF = alfaF; c.alfaR = alfaR
    fyF = -eF.lat * Math.sin(PNEU.C * Math.atan(PNEU.B * alfaF)) // formaPneu
    fyR = desR ? desR.fy : -eR.lat * maoLat * Math.sin(PNEU.C * Math.atan(PNEU.B * alfaR))
  } else { c.alfaF = 0; c.alfaR = 0 }
  const fxF = eF.fx, fxR = desR ? desR.fx : eR.fx
  c.fyF = fyF; c.fyR = fyR
  c.usoF = eF.sat ? 1.1 : hipot(fxF, fyF) / Math.max(capF, 1)
  c.usoR = eR.sat || desR ? 1.1 : hipot(fxR, fyR) / Math.max(capR, 1)
  // a roda com motor: o que o motor (e o freio) pede além do que o pneu devolve acelera motor e
  // rodas juntos; com a embreagem apertada ou na troca, só as rodas. Rolando, ela acompanha o chão
  if (umEixo) {
    const vChao = vRola
    if (trasMotor && travaTras) { c.vRoda = vChao; c.girando = false } // o motor não morre: como com a embreagem apertada
    else if (c.girando) {
      const k = reducao(d.motor, c.cambio.marcha), r = d.motor.raioRoda
      const ligado = !cmd.embreagem && !lancar && c.cambio.trocando === 0
      const massa = ((ligado ? (d.motor.volante ? RODA.motor * d.motor.volante : RODA.motor) * k * k : 0) + RODA.rodas) / (r * r)
      c.vRoda! += (pedeM - (trasMotor ? fxR : fxF)) / massa * dt
      // a roda alcançou o chão e o motor cabe no pneu: rola de novo
      if (c.vRoda! - vChao <= Math.max(RODA.pega, RODA.kPico * Math.abs(vChao)) && pedeM <= capM) { c.girando = false; c.vRoda = vChao }
    } else c.vRoda = vChao
  }
  if (c.pneu) gastar(c.pneu, sup, vel * dt * (d.gastaPneu ?? 1), c.usoF, c.usoR, c.ay, aquecimentoDoCarro(d.cla))
  // o freio, o motor e a lataria gastam (dano.ts `gastarPecas`, estudo 22): a potência da freada é
  // a força pedida até o que os pneus seguram, vezes a velocidade; a carga do motor, o gás × o giro²
  if (dur) {
    const dn = c.dano!
    dn.lataria = dur.lataria
    const giro = c.cambio.rpm / d.motor.rpmCorte
    gastarPecas(dn, dur, Math.min(Math.abs(freio), capF + capR) * Math.abs(c.vx), m, gasDoMotor * giro * giro,
      (c.motorCalor ?? 0) > 1, !!c.nitroAceso, vel, d.freioFrente, dt)
  }

  const cosD = Math.cos(c.delta), sinD = Math.sin(c.delta)
  // arrasto pelo ar relativo; rolamento pela velocidade no chão
  const arrasto = 0.5 * RHO * (d.cda * (1 - VACUO.arrasto * vac) - (c.drs ? arrastoDoDRS(d.cla) : 0) + (c.paraquedas ?? 0) + (c.dano ? arrastoDano(c.dano) : 0)) * ar, rola = m * sup.rolamento * (chao ? chao.carga : 1)
  // rampa: a gravidade no plano da pista, no corpo do carro (parado no freio, o freio segura)
  const rampa = chao && (anda || cmd.freio === 0)
  const gx = rampa ? m * (chao.rampaX * cps + chao.rampaY * sps) : 0, gy = rampa ? m * (-chao.rampaX * sps + chao.rampaY * cps) : 0
  // vento de través: só a parte do vento (sem vento é zero)
  const lateral = 0.5 * RHO * (VENTO_LATERAL.cya - d.cda) * wy * Math.abs(wy)
  const fx = fxR + fxF * cosD - fyF * sinD - arrasto * ux - (vel > 0.01 ? rola * c.vx / vel : 0) + gx
  const fy = fyR + fyF * cosD + fxF * sinD - arrasto * uy + lateral - (vel > 0.01 ? rola * c.vy / vel : 0) + gy
  let mz = d.a * (fyF * cosD + fxF * sinD) - d.b * fyR + VENTO_LATERAL.xcp * lateral
  // diferencial travado (TRAVADO): o eixo com motor que não patina raspa contra o giro do carro
  if (d.diferencialTravado && vel > 1.5) {
    const meia = d.largura * ABERTO.bitola / 2, dif = Math.abs(c.r) * 2 * meia / Math.max(Math.abs(c.vx), 2)
    const cheio = Math.min(1, dif / TRAVADO.cheio)
    const raspa = (tf < 1 && !eR.sat && !desR ? capR : 0) + (tf > 0 && !eF.sat ? capF : 0)
    mz -= Math.sign(c.r) * TRAVADO.momento * raspa * cheio * meia
  }

  c.ax = fx / m
  c.ay = fy / m
  const vxAntes = c.vx
  c.vx += (fx / m + c.vy * c.r) * dt
  c.vy += (fy / m - c.vx * c.r) * dt
  c.r += (mz / d.inercia) * dt
  // o freio e o atrito param o carro, nunca o põem para andar para o outro lado
  if (cmd.gas === 0 && Math.sign(c.vx) !== Math.sign(vxAntes) && vxAntes !== 0) c.vx = 0
  if (vel <= 1.5) {
    // quase parado: sem deriva, o carro só segue as rodas (o pneu não tem como agir)
    c.r = c.vx * Math.tan(c.delta) / L
    c.vy *= 0.9
  }
  c.psi += c.r * dt
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  c.x += (c.vx * cp - c.vy * sp) * dt
  c.y += (c.vx * sp + c.vy * cp) * dt
}
