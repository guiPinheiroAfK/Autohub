// AutoDash V4 — o caminhão do guincho (dono, 24/12: "quero que o guincho seja um carro de verdade
// ... e quero que ele ande normal, faça tudo normal, enfim, o guincho tem que seguir a vida real").
//
// Antes (lote 3, 09/12) ele aparecia por fora do muro, um braço de guindaste passava o carro por
// cima do muro e ele sumia. Agora é um caminhão plataforma (o "rollback" dos guinchos de verdade)
// que anda com a física dos carros (`novoCarro` com a ficha de um caminhão médio, `passoCarro`):
//
// 1. sai do plantão pela faixa de serviço por fora do muro (posto-guincho3d.ts), com o giroflex;
// 2. entra pelo portão de serviço antes do carro, passa ao lado dele e para logo à frente;
// 3. engata a ré (com o bipe) e encosta, a plataforma desliza para trás e inclina até o chão;
// 4. o operador desce, o cabo do guincho elétrico puxa o carro, que rola rampa acima e se alinha;
// 5. a plataforma volta, o operador passa as cintas nas rodas e volta para a cabine;
// 6. o caminhão segue até o portão seguinte e sai para a faixa; na TV, a imagem corta para o
//    posto: ele entra no galpão e o portão de enrolar desce.
//
// Quem decide que o carro quebrou e quando sai da prova é o jogo (jogo-corrida.ts, ROTEIRO);
// este arquivo é o roteiro, a física do caminhão e o desenho dele. Tudo pelo tempo desde que o
// carro quebrou, então o mesmo roteiro serve ao jogador e aos rivais.
import { AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, Quaternion, SphereGeometry, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ASFALTO, type Carro, type CarroDef, type Comando, HZ, novoCarro, passoCarro } from "./carro"
import { CARROS } from "./carros"
import { MOTOR_TESTE } from "./motor"
import { pintarVertices } from "./feicao"
import { pecasDoPiloto } from "./piloto3d"
import { type Pista, type Projecao, pontoLateral, projetar } from "./pista"
import { type Posto, type Rede, SOCORRO, bloco, cilindro, juntar, noPosto } from "./posto-guincho3d"
import { haloDeFarol } from "./farois3d"

/**
 * O relógio do resgate (s desde que o carro quebrou). `chega`: o caminhão parou ao lado do carro
 * (o jogo dá o abandono na corrida: jogo.ts GUINCHO, os 15 s do dono, 09/12); `levou`: o carro está
 * preso na plataforma e o caminhão sai (o rival guinchado sai da prova); `noPosto`: o portão do
 * galpão fechou (na classificação e no treino o carro volta consertado).
 */
export const ROTEIRO = { chega: 15, levou: 38, noPosto: 60 }

/** O carro que quebrou: onde parou (o roteiro do caminhão parte dele). */
export interface Quebra { x: number; y: number; psi: number; i: number; s: number; lado: number }

// ── a física do caminhão ─────────────────────────────────────────────────────

export const CAMINHAO = {
  /** m/s na faixa, dentro do muro (bandeira amarela), passando pelo carro e no portão. */
  faixa: 14, dentro: 12, perto: 5.5, portao: 6.5, re: 1.6, posto: 8, curvaPosto: 4.2, galpao: 2.8,
  /** m/s² que o roteiro conta para acelerar e frear (o caminhão faz isso com folga). */
  acelera: 0.9, freia: 1.2,
  /** Só desenho: rad de rolagem e de arfagem por g (caminhão alto e mole) e a mola até lá. */
  rolagemPorG: 9 * Math.PI / 180, arfagemPorG: 6 * Math.PI / 180, mola: 6, amortece: 0.35,
  /** m do centro (de massa) ao eixo da frente e ao de trás, e o raio da roda. */
  a: 2.3, b: 2.2, raioRoda: 0.5,
  /** Meio comprimento (m) para a frente e para trás do centro, e a meia largura. */
  frente: 4.15, tras: 4.35, meiaLargura: 1.25,
}
export const RAIO_RODA_GUINCHO = CAMINHAO.raioRoda

const BASE = CARROS.find((c) => c.id === "raijin")?.acertos[0].def ?? CARROS[0].acertos[0].def
/**
 * A ficha do caminhão: 7,6 t, diesel de ~160 kW (820 N·m) com seis marchas curtas, tração atrás, pneu de
 * caminhão (pouca aderência para o peso) e esterço grande (vira em ~8 m de raio). A física é a dos
 * carros: ele acelera devagar (0 a 40 km/h em ~10 s), freia longe e inclina nas curvas.
 */
export const DEF_CAMINHAO: CarroDef = {
  ...BASE, id: "guincho", nome: "GUINCHO", massa: 7600, inercia: 48000, a: CAMINHAO.a, b: CAMINHAO.b, altura: 1.15,
  mu: 0.85, equilibrio: 1.25, cda: 5.5, cla: 0, aeroFrente: 0.5, freio: 0.55, freioFrente: 0.6, esterco: 0.6,
  tracaoFrente: 0, diferencial: "autoblocante", largura: 2.5, comprimento: CAMINHAO.frente + CAMINHAO.tras, hibrido: undefined, sabao: undefined,
  motor: {
    ...MOTOR_TESTE, curva: [[700, 430], [1000, 680], [1400, 820], [1900, 780], [2300, 640], [2600, 540]], reforco: 1, rpmLenta: 700, rpmCorte: 2600, rpmSobe: 2150, rpmReduz: 1100,
    marchas: [14, 24, 36, 50, 66, 85], longa: undefined, raioRoda: CAMINHAO.raioRoda, rendimento: 0.85, troca: 0.45, freioMotor: 260, turbo: { atraso: 0.9, minimo: 0.6, entra: 1000 },
  },
}

// ── a plataforma (o "rollback") ──────────────────────────────────────────────

/**
 * A plataforma no quadro do caminhão (x para a frente, h para cima, m). Ela gira no `pivo`, atrás
 * do chassi, e desliza para trás pelo próprio eixo: com `desliza` m e `inclina` rad a cauda encosta
 * no chão. Do pivô, o piso vai de `cauda` a `frente`, com o tampo a `piso` m; o carro viaja com o
 * centro em `carga` e o guincho elétrico fica em `guincho`.
 */
export const PLATAFORMA = { pivoX: -4.0, pivoH: 0.8, cauda: -0.6, frente: 5.4, piso: 0.35, desliza: 3.53, inclina: 16 * Math.PI / 180, carga: 2.4, guincho: 5.0, altoGuincho: 0.62 }

/** A pose da plataforma: quanto deslizou (m) e inclinou (rad), de 0 (em cima) a 1 (no chão). */
export function plataformaEm(u: number): { d: number; th: number } {
  const v = suave(u)
  return { d: PLATAFORMA.desliza * v, th: PLATAFORMA.inclina * v }
}

/** Um ponto do quadro da plataforma (bx ao longo do piso a partir do pivô, bh para cima) no do caminhão. */
export function daPlataforma(d: number, th: number, bx: number, bh: number): { x: number; h: number } {
  const P = PLATAFORMA, x = bx - d, c = Math.cos(th), s = Math.sin(th)
  return { x: P.pivoX + x * c - bh * s, h: P.pivoH + x * s + bh * c }
}

/** Altura (m) do chão de rolar no x do caminhão: o chão (0) até a cauda e o tampo dali em diante. */
export function chaoDaRampa(d: number, th: number, x: number): number {
  const P = PLATAFORMA, a = daPlataforma(d, th, P.cauda, P.piso), b = daPlataforma(d, th, P.frente, P.piso)
  if (x <= a.x) return Math.max(0, a.h - (a.x - x) * 1e3) // antes da cauda é chão
  const u = Math.min(1, (x - a.x) / (b.x - a.x))
  return Math.max(0, a.h + (b.h - a.h) * u)
}

// ── as rotas (sequências de pontos com a velocidade de cada um) ──────────────

export interface Rota { x: Float64Array; y: Float64Array; v: Float64Array; d: Float64Array; n: number; re: boolean }

function rotaDe(pts: { x: number; y: number; v: number }[], re = false, v0 = 0): Rota {
  const n = pts.length, x = new Float64Array(n), y = new Float64Array(n), v = new Float64Array(n), d = new Float64Array(n)
  for (let k = 0; k < n; k++) { x[k] = pts[k].x; y[k] = pts[k].y; v[k] = pts[k].v; if (k) d[k] = d[k - 1] + Math.hypot(x[k] - x[k - 1], y[k] - y[k - 1]) }
  // o que o caminhão consegue: frear antes (de trás para a frente) e acelerar depois
  const C = CAMINHAO
  for (let k = n - 2; k >= 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[k + 1] ** 2 + 2 * C.freia * (d[k + 1] - d[k])))
  v[0] = Math.min(v[0], Math.max(v0, 0.6))
  for (let k = 1; k < n; k++) v[k] = Math.min(v[k], Math.sqrt(v[k - 1] ** 2 + 2 * C.acelera * (d[k] - d[k - 1])))
  return { x, y, v, d, n, re }
}

/** s levados para andar a rota toda (pelo perfil de velocidade, parando no fim). */
export function tempoDaRota(r: Rota): number {
  let t = 0
  for (let k = 1; k < r.n; k++) t += (r.d[k] - r.d[k - 1]) / Math.max(0.3, (r.v[k] + r.v[k - 1]) / 2)
  return t
}

const idx = (p: Pista, i: number) => ((i % p.n) + p.n) % p.n
const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
const giroCurto = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** u em [0, 1] com suave(u) = alvo (bisseção). */
function inversaSuave(alvo: number): number {
  let a = 0, b = 1
  for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (suave(m) < alvo) a = m; else b = m }
  return (a + b) / 2
}

/** m de folga entre o caminhão e o carro quando ele passa ao lado (nas curvas os 8,7 m dele abrem). */
const FOLGA_AO_PASSAR = 1.9

/** s que ele pode chegar depois de `chega` para vir pela faixa e pelo portão (e não já por dentro). */
export const ATRASO_DO_PORTAO = 9

/** m de transição da faixa para dentro do muro (e de volta): o caminhão cruza o portão em diagonal suave. */
const TRANSICAO = 36

// ── o plano do resgate ───────────────────────────────────────────────────────

export interface Plano {
  q: Quebra
  /** Lado do muro (e dos portões) por onde o caminhão trabalha. */
  lado: 1 | -1
  /** Afastamento (m, com sinal) da faixa onde o caminhão passa pelo carro, e da que fica alinhada com ele. */
  passa: number; alinha: number
  /** Portão por onde entra e por onde sai (índices em `rede.portoes`; -1: já vinha por dentro / sai pela pista). */
  entra: number; sai: number
  chegada: Rota; re: Rota; saida: Rota; posto: Rota | null
  /** Onde a câmera de TV fica (física x, y e a altura do chão) e um ponto bom para olhar. */
  camera: { x: number; y: number; z: number }
  /** Carro de frente para o caminhão (puxado pelo bico) ou de costas (pela traseira). */
  peloBico: boolean
  /** O carro em s: metade do comprimento ao longo da pista e da largura de lado. */
  meioAoLongo: number; meioDeLado: number
}

/** Posição da amostra `o` m à frente do carro (negativo: atrás). */
const amostraEm = (p: Pista, q: Quebra, o: number) => idx(p, Math.round((q.s + o) / (p.comprimento / p.n)))

/** Distância (m) ao longo da volta de `a` até `b`, para a frente. */
const adiante = (p: Pista, a: number, b: number) => (((b - a) % p.comprimento) + p.comprimento) % p.comprimento

/**
 * O plano do resgate: por qual lado e portões, as quatro rotas (chegar, dar ré, sair e entrar no
 * posto) e a câmera. `def` é o carro quebrado (o tamanho dele); `jaPassou`, os s desde a quebra.
 */
export function planejar(p: Pista, rede: Rede, q: Quebra, def: CarroDef, jaPassou = 0): Plano {
  const C = CAMINHAO, passo = p.comprimento / p.n
  const dpsi = giroCurto(q.psi - p.rumo[q.i]), Lc = def.comprimento / 2, Wc = def.largura / 2
  const meioAoLongo = Math.abs(Math.cos(dpsi)) * Lc + Math.abs(Math.sin(dpsi)) * Wc
  const meioDeLado = Math.abs(Math.sin(dpsi)) * Lc + Math.abs(Math.cos(dpsi)) * Wc
  // o lado: o do muro mais perto do carro; na zona do box, o do outro lado (ali o muro é das garagens)
  let lado = (Math.sign(q.lado) || -1) as 1 | -1
  if (p.pit && lado === p.pit.lado && q.s > p.pit.entra - 40 && q.s < p.pit.sai + 40) lado = -lado as 1 | -1
  if (!rede.portoes.some((g) => g.lado === lado)) lado = -lado as 1 | -1
  const limite = p.muro - C.meiaLargura - 0.5
  const alinha = Math.max(-limite, Math.min(limite, q.lado))
  // a faixa de passar: entre o carro e o muro do lado, se couber; senão do lado de dentro
  const longe = lado * q.lado // quanto o carro está para o lado do muro
  const fora = longe + meioDeLado + FOLGA_AO_PASSAR + C.meiaLargura, dentro = longe - meioDeLado - FOLGA_AO_PASSAR - C.meiaLargura
  const passa = lado * (fora <= limite ? fora : Math.max(-limite, dentro))
  // portões: o de entrar, antes do carro (pelo menos 30 m); o de sair, depois da vaga
  const oVaga = meioAoLongo + 0.5 - caudaNoChaoX(), oPara = oVaga + 9
  let entra = -1, du = Infinity, sai = -1, dd = Infinity
  rede.portoes.forEach((g, k) => {
    if (g.lado !== lado) return
    const u = adiante(p, g.s, q.s), d = adiante(p, q.s + oVaga, g.s)
    if (u >= 30 && u < du) { du = u; entra = k }
    if (d >= 22 && d < dd) { dd = d; sai = k }
  })
  if (du > 175) entra = -1
  if (dd > 320) sai = -1
  const f = (i: number) => rede.faixa[lado][idx(p, i)]
  const pt = (o: number, n: number, v: number) => { const i = amostraEm(p, q, o), r = pontoLateral(p, i, n); return { x: r.x, y: r.y, v } }
  // ── chegar: a faixa, o portão (em diagonal, cruzando o muro no meio dele), dentro, ao lado do carro e à frente
  const oPassaFim = meioAoLongo + 5.1, oAlinha = oPara - 2.5, perto = (o: number) => o > -meioAoLongo - 10 && o < oPara + 2
  const dentroEm = (o: number) => (o < oPassaFim ? passa : passa + (alinha - passa) * suave((o - oPassaFim) / (oAlinha - oPassaFim)))
  const chegada: { x: number; y: number; v: number }[] = []
  let kPortao = -1
  if (entra >= 0) {
    const oG = -du, iG = amostraEm(p, q, oG), fG = f(iG), alvo = lado * passa
    const uc = inversaSuave((fG - p.muro) / Math.max(0.5, fG - alvo)), oT0 = oG - uc * TRANSICAO, oT1 = oT0 + TRANSICAO
    // a faixa antes do portão: tanto quanto o relógio pede (chegar aos `chega` s), até 350 m
    const parte = (oIni: number) => {
      const pts: { x: number; y: number; v: number }[] = []
      for (let o = oIni; o <= oPara + 1e-6; o += passo) {
        const i = amostraEm(p, q, o)
        let n: number, v: number
        if (o < oT0) { const fi = f(i); n = lado * (Number.isNaN(fi) ? fG : fi); v = o > oT0 - 18 ? C.portao + (C.faixa - C.portao) * (oT0 - o) / 18 : C.faixa }
        else if (o < oT1) { const fi = f(i), u = suave((o - oT0) / TRANSICAO); n = lado * ((Number.isNaN(fi) ? fG : fi) + (alvo - (Number.isNaN(fi) ? fG : fi)) * u); v = C.portao }
        else { n = dentroEm(o); v = perto(o) ? C.perto : C.dentro }
        const r = pontoLateral(p, i, n)
        pts.push({ x: r.x, y: r.y, v })
      }
      return pts
    }
    // a faixa antes do portão, até onde ela vai (no máximo 350 m); o relógio corta o começo
    let oIni = oT0 - 10
    for (let o = oT0 - 10; o > oT0 - 350 && !Number.isNaN(f(amostraEm(p, q, o))); o -= 10) oIni = o
    chegada.push(...parte(oIni))
    kPortao = Math.max(0, Math.floor((oT0 - 15 - oIni) / passo))
  } else {
    // sem portão por perto: ele já vem por dentro, de mais longe (entrou num portão lá atrás)
    for (let o = -400; o <= oPara + 1e-6; o += passo) chegada.push(pt(o, o < -40 ? passa : dentroEm(o), perto(o) ? C.perto : C.dentro))
  }
  // ele sai do plantão no ponto da rota de onde chega no relógio do jogo (`chega` s desde a
  // quebra): se nem do portão dá tempo, o rádio o pegou já por dentro, voltando de outro chamado
  const cheia = rotaDe(chegada, false, C.faixa), resta = new Float64Array(cheia.n)
  for (let k = cheia.n - 2; k >= 0; k--) resta[k] = resta[k + 1] + (cheia.d[k + 1] - cheia.d[k]) / Math.max(0.3, (cheia.v[k] + cheia.v[k + 1]) / 2)
  let k0 = 0
  const alvoT = Math.max(2, ROTEIRO.chega - jaPassou - 0.6)
  while (k0 < cheia.n - 3 && resta[k0] > alvoT) k0++
  // passar pelo portão vale uns segundos de atraso (o jogo já deu o abandono aos `chega` s)
  if (kPortao >= 0 && k0 > kPortao && resta[kPortao] <= alvoT + ATRASO_DO_PORTAO) k0 = kPortao
  const v0 = cheia.v[k0]
  chegada.splice(0, k0)
  // ── a ré: alinhado com o carro, até a cauda da plataforma ficar a `folga` m dele
  const re: { x: number; y: number; v: number }[] = []
  for (let o = oPara; o >= oVaga - 1e-6; o -= passo) re.push(pt(o, alinha, C.re))
  // ── sair: em frente, até o portão seguinte e para a faixa (ou pela pista, sem portão)
  const saida: { x: number; y: number; v: number }[] = []
  if (sai >= 0) {
    const oG = oVaga + dd, iG = amostraEm(p, q, oG), fG = f(iG), ini = lado * alinha
    const uc = inversaSuave((p.muro - ini) / Math.max(0.5, fG - ini)), oT0 = oG - uc * TRANSICAO, oT1 = oT0 + TRANSICAO
    for (let o = oVaga; o <= oG + 160; o += passo) {
      const i = amostraEm(p, q, o), fi = Number.isNaN(f(i)) ? fG : f(i)
      let n: number, v: number
      if (o < oT0) { n = alinha; v = o < oVaga + 12 ? C.perto : C.dentro }
      else if (o < oT1) { n = lado * (ini + (fi - ini) * suave((o - oT0) / TRANSICAO)); v = C.portao }
      else { n = lado * fi; v = C.faixa }
      const r = pontoLateral(p, i, n)
      saida.push({ x: r.x, y: r.y, v })
    }
  } else for (let o = oVaga; o <= oVaga + 260; o += passo) saida.push(pt(o, alinha, o < oVaga + 12 ? C.perto : C.dentro))
  const plano: Plano = {
    q, lado, passa, alinha, entra, sai, peloBico: Math.abs(dpsi) < Math.PI / 2, meioAoLongo, meioDeLado,
    chegada: rotaDe(chegada, false, v0), re: rotaDe(re, true), saida: rotaDe(saida), posto: rede.posto ? rotaDoPosto(rede.posto) : null,
    camera: { x: 0, y: 0, z: 0 },
  }
  plano.camera = cameraDoPlano(p, plano)
  return plano
}

/** x (m, no quadro do caminhão) onde a cauda da plataforma toca o chão, com ela toda baixada. */
export function caudaNoChaoX(): number {
  const P = PLATAFORMA, f = plataformaEm(1)
  return daPlataforma(f.d, f.th, P.cauda, P.piso).x
}

/** A rota no posto: pela faixa, a curva para a porta do galpão e para dentro até a vaga. */
export function rotaDoPosto(q: Posto): Rota {
  const C = CAMINHAO, R = SOCORRO.raioEntrada, G = SOCORRO.galpao, pts: { x: number; y: number; v: number }[] = []
  const X0 = q.trabalho - q.dirX * R
  for (let k = 22; k > 0; k--) { const w = noPosto(q, X0 - q.dirX * k, 0); pts.push({ ...w, v: k > 12 ? C.posto : C.curvaPosto + (C.posto - C.curvaPosto) * (k / 12) }) }
  for (let k = 0; k <= 14; k++) {
    const f = (k / 14) * Math.PI / 2, w = noPosto(q, X0 + q.dirX * R * Math.sin(f), R - R * Math.cos(f))
    pts.push({ ...w, v: C.curvaPosto })
  }
  for (let Z = R + 1; Z <= vagaNoGalpao(); Z += 1) pts.push({ ...noPosto(q, q.trabalho, Z), v: Z < G.patio - 2 ? C.curvaPosto : C.galpao })
  return rotaDe(pts, false, C.posto)
}
/** Z (no quadro do posto) do centro do caminhão estacionado dentro do galpão. */
export const vagaNoGalpao = () => SOCORRO.galpao.patio + SOCORRO.galpao.fundo - CAMINHAO.frente - 1.2

/**
 * A câmera de TV: do lado de dentro do muro, onde ela não fica no caminho do caminhão nem perto
 * do carro, de preferência do outro lado da pista e um pouco antes (vê o caminhão chegando).
 */
function cameraDoPlano(p: Pista, pl: Plano): { x: number; y: number; z: number } {
  const q = pl.q, pontos: { x: number; y: number }[] = [{ x: q.x, y: q.y }]
  for (const r of [pl.chegada, pl.re, pl.saida]) for (let k = 0; k < r.n; k += 2) {
    const pr = projetar(p, r.x[k], r.y[k], q.i)
    if (Math.abs(pr.lado) < p.muro + 2) pontos.push({ x: r.x[k], y: r.y[k] })
  }
  let melhor = { x: q.x, y: q.y, z: p.z[q.i] + 5 }, nota = -Infinity
  const lat = p.muro - 2.6
  for (const o of [-26, -34, -18, -42, 30, 40]) for (const sinal of [-pl.lado, pl.lado, 0]) {
    const i = amostraEm(p, q, o), c = pontoLateral(p, i, sinal * lat)
    let d = Infinity
    for (const w of pontos) d = Math.min(d, Math.hypot(w.x - c.x, w.y - c.y))
    const n = Math.min(d, 14) + (sinal === -pl.lado ? 6 : sinal === 0 ? 2 : 0) + (o < 0 ? 3 : 0) - Math.abs(Math.abs(o) - 28) * 0.1
    if (d >= 7 && n > nota) { nota = n; melhor = { x: c.x, y: c.y, z: p.z[i] + 4.6 } }
  }
  if (nota > -Infinity) return melhor
  // rua estreita (o caminhão passa por toda a largura): a torre de TV atrás do muro, acima da
  // tela de proteção (tela3d.ts: ~4,4 m), olhando por cima dela
  for (const o of [-24, -32, -16, 26, 34]) for (const sinal of [-pl.lado, pl.lado]) {
    const i = amostraEm(p, q, o), c = pontoLateral(p, i, sinal * (p.muro + 1))
    let d = Infinity
    for (const w of pontos) d = Math.min(d, Math.hypot(w.x - c.x, w.y - c.y))
    const n = Math.min(d, 14) + (o < 0 ? 3 : 0)
    if (d >= 6 && n > nota) { nota = n; melhor = { x: c.x, y: c.y, z: p.z[i] + 7 } }
  }
  return melhor
}

// ── quem segue a rota (o motorista) ──────────────────────────────────────────

const _cmd: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }

/**
 * O motorista: persegue um ponto da rota um pouco adiante (pelo eixo de trás, que é o que anda
 * sem escorregar) e dosa gás e freio pela velocidade da rota e pelo que falta para parar. De ré, o
 * eixo de trás vai na frente: o mesmo cálculo com o rumo virado e o volante ao contrário.
 */
const _dir = { cmd: _cmd, k: 0, fim: false }
function dirigir(c: Carro, r: Rota, k0: number): { cmd: Comando; k: number; fim: boolean } {
  const C = CAMINHAO, L = C.a + C.b, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const rx = c.x - cp * C.b, ry = c.y - sp * C.b
  // o ponto da rota mais perto do eixo de trás (busca para a frente, a partir do último)
  let k = k0, d2 = Infinity
  for (let j = k0; j < Math.min(r.n, k0 + 25); j++) { const d = (r.x[j] - rx) ** 2 + (r.y[j] - ry) ** 2; if (d < d2) { d2 = d; k = j } }
  const v = Math.hypot(c.vx, c.vy), Ld = r.re ? 3.2 : 3.6 + 0.45 * v
  let j = k
  while (j < r.n - 1 && r.d[j] - r.d[k] < Ld) j++
  let tx = r.x[j], ty = r.y[j]
  // no fim da rota o alvo continua na direção do último trecho (não gira em volta do ponto)
  const falta = r.d[r.n - 1] - r.d[k]
  if (r.d[j] - r.d[k] < Ld && r.n > 1) { const a = r.n - 1, b = r.n - 2, l = Math.hypot(r.x[a] - r.x[b], r.y[a] - r.y[b]) || 1, e = Ld - (r.d[j] - r.d[k]); tx += (r.x[a] - r.x[b]) / l * e; ty += (r.y[a] - r.y[b]) / l * e }
  const rumo = r.re ? c.psi + Math.PI : c.psi
  const alfa = giroCurto(Math.atan2(ty - ry, tx - rx) - rumo), kappa = 2 * Math.sin(alfa) / Ld
  _cmd.angulo = (r.re ? -1 : 1) * Math.atan(L * kappa)
  _cmd.volante = 0
  const vAo = r.re ? -c.vx : c.vx, alvo = Math.min(r.v[Math.min(r.n - 1, k + 2)], Math.sqrt(2 * C.freia * Math.max(0, falta - 0.25)))
  const fim = falta < 0.5 && Math.abs(c.vx) < 0.35
  _cmd.gas = 0; _cmd.freio = 0
  if (fim) _cmd.freio = 1
  // (de ré, meio pé: com o pé no fundo o motor bate no corte com o caminhão parado)
  else if (vAo < alvo - 0.15) _cmd.gas = Math.min(r.re ? 0.55 : 1, 0.22 + (alvo - vAo) * 0.5)
  else if (vAo > alvo + 0.25) _cmd.freio = Math.min(1, (vAo - alvo) * 0.45)
  _dir.k = k; _dir.fim = fim
  return _dir
}

// ── o resgate em andamento ───────────────────────────────────────────────────

export type FaseDoSocorro = "vindo" | "re" | "carrega" | "saindo" | "posto" | "dentro" | "fim"

/** As etapas da carga (s de cada uma no tempo cheio; o roteiro encolhe ou estica até `levou`). */
/** s para a porta do galpão subir ou descer, e para o portão de serviço abrir ou fechar. */
const PORTA_S = 2.4, PORTAO_S = 1.6

export const CARGA = { desce: 1.6, rampa: 2.8, cabo: 1.8, puxa: 0.9 /* m/s */, sobe: 2.8, cinta: 3.4, entra: 1.2 }

/** Uma etapa da carga: o começo e o fim (s desde a quebra). */
interface Etapa { de: number; ate: number }
const fracao = (e: Etapa, t: number) => (e.ate <= e.de ? (t >= e.ate ? 1 : 0) : Math.min(1, Math.max(0, (t - e.de) / (e.ate - e.de))))

/** O carro no quadro do caminhão: x para a frente, w para a esquerda, h para cima; rumo e arfagem. */
export interface CarroNoCaminhao { x: number; w: number; h: number; rumo: number; arf: number; rol: number; noPiso: boolean; rolou: number }

/**
 * O resgate andando: o caminhão (física de carro), a fase, a plataforma, o carro, o cabo, as cintas,
 * o operador, os portões e o que o som precisa. `passo(t)` anda até `t` s desde a quebra.
 */
export class Socorro {
  readonly caminhao: Carro
  proj: Projecao
  fase: FaseDoSocorro = "vindo"
  /** A plataforma: 0 em cima, 1 no chão. */
  plataforma = 0
  /** O carro sendo puxado ou na plataforma (null: ainda onde parou). */
  carro: CarroNoCaminhao | null = null
  /** O cabo: do guincho até o gancho no carro (quadro do caminhão), ou null. */
  cabo: { x: number; h: number; ate: { x: number; w: number; h: number } } | null = null
  /** Quantas cintas já estão nas rodas (0 a 4). */
  cintas = 0
  /** O operador fora da cabine (quadro do caminhão), ou null (está dirigindo). */
  operador: { x: number; w: number; rumo: number; passo: number } | null = null
  /** Abertura de cada portão em uso (índice em rede.portoes → 0..1) e a da porta do galpão. */
  readonly portoes = new Map<number, number>()
  porta = 0
  /** Som e luzes: o giro do diesel, o pé no gás, de ré andando, freando, o pisca e o guincho e a hidráulica trabalhando. */
  rpm = 700; carga = 0; deRe = false; freando = false; pisca = 0; guinchando = false; hidraulica = false
  /** Batidas de corrente e catraca desde o último quadro (o som toca e zera). */
  batidas = 0
  /** O carro foi embora sem o carro (foi consertado antes): só sai de cena. */
  vazio = false
  /** O roteiro pulou para o posto neste passo (a câmera corta junto). */
  cortou = false
  /** rad de rolagem do carro quando o cabo pega (virado de lado ou de teto: capotar.ts). */
  rolInicial = 0
  /** s (desde a quebra) em que ele parou ao lado do carro (null: ainda vindo). */
  chegouEm: number | null = null
  private rota: Rota
  private k = 0
  private sobra = 0
  private t = 0
  private etapas: Record<"desce" | "rampa" | "cabo" | "puxa" | "sobe" | "cinta" | "entra", Etapa> | null = null
  private inicio: { x: number; w: number; rumo: number; rol: number } | null = null
  private distPuxa = 0
  private tDentro = 0
  private corteEm = Infinity
  readonly plano: Plano
  private readonly p: Pista
  private readonly rede: Rede
  private readonly def: CarroDef

  constructor(p: Pista, rede: Rede, plano: Plano, def: CarroDef, rolando?: number) {
    this.p = p; this.rede = rede; this.plano = plano; this.def = def
    const r = plano.chegada
    const psi = Math.atan2(r.y[1] - r.y[0], r.x[1] - r.x[0])
    this.caminhao = novoCarro(DEF_CAMINHAO, r.x[0], r.y[0], psi)
    this.caminhao.vx = rolando ?? r.v[0]
    this.proj = projetar(p, r.x[0], r.y[0])
    this.rota = r
  }

  /** s que faltam para ele parar ao lado do carro (pelo perfil da rota). */
  faltaChegar(): number {
    if (this.fase !== "vindo") return 0
    const r = this.rota
    let s = 0
    for (let j = this.k + 1; j < r.n; j++) s += (r.d[j] - r.d[j - 1]) / Math.max(0.3, (r.v[j] + r.v[j - 1]) / 2)
    return s
  }

  /** Anda o resgate até `t` s desde a quebra (no máximo 0,25 s de uma vez: aba que voltou do fundo). */
  passo(t: number) {
    const dt = Math.min(0.25, Math.max(0, t - this.t))
    this.t += dt
    this.cortou = false
    this.sobra += dt * HZ
    while (this.sobra >= 1) {
      this.sobra--
      this.passoFisico(this.t - this.sobra / HZ)
    }
    this.animar(this.t, dt)
  }

  /** Um passo da física do caminhão (240 Hz), quando ele anda. */
  private passoFisico(t: number) {
    const c = this.caminhao
    if (this.fase === "carrega" || this.fase === "dentro" || this.fase === "fim") { c.vx = c.vy = c.r = 0; this.carga = 0; this.freando = false; this.deRe = false; return }
    const { cmd, k, fim } = dirigir(c, this.rota, this.k)
    this.k = k
    // de ré só com o carro quase parado (como o câmbio de verdade)
    if (this.rota.re !== c.cambio.re && Math.abs(c.vx) < 0.4) { c.cambio.re = this.rota.re; c.cambio.marcha = 1 }
    if (this.rota.re !== c.cambio.re) { cmd.gas = 0; cmd.freio = 1 }
    passoCarro(c, cmd, ASFALTO)
    this.proj = projetar(this.p, c.x, c.y, this.proj.i)
    this.rpm = c.cambio.rpm; this.carga = cmd.gas; this.freando = cmd.freio > 0.05 && Math.abs(c.vx) > 0.2
    this.deRe = c.cambio.re && c.vx < -0.05
    if (fim) this.chegou(t)
  }

  /** Chegou ao fim da rota da fase. */
  private chegou(t: number) {
    const c = this.caminhao
    if (this.fase === "vindo") {
      this.chegouEm = t
      if (this.vazio) { this.irEmbora(); return }
      this.fase = "re"; this.rota = this.plano.re; this.k = 0
    } else if (this.fase === "re") {
      this.fase = "carrega"
      c.cambio.re = false
      this.agendarCarga(t)
    } else if (this.fase === "saindo") {
      if (!this.plano.posto) this.fase = "fim"
      else if (this.corteEm === Infinity) this.corteEm = t // parado na faixa: corta já
    } else if (this.fase === "posto") { this.fase = "dentro"; this.tDentro = t }
  }

  /** As etapas da carga, a partir de `t0`, encaixadas para terminar em `ROTEIRO.levou`. */
  private agendarCarga(t0: number) {
    const C = CARGA, ini = this.inicioDoCarro()
    this.inicio = ini
    // quanto o carro anda: da posição dele até o centro dele no piso, com a plataforma baixada
    const f = plataformaEm(1), alvo = daPlataforma(f.d, f.th, PLATAFORMA.carga, PLATAFORMA.piso)
    this.distPuxa = Math.max(1, alvo.x - ini.x)
    const base = [C.desce, C.rampa, C.cabo, this.distPuxa / C.puxa, C.sobe, C.cinta, C.entra]
    const soma = base.reduce((a, b) => a + b, 0), cabe = ROTEIRO.levou - t0
    const k = Math.min(1.6, Math.max(0.5, cabe / soma))
    const espera = Math.max(0, cabe - soma * k) // sobrou tempo: o operador demora um pouco a descer
    let at = t0 + espera
    const e = {} as Record<"desce" | "rampa" | "cabo" | "puxa" | "sobe" | "cinta" | "entra", Etapa>
    ;(["desce", "rampa", "cabo", "puxa", "sobe", "cinta", "entra"] as const).forEach((n, j) => { e[n] = { de: at, ate: at + base[j] * k }; at += base[j] * k })
    this.etapas = e
  }

  /** O carro quebrado no quadro do caminhão parado (de onde o cabo começa a puxar). */
  private inicioDoCarro() {
    const c = this.caminhao, q = this.plano.q, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const dx = q.x - c.x, dy = q.y - c.y
    return { x: dx * cp + dy * sp, w: -dx * sp + dy * cp, rumo: giroCurto(q.psi - c.psi), rol: 0 }
  }

  /** O carro saiu da lista (consertado, corrida nova): o caminhão vai embora vazio. */
  soltar() {
    if (this.vazio) return
    this.vazio = true
    this.carro = null; this.cabo = null; this.cintas = 0
    if (this.fase === "re" || this.fase === "carrega") this.irEmbora()
  }

  private irEmbora() {
    this.fase = "saindo"; this.rota = this.plano.saida; this.k = 0
    this.caminhao.cambio.re = false
    this.operador = null
    this.corteEm = this.t + 12
  }

  /** O carro, a plataforma, o cabo, o operador e os portões neste instante (tudo pelo relógio). */
  private animar(t: number, dt: number) {
    const c = this.caminhao, e = this.etapas
    if (this.fase === "carrega" && e) {
      const u = (n: keyof typeof CARGA) => fracao(e[n], t)
      // a plataforma: desce, fica, sobe (com o carro)
      this.plataforma = this.vazio ? Math.max(0, this.plataforma - dt / CARGA.sobe) : u("rampa") * (1 - u("sobe"))
      this.hidraulica = (u("rampa") > 0 && u("rampa") < 1) || (u("sobe") > 0 && u("sobe") < 1)
      this.guinchando = u("puxa") > 0 && u("puxa") < 1
      if (!this.vazio && this.inicio) this.posarCarro(u("cabo"), u("puxa"))
      const cintas = Math.min(4, Math.floor(u("cinta") * 4.6))
      if (cintas > this.cintas) this.batidas += cintas - this.cintas
      this.cintas = this.vazio ? 0 : cintas
      this.posarOperador(u)
      // o cabo: desenrola até o carro (cabo) e encolhe com ele (puxa); some quando a cinta entra
      if (!this.vazio && u("cabo") > 0 && u("cinta") < 0.15 && this.carro) {
        const f = plataformaEm(this.plataforma), g = daPlataforma(f.d, f.th, PLATAFORMA.guincho, PLATAFORMA.piso + PLATAFORMA.altoGuincho)
        const pb = this.plano.peloBico ? 1 : -1, gancho = this.carro
        const ponta = { x: gancho.x + Math.cos(gancho.rumo) * pb * (this.def.comprimento / 2 - 0.1), w: gancho.w + Math.sin(gancho.rumo) * pb * (this.def.comprimento / 2 - 0.1), h: gancho.h + 0.32 }
        // desenrolando, o gancho vai do guincho até o carro
        const ida = u("cabo")
        this.cabo = { x: g.x, h: g.h, ate: { x: g.x + (ponta.x - g.x) * ida, w: ponta.w * ida, h: g.h + (ponta.h - g.h) * ida } }
        if (ida > 0 && ida < 1 && Math.floor(t * 6) !== Math.floor((t - dt) * 6)) this.batidas++
      } else this.cabo = null
      if (t >= e.entra.ate) {
        this.fase = "saindo"; this.rota = this.plano.saida; this.k = 0; this.operador = null
        const tp = this.plano.posto ? tempoDaRota(this.plano.posto) : 0
        this.corteEm = Math.max(t + 1.5, ROTEIRO.noPosto - PORTA_S - 1 - tp * 1.15)
      }
    } else { this.hidraulica = false; this.guinchando = false }
    if (this.fase === "saindo" && this.vazio && t >= this.corteEm) this.fase = "fim"
    // a TV corta para o posto: o caminhão aparece na faixa, perto do galpão
    if (this.fase === "saindo" && t >= this.corteEm && this.plano.posto) {
      const r = this.plano.posto, psi = Math.atan2(r.y[1] - r.y[0], r.x[1] - r.x[0])
      c.x = r.x[0]; c.y = r.y[0]; c.psi = psi; c.vx = r.v[0]; c.vy = 0; c.r = 0; c.delta = 0
      this.proj = projetar(this.p, c.x, c.y)
      this.fase = "posto"; this.rota = r; this.k = 0; this.cortou = true
      this.portoes.clear()
    }
    // a porta do galpão: abre quando ele se aproxima, desce depois que ele entra
    const posto = this.rede.posto
    if (posto && (this.fase === "posto" || this.fase === "dentro")) {
      const porta = noPosto(posto, posto.trabalho, SOCORRO.galpao.patio), d = Math.hypot(c.x - porta.x, c.y - porta.y)
      const alvo = this.fase === "dentro" ? 0 : d < 34 ? 1 : 0
      const antes = this.porta
      this.porta = Math.max(0, Math.min(1, this.porta + Math.sign(alvo - this.porta) * dt / PORTA_S))
      if (this.fase === "dentro" && this.porta === 0 && t - this.tDentro > PORTA_S + 0.3) this.fase = "fim"
      if (antes !== this.porta && Math.floor(this.porta * 12) !== Math.floor(antes * 12)) this.batidas++
    }
    // os portões de serviço: abrem antes de ele chegar e fecham depois que ele passa
    for (let j = 0; j < 2; j++) {
      const k = j === 0 ? this.plano.entra : this.plano.sai
      if (k < 0) continue
      const g = this.rede.portoes[k], pg = pontoLateral(this.p, g.i, g.lado * this.p.muro), d = Math.hypot(c.x - pg.x, c.y - pg.y)
      const usa = (this.fase === "vindo" && k === this.plano.entra) || (this.fase === "saindo" && k === this.plano.sai)
      const alvo = usa && d < 38 ? 1 : 0, antes = this.portoes.get(k) ?? 0
      const agora = Math.max(0, Math.min(1, antes + Math.sign(alvo - antes) * dt / PORTAO_S))
      if (agora > 0 || antes > 0) this.portoes.set(k, agora)
      if (agora === 0) this.portoes.delete(k)
    }
    // o pisca: para o lado em que o volante está bem virado (ou que a rota vai virar)
    const vira = c.delta
    this.pisca = this.fase === "carrega" || this.fase === "fim" ? 0 : Math.abs(vira) > 0.08 ? Math.sign(vira) : 0
  }

  /** O carro: o cabo endireita (se virou), depois puxa; ele rola, se alinha e sobe a rampa. */
  private posarCarro(uCabo: number, uPuxa: number) {
    const ini = this.inicio!, P = PLATAFORMA, f = plataformaEm(this.plataforma)
    const alvoRumo = this.plano.peloBico ? 0 : Math.PI, dRumo = giroCurto(alvoRumo - ini.rumo)
    // já no piso: anda com a plataforma (o quadro dela leva o carro)
    if (uPuxa >= 1) {
      const w = daPlataforma(f.d, f.th, P.carga, P.piso)
      this.carro = { x: w.x, w: 0, h: w.h, rumo: alvoRumo, arf: f.th * (this.plano.peloBico ? 1 : -1), rol: 0, noPiso: true, rolou: this.distPuxa }
      return
    }
    const d = this.distPuxa * suave(uPuxa), x = ini.x + d
    // alinha (de lado e no rumo) até a roda da frente chegar à cauda
    const fim = daPlataforma(f.d, f.th, P.cauda, P.piso).x, alinhar = suave((x - ini.x) / Math.max(0.5, fim - this.def.comprimento * 0.25 - ini.x))
    const w = ini.w * (1 - alinhar), rumo = ini.rumo + dRumo * alinhar
    const cr = Math.cos(rumo), xF = x + cr * this.def.a, xR = x - cr * this.def.b
    const hF = chaoDaRampa(f.d, f.th, xF), hR = chaoDaRampa(f.d, f.th, xR)
    const arf = Math.atan2(hF - hR, this.def.a + this.def.b) * (cr >= 0 ? 1 : -1)
    // virado, o cabo o endireita primeiro (o operador passa a cinta e o guincho desvira)
    const rol = this.rolInicial * (1 - suave(uCabo))
    this.carro = { x, w, h: hR + (hF - hR) * this.def.b / (this.def.a + this.def.b) + Math.abs(Math.sin(rol)) * this.def.largura * 0.35, rumo, arf, rol, noPiso: false, rolou: d }
  }

  /** O operador: desce da cabine, vai à alavanca atrás, passa as cintas e volta. */
  private posarOperador(u: (n: keyof typeof CARGA) => number) {
    if (this.vazio) { this.operador = null; return }
    const ld = -this.plano.lado // o lado de dentro da pista (o que a câmera vê)
    const porta = { x: 2.6, w: ld * 1.5 }, alavanca = { x: -3.4, w: ld * 1.65 }, trasRoda = { x: -3.0, w: ld * 1.75 }, frenteRoda = { x: -0.3, w: ld * 1.75 }
    const vai = (a: { x: number; w: number }, b: { x: number; w: number }, s: number) => {
      const v = suave(s), dx = b.x - a.x, dw = b.w - a.w
      this.operador = { x: a.x + dx * v, w: a.w + dw * v, rumo: Math.atan2(dw, dx), passo: s > 0 && s < 1 ? Math.hypot(dx, dw) * v : 0 }
    }
    const desce = u("desce"), sobe = u("sobe"), cinta = u("cinta"), entra = u("entra")
    if (desce <= 0) { this.operador = null; return }
    if (entra >= 1) { this.operador = null; return }
    if (desce < 1) vai(porta, alavanca, desce)
    else if (sobe < 1) { if (sobe > 0) vai(alavanca, trasRoda, sobe); else vai(alavanca, alavanca, 1) }
    else if (cinta < 0.3) vai(trasRoda, trasRoda, 1)
    else if (cinta < 0.55) vai(trasRoda, frenteRoda, (cinta - 0.3) / 0.25)
    else if (entra <= 0) vai(frenteRoda, frenteRoda, 1)
    else vai(frenteRoda, porta, entra)
    // parado, ele olha para o caminhão (o lado de dentro dele)
    if (this.operador && this.operador.passo === 0) this.operador.rumo = Math.atan2(-ld, 0)
  }
}

// ── o desenho ────────────────────────────────────────────────────────────────

const COR = {
  cabine: 0xf97316, faixa: 0xfbbf24, chassi: 0x2a2d33, piso: 0x4b5058, preto: 0x15171a, cromo: 0xb8bec6,
  dentro: 0x2b2e33, banco: 0x1f2125, grade: 0x30343a, alerta: 0xfacc15,
}

/** As luzes do caminhão, na ordem dos trechos da malha de luzes. */
const LUZES = ["farolE", "farolD", "piscaFE", "piscaFD", "piscaTE", "piscaTD", "lantE", "lantD", "reE", "reD", "giro0", "giro1", "giro2", "giro3"] as const
type Luz = typeof LUZES[number]

interface PecasDoCaminhao {
  corpo: BufferGeometry; vidro: BufferGeometry; roda: BufferGeometry; plataforma: BufferGeometry; luzes: BufferGeometry
  faixas: Record<Luz, [number, number]>; motorista: BufferGeometry; operador: BufferGeometry; cinta: BufferGeometry; cabo: BufferGeometry
  mat: { corpo: MeshLambertMaterial; vidro: MeshLambertMaterial; luz: MeshBasicMaterial; cabo: MeshLambertMaterial }
}
let pecas: PecasDoCaminhao | null = null
let brilhoMat: PointsMaterial | null = null
let fachoMat: MeshBasicMaterial | null = null

/** Onde ficam as rodas (x, z do Three: a esquerda é -z) e se esterçam. Atrás, rodado duplo. */
export const RODAS_CAMINHAO = [
  { x: CAMINHAO.a, z: -1.02, frente: true }, { x: CAMINHAO.a, z: 1.02, frente: true },
  { x: -CAMINHAO.b, z: -0.84, frente: false }, { x: -CAMINHAO.b, z: -1.14, frente: false },
  { x: -CAMINHAO.b, z: 0.84, frente: false }, { x: -CAMINHAO.b, z: 1.14, frente: false },
]

/** As peças, feitas uma vez e divididas por todos os caminhões (e o de reserva do posto). */
function pecasDoCaminhao(): PecasDoCaminhao {
  if (pecas) return pecas
  const C = COR, b = bloco
  const corpo: BufferGeometry[] = []
  // chassi, para-choques, tanque, escape, degraus, para-lamas
  for (const z of [-0.45, 0.45]) corpo.push(b(8.3, 0.24, 0.18, -0.05, 0.82, z, C.chassi))
  corpo.push(b(5.6, 0.1, 2.3, -1.25, 0.99, 0, C.chassi)) // o quadro onde a plataforma deita
  corpo.push(b(0.22, 0.42, 2.45, 4.12, 0.72, 0, C.preto), b(0.2, 0.25, 2.3, -4.3, 0.62, 0, C.preto))
  corpo.push(b(0.06, 0.62, 1.5, 4.06, 1.48, 0, C.grade))
  const tanque = new CylinderGeometry(0.32, 0.32, 1.3, 12).rotateZ(Math.PI / 2).translate(0.75, 0.72, 0.98); pintarVertices(tanque, C.cromo); corpo.push(tanque)
  corpo.push(b(0.7, 0.5, 0.45, 0.8, 0.72, -1.0, C.preto))
  corpo.push(cilindro(0.08, 2.5, 1.55, 2.2, -1.0, C.cromo, 8))
  for (const z of [-1.27, 1.27]) corpo.push(b(0.45, 0.06, 0.25, 2.65, 0.62, z, C.preto), b(0.45, 0.06, 0.25, 2.65, 0.95, z, C.preto))
  for (const z of [-1.08, 1.08]) corpo.push(b(1.25, 0.08, 0.42, CAMINHAO.a, 1.08, z, C.cabine))
  for (const z of [-0.99, 0.99]) corpo.push(b(1.2, 0.08, 0.6, -CAMINHAO.b, 1.06, z, C.preto))
  // a cabine: a parte de baixo inteira, o teto, a parede de trás e as colunas (o vidro é à parte)
  corpo.push(b(2.3, 1.0, 2.4, 2.9, 1.45, 0, C.cabine))
  corpo.push(b(2.15, 0.12, 2.42, 2.88, 2.92, 0, C.cabine), b(0.1, 1.0, 2.4, 1.8, 2.4, 0, C.cabine))
  for (const x of [3.96, 2.7]) for (const z of [-1.16, 1.16]) corpo.push(b(0.1, 0.95, 0.08, x, 2.42, z, C.cabine))
  corpo.push(b(0.1, 0.1, 2.4, 3.96, 2.86, 0, C.cabine))
  corpo.push(b(2.32, 0.1, 2.44, 2.9, 1.98, 0, C.faixa)) // a faixa amarela da cintura
  // retrovisores e o suporte do giroflex
  for (const z of [-1.4, 1.4]) corpo.push(b(0.06, 0.06, 0.35, 3.9, 2.3, z * 0.93, C.preto), b(0.08, 0.38, 0.2, 3.9, 2.25, z, C.preto))
  corpo.push(b(0.32, 0.08, 2.0, 2.85, 3.0, 0, C.preto))
  // por dentro: o painel e os bancos (o motorista é peça à parte)
  corpo.push(b(0.42, 0.34, 2.2, 3.7, 2.04, 0, C.dentro))
  for (const z of [-0.55, 0.55]) corpo.push(b(0.5, 0.12, 0.55, 2.55, 1.98, z, C.banco), b(0.12, 0.75, 0.55, 2.25, 2.35, z, C.banco))
  const vidro = juntar([b(0.04, 0.82, 2.24, 3.98, 2.42, 0, 0xffffff), ...[-1.18, 1.18].map((z) => b(2.0, 0.82, 0.03, 2.86, 2.42, z, 0xffffff))])
  // a plataforma (quadro dela: origem no pivô)
  const P = PLATAFORMA, comp = P.frente - P.cauda, mx = (P.frente + P.cauda) / 2
  const pl: BufferGeometry[] = [b(comp, 0.2, 2.5, mx, P.piso - 0.1, 0, C.piso)]
  for (const z of [-1.22, 1.22]) pl.push(b(comp, 0.1, 0.08, mx, P.piso + 0.03, z, C.faixa))
  for (let k = 0; k < 8; k++) pl.push(b(0.3, 0.06, 0.3, P.cauda + 0.15, P.piso, -1.05 + k * 0.3, k % 2 ? C.preto : C.alerta))
  for (const z of [-0.9, 0, 0.9]) pl.push(b(comp, 0.12, 0.12, mx, P.piso - 0.26, z, C.chassi))
  // a cabeceira (protege a cabine) e o guincho elétrico
  pl.push(b(0.12, 1.3, 2.5, P.frente - 0.06, P.piso + 0.65, 0, C.chassi))
  for (const y of [0.45, 0.9, 1.3]) pl.push(b(0.16, 0.08, 2.5, P.frente - 0.06, P.piso + y, 0, C.faixa))
  const tambor = new CylinderGeometry(0.17, 0.17, 0.8, 12).rotateX(Math.PI / 2).translate(P.guincho, P.piso + P.altoGuincho - 0.1, 0); pintarVertices(tambor, C.preto); pl.push(tambor)
  pl.push(b(0.45, 0.35, 0.25, P.guincho, P.piso + 0.35, 0.55, C.chassi), b(0.45, 0.35, 0.25, P.guincho, P.piso + 0.35, -0.55, C.chassi))
  // as luzes (cada uma um trecho da malha, para acender e apagar pela cor)
  const luzes: BufferGeometry[] = [], faixas = {} as Record<Luz, [number, number]>
  let v = 0
  const luz = (nome: Luz, g: BufferGeometry) => { const n = g.getAttribute("position").count; faixas[nome] = [v, v + n]; v += n; luzes.push(g) }
  luz("farolE", b(0.05, 0.22, 0.4, 4.24, 0.98, -0.85, 0)); luz("farolD", b(0.05, 0.22, 0.4, 4.24, 0.98, 0.85, 0))
  luz("piscaFE", b(0.05, 0.14, 0.18, 4.24, 0.98, -1.14, 0)); luz("piscaFD", b(0.05, 0.14, 0.18, 4.24, 0.98, 1.14, 0))
  luz("piscaTE", b(0.05, 0.14, 0.2, -4.42, 0.66, -1.05, 0)); luz("piscaTD", b(0.05, 0.14, 0.2, -4.42, 0.66, 1.05, 0))
  luz("lantE", b(0.05, 0.14, 0.24, -4.42, 0.66, -0.75, 0)); luz("lantD", b(0.05, 0.14, 0.24, -4.42, 0.66, 0.75, 0))
  luz("reE", b(0.05, 0.12, 0.14, -4.42, 0.66, -0.48, 0)); luz("reD", b(0.05, 0.12, 0.14, -4.42, 0.66, 0.48, 0))
  for (let k = 0; k < 4; k++) luz(`giro${k}` as Luz, b(0.28, 0.16, 0.42, 2.85, 3.12, -0.75 + k * 0.5, 0))
  // o motorista (o boneco do piloto, de macacão azul e boné) e o operador de pé, de macacão laranja
  const mot = pecasDoPiloto({ x: 2.55, y: 2.45, z: -0.55 }, 0x1e3a8a, 0x2b4f9e, true)
  const motorista = juntar(mot.pecas)
  const op: BufferGeometry[] = []
  for (const z of [-0.1, 0.1]) op.push(b(0.14, 0.82, 0.15, 0, 0.41, z, 0x1e3a8a), b(0.2, 0.08, 0.14, 0.04, 0.04, z, C.preto))
  op.push(b(0.24, 0.62, 0.42, 0, 1.13, 0, 0xf97316), b(0.25, 0.05, 0.43, 0, 1.05, 0, 0xe5e7eb), b(0.25, 0.05, 0.43, 0, 1.25, 0, 0xe5e7eb))
  for (const z of [-0.27, 0.27]) op.push(b(0.11, 0.58, 0.11, 0.03, 1.08, z, 0xf97316), b(0.1, 0.1, 0.1, 0.05, 0.76, z, C.preto))
  const cabeca = new SphereGeometry(0.115, 10, 8).translate(0, 1.6, 0); pintarVertices(cabeca, 0xc58c63); op.push(cabeca)
  op.push(b(0.25, 0.07, 0.25, 0.02, 1.7, 0, 0x1e3a8a), b(0.12, 0.03, 0.22, 0.15, 1.67, 0, 0x1e3a8a))
  const operador = juntar(op)
  // a cinta: a fita amarela por cima da roda e a catraca
  const cinta = juntar([b(0.07, 0.75, 0.05, 0, 0.36, 0, C.alerta), b(0.12, 0.1, 0.08, 0, 0.1, 0.02, C.preto)])
  const cabo = new BoxGeometry(1, 0.035, 0.035).translate(0.5, 0, 0)
  pecas = {
    corpo: juntar(corpo), vidro, roda: geometriaDaRoda(), plataforma: juntar(pl), luzes: juntar(luzes), faixas, motorista, operador, cinta, cabo,
    mat: {
      corpo: new MeshLambertMaterial({ vertexColors: true }),
      vidro: new MeshLambertMaterial({ color: 0x1b2632, transparent: true, opacity: 0.42, depthWrite: false }),
      luz: new MeshBasicMaterial({ vertexColors: true }),
      cabo: new MeshLambertMaterial({ color: 0x1c1c1c }),
    },
  }
  return pecas
}

/** Pneu preto com o aro cinza e uma cruz escura no aro: girando, a cruz mostra o giro. */
function geometriaDaRoda(): BufferGeometry {
  const cor = (geo: BufferGeometry, hex: number) => {
    const c = new Color(hex), n = geo.getAttribute("position").count, a = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3)
    geo.setAttribute("color", new Float32BufferAttribute(a, 3))
    return geo
  }
  const R = RAIO_RODA_GUINCHO
  return mergeGeometries([
    cor(new CylinderGeometry(R, R, 0.3, 14).rotateX(Math.PI / 2), 0x111111),
    cor(new CylinderGeometry(R * 0.6, R * 0.6, 0.32, 10).rotateX(Math.PI / 2), 0x9ca3af),
    cor(new BoxGeometry(R * 1.1, 0.09, 0.34), 0x1f2937),
    cor(new BoxGeometry(0.09, R * 1.1, 0.34), 0x1f2937),
  ])!
}

/**
 * O caminhão: a carroceria (cabine, chassi e o motorista, numa malha com o vidro à parte) num
 * grupo que balança na mola (`corpo`); a plataforma dentro dele (desliza e inclina); as seis
 * rodas numa InstancedMesh; as luzes numa malha própria (a cor de cada trecho acende); à noite,
 * o brilho do giroflex e dos faróis e a mancha do farol no chão. O operador, o cabo e as cintas
 * são peças à parte (aparecem na carga). As peças são divididas: só a malha das luzes é dele.
 */
export function montarCaminhao(escuro = false): Group {
  const P = pecasDoCaminhao(), g = new Group(), corpo = new Group()
  corpo.add(new Mesh(P.corpo, P.mat.corpo), new Mesh(P.vidro, P.mat.vidro))
  const motorista = new Mesh(P.motorista, P.mat.corpo)
  corpo.add(motorista)
  const plataforma = new Mesh(P.plataforma, P.mat.corpo)
  plataforma.position.set(PLATAFORMA.pivoX, PLATAFORMA.pivoH, 0)
  corpo.add(plataforma)
  const luzes = new Mesh(P.luzes.clone(), P.mat.luz)
  corpo.add(luzes)
  const rodas = new InstancedMesh(P.roda, P.mat.corpo, RODAS_CAMINHAO.length)
  rodas.frustumCulled = false // as instâncias andam em volta da origem do caminhão
  g.add(corpo, rodas)
  let brilho: Points | null = null
  if (escuro) {
    brilhoMat ??= new PointsMaterial({ map: haloDeFarol(), size: 1.5, sizeAttenuation: true, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true })
    const pg = new BufferGeometry()
    pg.setAttribute("position", new Float32BufferAttribute([2.85, 3.15, -0.75, 2.85, 3.15, -0.25, 2.85, 3.15, 0.25, 2.85, 3.15, 0.75, 4.3, 0.98, -0.85, 4.3, 0.98, 0.85], 3))
    pg.setAttribute("color", new Float32BufferAttribute(new Float32Array(18), 3))
    brilho = new Points(pg, brilhoMat); brilho.frustumCulled = false
    corpo.add(brilho)
    fachoMat ??= new MeshBasicMaterial({ map: haloDeFarol(), color: 0xfff1d0, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending })
    const facho = new Mesh(new PlaneGeometry(14, 7).rotateX(-Math.PI / 2).translate(11, 0.06, 0), fachoMat)
    g.add(facho)
  }
  g.userData = { corpo, plataforma, rodas, luzes, motorista, brilho, giro: 0 }
  posarCaminhao(g, { giro: 0, esterco: 0, rol: 0, arf: 0, plataforma: 0, motorista: true, tempo: 0, giroflex: false, pisca: 0, freio: false, re: false, farol: escuro })
  return g
}

/** O operador, o cabo e as cintas de um caminhão (peças à parte, que aparecem na carga). */
export function montarAjudantes(): { operador: Mesh; cabo: Mesh; cintas: InstancedMesh } {
  const P = pecasDoCaminhao()
  const cintas = new InstancedMesh(P.cinta, P.mat.corpo, 4)
  cintas.frustumCulled = false
  return { operador: new Mesh(P.operador, P.mat.corpo), cabo: new Mesh(P.cabo, P.mat.cabo), cintas }
}

const _m = new Matrix4(), _q = new Quaternion(), _qg = new Quaternion(), _v = new Vector3(), _um = new Vector3(1, 1, 1)
const EIXO_Y = new Vector3(0, 1, 0), EIXO_Z = new Vector3(0, 0, 1)
const _cor = new Color()

/** O que muda no caminhão a cada quadro. */
export interface PoseDoCaminhao {
  giro: number; esterco: number; rol: number; arf: number; plataforma: number; motorista: boolean; tempo: number
  giroflex: boolean; pisca: number; freio: boolean; re: boolean; farol: boolean
}

/** Rodas, carroceria, plataforma e luzes do caminhão neste quadro. */
export function posarCaminhao(g: Group, s: PoseDoCaminhao) {
  const u = g.userData as { corpo: Group; plataforma: Mesh; rodas: InstancedMesh; luzes: Mesh; motorista: Mesh; brilho: Points | null }
  u.corpo.rotation.set(s.rol, 0, s.arf)
  _qg.setFromAxisAngle(EIXO_Z, s.giro)
  for (let k = 0; k < RODAS_CAMINHAO.length; k++) {
    const r = RODAS_CAMINHAO[k]
    _q.setFromAxisAngle(EIXO_Y, r.frente ? s.esterco : 0).multiply(_qg)
    u.rodas.setMatrixAt(k, _m.compose(_v.set(r.x, RAIO_RODA_GUINCHO, r.z), _q, _um))
  }
  u.rodas.instanceMatrix.needsUpdate = true
  const f = plataformaEm(s.plataforma), base = daPlataforma(f.d, f.th, 0, 0)
  u.plataforma.position.set(base.x, base.h, 0)
  u.plataforma.rotation.set(0, 0, f.th)
  u.motorista.visible = s.motorista
  // as luzes: o giroflex gira (dois acesos andando pela barra), o pisca bate a 1,5 Hz
  const P = pecasDoCaminhao(), cor = u.luzes.geometry.getAttribute("color") as Float32BufferAttribute
  const pisca = Math.floor(s.tempo * 3) % 2 === 0, passo = Math.floor(s.tempo * 7) % 4
  const acender = (nome: Luz, hex: number) => {
    const [a, b] = P.faixas[nome]
    _cor.setHex(hex)
    for (let k = a; k < b; k++) cor.setXYZ(k, _cor.r, _cor.g, _cor.b)
  }
  acender("farolE", s.farol ? 0xfffbe8 : 0xd8dde3); acender("farolD", s.farol ? 0xfffbe8 : 0xd8dde3)
  const pe = s.pisca > 0 && pisca, pd = s.pisca < 0 && pisca // > 0 é para a esquerda (o volante da física)
  acender("piscaFE", pe ? 0xffa21a : 0x5a3a12); acender("piscaTE", pe ? 0xffa21a : 0x5a3a12)
  acender("piscaFD", pd ? 0xffa21a : 0x5a3a12); acender("piscaTD", pd ? 0xffa21a : 0x5a3a12)
  const lant = s.freio ? 0xff2020 : s.farol ? 0xb01818 : 0x5a1010
  acender("lantE", lant); acender("lantD", lant)
  acender("reE", s.re ? 0xffffff : 0x4a4a4a); acender("reD", s.re ? 0xffffff : 0x4a4a4a)
  for (let k = 0; k < 4; k++) acender(`giro${k}` as Luz, s.giroflex && (k === passo || k === (passo + 2) % 4) ? 0xffb300 : 0x5a3a08)
  cor.needsUpdate = true
  if (u.brilho) {
    const bc = u.brilho.geometry.getAttribute("color") as Float32BufferAttribute
    for (let k = 0; k < 4; k++) { const on = s.giroflex && (k === passo || k === (passo + 2) % 4) ? 1 : 0; bc.setXYZ(k, on, on * 0.62, 0) }
    for (let k = 4; k < 6; k++) bc.setXYZ(k, s.farol ? 1 : 0, s.farol ? 0.96 : 0, s.farol ? 0.85 : 0)
    bc.needsUpdate = true
  }
}

/** A malha das luzes é do caminhão (a cor muda): solta só ela. As outras peças são divididas. */
export function soltarCaminhao(g: Group) {
  ;(g.userData.luzes as Mesh).geometry.dispose()
  ;(g.userData.rodas as InstancedMesh).dispose()
  const b = g.userData.brilho as Points | null
  if (b) b.geometry.dispose()
  for (const o of g.children) if ((o as Mesh).geometry && (o as Mesh).material === fachoMat) (o as Mesh).geometry.dispose()
}
