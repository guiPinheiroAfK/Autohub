// AutoDash V4 — do teclado para o comando do carro.
//
// Tecla é liga/desliga, e o modelo de pneu pede dosagem. Por isso:
//  - volante, gás e freio sobem em rampa: um toque curto é meio comando;
//  - com a direção assistida (K, ligada de início) a tecla pede "quanto virar", não
//    um ângulo de roda: a direção põe as rodas no ângulo que dá esse giro, sem
//    nunca passar do pico de aderência do pneu da frente. Isso também contraesterça
//    sozinho numa derrapagem e endireita o carro com as teclas soltas. Com o freio
//    de mão puxado ela se afasta (a direção fica direta) e volta a segurar ao soltar:
//    é assim que se começa um drift;
//  - sem a ajuda, a tecla vira as rodas direto (o ângulo máximo cai com a velocidade).
//
// Playtest de 04/12 (rodada 2): "as curvas não obedecem". Medido: a 120 km/h a tecla
// levava as rodas a 12° em 0,3 s, o pneu da frente passava do pico (15° de deriva
// contra 8,6°) e o giro ia a 38°/s, caía a 9°/s e voltava a 26°/s: o carro mergulhava,
// quase endireitava e só então fazia a curva.
import { type Carro, type CarroDef, type Comando, PNEU, aderencia, velocidade } from "./carro"
import { RE } from "./motor"
import type { Analogico } from "./gamepad"
import { fatorEmAlta, noCarro } from "./volante"

export const RAMPA = {
  volanteSobe: 3.5,   // 1/s com a tecla apertada
  volanteVolta: 6,    // 1/s soltando
  gasSobe: 6, gasDesce: 10,
  freioSobe: 7, freioDesce: 12,
}

/** Direção assistida: o quanto corrige o erro de giro (rad de deriva do pneu por rad/s). */
export const ASSISTIDA = { ganho: 0.6, margemGrip: 0.95, manobra: 4 }

export interface Ajudas {
  tc: boolean; abs: boolean; contra: boolean
  /** Controle de tração leve (11/12): só segura a roda que patina, sem o corte de estabilidade (deixa a traseira mexer). */
  tcLeve?: boolean
  /** Modo Drift (drift.ts): com `contra` ligada, a direção é a de drift (anguloDrift), não a que endireita. */
  drift?: boolean
  /**
   * Híbrido automático (sem dizer, ligado): o motor elétrico entra sozinho com o pé no fundo da
   * 3ª marcha para cima. Desligado, só segurando a tecla do híbrido (no toque, sempre o automático).
   */
  hibridoManual?: boolean
}
/** O híbrido automático entra com o gás acima disto, da marcha `HIBRIDO_AUTO.marcha` para cima. */
export const HIBRIDO_AUTO = { gas: 0.9, marcha: 3 }
export const AJUDAS_PADRAO: Ajudas = { tc: true, abs: true, contra: true }

/** `nitro`: o botão do toque (jogo-entrada.ts `tocar` o passa ao botão do nitro do jogo; lerTeclas não lê). */
export interface Teclas { esq: boolean; dir: boolean; gas: boolean; freio: boolean; mao: boolean; embreagem?: boolean; hibrido?: boolean; drs?: boolean; nitro?: boolean }

/**
 * `semRe`: o automático não engata a ré segurando o freio (no estágio da arrancada, esperando a
 * verde com o pé no freio). `linha`: freio e gás juntos parado fazem o burnout (`travaLinha`) em
 * vez do controle de largada (na arrancada, antes do estágio). `noBurnout`: fez o burnout e ainda
 * não soltou o freio (a ré do automático não engata).
 */
export interface Controle { volante: number; gas: number; freio: number; paradoNoFreio: number; semRe?: boolean; linha?: boolean; noBurnout?: boolean }
export const novoControle = (): Controle => ({ volante: 0, gas: 0, freio: 0, paradoNoFreio: 0 })

const rampa = (v: number, alvo: number, sobe: number, desce: number, dt: number) =>
  v < alvo ? Math.min(alvo, v + sobe * dt) : Math.max(alvo, v - desce * dt)
const limitar = (v: number, l: number) => Math.max(-l, Math.min(l, v))

/**
 * Ângulo das rodas para o pedido `pedido` (-1..1, > 0 à esquerda): o pedido vira um
 * giro alvo (fração do giro máximo que o pneu permite nesta velocidade), e a roda vai
 * para a direção em que o eixo da frente anda mais a deriva de pneu que dá esse giro,
 * presa ao pico. Com a traseira saindo o giro passa do alvo e a roda vira para fora.
 */
export function anguloAssistido(c: Carro, pedido: number): number {
  const d = c.def, L = d.a + d.b, v = velocidade(c)
  if (v < ASSISTIDA.manobra || c.vx <= 0) return pedido * d.esterco // manobrando ou de ré: direto
  const aTotal = aderencia(d, v)
  // freando (ou acelerando) forte, parte do pneu já trabalha de frente: o giro alvo fica
  // no que sobra do círculo de atrito (no mínimo metade), senão a traseira descarregada
  // escorrega no fim da freada
  const aMax = d.circuloNaAssistida ? Math.sqrt(Math.max(0.25 * aTotal * aTotal, aTotal * aTotal - c.ax * c.ax)) : aTotal
  const rMax = Math.min(v * Math.tan(d.esterco) / L, aMax * ASSISTIDA.margemGrip / v)
  const rAlvo = pedido * rMax
  const eixoFrente = Math.atan2(c.vy + d.a * c.r, c.vx) // para onde anda o eixo da frente, no corpo
  // deriva de regime para a força lateral dessa curva (inverso da curva do pneu)...
  const fracao = Math.min(0.98, Math.abs(rAlvo) * v / aMax)
  const regime = Math.sign(rAlvo) * Math.tan(Math.asin(fracao) / PNEU.C) / PNEU.B
  // ...mais a correção pelo erro de giro, sem passar do pico
  const deriva = limitar(regime + ASSISTIDA.ganho * (rAlvo - c.r), PNEU.picoRad)
  return limitar(eixoFrente + deriva, d.esterco)
}

/**
 * Direção de drift (dono, 07/12: "o drift tá estranho… falta esterçar mais"). A assistida de
 * sempre endireita o carro sozinha, e isso briga com quem quer andar de lado. Aqui as rodas
 * apontam para onde a frente do carro está indo (o contraesterço sai sozinho, como o cáster
 * de um carro de verdade) e a tecla soma `DIRECAO_DRIFT.angulo` para um lado ou para o
 * outro: segurar a tecla fecha o drift, soltar deixa o carro seguir de lado. Passando de
 * `limite` de deriva (40°), ela contraesterça mais (`ganho` rad de roda por rad a mais) e, de
 * lado, segura o giro (`giro` rad de roda por rad/s): sem isso, um toque de 0,35 s no freio de
 * mão a 60 km/h passava de 80° e o carro dava meia-volta (as rodas param no batente de 52°).
 * Essas duas correções somem devagar (abaixo de `ateVel` m/s, nada abaixo de `deVel`): no
 * zerinho o carro gira de lado no lugar, e é para girar.
 */
export const DIRECAO_DRIFT = { angulo: 0.3, limite: 0.7, ganho: 2, giro: 0.2, deVel: 6, ateVel: 12, gasDe: 0.65, gasAte: 1.05, gasMin: 0.2 }

/**
 * Pé de drift no teclado (dono, 08/12: "o drift está estranho… o ZÊNITE parece 0 controle"). No
 * teclado o gás é tudo ou nada, e quem anda de lado dosa o pé: passando de `gasDe` rad de deriva
 * (37°) o gás alivia, até `gasMin` em `gasAte` (60°), e o carro não roda com o pé no fundo.
 * Some devagar abaixo de `ateVel` (no zerinho o carro gira de lado no lugar, e é para girar).
 * Vem com a direção de drift (a ajuda de direção, K); no gatilho do controle quem dosa é o jogador.
 */
export function gasDeDrift(c: Carro): number {
  const D = DIRECAO_DRIFT, v = velocidade(c)
  if (c.vx <= 0) return 1
  const b = Math.abs(Math.atan2(c.vy, c.vx)), pesa = Math.min(1, Math.max(0, (v - D.deVel) / (D.ateVel - D.deVel)))
  const alivia = Math.min(1, Math.max(0, (b - D.gasDe) / (D.gasAte - D.gasDe)))
  return 1 - pesa * alivia * (1 - D.gasMin)
}

export function anguloDrift(c: Carro, pedido: number): number {
  const d = c.def, v = velocidade(c)
  if (v < ASSISTIDA.manobra || c.vx <= 0) return pedido * d.esterco
  const eixoFrente = Math.atan2(c.vy + d.a * c.r, c.vx), b = Math.atan2(c.vy, c.vx)
  const D = DIRECAO_DRIFT, pesa = Math.min(1, Math.max(0, (v - D.deVel) / (D.ateVel - D.deVel)))
  const alem = Math.max(0, Math.abs(b) - D.limite) * Math.sign(b)
  const amortece = Math.abs(b) > 0.1 ? -D.giro * c.r : 0
  return limitar(eixoFrente + pedido * D.angulo + pesa * (D.ganho * alem + amortece), d.esterco)
}

/**
 * Um passo: teclas (e o controle, se houver) → comando do carro. `ct` guarda as rampas
 * entre os passos. O controle já é proporcional, então passa sem rampa; tecla de
 * direção apertada manda no volante, e gás e freio valem o maior dos dois.
 */
/** `sens`: a sensibilidade da direção nas teclas (opcoes.ts; 1 = como sempre): multiplica a rapidez com que o volante vira. */
export function lerTeclas(ct: Controle, t: Teclas, carro: Carro, aj: Ajudas, dt: number, pad: Analogico | null = null, sens = 1): Comando {
  const dir = (t.esq ? 1 : 0) - (t.dir ? 1 : 0) // > 0 à esquerda
  const voltando = Math.abs(dir) < Math.abs(ct.volante) || Math.sign(dir) !== Math.sign(ct.volante)
  const vel = (voltando ? RAMPA.volanteVolta : RAMPA.volanteSobe) * sens
  // volante de verdade (volante.ts): 1:1, a mão manda nas rodas (a tecla ainda vale, se apertada)
  const noVolante = dir === 0 && pad?.real ? noCarro(pad.real.giro, pad.real.graus, carro.def) : null
  // sem force feedback, o jogador pode pedir que as rodas virem menos em alta (o volante da tela
  // segue a mão; só as rodas caem)
  const real = noVolante && pad?.real?.reduzEmAlta ? { ...noVolante, roda: noVolante.roda * fatorEmAlta(pad.real.reduzEmAlta, velocidade(carro)) } : noVolante
  ct.volante = real ? real.roda / carro.def.esterco : dir === 0 && pad && pad.volante !== 0 ? pad.volante : rampa(ct.volante, dir, vel, vel, dt)
  ct.gas = rampa(ct.gas, t.gas ? 1 : 0, RAMPA.gasSobe, RAMPA.gasDesce, dt)
  ct.freio = rampa(ct.freio, t.freio ? 1 : 0, RAMPA.freioSobe, RAMPA.freioDesce, dt)
  let gas = Math.max(ct.gas, pad?.gas ?? 0), freio = Math.max(ct.freio, pad?.freio ?? 0)
  const mao = t.mao || !!pad?.mao
  // marcha ré no automático: parado, segurar o freio engata; engatada, o freio vira o gás para
  // trás e o gás vira freio, e o gás com o carro parado volta para a 1ª. No sequencial (e no
  // manual) é como num carro de verdade (dono, 22/12): a ré entra reduzindo da 1ª, parado
  // (motor.ts), e aí o gás empurra para trás e o freio freia; segurar o freio não engata nada
  const cb = carro.cambio, parado = velocidade(carro) < RE.parado
  // depois do burnout (dono, 23/12: "como estava no automático ficou engatando a ré"): quem
  // solta o gás antes do freio não quer a ré; ela só volta a engatar depois de soltar o freio.
  // E na arrancada, antes do estágio, segurar o freio para engatar leva mais (`RE.engataLinha`):
  // apertar o S um instante antes do W não engata
  if (freio < 0.05) ct.noBurnout = false
  if (cb.manual || (ct.semRe && !cb.re) || ct.noBurnout) ct.paradoNoFreio = 0
  else if (!cb.re) {
    ct.paradoNoFreio = parado && freio > 0.5 && gas < 0.05 ? ct.paradoNoFreio + dt : 0
    if (ct.paradoNoFreio > (ct.linha ? RE.engataLinha : RE.engata)) { cb.re = true; cb.marcha = 1; ct.paradoNoFreio = 0 }
  } else if (parado && gas > 0.3 && freio < 0.05) { cb.re = false; cb.marcha = 1 }
  // burnout (dono, 23/12): na arrancada, antes do estágio, freio e gás juntos parado travam a
  // frente e giram a traseira (o jogo liga `linha`); no estágio volta a ser o controle de largada
  // (só nos de tração traseira: na frente e no 4×4 não há eixo solto para segurar o carro)
  const trava = !!ct.linha && !cb.re && parado && freio > 0.5 && gas > 0.5 && temBurnout(carro.def)
  if (trava) ct.noBurnout = true
  if (cb.re && !cb.manual) [gas, freio] = [freio, gas]
  else if (!cb.re && aj.drift && aj.contra && ct.gas >= (pad?.gas ?? 0)) gas *= gasDeDrift(carro)
  return {
    volante: ct.volante,
    // com o volante a assistida não mexe nas rodas: ela endireitaria o carro e o volante da tela
    // deixaria de ser o da mão
    angulo: real ? real.roda : aj.contra && aj.drift ? anguloDrift(carro, ct.volante) : aj.contra && !mao ? anguloAssistido(carro, ct.volante) : undefined,
    gas: freio > 0.05 && !trava ? 0 : gas, freio, mao, embreagem: !!t.embreagem || !!pad?.embreagem, tc: trava ? false : aj.tc, abs: aj.abs,
    estabilidade: !aj.tcLeve,
    // controle de largada (11/12): parado, freio e gás juntos seguram o giro de largada; soltar o freio larga
    lancar: !trava && !cb.re && parado && freio > 0.5 && gas > 0.5,
    travaLinha: trava || undefined,
    ...(carro.def.hibrido ? { ers: !!t.hibrido || !!pad?.hibrido || (!aj.hibridoManual && gas >= HIBRIDO_AUTO.gas && cb.marcha >= HIBRIDO_AUTO.marcha && !cb.re) } : {}),
  }
}

/** O carro faz burnout (trava de linha): só os de tração traseira. */
export const temBurnout = (d: CarroDef) => (d.tracaoFrente ?? 0) === 0

/**
 * Roda do mouse troca marcha (pedido do dono, 04/12): rolar para cima sobe, para baixo
 * reduz. Mouse de roda manda ~100 por dente; touchpad manda muitos eventos pequenos, por
 * isso soma até `passo` e espera `intervalo` s entre trocas (um gesto, uma marcha).
 */
export const RODA_MARCHA = { passo: 50, intervalo: 0.15, esquece: 0.25 }
export interface RodaMarcha { acc: number; ultimo: number; ultimaTroca: number }
export const novaRodaMarcha = (): RodaMarcha => ({ acc: 0, ultimo: -1, ultimaTroca: -1 })

/** `deltaY` e `modo` como no WheelEvent (modo 1 = linhas, 2 = páginas); `t` em s. Devolve 1 (sobe), -1 (reduz) ou 0. */
export function lerRoda(r: RodaMarcha, deltaY: number, modo: number, t: number): -1 | 0 | 1 {
  const dy = modo === 1 ? deltaY * 33 : modo === 2 ? deltaY * 400 : deltaY
  if (t - r.ultimo > RODA_MARCHA.esquece) r.acc = 0
  r.ultimo = t
  r.acc += dy
  if (Math.abs(r.acc) < RODA_MARCHA.passo || (r.ultimaTroca >= 0 && t - r.ultimaTroca < RODA_MARCHA.intervalo)) return 0
  const d = r.acc < 0 ? 1 : -1
  r.acc = 0; r.ultimaTroca = t
  return d
}
