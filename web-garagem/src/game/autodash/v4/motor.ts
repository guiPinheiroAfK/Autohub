// AutoDash V4 — motor e câmbio automático.
//
// Antes a força vinha de "potência ÷ velocidade": sem marcha, sem giro, cara de carro
// elétrico. Agora o motor tem curva de torque, as marchas multiplicam essa força, o
// câmbio troca sozinho (com um corte curto na troca) e o giro alimenta o som e o HUD.
// Ou, no sequencial (pedido do dono depois do vídeo de referência), quem troca é o
// jogador: uma marcha por vez, troca mais curta, e a redução que passaria do corte é
// recusada (proteção de motor, como nos carros de corrida).

export interface MotorDef {
  curva: readonly (readonly [number, number])[] // [rpm, N·m] do motor
  /** Quanto a `curva` já foi multiplicada para a corrida (carros.ts, FORCA_RUA); o acerto de drift tira. */
  reforco?: number
  rpmLenta: number
  rpmCorte: number      // limitador
  rpmSobe: number       // o automático sobe a marcha aqui
  rpmReduz: number      // só reduz se a marcha de baixo cair abaixo disto (sem pular para o corte)
  marchas: readonly number[] // km/h no corte, da 1ª à última (com `longa`, a última é a máxima)
  /**
   * A última marcha é esta vez mais longa que a velocidade máxima, e o limitador de velocidade
   * fica na máxima (`marchas` da última), como num carro de rua limitado a 250 (dono, 24/12:
   * "carros como o kitsune batem o limitador rápido, mas o giro não está no alto na vida real").
   * Antes a máxima era o corte do motor na 6ª, e a reta inteira passava no limitador.
   */
  longa?: number
  raioRoda: number      // m
  rendimento: number    // perda na transmissão
  troca: number         // s sem força durante a troca
  freioMotor: number    // N·m que o motor segura sem gás (no corte)
  /** Turbo (11/12): a curva é a de pressão cheia; sem pressão o motor entrega só `minimo` dela. */
  turbo?: Turbo
  /**
   * A inércia do volante do motor, fração da de fábrica (a peça "Embreagem", preparacao.ts; sem
   * dizer, 1): mais leve, o giro sobe e cai mais rápido e o tranco da embreagem tem menos energia.
   */
  volante?: number
}

/**
 * O turbo de verdade (dono, 11/12: "turbo com atraso"): antes o turbo era só o formato da
 * curva. Agora a pressão sobe atrasada depois de pisar (mais devagar com o giro baixo, nada
 * abaixo de `entra`), cai rápido ao tirar o pé e, tirando com pressão alta, a válvula de
 * alívio assobia (som.ts). Na troca do automático a pressão se mantém (o pé segue no fundo).
 */
export interface Turbo {
  /** s para encher a pressão com o giro alto (no `entra` leva o dobro). */
  atraso: number
  /** Fração do torque com o turbo vazio. */
  minimo: number
  /** rpm em que a turbina começa a encher; cheia a partir de `entra` + 1500. */
  entra: number
}

/** O turbo de rua dos carros (i4, i6 e o V6 do protótipo ajustam o atraso). */
export const TURBO_RUA: Turbo = { atraso: 0.5, minimo: 0.62, entra: 2300 }
/** s para a pressão cair com o pé fora. */
const ALIVIO = 0.22

export const MOTOR_TESTE: MotorDef = {
  curva: [[900, 200], [2500, 330], [4500, 430], [5800, 450], [7000, 410], [7600, 360]],
  rpmLenta: 900, rpmCorte: 7600, rpmSobe: 7350, rpmReduz: 6200,
  marchas: [74, 110, 148, 188, 230, 278],
  raioRoda: 0.33, rendimento: 0.88, troca: 0.12, freioMotor: 90,
}

export interface Cambio {
  marcha: number    // 1..n
  rpm: number
  trocando: number  // s que faltam da troca
  desde: number     // s desde a última troca (evita trocar de novo logo em seguida)
  cortou: boolean   // bateu no limitador neste passo (som)
  manual: boolean   // sequencial: só troca quando o jogador pede
  pedido: number    // +1 sobe, -1 reduz, 0 nada (o próximo passo atende)
  recusou: number   // s mostrando que a redução foi recusada (giro alto demais)
  /** Marcha ré engatada (o gás empurra para trás, até `RE.kmh`). */
  re: boolean
  /** s mostrando que a ré (ou a 1ª, saindo da ré) só engata com o carro quase parado (sequencial). */
  pareParaRe?: number
  /** Embreagem apertada neste passo: o motor gira solto (o gás só sobe o giro). */
  embreagem: boolean
  /** Câmbio Manual com embreagem: as marchas só trocam com a embreagem apertada. */
  comEmbreagem: boolean
  /** s que faltam da janela depois de soltar a embreagem (o giro a mais vira força: clutch kick). */
  kick: number
  /** Giro no instante em que a embreagem foi solta (antes de o motor se juntar à roda, carro.ts RODA). */
  rpmSoltou?: number
  /** s mostrando que a troca pediu a embreagem (Manual com embreagem). */
  semEmbreagem: number
  /** Pressão do turbo, 0..1 (1 sem turbo). */
  pressao: number
  /** Quantas vezes a válvula de alívio abriu (tirou o pé com pressão alta): o som conta. */
  alivios: number
  /** Gás no passo anterior (o alívio é na hora em que o pé sai). */
  gasAntes: number
  /** Controle de largada segurando o giro (carro.ts): o motor solto para no giro de largada. */
  lancando: boolean
}

/**
 * Controle de largada (dono, 11/12: "tipo o launch control"): parado, freio e gás juntos no
 * automático ou no sequencial. O giro fica numa fração do corte (no turbo, acima de onde a
 * turbina enche: larga com pressão) e soltar o freio larga com o tranco da embreagem.
 */
export const LARGADA = { giro: 0.55 }
export const giroDeLargada = (m: MotorDef) => Math.max(m.rpmCorte * LARGADA.giro, m.turbo ? m.turbo.entra + 1500 : 0)

/**
 * Embreagem (pedido do dono, 07/12: "falta um botão para embreagem… para poder fazer clutch
 * kick ou dirigir o carro no manual de verdade"). Apertada, o motor se solta das rodas e o
 * gás sobe o giro até o corte. Solta com o giro acima do das rodas, o volante do motor
 * despeja a energia dele de uma vez: torque = inércia × quanto o giro cai por segundo, por
 * `janela` s. Num carro de tração traseira isso quebra a traseira (o clutch kick do drift).
 * O motor não morre.
 */
export const EMBREAGEM = {
  // 09/12, dono: "falta mais força no clutch kick, o tranco tá normal": o volante do motor
  // ficou mais pesado (0,3 → 0,6: o giro que cai empurra mais) e a traseira solta mais (0,55 →
  // 0,4). No acerto de drift a 60 km/h, 0,5 s depois de soltar: 6° de lado viraram 12°
  inercia: 0.6,  // kg·m² do volante do motor e do que gira com ele
  janela: 0.3,   // s depois de soltar em que o giro a mais vira força
  solto: 9,      // 1/s: quão rápido o giro segue o gás com o motor solto
  agarra: 5,     // 1/s: quão rápido o giro cai até o das rodas depois de soltar (a roda patinando acelera)
  /**
   * Aderência de lado que sobra atrás durante o tranco (08/12, dono: "não acho que o clutch kick
   * esteja muito funcional"). O tranco faz a roda patinar, e pneu patinando segura menos de lado:
   * sem isto o pneu já estava no limite e o giro a mais quase não mudava nada (+10° em 0,6 s).
   */
  soltaTraseira: 0.4,
}

/**
 * Marcha ré (pedido do dono, 05/12): parado, segurar o freio engata (controle.ts) ou, no
 * sequencial, reduzir da 1ª. A relação é a da 1ª, mais curta: corta a `kmh`.
 */
export const RE = { kmh: 42, engata: 0.35 /* s parado segurando o freio */, engataLinha: 0.8 /* na arrancada antes do estágio (burnout) */, parado: 0.8 /* m/s */, troca: 1.5 /* m/s: da ré para a 1ª (e vice-versa) só abaixo disto */ }

/** Troca do sequencial: mais curta que a do automático. */
export const TROCA_SEQUENCIAL = 0.6 // fração de `troca`
/** A redução só entra se o giro na marcha de baixo ficar até aqui acima do corte. */
export const FOLGA_REDUCAO = 250

/** Câmbio novo em 1ª, com o motor na lenta (a de cada carro; sem dizer, a do motor de teste). */
export const novoCambio = (manual = false, lenta = MOTOR_TESTE.rpmLenta): Cambio => ({ marcha: 1, rpm: lenta, trocando: 0, desde: 1, cortou: false, manual, pedido: 0, recusou: 0, re: false, embreagem: false, comEmbreagem: false, kick: 0, semEmbreagem: 0, pressao: 1, alivios: 0, gasAntes: 0, lancando: false })

/**
 * Um passo da pressão do turbo (sem turbo fica em 1). Enche atrasada com o gás e o giro, cai
 * rápido sem gás; devolve o multiplicador do torque.
 */
export function passoTurbo(m: MotorDef, cb: Cambio, gas: number, dt: number): number {
  const t = m.turbo, soprava = cb.gasAntes > 0.3
  cb.gasAntes = gas
  if (!t) { cb.pressao = 1; return 1 }
  const giroBom = Math.max(0, Math.min(1, (cb.rpm - t.entra) / 1500))
  // na troca o pé continua no fundo: a pressão fica onde está
  const alvo = cb.trocando > 0 ? cb.pressao : gas * giroBom
  if (alvo > cb.pressao) cb.pressao = Math.min(alvo, cb.pressao + dt / (t.atraso * (2 - giroBom)))
  else {
    if (soprava && gas === 0 && cb.pressao > 0.6) cb.alivios++
    cb.pressao = Math.max(alvo, cb.pressao - dt / ALIVIO)
  }
  return t.minimo + (1 - t.minimo) * cb.pressao
}

/** Redução da ré: a da 1ª esticada para cortar a `RE.kmh`. */
const reducaoRe = (m: MotorDef) => (m.rpmCorte / RAD) * m.raioRoda / (RE.kmh / 3.6)

const RAD = 60 / (2 * Math.PI)

/** Redução total da marcha `g` (1..n): giro do motor ÷ giro da roda. */
export const reducao = (m: MotorDef, g: number) => (m.rpmCorte / RAD) * m.raioRoda / (kmhNoCorte(m, g) / 3.6)

/** km/h no corte na marcha `g` (a última esticada por `longa`). */
export const kmhNoCorte = (m: MotorDef, g: number) => m.marchas[g - 1] * (m.longa && g === m.marchas.length ? m.longa : 1)

/** A velocidade máxima (m/s) do limitador de velocidade, ou Infinity sem ele. */
export const vMaxLimitador = (m: MotorDef) => (m.longa ? m.marchas[m.marchas.length - 1] / 3.6 : Infinity)

/**
 * O limitador de velocidade: corta o gás aos poucos numa `faixa` de m/s em volta da máxima,
 * começando `antes` m/s abaixo dela (sem o pipoco do corte do motor: é a central que segura,
 * não o giro). O carro assenta na máxima.
 */
export const LIMITADOR = { faixa: 0.5, antes: 0.2 }

/** O motor na ré: o gás empurra para trás, com corte em `RE.kmh`. */
function passoRe(m: MotorDef, cb: Cambio, vx: number, gas: number, dt: number): number {
  cb.marcha = 1; cb.pedido = 0
  if (cb.trocando > 0) cb.trocando = Math.max(0, cb.trocando - dt)
  const k = reducaoRe(m) / m.raioRoda * m.rendimento
  const alvo = Math.max(m.rpmLenta + (gas > 0 && Math.abs(vx) < 2 ? 2000 * gas : 0), Math.abs(vx) / m.raioRoda * reducaoRe(m) * RAD)
  cb.rpm += (alvo - cb.rpm) * Math.min(1, dt * 18 / (m.volante ?? 1))
  cb.cortou = false
  if (cb.trocando > 0) return 0
  if (gas > 0) {
    if (cb.rpm >= m.rpmCorte) { cb.cortou = true; return 0 }
    return -gas * torque(m, cb.rpm) * k
  }
  return Math.abs(vx) < 0.3 ? 0 : -m.freioMotor * (cb.rpm / m.rpmCorte) * k * Math.sign(vx)
}

export function torque(m: MotorDef, rpm: number): number {
  const c = m.curva
  if (rpm <= c[0][0]) return c[0][1]
  for (let i = 1; i < c.length; i++) {
    // por índice, sem desestruturar: a 240 Hz o iterador do `[r0, t0] = …` era lixo a cada passo
    if (rpm <= c[i][0]) { const a = c[i - 1], b = c[i], r0 = a[0], t0 = a[1], r1 = b[0], t1 = b[1]; return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0) }
  }
  return c[c.length - 1][1]
}

/** Fração do corte abaixo da qual o automático reduz mesmo com o carro de lado (motor afogado). */
const AFOGADO = 0.4

/** Giro na marcha `g` a `v` m/s; na 1ª a embreagem patina para o carro sair do lugar. */
function giro(m: MotorDef, g: number, v: number, gas: number): number {
  const r = Math.abs(v) / m.raioRoda * reducao(m, g) * RAD
  const piso = g === 1 && gas > 0 ? m.rpmLenta + 2600 * gas : m.rpmLenta
  return Math.max(piso, r)
}

/** Força na roda, pé no fundo, na marcha `g` a `v` m/s (0 acima do corte). */
function forcaNaMarcha(m: MotorDef, g: number, v: number): number {
  const rpm = giro(m, g, v, 1)
  if (rpm >= m.rpmCorte) return 0
  return torque(m, rpm) * reducao(m, g) / m.raioRoda * m.rendimento
}

/** A maior força que o motor dá a `v` m/s, na melhor marcha (para os pilotos dos testes). */
export function forcaMaxMotor(m: MotorDef, v: number): number {
  let f = 0
  for (let g = 1; g <= m.marchas.length; g++) f = Math.max(f, forcaNaMarcha(m, g, v))
  return f
}

/**
 * Um passo do câmbio e do motor. Devolve a força na roda (N, > 0 empurra para
 * frente do carro). O automático fica na marcha que mais empurra abaixo do giro de
 * troca: sobe no fim da faixa e reduz sozinho na freada (o freio-motor ajuda).
 */
export function passoMotor(m: MotorDef, cb: Cambio, vx: number, gas: number, dt: number, segura = false, embreagem = false, rodaPropria = false, vChao = vx): number {
  // `vChao`: com a roda patinando (`rodaPropria`), o câmbio troca pela velocidade do carro, não
  // pela da roda: senão subia de marcha no meio da patinada e o motor morria na marcha de cima
  const v = Math.abs(vx), vc = Math.abs(vChao)
  cb.desde += dt
  if (cb.recusou > 0) cb.recusou = Math.max(0, cb.recusou - dt)
  if (cb.semEmbreagem > 0) cb.semEmbreagem = Math.max(0, cb.semEmbreagem - dt)
  if (cb.pareParaRe) cb.pareParaRe = Math.max(0, cb.pareParaRe - dt)
  // Manual com embreagem: trocar sem ela não entra
  if (cb.comEmbreagem && cb.pedido !== 0 && !embreagem) { cb.pedido = 0; cb.semEmbreagem = 0.8 }
  if (embreagem) return motorSolto(m, cb, v, gas, dt)
  if (cb.embreagem) { cb.embreagem = false; cb.kick = EMBREAGEM.janela } // acabou de soltar
  if (cb.kick > 0) cb.kick = Math.max(0, cb.kick - dt)
  // sequencial: da 1ª para baixo, quase parado, engata a ré; da ré para cima, a 1ª (como num
  // carro de verdade, andando não entra: avisa para parar)
  if (cb.manual && cb.pedido !== 0 && cb.trocando === 0) {
    if (cb.re && cb.pedido > 0) {
      if (v < RE.troca) { cb.re = false; cb.marcha = 1; cb.trocando = m.troca * TROCA_SEQUENCIAL } else cb.pareParaRe = 1.2
      cb.pedido = 0
    } else if (!cb.re && cb.pedido < 0 && cb.marcha === 1) {
      if (v < RE.troca) { cb.re = true; cb.trocando = m.troca * TROCA_SEQUENCIAL } else cb.pareParaRe = 1.2
      cb.pedido = 0
    }
  }
  if (cb.re) return passoRe(m, cb, vx, gas, dt)
  if (cb.trocando > 0) cb.trocando = Math.max(0, cb.trocando - dt)
  else if (cb.manual) {
    if (cb.pedido !== 0) {
      const g = cb.marcha + cb.pedido
      if (g >= 1 && g <= m.marchas.length) {
        if (cb.pedido < 0 && giro(m, g, v, 0) > m.rpmCorte + FOLGA_REDUCAO) cb.recusou = 0.6
        else { cb.marcha = g; cb.trocando = m.troca * TROCA_SEQUENCIAL; cb.desde = 0 }
      }
    }
  } else if (cb.desde > 0.35 && (!segura || giro(m, cb.marcha, vc, 0) < m.rpmCorte * AFOGADO) && cb.kick === 0) {
    // `segura`: carro de lado, o câmbio não troca no meio da derrapagem (nem no tranco da
    // embreagem), a não ser para reduzir com o motor afogado (abaixo de AFOGADO do corte)
    let melhor = cb.marcha, fMelhor = -1
    for (let g = 1; g <= (segura ? cb.marcha : m.marchas.length); g++) {
      if (giro(m, g, vc, 1) > (g < cb.marcha ? m.rpmReduz : m.rpmSobe)) continue
      const f = forcaNaMarcha(m, g, vc) * (g === cb.marcha ? 1.04 : 1) // um pouco de preferência pela atual
      if (f > fMelhor) { fMelhor = f; melhor = g }
    }
    // sem gás, não sobe marcha à toa (o giro alto segura o carro na freada)
    if (melhor !== cb.marcha && !(gas === 0 && melhor > cb.marcha && giro(m, cb.marcha, vc, 0) < m.rpmCorte)) {
      cb.marcha = melhor; cb.trocando = m.troca; cb.desde = 0
    }
  }
  cb.pedido = 0
  const alvo = giro(m, cb.marcha, v, gas), antes = cb.rpm
  // na troca o giro acompanha a roda; parado com gás, sobe devagar (embreagem)
  // `rodaPropria` (carro.ts, RODA): o tranco já foi para a roda ao soltar, e `vx` é o giro dela
  const agarrando = !rodaPropria && cb.kick > 0 && cb.rpm > alvo
  // (o volante do motor mais leve sobe e cai o giro mais rápido; sem a peça, ÷ 1)
  cb.rpm += (alvo - cb.rpm) * Math.min(1, dt * (agarrando ? EMBREAGEM.agarra : cb.trocando > 0 ? 25 : 18) / (m.volante ?? 1))
  cb.cortou = false
  const k = reducao(m, cb.marcha) / m.raioRoda * m.rendimento
  const sopro = passoTurbo(m, cb, gas, dt)
  if (cb.trocando > 0) return 0
  // logo depois de soltar a embreagem, o giro que cai vira torque na roda (clutch kick)
  const kick = !rodaPropria && cb.kick > 0 && antes > cb.rpm ? EMBREAGEM.inercia * (m.volante ?? 1) * ((antes - cb.rpm) / RAD) / dt * k : 0
  if (gas > 0) {
    if (cb.rpm >= m.rpmCorte) { cb.cortou = true; return kick }
    const segura = m.longa ? Math.min(1, Math.max(0, (vMaxLimitador(m) - LIMITADOR.antes + LIMITADOR.faixa - v) / LIMITADOR.faixa)) : 1
    return gas * segura * torque(m, cb.rpm) * sopro * k + kick
  }
  if (v < 0.3) return kick
  return kick - m.freioMotor * (cb.rpm / m.rpmCorte) * k * Math.sign(vx)
}

/**
 * Embreagem apertada: nada chega à roda e o giro segue o gás, até o corte. No Manual com
 * embreagem (e no sequencial) a troca pedida entra na hora, sem o corte da troca: o pé na
 * embreagem já é o corte. A redução que passaria do corte segue recusada.
 */
function motorSolto(m: MotorDef, cb: Cambio, v: number, gas: number, dt: number): number {
  cb.embreagem = true; cb.kick = 0
  if (cb.manual && cb.pedido !== 0) {
    if (cb.re && cb.pedido > 0) { if (v < RE.troca) { cb.re = false; cb.marcha = 1 } else cb.pareParaRe = 1.2 }
    else if (!cb.re && cb.pedido < 0 && cb.marcha === 1) { if (v < RE.troca) cb.re = true; else cb.pareParaRe = 1.2 }
    else if (!cb.re) {
      const g = cb.marcha + cb.pedido
      if (g >= 1 && g <= m.marchas.length) {
        if (cb.pedido < 0 && giro(m, g, v, 0) > m.rpmCorte + FOLGA_REDUCAO) cb.recusou = 0.6
        else { cb.marcha = g; cb.desde = 0 }
      }
    }
  }
  cb.pedido = 0; cb.trocando = 0
  const alvo = cb.lancando ? giroDeLargada(m) : m.rpmLenta + (m.rpmCorte + 200 - m.rpmLenta) * gas
  cb.rpm += (alvo - cb.rpm) * Math.min(1, dt * EMBREAGEM.solto / (m.volante ?? 1))
  cb.cortou = cb.rpm >= m.rpmCorte
  if (cb.cortou) cb.rpm = m.rpmCorte - 150
  // segurando a largada o turbo enche (o giro está acima de onde ele começa)
  if (cb.lancando) passoTurbo(m, cb, gas, dt)
  return 0
}
