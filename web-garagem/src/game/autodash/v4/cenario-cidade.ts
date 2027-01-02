// AutoDash V4 — o cenário do Circuito do Centro (estudo 19, frente 1): a cidade à noite em volta do
// circuito de rua. Prédios com janelas acesas, vitrines, letreiros de neon de marcas inventadas,
// postes de luz, faixa de pedestre, bueiro, placa de rua, a praça da rotatória, o túnel sob o
// prédio e o viaduto por cima da Rua do Viaduto. E as peças que o Quarto e o Subsolo também usam:
// quem está perto de qual trecho da pista e o lugar guardado para o posto do guincho.
//
// Desempenho (dono, 24/12: "nível NFS" no capricho, no mesmo orçamento): o que se repete é
// `InstancedMesh` ou uma malha juntada; uma textura de fachada para todos os prédios; nenhuma luz de
// verdade (janela, vitrine, lâmpada e neon são cor própria do material; a luz no chão é mancha
// aditiva; o brilho, halo aditivo).
import {
  AdditiveBlending, BoxGeometry, type BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, type Scene, SRGBColorSpace,
} from "three"
import { pintarVertices } from "./feicao"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { type Rede, bloco, cilindro, juntar, redeDeSocorro } from "./posto-guincho3d"
import { texFachadaNoite } from "./texturas"
import { comInteriores } from "./interiores"
import { PECAS, type VidaDaTerra } from "./fundo-vivo"
import { morroDaFavela } from "./cenario-porto"

// ── perto da pista: a amostra mais próxima de um ponto (a busca é local) ─────────

const CEL = 20

/** Quem está perto de qual trecho: a amostra mais próxima de (x, y) e o lado (> 0 à esquerda). */
export interface Vizinhanca { perto: (x: number, y: number, raio?: number) => { i: number; d: number; lado: number } | null }

export function vizinhanca(p: Pista): Vizinhanca {
  const celulas = new Map<number, number[]>(), chave = (a: number, b: number) => (a + 4096) * 8192 + (b + 4096)
  for (let i = 0; i < p.n; i++) {
    const k = chave(Math.floor(p.x[i] / CEL), Math.floor(p.y[i] / CEL))
    let l = celulas.get(k)
    if (!l) { l = []; celulas.set(k, l) }
    l.push(i)
  }
  return {
    perto(x, y, raio = 80) {
      const n = Math.ceil(raio / CEL), ix = Math.floor(x / CEL), iy = Math.floor(y / CEL)
      let melhor = -1, d2 = raio * raio, ma = 0, mb = 0
      // de dentro para fora, anel por anel (otimização, estudo 19): achado um ponto mais perto que
      // o anel seguinte pode ter, para. Empate fica com o que a varredura da grade inteira (a de
      // -n a n, b de -n a n, a lista em ordem) achava primeiro: o resultado é o mesmo de antes
      const olha = (a: number, b: number) => {
        const l = celulas.get(chave(ix + a, iy + b))
        if (l) for (const i of l) {
          const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2
          if (d < d2 || (d === d2 && melhor >= 0 && (a < ma || (a === ma && (b < mb || (b === mb && i < melhor)))))) { d2 = d; melhor = i; ma = a; mb = b }
        }
      }
      for (let r = 0; r <= n; r++) {
        if (r === 0) olha(0, 0)
        else for (let a = -r; a <= r; a++) {
          if (a === -r || a === r) for (let b = -r; b <= r; b++) olha(a, b)
          else { olha(a, -r); olha(a, r) }
        }
        // o anel r + 1 fica a mais de r × CEL do ponto (margem para o arredondamento do floor)
        const fora = r * CEL - 1e-6
        if (melhor >= 0 && fora > 0 && d2 < fora * fora) break
      }
      if (melhor < 0) return null
      const h = p.rumo[melhor]
      return { i: melhor, d: Math.sqrt(d2), lado: -(x - p.x[melhor]) * Math.sin(h) + (y - p.y[melhor]) * Math.cos(h) }
    },
  }
}

// ── o lugar do socorro ──────────────────────────────────────────────────────

/** Folga (m) além do muro que fica livre para a faixa de serviço do guincho, onde ela não se afasta. */
export const FAIXA_LIVRE = 7.6

/**
 * O chão guardado para o guincho (posto-guincho3d.ts) e o resto, que é do cenário. `duro` é o que
 * o cenário põe no chão de qualquer jeito (o túnel, os móveis, as paredes). A rede achada com ele
 * é a mesma que a cena acha depois com o `evitar` final (`bloqueio` só tapa o que fica além da
 * faixa de cada trecho e fora do pátio do posto): a faixa, os portões e o posto não mudam.
 *
 * - `bloqueio(x, y)`: o ponto é do cenário (longe da faixa e fora do posto). Volta no `evitar`:
 *   paddock, torres, telões e árvores não nascem ali;
 * - `cabe(x, y)`: dá para o cenário pôr coisa ali (é do bloqueio e não está no `duro`).
 */
export function guardarSocorro(p: Pista, duro: (x: number, y: number) => boolean, viz = vizinhanca(p)) {
  const rede: Rede = redeDeSocorro(p, duro)
  const limite = (i: number, lado: number) => {
    const f = rede.faixa[lado > 0 ? 1 : -1][i]
    return Number.isNaN(f) ? p.muro + FAIXA_LIVRE : Math.max(p.muro + FAIXA_LIVRE, f + 3.5)
  }
  const bloqueio = (x: number, y: number) => {
    const q = viz.perto(x, y, 160)
    if (!q) return true // longe de tudo: é do cenário
    return Math.abs(q.lado) > limite(q.i, q.lado) && !rede.ocupa(x, y)
  }
  return { rede, limite, bloqueio, cabe: (x: number, y: number) => bloqueio(x, y) && !duro(x, y) }
}

/** Matriz na amostra `i`, `lado` m à esquerda, na altura `z`, com o +x local ao longo da pista (girado `giro`). */
export function naRua(p: Pista, i: number, lado: number, z: number, giro = 0): Matrix4 {
  const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado)
  return new Matrix4().makeRotationY(p.rumo[j] + giro).setPosition(q.x, z, -q.y)
}

/** Giro que vira a frente (+z local) de uma placa no lado `lado` para a pista. */
export const deFrente = (lado: number) => (lado > 0 ? 0 : Math.PI)

/** Um carro parado de cor por instância (a lataria branca no vértice, vidro e pneu escuros). */
export function carroParado(): BufferGeometry {
  const roda = (x: number, z: number) => { const g = new CylinderGeometry(0.33, 0.33, 0.24, 6).rotateX(Math.PI / 2).translate(x, 0.33, z); pintarVertices(g, 0x121316); return g }
  return juntar([
    bloco(4.3, 0.7, 1.8, 0, 0.6, 0, 0xffffff),
    bloco(2.2, 0.55, 1.6, -0.2, 1.22, 0, 0x262a33),
    bloco(2.0, 0.1, 1.62, -0.2, 1.52, 0, 0xffffff),
    roda(-1.35, 0.82), roda(1.35, 0.82), roda(-1.35, -0.82), roda(1.35, -0.82),
  ])
}

/**
 * Muitas instâncias iguais repartidas em até `max` blocos pelo chão (otimização, estudo 19): uma
 * `InstancedMesh` por bloco, com a mesma geometria e o mesmo material (o mesmo programa de shader).
 * Numa só, a esfera envolvente pegava a pista inteira e todas iam para a placa em todo quadro;
 * em blocos, os que ficam fora da câmera saem pelo frustum. Mesmas matrizes e cores: o desenho
 * na tela é o mesmo, com até `max − 1` chamadas a mais.
 */
export function emBlocos(s: Scene, geo: BufferGeometry, mat: Material, itens: readonly { m: Matrix4; cor?: number }[], max = 6): InstancedMesh[] {
  if (!itens.length) return []
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const it of itens) { const e = it.m.elements; x0 = Math.min(x0, e[12]); x1 = Math.max(x1, e[12]); z0 = Math.min(z0, e[14]); z1 = Math.max(z1, e[14]) }
  // a grade de blocos segue o formato da área (o lado mais comprido leva mais cortes)
  const lx = Math.max(1, x1 - x0), lz = Math.max(1, z1 - z0)
  let nx = 1, nz = 1, melhor = Infinity
  for (let a = 1; a <= max; a++) {
    const b = Math.floor(max / a), nota = -a * b * 10 + Math.abs(Math.log((lx / a) / (lz / b))) // mais blocos, depois os mais quadrados
    if (nota < melhor) { melhor = nota; nx = a; nz = b }
  }
  const bloco = (e: Float32Array | number[]) => Math.min(nx - 1, Math.floor((e[12] - x0) / lx * nx)) + nx * Math.min(nz - 1, Math.floor((e[14] - z0) / lz * nz))
  const porBloco = new Map<number, (typeof itens)[number][]>()
  for (const it of itens) { const k = bloco(it.m.elements); let l = porBloco.get(k); if (!l) { l = []; porBloco.set(k, l) } l.push(it) }
  const cor = new Color(), malhas: InstancedMesh[] = []
  for (const l of porBloco.values()) {
    const m = new InstancedMesh(geo, mat, l.length)
    l.forEach((it, k) => { m.setMatrixAt(k, it.m); if (it.cor !== undefined) m.setColorAt(k, cor.setHex(it.cor)) })
    m.computeBoundingSphere()
    s.add(m); malhas.push(m)
  }
  return malhas
}

/**
 * Atlas de letreiros: uma linha do canvas por texto, letra na cor do neon sobre o preto (com mistura
 * aditiva o preto some e a letra brilha). Devolve a textura e a faixa `v` de cada texto.
 */
export function atlasDeLetreiros(textos: readonly (readonly [string, string])[], fundo = "#000000"): { tex: CanvasTexture; v: (k: number) => [number, number] } {
  const L = 512, A = 64, cv = document.createElement("canvas"); cv.width = L; cv.height = A * textos.length
  const x = cv.getContext("2d")!
  x.fillStyle = fundo; x.fillRect(0, 0, L, A * textos.length)
  textos.forEach(([texto, cor], k) => {
    x.font = "bold 46px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
    const larg = x.measureText(texto).width
    if (larg > 480) x.font = `bold ${Math.floor(46 * 480 / larg)}px system-ui, sans-serif`
    // o tubo de neon: um traço largo e fraco por baixo (o brilho do vidro) e a letra forte por cima
    x.shadowColor = cor; x.shadowBlur = 14; x.fillStyle = cor; x.globalAlpha = 0.45
    x.fillText(texto, L / 2, k * A + A / 2 + 2)
    x.globalAlpha = 1; x.shadowBlur = 4; x.fillText(texto, L / 2, k * A + A / 2 + 2)
    x.shadowBlur = 0; x.fillStyle = "#ffffff"; x.globalAlpha = 0.35; x.fillText(texto, L / 2, k * A + A / 2 + 2); x.globalAlpha = 1
  })
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace
  return { tex, v: (k) => [1 - (k + 1) / textos.length, 1 - k / textos.length] }
}

/** Um quadro (dois triângulos) de `larg` × `alto`, de frente para +z, com a faixa `v` do atlas. */
export function quadroDoAtlas(larg: number, alto: number, v: [number, number], m: Matrix4): BufferGeometry {
  const g = new PlaneGeometry(larg, alto)
  const uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) > 0.5 ? v[1] : v[0])
  return g.applyMatrix4(m)
}

// ── a cidade ─────────────────────────────────────────────────────────────────

/** Letreiros de neon (marcas inventadas) e a cor do tubo. */
export const NEON_CENTRO = [
  ["CINE ÓRBITA", "#ff3fa4"], ["PASTELARIA TURBO", "#ffd23f"], ["HOTEL MIRANTE", "#3fe0ff"], ["BAR DO PISTÃO", "#ff5a3f"],
  ["FARMÁCIA BOA HORA", "#4dff88"], ["PIZZARIA VOLANTE", "#ff8a1f"], ["LOJA DO RONCO", "#b78cff"], ["ABERTO 24H", "#ff3f5e"],
  ["KARAOKÊ LUA CHEIA", "#3fa9ff"], ["SORVETERIA GELO", "#9ff5ff"],
] as const

/** Nomes das ruas nas placas das esquinas (placa verde, como as de verdade). */
const RUAS = ["Av. Central", "R. das Flores", "R. do Comércio", "Pça. da Matriz", "R. do Cinema", "R. da Banca", "Túnel Sete de Abril", "R. do Viaduto", "Lgo. do Mercado"]

export const CIDADE = {
  /** Alturas (m) dos quatro tipos de prédio e a chance de cada um. */
  predios: [12, 22, 36, 60] as const, chance: [0.32, 0.36, 0.22, 0.1] as const,
  /** Andar (m): a textura repete 8 andares a cada ladrilho. */
  andar: 3.3,
  /** Poste: a cada `poste` m, trocando de lado, com o braço sobre a calçada. */
  poste: 34, altoPoste: 8.5, braco: 3,
  /** Túnel: altura livre e o quanto as paredes avançam além do muro. */
  tunel: { alto: 7.2, parede: 14, laje: 1.6 },
  /** Viaduto: altura do tabuleiro e meia largura. */
  viaduto: { alto: 8.2, meia: 7 },
  /**
   * A calçada atrás da barreira, até a fachada: altura (m acima do asfalto), a placa de concreto
   * (amostras, ~2 m) com os dois tons alternados, e a guia clara de `guia` m colada na barreira.
   */
  calcada: { alto: 0.14, placa: 8, cor: [0x8e8b85, 0x83817c] as const, guia: 0.35, corGuia: 0xb3b0a8 },
}

export function cidade(s: Scene, p: Pista, alt: Altura): ((x: number, y: number) => boolean)[] {
  const rnd = sorteio(2412), o = new Object3D(), viz = vizinhanca(p), C = CIDADE
  const fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = []

  // o túnel sob o prédio: o meio da reta do Túnel, paredes de concreto além do muro e a laje por
  // cima. As paredes e o maciço de cada lado são "duros": nem a faixa do guincho passa ali
  const retaTunel = p.retas.find((r) => r.nome === "Túnel")
  const tunel = retaTunel ? { i0: retaTunel.ini + 40, i1: retaTunel.fim - 40 } : null
  const duros: ((x: number, y: number) => boolean)[] = []
  if (tunel) {
    const L = tunel.i1 - tunel.i0, meio = Math.round((tunel.i0 + tunel.i1) / 2), T = C.tunel
    const cx = p.x[meio], cy = p.y[meio], h = p.rumo[meio], ch = Math.cos(h), sh = Math.sin(h)
    duros.push((x, y) => {
      const a = (x - cx) * ch + (y - cy) * sh, l = -(x - cx) * sh + (y - cy) * ch
      return Math.abs(a) < L / 2 + 2 && Math.abs(l) > p.muro + 0.2 && Math.abs(l) < p.muro + T.parede + 2
    })
    const m = naRua(p, meio, 0, alt(cx, cy))
    const largura = 2 * (p.muro + T.parede)
    // os dois maciços de concreto, a laje com a boca do túnel e o letreiro do túnel por cima da boca
    for (const lado of [1, -1]) fixas.push(bloco(L, T.alto + T.laje, T.parede, 0, (T.alto + T.laje) / 2, -lado * (p.muro + T.parede / 2 + 0.2), 0x7d8087).applyMatrix4(m))
    fixas.push(bloco(L, T.laje, largura, 0, T.alto + T.laje / 2, 0, 0x6f727a).applyMatrix4(m))
    for (const ponta of [-1, 1]) fixas.push(bloco(1.2, 2.4, largura, ponta * L / 2, T.alto + T.laje + 1.2, 0, 0x5b5e66).applyMatrix4(m))
    // as luminárias no teto do túnel: duas fileiras de lâmpada a cada 6 m (cor própria)
    for (let a = -L / 2 + 3; a < L / 2; a += 6) for (const l of [-2.5, 2.5]) luzes.push(bloco(2.2, 0.12, 0.45, a, T.alto - 0.08, l, 0xffe6b0).applyMatrix4(m))
  }
  const duro = (x: number, y: number) => duros.some((f) => f(x, y))
  const sc = guardarSocorro(p, duro, viz)
  // a ponta de cada prédio, vitrine e carro precisa caber (longe de todo trecho, fora da faixa do guincho e do posto)
  const cabeRet = (cx: number, cy: number, h: number, larg: number, fundo: number) => {
    const ux = Math.cos(h), uy = Math.sin(h), vx = -uy, vy = ux
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) for (const b of [-0.5, -0.25, 0, 0.25, 0.5]) {
      if (!sc.cabe(cx + ux * a * larg + vx * b * fundo, cy + uy * a * larg + vy * b * fundo)) return false
    }
    return true
  }

  // ── a calçada atrás da barreira (dono, 27/12: "o centro não deveria ter grades"): sem a tela, o que
  // se vê por cima do concreto é a rua de verdade, a calçada de placas até a fachada das lojas. Na
  // malha das fixas (cor por vértice, sem chamada nova); por dentro da esquina ela para antes do
  // centro da curva, e nunca invade o asfalto de outro trecho ──
  if (CIDADE.calcada) {
    const K = CIDADE.calcada
    for (const lado of [1, -1]) {
      const ate = new Float64Array(p.n)
      for (let i = 0; i < p.n; i++) {
        let d = sc.limite(i, lado) + 1
        // por dentro da curva a linha lateral passa do centro e dobra
        if (p.k[i] * lado > 0) d = Math.min(d, 0.92 / Math.abs(p.k[i]))
        while (d > p.muro + 0.6) {
          const q = pontoLateral(p, i, lado * d), v = viz.perto(q.x, q.y, p.muro + 2)
          const outro = v && Math.min(Math.abs(v.i - i), p.n - Math.abs(v.i - i)) > 25
          if (!outro && !duro(q.x, q.y)) break
          d -= 0.5
        }
        ate[i] = d
      }
      const de = lado * (p.muro + 0.05), ok = (i: number) => ate[i] > p.muro + 0.6
      // as amostras que ficam: um quadro a cada `placa` m na reta, mais denso onde a pista vira ou a
      // largura muda (a faixa de 1 em 1 m eram 15 mil triângulos sempre no quadro, otimizacao19.test.ts)
      const ficam: number[] = []
      let ult = -1
      for (let i = 0; i < p.n; i++) {
        if (ult < 0 || i % K.placa === 0 || ok(i) !== ok(ult) || Math.abs(ate[i] - ate[ult]) > 0.3 || Math.abs(p.rumo[i] - p.rumo[ult]) > 0.04) { ficam.push(i); ult = i }
      }
      const tom = (i: number) => (Math.floor(i / K.placa) % 2 ? K.cor[0] : K.cor[1])
      fixas.push(faixaRala(p, ficam, () => lado * (p.muro + 0.05 + K.guia), (i) => lado * ate[i], K.alto, ok, tom))
      // a guia: a beira de granito clara, colada atrás da barreira
      fixas.push(faixaRala(p, ficam, () => de, () => lado * (p.muro + 0.05 + K.guia), K.alto + 0.03, ok, () => K.corGuia))
    }
  }

  // ── prédios: quatro alturas (uma instância cada), uma textura de fachada para todos ──
  const [fachada, acesas] = texFachadaNoite()
  const tipos = C.predios.map((h) => {
    const g = new BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = g.getAttribute("uv") as BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * h / C.andar / 8)
    return { h, g, lista: [] as { x: number; y: number; rumo: number; larg: number; fundo: number; cor: number }[] }
  })
  const CORES = [0x8a90a6, 0x9c8f86, 0x7c8aa0, 0xa29a8e, 0x6f7891, 0xb3a796, 0x5f6a80]
  const fachadas: { i: number; lado: number; dist: number; larg: number; h: number }[] = []
  const vagas: { i: number; lado: number; dist: number }[] = []
  for (let i = 0; i < p.n; i += 12) for (const lado of [1, -1]) {
    const larg = 10 + rnd() * 12, fundo = 12 + rnd() * 14, r = rnd()
    let k = 0, acc = C.chance[0]
    while (r > acc && k < 3) acc += C.chance[++k]
    const lim = sc.limite(i, lado)
    // em parte das quadras, carros estacionados na calçada entre a faixa e o prédio
    const comVaga = Math.abs(p.k[i]) < 1 / 300 && rnd() < 0.45
    const dist = lim + 1 + (comVaga ? 3 : 0)
    const c = pontoLateral(p, i, lado * (dist + fundo / 2)), h = p.rumo[i]
    if (!cabeRet(c.x, c.y, h, larg, fundo)) continue
    tipos[k].lista.push({ x: c.x, y: c.y, rumo: h, larg, fundo, cor: CORES[Math.floor(rnd() * CORES.length)] })
    fachadas.push({ i, lado, dist, larg, h: C.predios[k] })
    if (comVaga) vagas.push({ i, lado, dist: lim + 1.4 })
  }
  // cada janela acesa abre para uma sala (interiores.ts): 8 janelas por 1 de uv
  const matPredio = comInteriores(new MeshLambertMaterial({ map: fachada, emissiveMap: acesas, emissive: 0xffffff }), [8, 8], "emissivo")
  const cor = new Color()
  for (const t of tipos) {
    if (!t.lista.length) continue
    const m = new InstancedMesh(t.g, matPredio, t.lista.length)
    t.lista.forEach((b, k) => {
      o.position.set(b.x, alt(b.x, b.y), -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, 1, b.fundo); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(b.cor))
    })
    s.add(m)
  }

  // ── vitrines acesas no térreo, viradas para a rua (cor própria) ──
  // (na malha das luzes, de cor por vértice: era uma InstancedMesh do tamanho da pista, que nunca
  // saía pelo frustum; juntas, a mesma cor e o mesmo lugar, com uma chamada a menos. Otimização, estudo 19)
  if (fachadas.length) {
    const tons = [0xffe2a8, 0xfff1cf, 0xcfe8ff, 0xffc78a, 0xf7d0ff, 0xb8ffd9, 0x4a5368]
    for (const f of fachadas) {
      const q = pontoLateral(p, f.i, f.lado * (f.dist - 0.1))
      o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set(0, p.rumo[f.i], 0); o.scale.set(f.larg * 0.8, 1, 1); o.updateMatrix()
      cor.setHex(tons[Math.floor(rnd() * tons.length)]).multiplyScalar(0.85)
      const g = new BoxGeometry(1, 3, 0.3).translate(0, 1.6, 0).applyMatrix4(o.matrix), n = g.getAttribute("position").count, c = new Float32Array(3 * n)
      for (let k = 0; k < n; k++) { c[3 * k] = cor.r; c[3 * k + 1] = cor.g; c[3 * k + 2] = cor.b }
      g.setAttribute("color", new Float32BufferAttribute(c, 3))
      luzes.push(g)
    }
  }

  // ── letreiros de neon: uma malha (atlas) e o halo de cada um em outra ──
  const atlas = atlasDeLetreiros(NEON_CENTRO)
  const placas: BufferGeometry[] = [], halos: number[] = [], coresHalo: number[] = []
  fachadas.forEach((f, k) => {
    if (rnd() > 0.55) return
    const n = k % NEON_CENTRO.length, larg = Math.min(f.larg * 0.85, 9 + rnd() * 5), alto = larg / 6.5
    const z = 4.2 + rnd() * Math.min(9, f.h - 6)
    const m = naRua(p, f.i, f.lado * (f.dist - 0.2), alt(p.x[f.i], p.y[f.i]) + z, deFrente(f.lado))
    placas.push(quadroDoAtlas(larg, alto, atlas.v(n), m))
    const q = pontoLateral(p, f.i, f.lado * (f.dist - 0.6))
    halos.push(q.x, alt(q.x, q.y) + z, -q.y)
    cor.set(NEON_CENTRO[n][1]); coresHalo.push(cor.r, cor.g, cor.b)
  })
  if (placas.length) {
    s.add(new Mesh(juntar(placas), new MeshBasicMaterial({ map: atlas.tex, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })))
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(halos, 3)); g.setAttribute("color", new Float32BufferAttribute(coresHalo, 3))
    s.add(new Points(g, new PointsMaterial({ map: texHalo(), vertexColors: true, size: 11, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false })))
  }

  // ── postes de luz: haste com braço sobre a pista, lâmpada, a mancha de luz no chão e o halo ──
  const postes: { i: number; lado: number }[] = []
  let ladoPoste = 1
  for (let i = 10; i < p.n; i += Math.round(C.poste / (p.comprimento / p.n)), ladoPoste = -ladoPoste) {
    if (tunel && i > tunel.i0 - 4 && i < tunel.i1 + 4) continue // no túnel a luz é a do teto
    const pe = pontoLateral(p, i, ladoPoste * (p.muro + 0.8))
    const q = viz.perto(pe.x, pe.y, p.muro + 2)
    if (q && q.i !== i && Math.abs(q.i - i) > 20 && Math.abs(q.i - i) < p.n - 20) continue // colado em outro trecho
    postes.push({ i, lado: ladoPoste })
  }
  if (postes.length) {
    const A = C.altoPoste, B = C.braco
    // a haste e a lâmpada vão nas malhas juntadas (fixas e luzes, cor por vértice): eram duas
    // InstancedMesh do tamanho da pista; o mesmo desenho com duas chamadas a menos (estudo 19)
    const haste = juntar([new CylinderGeometry(0.1, 0.16, A, 6).translate(0, A / 2, 0), new BoxGeometry(0.1, 0.1, B).translate(0, A - 0.1, B / 2)])
    pintarVertices(haste, 0x2f343d)
    const cabeca = new BoxGeometry(0.9, 0.18, 0.4)
    pintarVertices(cabeca, 0xfff0d0)
    const halo = texHalo()
    const poca = new InstancedMesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, color: 0xffd79a, transparent: true, opacity: 0.42, blending: AdditiveBlending, depthWrite: false }), postes.length)
    poca.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
    const pontos: number[] = []
    postes.forEach((q, k) => {
      const pe = pontoLateral(p, q.i, q.lado * (p.muro + 0.8)), cab = pontoLateral(p, q.i, q.lado * (p.muro + 0.8 - B)), h = alt(pe.x, pe.y)
      // o braço sai para +z local; a instância gira para ele apontar para a pista
      o.position.set(pe.x, h, -pe.y); o.rotation.set(0, p.rumo[q.i] + (q.lado > 0 ? 0 : Math.PI), 0); o.scale.setScalar(1); o.updateMatrix(); fixas.push(haste.clone().applyMatrix4(o.matrix))
      o.position.set(cab.x, h + A - 0.28, -cab.y); o.updateMatrix(); luzes.push(cabeca.clone().applyMatrix4(o.matrix))
      o.position.set(cab.x, p.z[q.i] + 0.06, -cab.y); o.scale.set(8, 1, 8); o.updateMatrix(); poca.setMatrixAt(k, o.matrix)
      pontos.push(cab.x, h + A - 0.45, -cab.y)
    })
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pontos, 3))
    s.add(poca, new Points(g, new PointsMaterial({ map: halo, color: 0xffd79a, size: 5, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })))
  }

  // ── no asfalto: faixa de pedestre antes de cada esquina e bueiros ──
  const faixas: BufferGeometry[] = []
  for (const c of p.curvas) {
    if (c.raio > 30 || c.nome.endsWith("(saída)")) continue
    const i = (c.ini - 14 + p.n) % p.n
    for (let l = -p.meia + 0.9; l < p.meia - 0.5; l += 1.1) faixas.push(new PlaneGeometry(3, 0.55).rotateX(-Math.PI / 2).applyMatrix4(naRua(p, i, l, p.z[i] + 0.012)))
  }
  if (faixas.length) s.add(new Mesh(juntar(faixas), new MeshLambertMaterial({ color: 0xe9e9e4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))
  const bueiros: Matrix4[] = []
  for (let i = 25; i < p.n; i += 47) bueiros.push(naRua(p, i, (rnd() < 0.5 ? -1 : 1) * (p.meia - 1.6 - rnd() * 1.5), p.z[i] + 0.011))
  if (bueiros.length) {
    const m = new InstancedMesh(new CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x2b2a2a, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), bueiros.length)
    bueiros.forEach((b, k) => m.setMatrixAt(k, b))
    s.add(m)
  }

  // ── placas de rua nas esquinas (placa verde num poste, logo atrás do muro) ──
  const nomes = atlasDeLetreiros(RUAS.map((r) => [r, "#ffffff"] as const), "#1f6b3a")
  const placasRua: BufferGeometry[] = []
  let r = 0
  for (const c of p.curvas) {
    if (c.raio > 45 || c.nome.endsWith("(saída)")) continue
    const i = (c.ini - 6 + p.n) % p.n, lado = -c.lado, z = p.z[i]
    fixas.push(cilindro(0.06, 3.4, 0, 1.7, 0, 0x3a3f47, 6).applyMatrix4(naRua(p, i, lado * (p.muro + 0.6), z)))
    placasRua.push(quadroDoAtlas(2.6, 0.5, nomes.v(r++ % RUAS.length), naRua(p, i, lado * (p.muro + 0.6), z + 3.1, -Math.PI / 2)))
  }
  if (placasRua.length) s.add(new Mesh(juntar(placasRua), new MeshLambertMaterial({ map: nomes.tex, side: DoubleSide, emissive: 0x0c2a16 })))

  // ── semáforos nas esquinas (apagados para a corrida: só o amarelo piscando, aceso) ──
  for (const c of p.curvas) {
    if (c.raio > 20 || c.nome.endsWith("(saída)")) continue
    const i = (c.fim + 6) % p.n, lado = -c.lado, m = naRua(p, i, lado * (p.muro + 0.7), p.z[i], deFrente(lado) + Math.PI / 2)
    fixas.push(cilindro(0.08, 3.2, 0, 1.6, 0, 0x2b2f36, 6).applyMatrix4(m), bloco(0.35, 1, 0.3, 0, 3.6, 0, 0x1d2026).applyMatrix4(m))
    luzes.push(bloco(0.2, 0.2, 0.05, 0, 3.6, 0.16, 0xffb020).applyMatrix4(m))
  }

  // ── a praça no meio da rotatória: canteiro, chafariz, estátua, bancos e árvores ──
  const rot = p.curvas.find((c) => c.nome === "Rotatória da Praça")
  if (rot) {
    // o arco do meio (para a esquerda) é o que contorna a praça: o centro dele, por dentro
    let meio = rot.ini
    for (let i = rot.ini; i <= rot.fim + 60; i++) if (p.k[i % p.n] > 0) { meio = i; break }
    const fim = (() => { let i = meio; while (p.k[i % p.n] > 0) i++; return i })(), mid = Math.round((meio + fim) / 2) % p.n
    const raio = 1 / p.k[mid], centro = pontoLateral(p, mid, raio)
    const R = raio - p.muro - 1.5, h = alt(centro.x, centro.y)
    if (R > 6) {
      const m = new Matrix4().makeTranslation(centro.x, h, -centro.y)
      fixas.push(cilindro(R, 0.5, 0, 0.25, 0, 0x3f7a3a, 28).applyMatrix4(m), cilindro(R + 0.4, 0.45, 0, 0.2, 0, 0x9c9a94, 28).applyMatrix4(m))
      fixas.push(cilindro(4.2, 0.9, 0, 0.9, 0, 0xb7b3aa, 20).applyMatrix4(m), cilindro(3.7, 0.2, 0, 1.3, 0, 0x2f6fae, 20).applyMatrix4(m))
      fixas.push(bloco(1.6, 3, 1.6, 0, 2.8, 0, 0x8c8a84).applyMatrix4(m), bloco(0.9, 2.2, 0.7, 0, 5.4, 0, 0x6b7a5a).applyMatrix4(m))
      for (let a = 0; a < 6; a++) {
        const ang = a / 6 * Math.PI * 2, rr = R * 0.7
        const t = new Matrix4().makeTranslation(centro.x + Math.cos(ang) * rr, h + 0.5, -(centro.y + Math.sin(ang) * rr))
        fixas.push(cilindro(0.22, 3, 0, 1.5, 0, 0x5b4632, 6).applyMatrix4(t), cilindro(1.9, 3.4, 0, 4.5, 0, 0x2e5a2c, 7).applyMatrix4(t))
      }
      luzes.push(cilindro(3.4, 0.05, 0, 1.42, 0, 0x5fc8ff, 20).applyMatrix4(m)) // a água iluminada do chafariz
    }
  }

  // ── o viaduto por cima da Rua do Viaduto, com carros parados no trânsito ──
  const retaV = p.retas.find((x) => x.nome === "Rua do Viaduto")
  const carros: { m: Matrix4; cor: number; luz: boolean }[] = []
  if (retaV) {
    const V = C.viaduto, i = Math.round((retaV.ini + retaV.fim) / 2), z = alt(p.x[i], p.y[i])
    // até onde o tabuleiro vai de cada lado sem passar por cima de outro trecho
    const alcance = (lado: number) => { let d = p.muro + 10; while (d < 90 && sc.bloqueio(pontoLateral(p, i, lado * (d + 4)).x, pontoLateral(p, i, lado * (d + 4)).y)) d += 4; return d }
    const a = alcance(1), b = alcance(-1), comp = a + b, centro = (a - b) / 2
    const m = naRua(p, i, centro, z, Math.PI / 2) // o +x local atravessa a pista
    fixas.push(bloco(comp, 1.4, 2 * V.meia, 0, V.alto + 0.7, 0, 0x8b8e95).applyMatrix4(m))
    for (const s2 of [-1, 1]) fixas.push(bloco(comp, 1.1, 0.35, 0, V.alto + 1.95, s2 * (V.meia - 0.2), 0xa7aab0).applyMatrix4(m))
    for (const l of [p.muro + FAIXA_LIVRE + 1.5, -(p.muro + FAIXA_LIVRE + 1.5)]) {
      const pt = pontoLateral(p, i, l)
      if (sc.cabe(pt.x, pt.y)) fixas.push(bloco(1.6, V.alto, 2 * V.meia - 2, l - centro, V.alto / 2, 0, 0x777a81).applyMatrix4(m))
    }
    for (let x = -comp / 2 + 4; x < comp / 2 - 4; x += 7 + rnd() * 4) for (const faixa of [-1, 1]) {
      if (rnd() < 0.3) continue
      const mc = new Matrix4().makeRotationY(faixa > 0 ? 0 : Math.PI).setPosition(x, V.alto + 1.4, faixa * 2.8).premultiply(m)
      carros.push({ m: mc, cor: [0x64748b, 0x0ea5e9, 0xe2e8f0, 0xb91c1c, 0x1f2937, 0xeab308][Math.floor(rnd() * 6)], luz: true })
    }
  }
  // carros estacionados na calçada das quadras que têm vaga
  for (const v of vagas) for (const a of [-4, 4]) {
    if (rnd() < 0.35) continue
    const m = naRua(p, v.i + a, v.lado * v.dist, alt(p.x[v.i], p.y[v.i]))
    carros.push({ m, cor: [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xe2e8f0, 0x7c3aed, 0x1f2937][Math.floor(rnd() * 7)], luz: false })
  }
  if (carros.length) {
    // em blocos pelo chão: os de fora da câmera não vão para a placa (emBlocos)
    emBlocos(s, carroParado(), new MeshLambertMaterial({ vertexColors: true }), carros)
    // no viaduto o trânsito anda: farol na frente e lanterna atrás (cor própria)
    for (const c of carros) if (c.luz) for (const [x, cl] of [[2.16, 0xfff4d6], [-2.16, 0xff2a2a]] as const) for (const zz of [-0.6, 0.6]) luzes.push(bloco(0.05, 0.18, 0.35, x, 0.75, zz, cl).applyMatrix4(c.m))
  }

  // ── a calçada com o mobiliário: ponto de ônibus, banca, lixeira e hidrante, onde cabe ──
  for (let i = 60; i < p.n; i += 97) {
    const lado = rnd() < 0.5 ? 1 : -1, d = sc.limite(i, lado) + 0.4, q = pontoLateral(p, i, lado * (d + 1.5))
    if (!sc.cabe(q.x, q.y) || Math.abs(p.k[i]) > 1 / 300) continue
    const m = naRua(p, i, lado * (d + 1.2), alt(q.x, q.y), deFrente(lado))
    const tipo = Math.floor(rnd() * 3)
    if (tipo === 0) { // ponto de ônibus: cobertura, banco e o painel aceso
      fixas.push(bloco(4, 0.12, 1.8, 0, 2.6, 0, 0x3b4250).applyMatrix4(m), bloco(0.1, 2.6, 1.8, -1.9, 1.3, 0, 0x3b4250).applyMatrix4(m), bloco(2.8, 0.45, 0.5, 0, 0.45, -0.5, 0x6b7280).applyMatrix4(m))
      luzes.push(bloco(1.3, 1.9, 0.06, 1.3, 1.4, -0.85, 0xdff1ff).applyMatrix4(m))
    } else if (tipo === 1) { // banca de jornal
      fixas.push(bloco(3.2, 2.5, 2, 0, 1.25, 0, 0x1f6b3a).applyMatrix4(m), bloco(3.6, 0.15, 2.6, 0, 2.6, 0.2, 0x174f2b).applyMatrix4(m))
      luzes.push(bloco(2.6, 1.2, 0.05, 0, 1.5, 1.02, 0xfff1cf).applyMatrix4(m))
    } else { // lixeira e hidrante
      fixas.push(cilindro(0.3, 0.9, -1, 0.45, 0, 0xf97316, 8).applyMatrix4(m), cilindro(0.18, 0.7, 1, 0.35, 0, 0xd11a2a, 8).applyMatrix4(m))
    }
  }

  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [duro, sc.bloqueio]
}

/**
 * A vida em volta do Centro (estudo 22, frente 8; dono: "cenário vivo… que cria uma história
 * daquela terra"), sempre de noite: os morros com a favela acesa (a janela de TV piscando) e a antena
 * lá no alto; a avenida lá longe com o ônibus de janela acesa, os motoboys de baú, a viatura com o
 * giroflex e os carros; e o avião cruzando o céu. Fica longe das quadras: o `evitar` da cidade diz
 * que o resto é dela, então aqui vale só a distância da pista.
 */
export const vidaDaCidade: VidaDaTerra = (f) => {
  f.evitar = () => false
  morroDaFavela(f, 3)
  const carros = [0x64748b, 0x0ea5e9, 0xe2e8f0, 0xb91c1c, 0x1f2937, 0xeab308]
  f.estrada(620, 9, 0x2a2b30, [PECAS.onibus(0x1d6fb8, 0x15202b), PECAS.moto(0xd11a2a), PECAS.carro(carros[0]), PECAS.viatura(), PECAS.moto(0xf5c518), PECAS.carro(carros[3]), PECAS.onibus(0xe8e8e8, 0x15202b), PECAS.carro(carros[5])], 13, { de: 140, ate: 600, folga: 120 })
}

/** Uma faixa ao lado da pista só nas amostras de `ficam` (como `faixa` de fitas-da-pista.ts, mas rala:
 *  um quadro de uma amostra que fica até a seguinte, com a cor da primeira). */
function faixaRala(p: Pista, ficam: number[], de: (i: number) => number, ate: (i: number) => number, altura: number, ok: (i: number) => boolean, cor: (i: number) => number) {
  const pos: number[] = [], cores: number[] = [], uv: number[] = [], c = new Color()
  for (let k = 0; k < ficam.length; k++) {
    const i = ficam[k], j = ficam[(k + 1) % ficam.length]
    if (!ok(i) && !ok(j)) continue
    const a = pontoLateral(p, i, de(i)), b = pontoLateral(p, i, ate(i)), a2 = pontoLateral(p, j, de(j)), b2 = pontoLateral(p, j, ate(j))
    const h = altura + p.z[i], h2 = altura + p.z[j]
    const v = [[a.x, h, -a.y, de(i), i], [b.x, h, -b.y, ate(i), i], [a2.x, h2, -a2.y, de(j), j], [b2.x, h2, -b2.y, ate(j), j]]
    // a face para cima: do lado esquerdo (ate > de) a ordem é 0 2 1 / 1 2 3, do direito 0 1 2 / 1 3 2
    const ordem = ate(i) > de(i) ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]
    c.setHex(cor(i))
    for (const o of ordem) { pos.push(v[o][0], v[o][1], v[o][2]); uv.push(v[o][3], v[o][4]); cores.push(c.r, c.g, c.b) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("color", new Float32BufferAttribute(cores, 3))
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
