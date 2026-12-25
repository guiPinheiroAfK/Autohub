// AutoDash V4 — os detalhes de autódromo (dono, 16/12: "melhora os outros detalhes do cenário,
// mais elementos e realmente detalhes"). O levantamento comparou a pista com um autódromo de
// verdade e achou o que faltava; aqui entra:
// - salsichas: o meio-fio alto e amarelo no miolo das curvas lentas, depois da zebra;
// - TecPro: os blocos vermelhos e brancos de proteção por fora das curvas médias (as fechadas já
//   têm a pilha de pneus), com o alto aparecendo por cima do muro;
// - a coluna de cronometragem na reta da largada, com as posições da corrida ao vivo;
// - a torre da direção de prova e o centro médico com a ambulância e o safety car, depois das
//   garagens;
// - o semáforo da saída dos boxes, verde, em cima da mureta;
// - a passarela sobre a pista na reta mais longa (onde a pista ainda não tem uma).
// Tudo com cor por vértice numa malha só (mais a coluna e as luzes): 4 chamadas de desenho. Só
// desenho: a física não vê nada daqui.
import { BoxGeometry, type BufferGeometry, CanvasTexture, CylinderGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, type Scene } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { AMBIENTES } from "./ambiente"
import { passarela } from "./cenario-litoral"
import type { Altura } from "./cenario-pecas"
import { type Area, areaAoLado, cabe, naArea } from "./entorno3d"
import { peca } from "./feicao"
import { GARAGEM_3D } from "./garagens3d"
import { type Pit, portaDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"

/** Medidas (m) e limites. */
export const DETALHES = {
  /** Salsicha: curvas até este raio, no terço do meio, a `afasta` m depois da zebra (que tem 1,1 m). */
  salsicha: { raioMax: 160, alto: 0.1, larg: 0.34, afasta: 0.3, gomo: 3 },
  /** TecPro: curvas médias (as fechadas têm pneus), atrás do muro, com o alto passando dele. */
  tecpro: { raioMin: 120, raioMax: 320, bloco: 1.1, alto: 1.6, fundo: 0.8, atras: 0.5 },
  /** Coluna de cronometragem: altura, largura e quantas posições cabem nela. */
  coluna: { alto: 13, larg: 2.4, linhas: 8, px: [128, 512] as const },
  /** Passarela: só em retas com pelo menos isto de comprimento, longe da largada e dos boxes. */
  passarela: { retaMin: 260, longeDaLargada: 180 },
} as const

/** Uma linha da coluna: o texto e se é o jogador (fica amarela). */
export interface LinhaDaColuna { texto: string; eu: boolean }

const caixaG = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
const mover = (gs: BufferGeometry[], m: Matrix4) => gs.map((g) => g.applyMatrix4(m))
/** Matriz da amostra `i` deslocada `lado` m (> 0 à esquerda), no chão `z`, com o +x local ao longo da pista. */
const naPista = (p: Pista, i: number, lado: number, z: number, giro = 0) => {
  const q = pontoLateral(p, i, lado), j = ((i % p.n) + p.n) % p.n
  return new Matrix4().makeRotationY(p.rumo[j] + giro).setPosition(q.x, z, -q.y)
}
const indice = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

/**
 * Sem salsicha: a arrancada e a rodovia (nem têm os detalhes) e o Parque de Drift, onde a guia
 * alta lançaria quem passa de lado na tangência, que é o jeito de andar lá.
 */
const SEM_SALSICHA = new Set(["reta-arrancada", "rodovia", "parque-drift"])

/**
 * Onde há salsicha: o terço do meio de cada curva lenta, por dentro (amostras `ini` até antes de
 * `fim`, sem dar a volta). O desenho e a física (capotar.ts, o tropeço) usam os mesmos trechos.
 */
export function trechosDaSalsicha(p: Pista): readonly { ini: number; fim: number; lado: number }[] {
  // a física pergunta a cada passo (capotar.ts naSalsicha, 240 Hz): conta uma vez por pista
  let t = SALSICHAS.get(p)
  if (!t) {
    const D = DETALHES.salsicha
    t = SEM_SALSICHA.has(p.def.id) ? [] : p.curvas.filter((c) => c.raio <= D.raioMax).map((c) => {
      const len = c.fim - c.ini
      return { ini: c.ini + Math.round(len / 3), fim: c.fim - Math.round(len / 3), lado: c.lado }
    })
    SALSICHAS.set(p, t)
  }
  return t
}
const SALSICHAS = new WeakMap<Pista, readonly { ini: number; fim: number; lado: number }[]>()

/** As salsichas: gomos amarelos e pretos meio enterrados, no miolo das curvas lentas, por dentro. */
export function salsichas(p: Pista): BufferGeometry[] {
  const D = DETALHES.salsicha, gs: BufferGeometry[] = [], passo = p.comprimento / p.n
  const gomo = new CylinderGeometry(D.larg / 2, D.larg / 2, D.gomo - 0.15, 10)
  gomo.rotateZ(Math.PI / 2) // deitado ao longo da pista
  for (const t of trechosDaSalsicha(p)) {
    let k = 0
    for (let i = t.ini; i < t.fim; i += Math.max(1, Math.round(D.gomo / passo)), k++) {
      const j = ((i % p.n) + p.n) % p.n
      // meio enterrado: só a metade de cima (D.alto) aparece
      const g = peca(gomo, [0, D.alto - D.larg / 2, 0], { cor: k % 2 ? 0x111111 : 0xf5c518 })
      gs.push(...mover([g], naPista(p, j, t.lado * (p.meia + 1.1 + D.afasta + D.larg / 2), p.z[j])))
    }
  }
  return gs
}

/** Os blocos de TecPro: vermelho e branco alternados, atrás do muro, por fora das curvas médias. */
export function tecpro(p: Pista, temMuro: (i: number, lado: number) => boolean): BufferGeometry[] {
  const T = DETALHES.tecpro, gs: BufferGeometry[] = [], passo = p.comprimento / p.n
  const bloco = caixaG(T.bloco - 0.06, T.alto, T.fundo), tira = caixaG(T.bloco - 0.04, 0.12, T.fundo + 0.04)
  for (const c of p.curvas) {
    if (c.raio <= T.raioMin || c.raio > T.raioMax) continue
    const fora = -c.lado
    let k = 0
    for (let i = c.ini - 15; i < c.fim + 8; i += Math.max(1, Math.round(T.bloco / passo)), k++) {
      const j = ((i % p.n) + p.n) % p.n
      if (!temMuro(j, fora)) continue
      const m = naPista(p, j, fora * (p.muro + T.atras + T.fundo / 2), p.z[j])
      gs.push(...mover([
        peca(bloco, [0, T.alto / 2, 0], { cor: k % 2 ? 0xf2f2f2 : 0xd11a2a }),
        // a cinta preta que prende os blocos uns nos outros
        peca(tira, [0, T.alto - 0.25, 0], { cor: 0x1f2937 }),
      ], m))
    }
  }
  return gs
}

/** A coluna de cronometragem em volta da origem: pé, moldura e o lugar do painel (de frente para +x). */
export function coluna(): { estrutura: BufferGeometry[]; painel: Matrix4 } {
  const C = DETALHES.coluna, alto = C.alto, largura = C.larg
  const estrutura = [
    peca(caixaG(1.6, 1, 1.6), [0, 0.5, 0], { cor: 0x4b5563 }),
    peca(caixaG(0.7, alto - 9, 0.7), [0, (alto - 9) / 2 + 1, 0], { cor: 0x6b7280 }),
    // a caixa do painel (9 m), com a moldura escura e o chapéu
    peca(caixaG(0.6, 9.2, largura + 0.3), [0, alto - 4.6, 0], { cor: 0x111827 }),
    peca(caixaG(0.9, 0.35, largura + 0.6), [0, alto + 0.17, 0], { cor: 0xd11a2a }),
  ]
  // o painel na face +x (quem vem pela reta), um pouco à frente da caixa
  const painel = new Matrix4().makeRotationY(Math.PI / 2).setPosition(0.31, alto - 4.6, 0)
  return { estrutura, painel }
}

/** A textura da coluna: o cabeçalho e uma posição por linha (o jogador em amarelo). */
export function pintarColuna(ctx: CanvasRenderingContext2D, titulo: string, linhas: readonly LinhaDaColuna[]) {
  const [W, H] = DETALHES.coluna.px, n = DETALHES.coluna.linhas, topo = 56, alto = (H - topo) / n
  ctx.fillStyle = "#0b0f17"; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = "#d11a2a"; ctx.fillRect(0, 0, W, topo - 6)
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 26px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"
  ctx.fillText(titulo, W / 2, topo / 2 - 2)
  ctx.textAlign = "left"
  for (let k = 0; k < n; k++) {
    const y = topo + k * alto, l = linhas[k]
    ctx.fillStyle = k % 2 ? "#111827" : "#0f172a"; ctx.fillRect(0, y, W, alto)
    if (!l) continue
    ctx.fillStyle = l.eu ? "#facc15" : "#f3f4f6"
    ctx.font = "bold 30px sans-serif"; ctx.fillText(String(k + 1), 8, y + alto / 2)
    ctx.font = `bold ${l.eu ? 24 : 20}px sans-serif`
    // número e nome cortados para caber (a coluna é estreita)
    ctx.fillText(l.texto.length > 7 ? l.texto.slice(0, 7) : l.texto, 44, y + alto / 2)
  }
}

/** A torre da direção de prova: três andares, o de cima envidraçado, a antena e a sacada. */
export function torreDeControle(): BufferGeometry[] {
  return [
    peca(caixaG(9, 8, 8), [0, 4, 0], { cor: 0xe5e7eb }),
    peca(caixaG(9.2, 0.3, 8.2), [0, 4, 0], { cor: 0x9ca3af }),
    peca(caixaG(10, 3.2, 9), [0, 9.6, 0], { cor: 0x1e3a5f }), // o andar de vidro, que se debruça
    peca(caixaG(10.4, 0.4, 9.4), [0, 11.4, 0], { cor: 0xd11a2a }),
    peca(caixaG(10.2, 0.15, 1.2), [0, 8.1, -5], { cor: 0x6b7280 }), // a sacada para a pista
    peca(new CylinderGeometry(0.06, 0.06, 6, 6), [2.5, 14.6, 2], { cor: 0xd1d5db }),
    peca(new CylinderGeometry(0.7, 0.7, 0.2, 12), [-2.5, 11.8, 1.5], { rx: 0.6, cor: 0xf3f4f6 }), // a antena de satélite
  ]
}

/** O centro médico (cruz vermelha no telhado e na fachada), a ambulância e o safety car parados na frente. */
export function centroMedico(): BufferGeometry[] {
  const cruz = (y: number, z: number, deitada: boolean): BufferGeometry[] => deitada
    ? [peca(caixaG(3, 0.06, 0.9), [0, y, z], { cor: 0xdc2626 }), peca(caixaG(0.9, 0.06, 3), [0, y, z], { cor: 0xdc2626 })]
    : [peca(caixaG(2, 0.6, 0.06), [0, y, z], { cor: 0xdc2626 }), peca(caixaG(0.6, 2, 0.06), [0, y, z], { cor: 0xdc2626 })]
  const roda = (x: number, z: number) => peca(new CylinderGeometry(0.36, 0.36, 0.25, 10), [x, 0.36, z], { rx: Math.PI / 2, cor: 0x111111 })
  return [
    // o prédio, com a fachada (-z) virada para a pista
    peca(caixaG(14, 4.2, 9), [0, 2.1, 4], { cor: 0xf8fafc }),
    peca(caixaG(14.4, 0.3, 9.4), [0, 4.3, 4], { cor: 0x9ca3af }),
    peca(caixaG(3, 2.6, 0.1), [-3.5, 1.3, -0.51], { cor: 0x1e3a5f }), // a porta larga
    ...cruz(4.5, 4, true), ...cruz(2.8, -0.52, false),
    // a ambulância: branca, faixa vermelha e o giroflex
    peca(caixaG(5.4, 2.2, 2.1), [3, 1.55, -3.5], { cor: 0xf8fafc }),
    peca(caixaG(5.45, 0.3, 2.15), [3, 1.4, -3.5], { cor: 0xdc2626 }),
    peca(caixaG(1.4, 0.8, 1.9), [5.2, 2.4, -3.5], { cor: 0x1e293b }), // o vidro da frente
    peca(caixaG(0.9, 0.18, 1.6), [4.6, 2.75, -3.5], { cor: 0xef4444 }),
    roda(1.4, -2.5), roda(1.4, -4.5), roda(4.6, -2.5), roda(4.6, -4.5),
    // o safety car: prata, baixo, com a barra de luz laranja
    peca(caixaG(4.5, 0.7, 1.9), [-3, 0.6, -5.5], { cor: 0xb8bec6 }),
    peca(caixaG(2.2, 0.55, 1.6), [-3.3, 1.2, -5.5], { cor: 0x1e293b }),
    peca(caixaG(1.1, 0.14, 1.4), [-3.3, 1.55, -5.5], { cor: 0xf59e0b }),
    peca(caixaG(4.52, 0.12, 1.92), [-3, 0.75, -5.5], { cor: 0x16a34a }), // a faixa verde do lado
    roda(-1.6, -4.6), roda(-1.6, -6.4), roda(-4.4, -4.6), roda(-4.4, -6.4),
  ]
}

/** O semáforo da saída dos boxes: poste, caixa preta e as duas lâmpadas (a de baixo acesa, verde). */
export function semaforoDoPit(): { poste: BufferGeometry[]; luzes: BufferGeometry[] } {
  return {
    poste: [
      peca(new CylinderGeometry(0.07, 0.07, 3.2, 6), [0, 1.6, 0], { cor: 0x374151 }),
      peca(caixaG(0.35, 1, 0.5), [0, 3.4, 0], { cor: 0x111111 }),
    ],
    luzes: [
      peca(new CylinderGeometry(0.15, 0.15, 0.05, 12), [0.19, 3.65, 0], { rz: Math.PI / 2, cor: 0x3a0d0d }),
      peca(new CylinderGeometry(0.15, 0.15, 0.05, 12), [0.19, 3.18, 0], { rz: Math.PI / 2, cor: 0x22ff66 }),
    ],
  }
}

/** A reta (amostra do meio) que pode levar a passarela: a mais longa, longe da largada e dos boxes. */
export function lugarDaPassarela(p: Pista): number | null {
  const P = DETALHES.passarela, passo = p.comprimento / p.n, L = p.comprimento, pit = p.pit
  const perto = (s: number, a: number, b: number) => s > a - 40 && s < b + 40
  let melhor: number | null = null, maior = 0
  for (const r of p.retas) {
    const len = ((r.fim - r.ini + p.n) % p.n) * passo
    if (len < P.retaMin || len <= maior) continue
    // a partir de um terço da reta (quem vem vê a passarela de longe e passa por baixo antes de
    // frear), o primeiro ponto longe da largada e da pit lane, até 80 m antes do fim
    for (let d = len / 3; d < len - 80; d += 10) {
      const i = (r.ini + Math.round(d / passo)) % p.n, s = i * passo
      if (Math.min(s, L - s) < P.longeDaLargada || (pit && perto(s, pit.entra, pit.sai))) continue
      melhor = i; maior = len
      break
    }
  }
  return melhor
}

/**
 * Os detalhes de autódromo de uma pista. `ocupado`: o chão já tomado por outras coisas (as áreas
 * daqui não entram nele); `temMuro`: onde há muro (a TecPro só vai atrás dele).
 */
export class Detalhes {
  readonly areas: Area[] = []
  private ctx: CanvasRenderingContext2D | null = null
  private tex: CanvasTexture | null = null
  private titulo: string
  private ultima = ""

  constructor(s: Scene, p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, temMuro: (i: number, lado: number) => boolean, passarelaJa: boolean) {
    this.titulo = siglaDa(p.def.nome)
    const fixas: BufferGeometry[] = [...salsichas(p), ...tecpro(p, temMuro)]
    const luzes: BufferGeometry[] = []
    if (p.pit) this.dosBoxes(p, p.pit, alt, ocupado, fixas, luzes)
    // num interior (estudo 19) nada passa do teto: a coluna de 13 m só onde ela cabe, e a passarela
    // (que é de autódromo) nunca. Lido aqui, na montagem: o ambiente não muda depois
    const amb = AMBIENTES[p.def.ambiente ?? "dia"], teto = amb?.teto ?? Infinity
    if (DETALHES.coluna.alto + 1 < teto) this.daColuna(s, p, alt, ocupado, fixas)
    if (!passarelaJa && !amb?.interior) {
      const i = lugarDaPassarela(p)
      // os dois pilares (a 2 m do muro) não podem cair em cima de nada
      const pilares = [-1, 1].map((l) => pontoLateral(p, i ?? 0, l * (p.muro + 2)))
      if (i !== null && pilares.every((q) => !ocupado(q.x, q.y))) {
        s.add(passarela(p, i))
        for (const q of pilares) this.areas.push({ x: q.x, y: q.y, eixo: 0, meioC: 2, meioF: 2 })
      }
    }
    const material = new MeshLambertMaterial({ vertexColors: true })
    if (fixas.length) s.add(new Mesh(mergeGeometries(fixas)!, material))
    if (luzes.length) s.add(new Mesh(mergeGeometries(luzes)!, new MeshBasicMaterial({ vertexColors: true })))
  }

  /** Direção de prova, centro médico e o semáforo da saída: depois da última garagem. */
  private dosBoxes(p: Pista, pit: Pit, alt: Altura, ocupado: (x: number, y: number) => boolean, fixas: BufferGeometry[], luzes: BufferGeometry[]) {
    const fimGaragens = Math.max(...pit.garagens) + pit.largura / 2
    const fundo = portaDasGaragens(p) + 2
    // a torre e o centro médico: atrás da linha das garagens, procurando chão livre para a frente
    const pecas: [BufferGeometry[], number, number][] = [[torreDeControle(), 6, 6], [centroMedico(), 9, 8]]
    let s0 = fimGaragens + GARAGEM_3D.fundo
    for (const [gs, meioC, meioF] of pecas) {
      for (let s = s0; s < s0 + 200; s += 6) {
        const i = indice(p, s), a = areaAoLado(p, i, pit.lado, fundo, meioC, meioF)
        if (!cabe(a, p, ocupado, alt, this.areas, fundo - 1, 1.5)) continue
        // o +z local para longe da pista (a fachada, -z, para ela)
        const m = new Matrix4().makeRotationY(a.eixo + (pit.lado > 0 ? Math.PI : 0)).setPosition(a.x, alt(a.x, a.y), -a.y)
        fixas.push(...mover(gs, m))
        this.areas.push(a)
        s0 = s + 2 * meioC + 4
        break
      }
    }
    // o semáforo: em cima da mureta, 12 m antes de a pit lane voltar para a pista
    const i = indice(p, pit.sai - 12), m = naPista(p, i, pit.lado * pit.mureta, p.z[i], Math.PI)
    const sm = semaforoDoPit()
    fixas.push(...mover(sm.poste, m)); luzes.push(...mover(sm.luzes, m.clone()))
  }

  /** A coluna de posições: depois da linha, do lado sem boxes, virada para quem vem pela reta. */
  private daColuna(s: Scene, p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, fixas: BufferGeometry[]) {
    const lado = p.pit ? -p.pit.lado : -1, dist = p.muro + 2.5
    for (const sCol of [45, 70, 100, 130, -90]) {
      const i = indice(p, sCol), q = pontoLateral(p, i, lado * dist)
      const a: Area = { x: q.x, y: q.y, eixo: p.rumo[i], meioC: 1.5, meioF: 1.5 }
      if (ocupado(q.x, q.y) || this.areas.some((b) => naArea(b, q.x, q.y, 2))) continue
      const z = alt(q.x, q.y), c = coluna()
      // o +x local da coluna vira o -rumo: o painel olha para quem vem
      const m = new Matrix4().makeRotationY(p.rumo[i] + Math.PI).setPosition(q.x, z, -q.y)
      fixas.push(...mover(c.estrutura, m))
      const [W, H] = DETALHES.coluna.px, cv = document.createElement("canvas")
      cv.width = W; cv.height = H
      this.ctx = cv.getContext("2d")
      if (!this.ctx) return
      this.tex = new CanvasTexture(cv); this.tex.colorSpace = SRGBColorSpace
      this.placar(null)
      const tela = new PlaneGeometry(DETALHES.coluna.larg, 8.6).applyMatrix4(c.painel).applyMatrix4(m)
      s.add(new Mesh(tela, new MeshBasicMaterial({ map: this.tex })))
      this.areas.push(a)
      return
    }
  }

  /** As posições da corrida na coluna (null: só o nome da pista). Só repinta se mudar. */
  placar(linhas: readonly LinhaDaColuna[] | null) {
    if (!this.ctx || !this.tex) return
    const lista = linhas ?? [{ texto: "TREINO", eu: false }]
    const chave = lista.map((l) => l.texto).join("|")
    if (chave === this.ultima) return
    this.ultima = chave
    pintarColuna(this.ctx, this.titulo, lista)
    this.tex.needsUpdate = true
  }

  ocupa(x: number, y: number): boolean {
    return this.areas.some((a) => naArea(a, x, y, 3))
  }
}

/** A sigla da pista para o alto da coluna: as iniciais das palavras grandes (até 4 letras). */
export function siglaDa(nome: string): string {
  const pal = nome.toUpperCase().split(/\s+/).filter((w) => w.length > 2)
  const sigla = pal.map((w) => w[0]).join("").slice(0, 4)
  return sigla.length >= 2 ? sigla : nome.toUpperCase().slice(0, 6)
}
