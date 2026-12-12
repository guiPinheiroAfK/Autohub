// AutoDash V4 — física do carro em planta (ADR 0016). Unidades SI.
//
// Modelo de bicicleta: o carro tem posição, direção (psi), velocidade de frente
// (vx) e de lado (vy) no próprio corpo, e giro (r). Cada eixo tem um pneu com pico
// e queda (Pacejka simplificado) e um círculo de atrito: força para frear ou
// acelerar e força para virar disputam a mesma aderência. A carga muda de eixo
// com a aceleração. Linha, ponto de freada e deriva saem daqui, sem regra especial.

import { type Pneu, aderenciaDoPneu, gastar } from "./pneus"
import { DANO, type Dano, arrastoDano, destruido, gripEixo, motorDano, puxaDano } from "./dano"
import { type Cambio, EMBREAGEM, type MotorDef, MOTOR_TESTE, novoCambio, passoMotor } from "./motor"

export const G = 9.81

/**
 * Diferencial aberto (CarroDef.diferencial): bitola como fração da largura, e o mínimo do eixo
 * que sobra com a roda de dentro no ar (ela ainda gira a outra um pouco).
 */
export const ABERTO = { bitola: 0.85, minimo: 0.3 }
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
  largura: number    // m (desenho e muro)
  comprimento: number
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

/** Eixo saturado (roda travando ou patinando): a força cai e quase não sobra para virar. */
const SATURADO = { longitudinal: 0.9, lateral: 0.35 }

/** `agua`: chão molhado ou com neve (clima.ts); o pneu (pneus.ts) agarra conforme o composto. */
export interface Superficie { mu: number; rolamento: number; agua?: "chuva" | "neve" } // rolamento em m/s²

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
  /** Controle de largada (motor.ts, LARGADA): parado com freio e gás, o giro fica no de largada. */
  lancar?: boolean
}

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
}

/**
 * Vácuo (pedido do dono, 08/12: os rivais não ultrapassavam). Logo atrás de outro carro o ar
 * já vem andando: o arrasto cai até `arrasto` e a asa perde até `carga` da pressão (o "ar
 * sujo", que segura quem vem colado na curva). Com o mesmo carro, é o vácuo que deixa o de
 * trás emparelhar na reta.
 */
export const VACUO = { arrasto: 0.3, carga: 0.25 }

export function novoCarro(def: CarroDef, x = 0, y = 0, psi = 0): Carro {
  return { def, x, y, psi, vx: 0, vy: 0, r: 0, delta: 0, ax: 0, ay: 0, alfaF: 0, alfaR: 0, usoF: 0, usoR: 0, travouF: false, patinouR: false, fyF: 0, fyR: 0, ajudou: false, cambio: novoCambio(false, def.motor.rpmLenta) }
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
export function chaoEm(inclina: number, kv: number, rumo: number, vAoLongo: number): Chao {
  const sen = inclina / Math.sqrt(1 + inclina * inclina) // seno do ângulo da rampa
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

/** Avança o carro um passo de 1/HZ s. */
export function passoCarro(c: Carro, cmd: Comando, sup: Superficie, dt = 1 / HZ, vento: Ar | null = null, chao: Chao | null = null) {
  const d = c.def, m = d.massa, L = d.a + d.b
  const vel = Math.hypot(c.vx, c.vy)       // rapidez, para onde for (de lado também)
  // ar contra o carro, no corpo: a velocidade do carro menos a do vento. Sem vento é a
  // própria velocidade (a física fica igual à de antes do vento).
  const cps = Math.cos(c.psi), sps = Math.sin(c.psi)
  const wx = vento ? vento.x * cps + vento.y * sps : 0, wy = vento ? -vento.x * sps + vento.y * cps : 0
  const ux = c.vx - wx, uy = c.vy - wy, ar = Math.hypot(ux, uy)
  const frente = c.vx >= 0 ? 1 : -1        // andando de ré (rodou): o volante age ao contrário
  // caixa de direção: as rodas vão até o alvo numa rapidez fixa. Contra a derrapagem
  // (volante para o lado da deriva) o limite cresce com o ângulo: dá para segurar a traseira.
  const vol = Math.max(-1, Math.min(1, cmd.volante)), beta = deriva(c)
  const contra = vol !== 0 && Math.sign(vol) === Math.sign(beta) ? Math.min(1.2, Math.abs(beta)) * 1.2 : 0
  // dano (dano.ts): o lado batido, a roda torta e o pneu furado puxam o volante. O puxão é uma
  // fração do volante que a velocidade deixa (no máximo DANO.puxaMax): antes era um ângulo fixo,
  // e a 150 km/h isso era quase o volante todo, impossível de segurar no teclado (dono, 09/12)
  const puxa = c.dano ? Math.max(-DANO.puxaMax, Math.min(DANO.puxaMax, puxaDano(c.dano) / d.esterco)) * Math.min(d.esterco, estercoMax(d, vel)) : 0
  const alvo = (cmd.angulo !== undefined ? Math.max(-d.esterco, Math.min(d.esterco, cmd.angulo)) : vol * Math.min(d.esterco, estercoMax(d, vel) + contra)) + puxa
  c.delta += Math.max(-RAPIDEZ_VOLANTE * dt, Math.min(RAPIDEZ_VOLANTE * dt, alvo - c.delta))

  // carga por eixo, com a aceleração do passo anterior
  const mu = d.mu * sup.mu * (c.pneu ? aderenciaDoPneu(c.pneu, sup) : 1)
  const transf = m * c.ax * d.altura / L
  const vac = c.vacuo ?? 0
  const aero = 0.5 * RHO * d.cla * ar * ar * (1 - VACUO.carga * vac)
  // relevo: o peso que aperta o pneu no chão muda na crista e no vale (a asa não)
  const peso = m * G * (chao ? chao.carga : 1)
  const fzF = Math.max(0.1 * m * G, peso * d.b / L - transf + aero * d.aeroFrente)
  const fzR = Math.max(0.1 * m * G, peso * d.a / L + transf + aero * (1 - d.aeroFrente))
  // pneu furado e roda torta tiram aderência do eixo deles (dano.ts)
  // e o desgaste de cada eixo (pneus.ts): o `mu` leva a média do carro; o eixo, a diferença para ela
  const pF = c.pneu ? aderenciaDoPneu(c.pneu, sup, true) / aderenciaDoPneu(c.pneu, sup) : 1, pR = c.pneu ? aderenciaDoPneu(c.pneu, sup, false) / aderenciaDoPneu(c.pneu, sup) : 1
  // (só puxando: freando, o pneu frio parava o carro depois do estágio e ele queimava)
  const sabao = d.sabao && cmd.gas > 0 && cmd.freio === 0 ? d.sabao.mu + (1 - d.sabao.mu) * suave(vel / d.sabao.ate) : 1
  const capF = mu * pF * fzF * (c.dano ? gripEixo(c.dano, true) : 1), capR = mu * pR * d.equilibrio * fzR * sabao * (c.dano ? gripEixo(c.dano, false) : 1)

  // pedidos longitudinais por eixo (N, > 0 empurra para frente do carro)
  const anda = Math.abs(c.vx) > 0.3
  // destruído (dano.ts): o carro morto vai parando sozinho, como o piloto que encosta e espera o
  // guincho (antes ele seguia rolando, e o guindaste o pegava onde ele quebrou: dono, 09/12)
  const pede = c.dano && destruido(c.dano) ? Math.max(cmd.freio, DANO.parando) : cmd.freio
  const freio = anda ? pede * d.freio * m * G * Math.sign(c.vx) : 0 // freio segura para onde o carro anda
  // motor e câmbio (sem gás o motor segura: freio-motor)
  // com a embreagem apertada o gás chega ao motor mesmo freando: no grid (preso no freio até a
  // verde) dá para subir o giro e largar soltando a embreagem
  // de lado a roda de trás gira na velocidade do carro, não só na parte dela para a frente
  // (dono, 08/12: "o carro parece que tem sabão nas rodas… faz clutch kick e nada"): sem isso,
  // a 70° de deriva o motor caía para a lenta na 3ª, não empurrava e o tranco não tinha giro.
  // Vale também sem gás: só com gás, tirar o pé no meio do drift fazia o câmbio ler o giro baixo
  // e descer da 3ª para a 1ª; o gás voltava com o motor no corte (dono: "o carro voltou a ser manco")
  const vMotor = c.vx > 0 && Math.abs(beta) > 0.15 ? vel : c.vx
  // a frente amassada tira força do motor; destruído, o motor morre (dano.ts)
  // controle de largada: o motor gira solto no giro de largada (como a embreagem apertada) e, ao
  // soltar o freio, a embreagem "solta" de uma vez (o tranco do motor.ts, EMBREAGEM)
  const lancar = !!cmd.lancar && !cmd.embreagem && !c.cambio.comEmbreagem
  c.cambio.lancando = lancar
  const motor = passoMotor(d.motor, c.cambio, vMotor, lancar ? 1 : cmd.freio > 0 && !cmd.embreagem ? 0 : cmd.gas, dt, Math.abs(beta) > 0.15, !!cmd.embreagem || lancar) * (c.dano ? motorDano(c.dano) : 1)
  const tf = d.tracaoFrente ?? 0
  let pedeF = -freio * d.freioFrente + motor * tf
  let pedeR = -freio * (1 - d.freioFrente) + motor * (1 - tf)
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
  if (cmd.mao && (anda || maoSoSolta)) {
    if (!maoSoSolta) pedeR = Math.min(pedeR, 0) - 0.3 * capR * Math.sign(c.vx)
    maoLat = d.maoLat ?? 0.6
  }
  // clutch kick (motor.ts, EMBREAGEM): no tranco, empurrando, a roda de trás patina e solta de lado
  if (c.cambio.kick > 0 && motor > 0 && anda) maoLat = Math.min(maoLat, EMBREAGEM.soltaTraseira)
  // ajudas: o pedido para no que sobra do círculo de atrito com a curva
  c.ajudou = false
  const sobra = (cap: number, fy: number) => 0.97 * Math.sqrt(Math.max(0, cap * cap - fy * fy))
  // (de ré não: andando para trás o carro está "a 180°" e o freio de trás empurra para a frente)
  if (cmd.tc !== false && pedeR > 0 && !c.cambio.re) {
    if (pedeR > sobra(capR, c.fyR)) { pedeR = sobra(capR, c.fyR); c.ajudou = true }
    // controle de estabilidade: traseira saindo além de ~5°, o motor corta para segurar
    const b = Math.abs(beta)
    if (cmd.estabilidade !== false && b > 0.09 && Math.abs(c.vx) > 3) {
      const k = Math.max(0.1, 1 - (b - 0.09) * 6)
      pedeR *= k; if (tf > 0 && pedeF > 0) pedeF *= k
      c.ajudou = true
    }
  }
  // tração na frente: o controle de tração também segura a roda da frente
  if (cmd.tc !== false && tf > 0 && pedeF > 0 && !c.cambio.re && pedeF > sobra(capF, c.fyF)) { pedeF = sobra(capF, c.fyF); c.ajudou = true }
  if (cmd.abs !== false && cmd.freio > 0) {
    // o ABS guarda aderência para a curva na medida do volante: dá para frear virando
    // (playtest: freando, o carro não virava, porque o freio usava o pneu inteiro)
    const guarda = (cap: number, fy: number) => Math.max(Math.abs(fy), cap * 0.7 * Math.abs(vol))
    if (Math.abs(pedeF) > sobra(capF, guarda(capF, c.fyF))) { pedeF = Math.sign(pedeF) * sobra(capF, guarda(capF, c.fyF)); c.ajudou = true }
    // atrás o ABS corta antes (como o repartidor de freio): a traseira nunca trava e o
    // carro não roda freando. Com o freio de mão puxado, a traseira fica com ele (o freio
    // de mão não desliga o ABS da frente: no playtest a frente travava com Shift e S juntos)
    const sR = 0.8 * sobra(capR, guarda(capR, c.fyR))
    if (!cmd.mao && Math.abs(pedeR) > sR) { pedeR = Math.sign(pedeR) * sR; c.ajudou = true }
  }

  // círculo de atrito: o que vai para o freio ou o motor sai do que sobra para virar
  const eixo = (pede: number, cap: number) => {
    if (Math.abs(pede) <= cap) return { fx: pede, lat: Math.sqrt(cap * cap - pede * pede), sat: false }
    return { fx: Math.sign(pede) * cap * SATURADO.longitudinal, lat: cap * SATURADO.lateral, sat: true }
  }
  const eF = eixo(pedeF, capF), eR = eixo(pedeR, capR)
  c.travouF = eF.sat && cmd.freio > 0
  c.patinouR = eR.sat

  // deriva de cada pneu: velocidade de lado da roda contra a de frente (vale de ré também)
  let fyF = 0, fyR = 0
  if (vel > 1.5) {
    const vxa = Math.max(Math.abs(c.vx), 0.5)
    c.alfaF = Math.atan2(c.vy + d.a * c.r, vxa) - c.delta * frente
    c.alfaR = Math.atan2(c.vy - d.b * c.r, vxa)
    fyF = -eF.lat * formaPneu(c.alfaF)
    fyR = -eR.lat * maoLat * formaPneu(c.alfaR)
  } else { c.alfaF = 0; c.alfaR = 0 }
  c.fyF = fyF; c.fyR = fyR
  c.usoF = eF.sat ? 1.1 : Math.hypot(eF.fx, fyF) / Math.max(capF, 1)
  c.usoR = eR.sat ? 1.1 : Math.hypot(eR.fx, fyR) / Math.max(capR, 1)
  if (c.pneu) gastar(c.pneu, sup, vel * dt, c.usoF, c.usoR, c.ay)

  const cosD = Math.cos(c.delta), sinD = Math.sin(c.delta)
  // arrasto pelo ar relativo; rolamento pela velocidade no chão
  const arrasto = 0.5 * RHO * (d.cda * (1 - VACUO.arrasto * vac) + (c.paraquedas ?? 0) + (c.dano ? arrastoDano(c.dano) : 0)) * ar, rola = m * sup.rolamento * (chao ? chao.carga : 1)
  // rampa: a gravidade no plano da pista, no corpo do carro (parado no freio, o freio segura)
  const rampa = chao && (anda || cmd.freio === 0)
  const gx = rampa ? m * (chao.rampaX * cps + chao.rampaY * sps) : 0, gy = rampa ? m * (-chao.rampaX * sps + chao.rampaY * cps) : 0
  // vento de través: só a parte do vento (sem vento é zero)
  const lateral = 0.5 * RHO * (VENTO_LATERAL.cya - d.cda) * wy * Math.abs(wy)
  const fx = eR.fx + eF.fx * cosD - fyF * sinD - arrasto * ux - (vel > 0.01 ? rola * c.vx / vel : 0) + gx
  const fy = fyR + fyF * cosD + eF.fx * sinD - arrasto * uy + lateral - (vel > 0.01 ? rola * c.vy / vel : 0) + gy
  const mz = d.a * (fyF * cosD + eF.fx * sinD) - d.b * fyR + VENTO_LATERAL.xcp * lateral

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
