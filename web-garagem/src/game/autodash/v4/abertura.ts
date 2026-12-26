// AutoDash V4 — a abertura (estudo 22, frente 3; dono, 26/12: "Na primeira vez que entra no jogo
// ter uma animação muito pika dos carros correndo; som, cidade pique Shibuya… carros bem JDM bem
// modificados… neon e pá"). Uns 60 s no próprio motor do jogo, de noite no Circuito de Shibuya:
// quatro JDM preparados (os visuais prontos "Shibuya ·" da garagem) correndo de verdade, com a
// física e a disputa dos rivais (nada de animação feita à mão), e a câmera cortando como num
// filme: o helicóptero sobre o Cruzamento, a câmera rasante no chão, a do para-choque, o travelling
// de lado, a roda de perto, a perseguição, o escape estourando na redução, a de TV e a grua que
// sobe até o nome do jogo. Desde 26/12 (dono: "mais drift pesado", "suspense na entrada dos carros
// mostrando só pneu lixando num drift, caindo numa reta bruta, aquela puxada passando no volante, na
// marcha"), o TAIFU e o KITSUNE vão de lado em tandem na Esquina da Ladeira e no Cruzamento
// (abertura-drift.ts), e o filme abre só no pneu, passa pelo volante e pela alavanca.
//
// Este arquivo não traz o Three.js: o roteiro, as câmeras e a corrida são contas (testáveis sem
// tela), e a cena e o som entram por `import()` só quando a abertura abre (o lobby segue leve).
import { HZ, type Carro, velocidade } from "./carro"
import { CARROS } from "./carros"
import { cameraDeTv, lente, type Olhar } from "./camera-replay"
import { PASSO, PISTA_SHIBUYA, type Pista, montarPista, pontoLateral, projetar } from "./pista"
import { semAntecipar } from "./disputa"
import { type Rival, type RivalDef, colisoes, novosRivais } from "./rivais"
import { type DriftDoFilme, type JanelaDeDrift, deLado, novoDriftDoFilme, passoComDrift } from "./abertura-drift"
import { fatorPara } from "./ritmo"
import { PRONTOS, VISUAL_PADRAO, type VisualCarro, formaDoCarro } from "./visual"
import type { MotorV4 } from "./som"

/** Já viu a abertura (abre sozinha só na primeira vez; depois, pelo botão "Ver a abertura"). */
export const CHAVE_ABERTURA = "autodash_v4_abertura_vista"
type Armazem = Pick<Storage, "getItem" | "setItem">
const armazem = (): Armazem | null => { try { return globalThis.localStorage ?? null } catch { return null } }
export function jaViuAbertura(a: Armazem | null = armazem()): boolean {
  try { return !a || a.getItem(CHAVE_ABERTURA) === "1" } catch { return true } // sem armazém: não insiste a cada visita
}
export function marcarAberturaVista(a: Armazem | null = armazem()) { try { a?.setItem(CHAVE_ABERTURA, "1") } catch { /* cheio ou bloqueado */ } }

/** O elenco: o carro, o visual pronto da garagem, e o letreiro que aparece na tomada dele. */
export const ELENCO = [
  { id: "taifu", pronto: "Shibuya · Tufão azul", nome: "TAIFU", linha: "seis em linha · widebody extremo · neon ciano" },
  { id: "raijin", pronto: "Shibuya · Trovão branco", nome: "RAIJIN", linha: "seis em linha de corrida · time attack" },
  { id: "kitsune", pronto: "Shibuya · Raposa laranja", nome: "KITSUNE", linha: "V6 · chamas no flanco · pescoço de cisne" },
  { id: "oni", pronto: "Shibuya · Demônio roxo", nome: "ONI", linha: "quatro cilindros · cromado lilás" },
] as const
/** O carro 0 é o "do jogador" na cena (o que mostra a chama do escape); os outros, rivais. */
export const HEROI = 0

export function visualDoElenco(k: number): VisualCarro {
  const e = ELENCO[k], p = PRONTOS.find((x) => x.nome === e.pronto)
  return { ...VISUAL_PADRAO, ...(p?.visual ?? {}), forma: formaDoCarro(e.id) }
}
export const motorDoElenco = (k: number): MotorV4 => CARROS.find((c) => c.id === ELENCO[k].id)!.motor

export type TipoTomada =
  | "cidade" | "rasante" | "parachoque" | "travelling" | "roda" | "perseguicao" | "escape" | "tv" | "grua"
  // as do drift e da pilotagem (dono, 26/12: "suspense na entrada dos carros mostrando só pneu lixando
  // num drift, caindo numa reta bruta, aquela puxada passando no volante, na marcha, no engate")
  | "pneu" | "volante" | "reta" | "cambio" | "tandem" | "porta" | "topo"
export interface Tomada {
  tipo: TipoTomada
  /** s que a tomada dura. */
  dura: number
  /** Quem a câmera segue (índice do ELENCO). */
  alvo: number
  /** O outro do tandem (as tomadas do drift enquadram os dois). */
  par?: number
  /** O letreiro do carro (nome e linha do ELENCO) aparece nesta tomada. */
  letreiro?: boolean
}

/**
 * O filme, tomada a tomada (≈ 62 s; os cortes são secos, como na TV, e caem nos eventos da física:
 * o chute do drift, a troca de marcha, a redução que estoura no escape). Medido na corrida da
 * abertura (mesma semente, sempre igual):
 * - 0 a 5,3 s, o suspense na Esquina da Ladeira: só o pneu de trás, freando e reduzindo de 4ª para
 *   1ª (1,4, 2,1 e 3,0 s), o chute (3,4 s) e a traseira lixando de lado; o volante puxado no
 *   contraesterço; corte seco para a reta (o pé no fundo, 2ª para 3ª em 7,3 s) e a alavanca na
 *   troca de 3ª para 4ª (9,8 s);
 * - 12 a 21 s, o tandem no Cruzamento: o helicóptero vê o pelotão chegar, o KITSUNE chuta (16,9 s)
 *   e o TAIFU vai atrás (17,4 s): a câmera no para-choque dele olhando a porta do outro, a de fora
 *   da curva com os dois de lado e a de cima na saída;
 * - depois a corrida como antes: as Esquinas, a Viela do Neon de lente longa, o escape estourando
 *   na redução da Curva do Trilho (37,4 s), a perseguição, a de TV na chicane, a alavanca reduzindo
 *   para a Esquina da Estação (51,4 e 52,9 s) e a grua com o nome do jogo.
 * As durações em terços de segundo são tempos da trilha (musica-abertura.ts, 180 BPM, um compasso
 * = 4/3 s): os cortes grandes caem nos tempos e compassos dela (a banda da primeira faixa entra no
 * corte para a reta, a segunda entra no corte para a perseguição e bate o acorde final no título).
 */
export const ROTEIRO: readonly Tomada[] = [
  { tipo: "pneu", dura: 4.3, alvo: 0 },
  { tipo: "volante", dura: 1, alvo: 0 },
  { tipo: "reta", dura: 3, alvo: 0 },
  { tipo: "cambio", dura: 7 / 3, alvo: 0 },
  { tipo: "rasante", dura: 4 / 3, alvo: 0 },
  { tipo: "cidade", dura: 16 / 3, alvo: 0 },
  { tipo: "porta", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "tandem", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "topo", dura: 4 / 3, alvo: 0, par: 2 },
  { tipo: "parachoque", dura: 8 / 3, alvo: 0 },
  { tipo: "travelling", dura: 14 / 3, alvo: 0, letreiro: true },
  { tipo: "roda", dura: 3, alvo: 2, letreiro: true },
  { tipo: "reta", dura: 13 / 3, alvo: 0 }, // a Viela do Neon, de lente longa
  { tipo: "escape", dura: 3, alvo: 0 }, // a freada da Curva do Trilho: ele reduz e o escape estoura
  { tipo: "perseguicao", dura: 4, alvo: 1, letreiro: true },
  { tipo: "tv", dura: 13 / 3, alvo: 3, letreiro: true },
  { tipo: "rasante", dura: 11 / 3, alvo: 0 },
  { tipo: "cambio", dura: 8 / 3, alvo: 0 }, // a redução para a Esquina da Estação, a mão na alavanca
  { tipo: "grua", dura: 8.5, alvo: 0 },
]
export const DURACAO = ROTEIRO.reduce((s, t) => s + t.dura, 0)
/** Na grua, a partir de que fração dela o nome do jogo aparece. */
export const TITULO_EM = 0.3

/** A tomada do instante `t` (s), o índice e quanto dela já passou (0..1). */
export function tomadaEm(t: number): { tomada: Tomada; k: number; u: number } {
  let ini = 0
  for (let k = 0; k < ROTEIRO.length; k++) {
    const tm = ROTEIRO[k]
    if (t < ini + tm.dura || k === ROTEIRO.length - 1) return { tomada: tm, k, u: Math.max(0, Math.min(1, (t - ini) / tm.dura)) }
    ini += tm.dura
  }
  return { tomada: ROTEIRO[0], k: 0, u: 0 }
}

/** Quanto o nome do jogo aparece (0..1) no instante `t`: sobe na grua e fica até o fim. */
export function brilhoDoTitulo(t: number): number {
  const { tomada, u } = tomadaEm(t)
  if (tomada.tipo !== "grua") return 0
  return Math.max(0, Math.min(1, (u - TITULO_EM) / 0.18))
}

/**
 * Onde a corrida começa: o pelotão lançado no fim da Avenida Expressa, uns 105 m antes da Esquina
 * da Ladeira (o suspense do drift; antes de 26/12 largava na Avenida do Telão, s 175), em fila
 * dupla a `entre` m, o TAIFU por último, no máximo do piloto (o fator 1 de ritmo.ts), colado neles.
 * Os da frente pedem `tempo` s de volta, cada casa à frente `frenteMaisLenta` / 3 s mais lenta:
 * quem vem atrás perde no tráfego (a disputa segura distância). Quem não vai de lado (o RAIJIN e o
 * ONI) pede `semDrift` s a mais: o tandem perde nas curvas de lado, e assim o pelotão fica a 20 a
 * 75 m quase o filme todo (medido; ~88 m logo depois da Ladeira).
 */
export const LARGADA = { s: 1840, entre: 6, lado: 2.4, tempo: 59, frenteMaisLenta: 1.5, heroi: -1, semDrift: 2 }
export const SEMENTE = 2212

/** O elenco na pista, já andando (headless: o mesmo que a abertura simula, para os testes). */
export function montarElenco(p: Pista, janelas: readonly JanelaDeDrift[] = JANELAS): Rival[] {
  const L = LARGADA
  const quais: RivalDef[] = ELENCO.map((e, k) => {
    // o herói larga atrás (casa 3) e os outros na frente, em fila dupla
    const casa = k === HEROI ? 3 : k - 1, carro = CARROS.find((c) => c.id === e.id)!
    // quem não vai de lado (o RAIJIN e o ONI) corre `semDrift` s mais devagar por volta: o tandem
    // perde nas curvas de lado e o pelotão segue junto
    const deLado = janelas.some((j) => j.quem.includes(k))
    const tempo = L.tempo + (k === HEROI ? L.heroi : L.frenteMaisLenta * (3 - casa) / 3) + (deLado ? 0 : L.semDrift)
    return {
      nome: e.nome, fator: fatorPara(p.def.id, e.id, tempo) ?? 0.97, pintura: visualDoElenco(k).pintura,
      adiante: L.s + (3 - casa) * L.entre, lado: (casa % 2 ? -1 : 1) * L.lado, idCarro: e.id, def: carro.def,
    }
  })
  // sem a antecipação de Shibuya da disputa (`semAntecipar`): o filme foi acertado sem ela
  const rs = novosRivais(semAntecipar(p), CARROS[0].def, quais, SEMENTE, false)
  DRIFTS.set(rs, novoDriftDoFilme(rs, janelas))
  return rs
}

/**
 * As curvas de drift do filme (abertura-drift.ts): o TAIFU e o KITSUNE (os dois de tração
 * traseira) em tandem, de lado na Esquina da Ladeira (o suspense do começo: só o pneu lixando) e
 * na Esquina da Estação (o drift pesado antes da grua).
 */
export const JANELAS: readonly JanelaDeDrift[] = [
  { curva: "Esquina da Ladeira", quem: [HEROI, 2], antes: 110, depois: 25, entra: 11 },
  { curva: "Cruzamento", quem: [HEROI, 2], antes: 120, depois: 30, entra: 16 },
]
const DRIFTS = new WeakMap<readonly Rival[], DriftDoFilme>()
/** O drift do filme destes rivais (o de `montarElenco`; outra lista ganha um na hora). */
export function driftDoElenco(rs: Rival[]): DriftDoFilme {
  let d = DRIFTS.get(rs)
  if (!d) { d = novoDriftDoFilme(rs, JANELAS); DRIFTS.set(rs, d) }
  return d
}

/** Um passo da corrida da abertura (1/HZ s): os quatro disputam e se tocam como os rivais do jogo; nas curvas de drift, os dois do tandem vão de lado. */
export function passoElenco(rs: Rival[], p: Pista, longe: number[], cs: Carro[]) {
  passoComDrift(driftDoElenco(rs), rs, p, 1 / HZ)
  colisoes(cs, longe, 1 / HZ)
}

/** O vértice do Cruzamento (onde as duas avenidas se encontrariam): o centro da praça. */
export function centroDoCruzamento(p: Pista): { x: number; y: number; rumo: number } {
  const c = p.curvas.find((q) => q.nome === "Cruzamento") ?? p.curvas[0]
  const h = p.rumo[c.ini], d = c.raio * Math.tan(Math.abs(p.rumo[(c.fim + 1) % p.n] - h) / 2)
  return { x: p.x[c.ini] + Math.cos(h) * d, y: p.y[c.ini] + Math.sin(h) * d, rumo: h }
}

/** O voo do helicóptero da primeira tomada: o giro em volta da praça (rad), o raio e a altura (m), do começo ao fim. */
export const VOO = { giro0: Math.PI * 0.85, giro: 0.55, raio: [78, 52], alto: [58, 28] } as const

/** Onde o helicóptero está na fração `u` da tomada (o cenário de Shibuya não põe prédio alto no caminho dele). */
export function pontoDoVoo(v: { x: number; y: number; rumo: number }, u: number): [number, number, number] {
  const a = v.rumo + VOO.giro0 + u * VOO.giro, r = VOO.raio[0] + (VOO.raio[1] - VOO.raio[0]) * u, h = VOO.alto[0] + (VOO.alto[1] - VOO.alto[0]) * u
  return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, h]
}

/** O que a câmera guarda entre um quadro e outro da mesma tomada (o ponto fixo, o rumo suave). */
export interface Memoria { k: number; fixo: [number, number, number] | null; rumo: number; lado: number; t: number }
export const novaMemoria = (): Memoria => ({ k: -1, fixo: null, rumo: NaN, lado: 1, t: 0 })

/**
 * O tremor das câmeras presas no carro (para-choque, pneu, porta): m de vibração pela velocidade,
 * até `max`, em senos de frequências que não batem (determinístico: o filme é sempre igual).
 */
export const TREMOR = { porMs: 0.0007, max: 0.035 }
function tremor(t: number, v: number, eixo: number): number {
  const a = Math.min(TREMOR.max, v * TREMOR.porMs)
  return a * (Math.sin(t * 53.1 + eixo * 1.7) * 0.6 + Math.sin(t * 31.7 + eixo * 4.1) * 0.4)
}

/** s do chicote (a câmera fixa que chega varrendo de lado até o carro, no começo da tomada). */
export const CHICOTE = 0.2
/** A mira da câmera varrendo de lado até `para` nos primeiros `CHICOTE` s (o "whip pan"). */
function chicote(para: Olhar["para"], de: Olhar["de"], tl: number, lado: number): Olhar["para"] {
  if (tl >= CHICOTE) return para
  const e = tl / CHICOTE, k = (1 - e * e * (3 - 2 * e)) * lado
  const dx = para[0] - de[0], dy = para[1] - de[1]
  return [para[0] - dy * k * 0.6, para[1] + dx * k * 0.6, para[2]]
}

/** A curva em que a amostra `i` está, ou a próxima (a menos de `ate` m). */
function curvaPerto(p: Pista, i: number, ate = 80) {
  let melhor = p.curvas[0], dmin = Infinity
  for (const cv of p.curvas) {
    const dentro = ((i - cv.ini + p.n) % p.n) <= ((cv.fim - cv.ini + p.n) % p.n)
    const d = dentro ? 0 : ((cv.ini - i + p.n) % p.n) * PASSO
    if (d < dmin) { dmin = d; melhor = cv }
  }
  return dmin <= ate ? melhor : null
}

const LEGAL = 0.6 // m para dentro do muro: a câmera nunca atravessa a barreira

/** A câmera baixa sempre do lado de dentro do muro: passou dele, volta para a beira (LEGAL m dentro). */
function dentro(p: Pista, i: number, de: Olhar["de"]): Olhar["de"] {
  const q = projetar(p, de[0], de[1], i), lim = p.muro - LEGAL
  if (Math.abs(q.lado) <= lim) return de
  const b = pontoLateral(p, q.i, Math.sign(q.lado) * lim)
  return [b.x, b.y, de[2]]
}

/**
 * A câmera inclinada (dono, 26/12: "jogo de câmera, ângulos... pique AcceleRacers"): rad por tipo
 * de tomada, o lado alternando de um corte para o outro, e um balanço lento nas câmeras presas no carro.
 */
export const ROL: Partial<Record<Tomada["tipo"], number>> = { pneu: 0.16, porta: 0.12, parachoque: 0.08, tandem: 0.1, rasante: 0.09, perseguicao: 0.06, topo: 0.2 }

export function rolDaTomada(tipo: Tomada["tipo"], k: number, u: number): number {
  const r = ROL[tipo] ?? 0
  return r === 0 ? 0 : (k % 2 ? -1 : 1) * r * (0.8 + 0.2 * Math.sin(u * 5 + k))
}

/**
 * A câmera da tomada `tm` no instante `u` (0..1 dela), olhando para os carros `cs` (com os índices
 * de pista `is`). `dt` suaviza o rumo das câmeras que andam com o carro (0 num corte).
 */
export function olharDaTomada(tm: Tomada, k: number, u: number, p: Pista, cs: readonly Carro[], is: readonly number[], m: Memoria, dt: number): Olhar {
  const c = cs[tm.alvo], i = is[tm.alvo], n = p.n, z = p.z[i] ?? 0
  const corte = m.k !== k
  if (corte) { m.k = k; m.fixo = null; m.rumo = NaN }
  m.t += dt
  const tl = u * tm.dura, v = Math.hypot(c.vx, c.vy), lx0 = -Math.sin(c.psi), ly0 = Math.cos(c.psi)
  // o outro do tandem (sem par, o próprio alvo)
  const o = cs[tm.par ?? tm.alvo]
  // o rumo da pista no carro, suave (o carro escorrega; a câmera não balança com ele)
  const rp = p.rumo[(i + Math.round(4 / PASSO)) % n]
  if (!Number.isFinite(m.rumo)) m.rumo = rp
  else m.rumo += Math.atan2(Math.sin(rp - m.rumo), Math.cos(rp - m.rumo)) * (1 - Math.exp(-dt / 0.35))
  const fx = Math.cos(c.psi), fy = Math.sin(c.psi), rx = Math.cos(m.rumo), ry = Math.sin(m.rumo)
  // o lado do carro com mais pista livre (> 0 à esquerda), para a câmera de lado não ir no muro
  const ladoCarro = (x: number, y: number) => -(x - p.x[i]) * Math.sin(p.rumo[i]) + (y - p.y[i]) * Math.cos(p.rumo[i])
  const lc = ladoCarro(c.x, c.y)
  // o lado da janela (1 a esquerda do carro): o pedido, se a câmera a 1,3 m dele ainda fica longe do muro; senão o outro
  const janelaComEspaco = (quer: number) => {
    const ld = (-Math.sin(c.psi) * -Math.sin(p.rumo[i]) + Math.cos(c.psi) * Math.cos(p.rumo[i])) >= 0 ? 1 : -1 // esquerda do carro = esquerda da pista?
    return Math.abs(lc + quer * ld * 1.5) < p.meia - LEGAL - 0.3 ? quer : -quer
  }
  switch (tm.tipo) {
    case "pneu": {
      // o suspense: só o pneu de trás, de perto e rente ao chão, do lado de fora da curva que vem
      // (a traseira sai para lá); o carro quase não aparece, o asfalto passa e o pneu lixa de lado
      if (corte) { const cv = curvaPerto(p, i, 400); m.lado = cv ? -cv.lado : lc >= 0 ? -1 : 1 }
      const s = m.lado, wx = c.x - fx * c.def.b + lx0 * s * 0.85, wy = c.y - fy * c.def.b + ly0 * s * 0.85
      const tz = tremor(m.t, v, 0)
      const de: Olhar["de"] = [wx + lx0 * s * 1.05 - fx * (0.75 - 0.25 * u), wy + ly0 * s * 1.05 - fy * (0.75 - 0.25 * u), z + 0.26 + tz]
      return { de: dentro(p, i, de), para: [wx + fx * 0.25, wy + fy * 0.25, z + 0.3], fov: 34 }
    }
    case "volante": {
      // pela janela do piloto (ele senta à esquerda): as mãos puxando o volante no contraesterço
      // colado no muro desse lado, a janela do outro (senão a câmera, puxada para dentro, cai dentro do carro)
      const sj = janelaComEspaco(1)
      const de: Olhar["de"] = [c.x + fx * 0.6 + lx0 * 1.35 * sj, c.y + fy * 0.6 + ly0 * 1.35 * sj, z + 1.12 + tremor(m.t, v, 1) * 0.5]
      return { de: dentro(p, i, de), para: [c.x + fx * 0.05 + lx0 * 0.3, c.y + fy * 0.05 + ly0 * 0.3, z + 0.92], fov: 44 }
    }
    case "cambio": {
      // pela janela do outro lado, na altura do console: a mão do piloto na alavanca, na troca
      const sj = janelaComEspaco(-1)
      const de: Olhar["de"] = [c.x + fx * 0.35 + lx0 * 1.3 * sj, c.y + fy * 0.35 + ly0 * 1.3 * sj, z + 1.02 + tremor(m.t, v, 2) * 0.5]
      return { de: dentro(p, i, de), para: [c.x + fx * 0.05 + lx0 * 0.1, c.y + fy * 0.05 + ly0 * 0.1, z + 0.72], fov: 40 }
    }
    case "reta": {
      // a reta bruta: a câmera rente ao chão lá na frente, na beira, lente longa; o carro vem
      // crescendo no quadro com o pé no fundo (e a câmera chega varrendo de lado)
      if (!m.fixo) {
        const j = (i + Math.round(140 / PASSO)) % n, lado = (lc >= 0 ? -1 : 1) * (p.meia - 1)
        const q = pontoLateral(p, j, lado)
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.45]; m.lado = lc >= 0 ? 1 : -1
      }
      const de = m.fixo, d = Math.hypot(c.x - de[0], c.y - de[1])
      return { de, para: chicote([c.x, c.y, z + 0.6], de, tl, m.lado), fov: Math.max(12, Math.min(40, lente(d, 5))) }
    }
    case "tandem": {
      // os dois de lado vistos de fora da curva, baixo e aberto: a câmera na beira de fora, no
      // meio da curva, mirando entre os dois
      if (!m.fixo) {
        const cv = curvaPerto(p, i, 120), j = cv ? (cv.ini + Math.round(((cv.fim - cv.ini + n) % n) * 0.7)) % n : (i + Math.round(25 / PASSO)) % n
        const q = pontoLateral(p, j, -(cv?.lado ?? 1) * (p.muro - LEGAL - 0.3))
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.75]; m.lado = cv?.lado ?? 1
      }
      const de = m.fixo, mx = (c.x + o.x) / 2, my = (c.y + o.y) / 2, d = Math.hypot(mx - de[0], my - de[1])
      const vao = Math.hypot(c.x - o.x, c.y - o.y)
      return { de, para: chicote([mx, my, z + 0.6], de, tl, m.lado), fov: Math.max(34, Math.min(80, lente(d, vao + 9))) }
    }
    case "porta": {
      // presa no para-choque do herói, do lado do outro: a porta dele de lado, logo à frente
      const s = ((o.x - c.x) * lx0 + (o.y - c.y) * ly0) >= 0 ? 1 : -1, tz = tremor(m.t, v, 3)
      const de: Olhar["de"] = [c.x + fx * 2.2 + lx0 * s * 0.55, c.y + fy * 2.2 + ly0 * s * 0.55, z + 0.5 + tz]
      return { de: dentro(p, i, de), para: [o.x, o.y, z + 0.65], fov: 60 }
    }
    case "topo": {
      // de cima, entre os dois, descendo devagar: as duas traseiras abertas e a linha de borracha
      const mx = (c.x + o.x) / 2, my = (c.y + o.y) / 2
      return { de: [mx - rx * 7, my - ry * 7, z + 26 - 6 * u], para: [mx + rx * 2, my + ry * 2, z], fov: 52 }
    }
    case "cidade": {
      // do alto, girando devagar em volta da praça, descendo enquanto o pelotão chega
      const v = centroDoCruzamento(p)
      const para: Olhar["para"] = [v.x - Math.cos(v.rumo) * 18 * u, v.y - Math.sin(v.rumo) * 18 * u, 0]
      return { de: pontoDoVoo(v, u), para, fov: 52 - 8 * u }
    }
    case "rasante": {
      // no chão, na beira, 50 m adiante de onde o herói estava: o pelotão vem e passa raspando
      if (!m.fixo) {
        const j = (i + Math.round(52 / PASSO)) % n, lado = (lc >= 0 ? -1 : 1) * (p.meia - 0.7)
        const q = pontoLateral(p, j, lado)
        m.fixo = [q.x, q.y, (p.z[j] ?? 0) + 0.3]
      }
      const de = m.fixo, d = Math.hypot(c.x - de[0], c.y - de[1])
      return { de, para: [c.x, c.y, z + 0.55], fov: Math.max(28, lente(d, 6.5)) }
    }
    case "parachoque":
      // presa no para-choque da frente, rente ao chão, olhando adiante (o pelotão na frente), e
      // tremendo com a velocidade como uma câmera aparafusada no carro
      return { de: dentro(p, i, [c.x + fx * 2.25 - fy * 0.5, c.y + fy * 2.25 + fx * 0.5, z + 0.4 + tremor(m.t, v, 4)]), para: [c.x + fx * 30, c.y + fy * 30, z + 0.9], fov: 74 }
    case "travelling": {
      // de lado, andando junto e ficando um pouco para trás: o carro inteiro de perfil
      // a câmera parte do próprio carro (ao longo do rumo suave e de través dele), não da amostra
      // da pista: presa nas amostras ela andava aos saltos de 1 m e o carro tremia na tela (dono, 26/12)
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const lat = Math.max(-(p.muro - LEGAL), Math.min(p.muro - LEGAL, lc + m.lado * 5.2)) - lc, a = 2.5 - 4.5 * u
      return { de: [c.x + rx * a - ry * lat, c.y + ry * a + rx * lat, z + 0.95], para: [c.x + rx * 0.4, c.y + ry * 0.4, z + 0.6], fov: 42 }
    }
    case "roda": {
      // a roda da frente de perto: o aro grande, a pinça colorida, o pneu de perfil baixo
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const s = m.lado, lx = -fy * s, ly = fx * s // o lado da roda (s > 0, a esquerda)
      const wx = c.x + fx * 1.3 + lx * 0.85, wy = c.y + fy * 1.3 + ly * 0.85
      return { de: dentro(p, i, [wx + lx * 1.9 + fx * (0.9 - 0.5 * u), wy + ly * 1.9 + fy * (0.9 - 0.5 * u), z + 0.42]), para: [wx - fx * 0.3, wy - fy * 0.3, z + 0.34], fov: 38 }
    }
    case "perseguicao":
      // atrás e baixo, colado: o difusor, a asa e o pelotão adiante
      return { de: dentro(p, i, [c.x - rx * 6.4, c.y - ry * 6.4, z + 1.25]), para: [c.x + rx * 9, c.y + ry * 9, z + 0.7], fov: 56 }
    case "escape": {
      // rente ao escape, de lado: a ponteira cospe a chama quando ele reduz para a curva
      if (corte) m.lado = lc >= 0 ? -1 : 1
      const s = m.lado
      return { de: dentro(p, i, [c.x - fx * 3.6 - fy * s * 1.5, c.y - fy * 3.6 + fx * s * 1.5, z + 0.42]), para: [c.x - fx * 1.7, c.y - fy * 1.7, z + 0.38], fov: 48 }
    }
    case "tv":
      return cameraDeTv(p, { x: c.x, y: c.y, z, psi: c.psi, i })
    case "grua": {
      // começa no chão à frente do pelotão e sobe de costas para ele, até a cidade e os telões
      if (!m.fixo) { const j = (i + Math.round(38 / PASSO)) % n; m.fixo = [p.x[j], p.y[j], p.z[j] ?? 0] }
      const b = m.fixo, e = u * u * (3 - 2 * u) // suave no começo e no fim
      const de: Olhar["de"] = [b[0] - rx * 14 * e, b[1] - ry * 14 * e, b[2] + 1.1 + 62 * e]
      const lx = c.x + (b[0] + rx * 160 - c.x) * e, ly = c.y + (b[1] + ry * 160 - c.y) * e
      return { de, para: [lx, ly, z + 0.6 + 26 * e], fov: 50 + 10 * e }
    }
  }
}

/** A distância entre o primeiro e o último do pelotão (m de pista). */
export function espalhamento(p: Pista, rs: readonly Rival[]): number {
  const L = p.comprimento, ss = rs.map((r) => r.proj.s), ref = ss[0]
  const d = ss.map((s) => { let x = s - ref; if (x > L / 2) x -= L; if (x < -L / 2) x += L; return x })
  return Math.max(...d) - Math.min(...d)
}

/** O quadro que a tela mostra por cima do filme. */
export interface QuadroAbertura { t: number; tomada: Tomada; k: number; u: number; titulo: number; fim: boolean; kmh: number }

type Cena = import("./render3d").Cena3D
type Som = import("./som").SomMotor
type Ouvido = import("./som-de-fora").OuvidoDaCamera

/**
 * A abertura rodando numa tela: a cena do jogo (render3d.ts), a corrida dos quatro a 240 Hz e o
 * som do motor ouvido da câmera (som-de-fora.ts). Crie com `Abertura.abrir` (carrega o 3D).
 */
export class Abertura {
  readonly pista: Pista
  readonly rivais: Rival[]
  private readonly carros: Carro[]
  private readonly is: number[]
  /** Os outros três (sem o herói) e onde estão na pista: as listas do desenho, cheias a cada quadro sem nascer de novo. */
  private readonly outros: Carro[]
  private readonly isOutros: number[]
  private readonly longe: number[] = []
  private readonly memoria = novaMemoria()
  private t = 0
  private sobra = 0
  /** x, y e psi de cada carro antes do último passo e no passo de agora (o desenho interpola entre os dois). */
  private readonly antes = new Float64Array(3 * ELENCO.length)
  private readonly agora = new Float64Array(3 * ELENCO.length)
  private temAntes = false
  private som: Som | null = null
  private criarSom: (() => Som) | null = null
  private ouvido: Ouvido
  private readonly cena: Cena

  private constructor(cena: Cena, pista: Pista, ouvido: Ouvido) {
    this.cena = cena
    this.pista = pista
    this.rivais = montarElenco(pista)
    this.carros = this.rivais.map((r) => r.carro)
    this.is = this.rivais.map((r) => r.proj.i)
    this.outros = this.carros.filter((_, k) => k !== HEROI)
    this.isOutros = this.outros.map(() => 0)
    this.ouvido = ouvido
  }

  static async abrir(canvas: HTMLCanvasElement, leve: boolean): Promise<Abertura> {
    const [{ Cena3D }, { SomMotor }, { OuvidoDaCamera }, { climaDe }] = await Promise.all([import("./render3d"), import("./som"), import("./som-de-fora"), import("./clima")])
    const pista = montarPista(PISTA_SHIBUYA), heroi = CARROS.find((c) => c.id === ELENCO[HEROI].id)!
    // na chuva (estudo 22, dono: "faróis que iluminam e passam pela chuva [...] pode deixar a animação de entrada bem zika"): só o desenho, a física do filme segue seca
    const cena = new Cena3D(canvas, pista, heroi.def, visualDoElenco(HEROI), climaDe("verao", "chuva"), leve)
    cena.entrarNoReplay() // sem traçado, retrovisor, guincho nem pódio: só o filme
    cena.montarRivais(ELENCO.flatMap((e, k) => (k === HEROI ? [] : [{ nome: e.nome, pintura: visualDoElenco(k).pintura, def: CARROS.find((c) => c.id === e.id)!.def, visual: visualDoElenco(k) }])))
    const a = Abertura.naCena(cena, pista, new OuvidoDaCamera())
    a.criarSom = () => new SomMotor(motorDoElenco(HEROI))
    return a
  }

  /** A abertura numa cena já montada (a de `abrir`, ou uma de mentira nos testes), ainda sem som. */
  static naCena(cena: Cena, pista: Pista, ouvido: Ouvido): Abertura { return new Abertura(cena, pista, ouvido) }

  /** O som nasce num gesto (o navegador só toca depois de um); `volumes` como os do jogo. */
  ligarSom(volumes?: { geral: number; motor: number; efeitos: number }, mudo = false) {
    if (this.som || !this.criarSom) return
    try { this.som = this.criarSom() } catch { return /* sem Web Audio: segue mudo */ }
    if (volumes) this.som.volumes(volumes)
    if (mudo) this.som.alternar()
    this.som.motoresDaCorrida(ELENCO.map((_, k) => motorDoElenco(k)))
  }

  tamanho(w: number, h: number) { this.cena.tamanho(w, h) }

  /** Avança `dt` s (no máximo 1/15 por quadro: no aparelho lento o filme anda devagar, não pula) e desenha. */
  quadro(dt: number): QuadroAbertura {
    const h = Math.min(1 / 15, Math.max(0, dt))
    this.sobra += h
    const cs = this.carros, an = this.antes
    while (this.sobra >= 1 / HZ) {
      this.sobra -= 1 / HZ
      for (let k = 0; k < cs.length; k++) { an[3 * k] = cs[k].x; an[3 * k + 1] = cs[k].y; an[3 * k + 2] = cs[k].psi }
      passoElenco(this.rivais, this.pista, this.longe, cs)
    }
    // o desenho fica entre o passo de antes e o de agora (a física a 240 Hz, a tela a 60 ou 144):
    // sem isso o carro andava 1 ou 2 passos por quadro, alternando, e tremia na câmera parada
    const f = this.sobra * HZ
    for (let k = 0; k < cs.length; k++) {
      const c = cs[k], ag = this.agora
      ag[3 * k] = c.x; ag[3 * k + 1] = c.y; ag[3 * k + 2] = c.psi
      if (!this.temAntes) continue
      const dp = Math.atan2(Math.sin(c.psi - an[3 * k + 2]), Math.cos(c.psi - an[3 * k + 2]))
      c.x = an[3 * k] + (c.x - an[3 * k]) * f; c.y = an[3 * k + 1] + (c.y - an[3 * k + 1]) * f; c.psi = c.psi - dp * (1 - f)
    }
    this.temAntes = true
    this.t += h
    for (let k = 0, o = 0; k < this.rivais.length; k++) {
      this.is[k] = this.rivais[k].proj.i
      if (k !== HEROI) this.isOutros[o++] = this.is[k]
    }
    const { tomada, k, u } = tomadaEm(this.t)
    const c = this.cena
    c.olharDe = olharDaTomada(tomada, k, u, this.pista, cs, this.is, this.memoria, h)
    c.olharDe.rol = rolDaTomada(tomada.tipo, k, u)
    const heroi = this.rivais[HEROI]
    c.sentir(0, 0, 0)
    c.desenharRivais(this.outros, h, this.isOutros)
    c.desenhar(heroi.carro, heroi.carro.ax < -3, null, h, heroi.proj.i)
    // a física segue de onde estava, não do ponto desenhado
    for (let k = 0, ag = this.agora; k < cs.length; k++) { cs[k].x = ag[3 * k]; cs[k].y = ag[3 * k + 1]; cs[k].psi = ag[3 * k + 2] }
    this.ouvir(h)
    return { t: this.t, tomada, k, u, titulo: brilhoDoTitulo(this.t), fim: this.t >= DURACAO, kmh: Math.round(velocidade(cs[tomada.alvo]) * 3.6) }
  }

  /**
   * O herói é o motor da cena; o mais perto da câmera entre os outros, o "rival" do som. No drift
   * (dono, 26/12: "os sons sejam mais agressivos"), tudo sai da física e do pé do piloto de drift:
   * o gás de verdade dele (o chute com a embreagem leva o giro ao corte, e tirar o pé de giro alto
   * solta os pipocos), o pneu cantando pela deriva (som-pneu.ts lê o carro), a batida no muro ou no
   * outro (`impacto`); e o "rival" do som passa a ser o parceiro do tandem, o V6 berrando ao lado.
   */
  private ouvir(dt: number) {
    const s = this.som
    if (!s) return
    const o = this.ouvido, r0 = this.rivais[HEROI], heroi = r0.carro
    o.daCamera(this.cena.camera, dt)
    s.ouvir(o.de(heroi))
    const impacto = r0.impacto; r0.impacto = 0
    s.atualizar(heroi, { gas: r0.gas ?? 1, zebra: 0, grama: 0, impacto, ar: velocidade(heroi) })
    let melhor = -1, d2 = Infinity
    const drift = driftDoElenco(this.rivais)
    for (let k = 0; k < this.rivais.length; k++) {
      if (k === HEROI) continue
      const r = this.rivais[k], d = (r.carro.x - o.x) ** 2 + (r.carro.y - o.y) ** 2
      // de lado junto com o herói, o parceiro do tandem fica sendo o rival que se ouve
      const peso = deLado(drift, HEROI) && deLado(drift, k) ? d / 16 : d
      if (peso < d2) { d2 = peso; melhor = k }
    }
    if (melhor < 0) { s.rival(null); return }
    const r = this.rivais[melhor], e = o.de(r.carro), cb = r.carro.cambio
    s.rival({ rpm: cb.rpm, dist: e.dist, aproxima: e.aproxima, lado: e.lado, gas: r.gas ?? 1, marcha: cb.marcha, trocando: cb.trocando > 0, cortou: cb.cortou, motor: motorDoElenco(melhor) })
  }

  /** Para o som (a tela some com fade); `fechar` solta tudo. */
  calar() { this.som?.pausar(true) }

  fechar() {
    this.som?.fechar(); this.som = null
    this.cena.encerrar()
  }
}
