// AutoDash V4 — a rua do lobby (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da
// abertura"). No lugar da oficina escura com a linha vermelha, o carro escolhido parado numa esquina
// de Shibuya de noite, na chuva: a rua molhada devolvendo o neon, a viela que sai bem atrás do carro
// (o corredor de letreiros de pé sumindo na névoa roxa), as lojas acesas no térreo, gente de
// guarda-chuva passando na calçada, um carro que passa de vez em quando com os faróis acendendo a
// chuva e um letreiro com o neon falhando.
//
// É uma ESQUINA, não a cidade: as mesmas peças do Circuito de Shibuya (as fachadas instanciadas de
// predios-toquio.ts, o atlas das lojas de rua-toquio.ts, os letreiros de NEON_TOQUIO, a gente da
// torcida3d.ts com `anda`), montadas aqui num quarteirão só, sem
// mexer no que a pista monta. Cabe no celular: uma malha por material (as fachadas são UMA
// InstancedMesh, as lojas uma malha, os letreiros duas), e a chuva e a gente são uma chamada cada.
// Orçamento (lobby.test / rua-do-lobby.test): ≤ 60 chamadas de desenho e ≤ 120 mil triângulos com o
// carro e o reflexo.
//
// Coordenadas do Three, com o carro no meio (0, 0, 0) e a câmera da vitrine em +z olhando para -z:
// a rua principal corre em x (de -45 a 45), com meia largura `rua`; a calçada de lá vai até a
// fachada em z = -(rua + calcada); a viela sai dela em x = 0, para -z.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, LineSegments, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshPhongMaterial, Object3D, PlaneGeometry, PointLight, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace, ShaderMaterial, Vector3,
} from "three"
import type { Clima } from "./clima"
import { atlasDeLetreiros, carroParado, quadroDoAtlas } from "./cenario-cidade"
import { sorteio, texHalo } from "./cenario-pecas"
import { NEON_TOQUIO, VERTICAIS_TOQUIO } from "./cenario-toquio"
import type { Pista } from "./pista"
import { bloco, juntar } from "./posto-guincho3d"
import { FACHADA, type Fachada, type Predio, TONS_PREDIO, atributoDeFachada, caixaDePredio, luzDe, materialDePredios } from "./predios-toquio"
import { ATLAS_RUA, LOJAS_TOQUIO, caixaSem, fio, lojaDe, materialDaRua, pinturaNoChao, prisma, quadroDaRua, texRuaToquio, toldo } from "./rua-toquio"
import { type Assento, Torcida } from "./torcida3d"

export const RUA_DO_LOBBY = {
  /**
   * A noite de Shibuya: o fundo e a névoa. Azul-grafite quase preto (dono, 26/12: "muito roxo"):
   * os letreiros seguem coloridos, mas a cena fica neutra para a tinta do carro ler a cor de verdade.
   */
  fundo: 0x080a10,
  /** Meia largura da rua (m), a calçada, a altura do meio-fio, meia largura da viela e a calçada dela. */
  rua: 6.5, calcada: 3.4, meioFio: 0.15, beco: 4.2, calcadaBeco: 1.6,
  /** De onde até onde vai a rua (x) e até onde vai a viela (z). */
  ponta: 46, fundoBeco: 74,
  /** A caixa de um prédio (32 m, esticada por instância) e as alturas (m) que se sorteiam. */
  alturas: [16, 22, 32, 40, 54] as const, andar: 3.3,
  /** Gente andando na calçada (no aparelho leve, menos). */
  gente: { n: 30, leve: 14, vel: [1.0, 1.5] as const },
  /**
   * A chuva fininha: riscos numa caixa em volta do carro (a da pista anda com a câmera, que no lobby
   * fica longe do carro): quantos (no leve, menos), a caixa (meia largura, altura, de z a z), m/s e
   * o comprimento do risco.
   */
  chuva: { n: 700, leve: 260, meia: 15, alto: 10, z: [-12, 8] as const, vel: 9, risco: 0.42, vento: 0.9 },
  /** O carro que passa: m/s, a faixa (z), o meio comprimento do caminho, a espera entre um e outro (s) e o primeiro. */
  passa: { vel: 12.5, faixa: -3.7, ponta: 52, espera: [6, 13] as const, primeiro: 2.2, cor: [0x3b52c0, 0xdcdce2, 0xb0202e, 0x2f8f6a, 0xe8b020] as const },
  /** O letreiro que falha: s entre uma falha e outra, e quanto ela dura. */
  pisca: { cada: [4, 9] as const, dura: 0.7 },
}

/** A pista de mentira da torcida (ela só quer saber onde cada um está na pista; aqui não há pista). */
const SEM_PISTA = { n: 1, x: [0], y: [0], z: [0], rumo: [0], comprimento: 1000 } as unknown as Pista
const CHUVA: Clima = { estacao: "verao", tempo: "chuva" }

/** Atlas dos letreiros de pé (uma coluna por texto, as letras empilhadas), como os do Circuito de Shibuya. */
function atlasVertical(textos: readonly (readonly [string, string])[]): { tex: CanvasTexture; u: (k: number) => [number, number] } {
  const L = 64, A = 512, n = textos.length, cv = document.createElement("canvas"); cv.width = L * n; cv.height = A
  const x = cv.getContext("2d")!
  x.fillStyle = "#000000"; x.fillRect(0, 0, L * n, A)
  textos.forEach(([texto, cor], k) => {
    const letras = [...texto], passo = Math.min(58, (A - 36) / letras.length), y0 = (A - passo * letras.length) / 2
    x.globalAlpha = 0.55; x.strokeStyle = cor; x.lineWidth = 3; x.strokeRect(k * L + 5, 8, L - 10, A - 16); x.globalAlpha = 1
    x.font = `bold ${Math.floor(passo * 0.84)}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"
    letras.forEach((ch, j) => {
      const cx = k * L + L / 2, cy = y0 + passo * (j + 0.5)
      x.shadowColor = cor; x.shadowBlur = 12; x.fillStyle = cor; x.globalAlpha = 0.5; x.fillText(ch, cx, cy)
      x.globalAlpha = 1; x.shadowBlur = 3; x.fillText(ch, cx, cy)
      x.shadowBlur = 0; x.fillStyle = "#ffffff"; x.globalAlpha = 0.3; x.fillText(ch, cx, cy); x.globalAlpha = 1
    })
  })
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace
  return { tex, u: (k) => [k / n, (k + 1) / n] }
}

/** Um quadro de pé de `larg` × `alto` com a coluna `u` do atlas vertical, posto por `m`. */
function quadroDaColuna(larg: number, alto: number, u: [number, number], m: Matrix4): BufferGeometry {
  const g = new PlaneGeometry(larg, alto), uv = g.getAttribute("uv")
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) > 0.5 ? u[1] : u[0])
  return g.applyMatrix4(m)
}

/** Pinta a geometria numa cor por vértice. */
function tingir(g: BufferGeometry, cor: Color | number | string, f = 1): BufferGeometry {
  const c = new Color(cor).multiplyScalar(f), n = g.getAttribute("position").count, a = new Float32Array(3 * n)
  for (let k = 0; k < n; k++) { a[3 * k] = c.r; a[3 * k + 1] = c.g; a[3 * k + 2] = c.b }
  g.setAttribute("color", new Float32BufferAttribute(a, 3))
  return g
}

/**
 * Um borrão de luz (a textura do halo) com uv `u0..u1` ao longo: de 0,5 a 1 vai do miolo aceso à
 * borda apagada (o rastro da lanterna, o facho no chão); de 0 a 1, aceso no meio e apagado nas pontas.
 */
function borrao(larg: number, alto: number, u0: number, u1: number, cor: Color | number | string, f: number, m: Matrix4): BufferGeometry {
  const g = new PlaneGeometry(larg, alto), uv = g.getAttribute("uv")
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) > 0.5 ? u1 : u0)
  return tingir(g.applyMatrix4(m), cor, f)
}

/**
 * As poças: onde o asfalto é mais espelho (menos opaco por cima do reflexo). Branca, com a força no
 * alfa (o `map` do asfalto: o alfa dele multiplica a opacidade): seco quase cobre o reflexo, a poça deixa ver.
 */
function texPocas(): CanvasTexture {
  const N = 256, cv = document.createElement("canvas"); cv.width = cv.height = N
  const x = cv.getContext("2d")!, r = sorteio(707)
  x.fillStyle = "rgba(255,255,255,0.93)"; x.fillRect(0, 0, N, N)
  // as poças tiram alfa (destination-out), com a borda macia
  x.globalCompositeOperation = "destination-out"
  for (let k = 0; k < 12; k++) {
    const cx = r() * N, cy = r() * N, raio = 12 + r() * 26, g = x.createRadialGradient(0, 0, 0, 0, 0, raio)
    g.addColorStop(0, "rgba(0,0,0,0.42)"); g.addColorStop(1, "rgba(0,0,0,0)")
    x.fillStyle = g
    // a poça repete nas bordas (a textura repete no chão)
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.save(); x.translate(cx + dx, cy + dy); x.scale(1.7, 1); x.beginPath(); x.arc(0, 0, raio, 0, 7); x.fill(); x.restore() }
  }
  x.globalCompositeOperation = "source-over"
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(7, 9)
  return t
}

/** Um céu baixo aceso por baixo (a cidade na névoa: azul-ardósia, só um fio de calor perto do chão), atrás de tudo. */
function texCeu(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128
  const x = cv.getContext("2d")!, g = x.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, "#080a10"); g.addColorStop(0.55, "#121722"); g.addColorStop(0.85, "#252733"); g.addColorStop(1, "#1d1e28")
  x.fillStyle = g; x.fillRect(0, 0, 4, 128)
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace
  return t
}

/** Onde o carro que passa está e como (o caminho, a espera, o sentido). */
interface Passante { g: Group; luz: PointLight; x: number; sentido: number; espera: number; andando: boolean }

/**
 * A esquina montada: `refletido` vai no mundo da vitrine (o que o chão molhado reflete: as fachadas,
 * as lojas, os letreiros, o carro que passa); `resto` só na passada de cima (o chão, a calçada, a
 * gente, a chuva, os halos e os borrões de luz no molhado). `animar` a cada quadro.
 */
export class RuaDoLobby {
  readonly refletido = new Group()
  readonly resto = new Group()
  /** A cor do fundo e da névoa. */
  readonly fundo = RUA_DO_LOBBY.fundo
  /** O fundo mexe (gente, chuva, o carro que passa, o letreiro): a vitrine desenha todo quadro. */
  readonly anima: boolean
  private readonly torcida: Torcida
  private readonly chuva: ShaderMaterial | null
  private readonly passante: Passante
  private readonly pisca: MeshBasicMaterial
  private piscaEm: number
  private t = 0
  private readonly r = sorteio(2627)
  private readonly texturas: CanvasTexture[] = []
  /** O poste que acende a chuva (o foco 0 da chuva). */
  private readonly poste = new Vector3(-8.6, 6.3, -5.2)

  constructor({ leve, parado }: { leve: boolean; parado: boolean }) {
    this.anima = !parado
    const R = RUA_DO_LOBBY, rnd = sorteio(2626), fz = -(R.rua + R.calcada), xb = R.beco + R.calcadaBeco
    const chao: BufferGeometry[] = [], pintura: BufferGeometry[] = [], fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = []
    const daRua: BufferGeometry[] = [], placas: BufferGeometry[] = [], verticais: BufferGeometry[] = [], borroes: BufferGeometry[] = []
    const halos: number[] = [], coresHalo: number[] = [], cor = new Color()
    const halo = (x: number, y: number, z: number, c: Color | number | string, f = 1) => { cor.set(c); halos.push(x, y, z); coresHalo.push(cor.r * f, cor.g * f, cor.b * f) }
    /** O risco de uma luz no molhado: deitado no chão, de `z0` vindo para a câmera (`comp` m), `larg` de través. */
    const noMolhado = (x: number, z0: number, comp: number, larg: number, c: Color | number | string, f: number) => {
      borroes.push(borrao(comp, larg, 0, 1, c, f, new Matrix4().makeRotationY(Math.PI / 2).multiply(new Matrix4().makeRotationX(-Math.PI / 2)).setPosition(x, 0.012, z0 + comp / 2)))
    }

    // ── o chão: a calçada de lá (com o meio-fio), a da viela, a de cá, as faixas e a pintura ──
    const M = R.meioFio
    for (const s of [-1, 1]) {
      const w = R.ponta - xb, cx = s * (xb + w / 2)
      chao.push(bloco(w, M, R.calcada, cx, M / 2, -(R.rua + R.calcada / 2), 0x34323d))
      chao.push(bloco(w, M + 0.01, 0.22, cx, (M + 0.01) / 2, -R.rua - 0.11, 0x6a6874)) // o meio-fio
      // a calçada da viela, de cada lado, até o fundo
      const comp = R.fundoBeco - R.rua
      chao.push(bloco(R.calcadaBeco, M, comp, s * (R.beco + R.calcadaBeco / 2), M / 2, -(R.rua + comp / 2), 0x34323d))
      chao.push(bloco(0.2, M + 0.01, comp, s * (R.beco + 0.1), (M + 0.01) / 2, -(R.rua + comp / 2), 0x6a6874))
    }
    // a faixa de pedestre atravessando a boca da viela e a de través na rua, à esquerda
    for (let x = -R.beco + 0.5; x <= R.beco - 0.4; x += 1.05) pintura.push(bloco(0.55, 0.012, 2.6, x, 0.006, -R.rua - 1.6 + 0.1, 0xb9b8c2))
    for (let z = -R.rua + 0.6; z <= R.rua - 0.5; z += 1.05) pintura.push(bloco(2.8, 0.012, 0.55, -12.5, 0.006, z, 0xb9b8c2))
    // a linha do meio (tracejada), longe do carro
    for (let x = -R.ponta; x < R.ponta; x += 4) if (Math.abs(x + 1) > 5) pintura.push(bloco(2, 0.012, 0.14, x + 1, 0.006, 0, 0xb9b8c2))
    // o "pare" pintado na saída da viela, e a linha de parada
    daRua.push(pinturaNoChao(2.4, 2.4, ATLAS_RUA.pare, new Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, 0.014, -R.rua - 6.5), 0.5))
    pintura.push(bloco(R.beco * 2 - 0.4, 0.012, 0.3, 0, 0.006, -R.rua - 3.4, 0xb9b8c2))

    // ── os prédios: a fileira de lá da rua, as duas da viela e os altos de trás (o paredão) ──
    const lista: Predio[] = [], H0 = R.alturas[2]
    const novo = (x: number, z: number, rumo: number, larg: number, fundo: number, h: number, fachada: Fachada) => {
      const b: Predio = { x, y: -z, rumo, larg, fundo, cor: TONS_PREDIO[Math.floor(rnd() * TONS_PREDIO.length)], base: M, chao: 0, fachada, luz: luzDe(rnd), desloc: rnd(), alto: h / H0, esticar: h / H0 }
      lista.push(b)
      return b
    }
    const tipos: Fachada[] = [FACHADA.grade, FACHADA.escritorio, FACHADA.apartamento, FACHADA.zakkyo, FACHADA.zakkyo]
    /** As fachadas de frente para a rua ou para a viela (para as lojas e os letreiros). */
    const frentes: { m: Matrix4; larg: number; h: number; viela: boolean }[] = []
    for (const s of [-1, 1]) {
      let x = xb
      let antes = -1, esquina = 0
      while (x < R.ponta) {
        const larg = 6 + rnd() * 5.5, fundo = 12 + rnd() * 7, perto = x < 16
        const h = R.alturas[Math.min(4, Math.floor(rnd() * 4) + (perto ? 1 : 0))]
        let f = tipos[Math.floor(rnd() * tipos.length)]
        if (f === antes) f = tipos[(tipos.indexOf(f) + 1) % tipos.length]
        antes = f
        const cx = s * (x + larg / 2)
        novo(cx, fz - fundo / 2, 0, larg, fundo, h, f)
        if (!esquina) esquina = fundo
        frentes.push({ m: new Matrix4().makeTranslation(cx, M, fz + 0.04), larg, h, viela: false })
        x += larg + (rnd() < 0.2 ? 0.6 : 0)
      }
      // a viela: de frente para o meio dela (giro de ±90°), da esquina para o fundo
      // (o prédio da esquina, de frente para a rua, já entrou na fileira; a viela começa atrás dele)
      let z = fz - esquina
      antes = -1
      while (z > -R.fundoBeco) {
        const larg = 6 + rnd() * 5, fundo = 12 + rnd() * 6, h = R.alturas[1 + Math.floor(rnd() * 4)]
        let f = tipos[Math.floor(rnd() * tipos.length)]
        if (f === antes) f = tipos[(tipos.indexOf(f) + 1) % tipos.length]
        antes = f
        const cz = z - larg / 2
        novo(s * (xb + fundo / 2), cz, Math.PI / 2, larg, fundo, h, f)
        frentes.push({ m: new Matrix4().makeRotationY(-s * Math.PI / 2).setPosition(s * (xb - 0.04), M, cz), larg, h, viela: true })
        z -= larg
      }
    }
    // os altos de trás (a silhueta por cima da fileira de lá) e o fundo da viela
    for (let k = 0; k < 9; k++) {
      const x = -40 + k * 10 + (rnd() - 0.5) * 4
      if (Math.abs(x) < xb + 8) continue
      novo(x, fz - 24 - rnd() * 14, 0, 9 + rnd() * 6, 10 + rnd() * 6, 54 + rnd() * 40, rnd() < 0.5 ? FACHADA.escritorio : FACHADA.grade)
    }
    novo(0, -R.fundoBeco - 8, 0, R.beco * 2 + 10, 12, 60, FACHADA.departamento)
    const geoPredio = caixaDePredio(H0, R.andar)
    geoPredio.setAttribute("aFachada", atributoDeFachada(lista))
    const matPredio = materialDePredios()
    this.texturas.push(matPredio.map as CanvasTexture, matPredio.emissiveMap as CanvasTexture)
    const predios = new InstancedMesh(geoPredio, matPredio, lista.length)
    const o = new Object3D()
    lista.forEach((b, k) => {
      o.position.set(b.x, b.chao + b.base, -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, b.alto ?? 1, b.fundo); o.updateMatrix()
      predios.setMatrixAt(k, o.matrix); predios.setColorAt(k, cor.setHex(b.cor))
    })
    predios.computeBoundingSphere()
    this.refletido.add(predios)

    // ── o térreo: uma loja do atlas em cada fachada, o toldo nas que têm, e o risco dela no molhado ──
    const tonsToldo = [0xd11a2a, 0x1d5fd6, 0xf2c014, 0x0f8a5f, 0x7f3fbf, 0x2a2a30]
    for (const f of frentes) {
      const k = lojaDe(rnd()), L = LOJAS_TOQUIO[k]
      daRua.push(quadroDaRua(f.larg * 0.82, 3.2, ATLAS_RUA.lojas[k], f.m, k === 4 ? 0.45 : 1, 0, 1.75, 0.02))
      if (L.toldo) fixas.push(...toldo(f.larg * 0.86, tonsToldo[Math.floor(rnd() * tonsToldo.length)], f.m))
      const p = new Vector3(0, 1.6, 0.6).applyMatrix4(f.m)
      if (!f.viela) noMolhado(p.x, fz + 0.2, 5.5, f.larg * 0.5, L.cor, 0.16 * L.forca)
      else if (rnd() < 0.6) halo(p.x, 2.2, p.z, L.cor, 0.35 * L.forca)
    }
    // as máquinas de bebida na esquina, acesas, e as bicicletas
    {
      const m = new Matrix4().makeTranslation(-(xb + 1.7), M, fz + 0.45), n = 3
      fixas.push(caixaSem(n * 0.95, 1.85, 0.75, 0, 0.93, 0, 0xe8e8ec, "yZ").applyMatrix4(m))
      const r = ATLAS_RUA.maquinas[0]
      daRua.push(quadroDaRua(n * 0.95, 1.85, [r[0], r[1], r[0] + (r[2] - r[0]) * n / 3, r[3]], m, 1, 0, 0.93, 0.38))
      halo(-(xb + 1.7), 1.4, fz + 1.2, 0xdff0ff, 0.5)
      noMolhado(-(xb + 1.7), fz + 0.3, 4.5, 1.6, 0xdff0ff, 0.12)
      daRua.push(quadroDaRua(2.6, 1.3, ATLAS_RUA.bicicletas, new Matrix4().makeTranslation(xb + 5, M, fz + 0.9), 1, 0, 0.65, 0))
    }

    // ── neon: os letreiros na fachada (a fileira de lá) e os de pé na viela, de frente para a rua ──
    const atlas = atlasDeLetreiros(NEON_TOQUIO), vert = atlasVertical(VERTICAIS_TOQUIO)
    this.texturas.push(atlas.tex, vert.tex)
    frentes.forEach((f, k) => {
      if (f.viela) return
      if (rnd() < 0.78) {
        const n = (k * 5 + 1) % NEON_TOQUIO.length, larg = Math.min(f.larg * 0.86, 5.5 + rnd() * 3), alto = larg / 6.5
        const y = 4.8 + rnd() * Math.min(8, f.h - 8), m = new Matrix4().makeTranslation(0, y, 0.1).premultiply(f.m)
        placas.push(quadroDoAtlas(larg, alto, atlas.v(n), m))
        const p = new Vector3(0, y, 0.6).applyMatrix4(f.m)
        halo(p.x, p.y, p.z, NEON_TOQUIO[n][1], 0.8)
        noMolhado(p.x, fz + 0.3, 6.5, larg * 0.45, NEON_TOQUIO[n][1], 0.22)
      }
    })
    // os de pé da viela: saem da fachada para o meio dela, de frente para a câmera (lidos da rua)
    let nv = 0
    for (const s of [-1, 1]) for (let z = fz - 4; z > -R.fundoBeco + 6; z -= 7 + rnd() * 5) {
      const n = (nv++ * 7 + (s > 0 ? 3 : 0)) % VERTICAIS_TOQUIO.length, alto = 5 + rnd() * 6, y = 4 + alto / 2 + rnd() * 5
      const x = s * (xb - 1.2), m = new Matrix4().makeTranslation(x, y, z)
      verticais.push(quadroDaColuna(1.5, alto, vert.u(n), m))
      fixas.push(caixaSem(1.7, alto + 0.3, 0.1, x, y, z - 0.08, 0x1b1c22, "XxYy"))
      halo(x, y, z + 0.4, VERTICAIS_TOQUIO[n][1], 0.95)
      noMolhado(x * 0.8, z - 2, 6, 1.2, VERTICAIS_TOQUIO[n][1], 0.2)
    }

    // ── o letreiro grande na boca da viela, por cima dela (o que falha de vez em quando) ──
    const nPisca = NEON_TOQUIO.findIndex(([t]) => t === "DRIFT CLUB")
    const kPisca = nPisca < 0 ? 0 : nPisca
    const placaPisca = quadroDoAtlas(7.2, 1.15, atlas.v(kPisca), new Matrix4().makeTranslation(0, 7.4, fz - 1.4))
    fixas.push(caixaSem(7.6, 1.35, 0.14, 0, 7.4, fz - 1.5, 0x15161b, "y"))
    fixas.push(...fio(new Vector3(-xb, 9.4, fz - 1.5), new Vector3(-3.4, 8.1, fz - 1.5), 0.05, 0.04, new Vector3(0, 0, 1), 0x16171b, 2))
    fixas.push(...fio(new Vector3(xb, 9.4, fz - 1.5), new Vector3(3.4, 8.1, fz - 1.5), 0.05, 0.04, new Vector3(0, 0, 1), 0x16171b, 2))
    this.pisca = new MeshBasicMaterial({ map: atlas.tex, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
    const mPisca = new Mesh(placaPisca, this.pisca)
    this.refletido.add(mPisca)
    halo(0, 7.4, fz - 0.9, NEON_TOQUIO[kPisca][1], 1.1)
    noMolhado(0, fz - 0.6, 7, 3.4, NEON_TOQUIO[kPisca][1], 0.2)
    this.piscaEm = R.pisca.cada[0]

    // ── os postes de luz (um de cada lado da viela) e os fios atravessando a viela ──
    for (const s of [-1, 1]) {
      const x = s * 8.6, z = -R.rua - 0.5
      fixas.push(prisma(0.12, 0.09, 6.6, x, M, z, 0x5a5c62, 6), caixaSem(0.08, 0.08, 1.4, x, 6.5, z + 0.65, 0x3a3c42, "Zz"))
      luzes.push(tingir(new PlaneGeometry(0.5, 0.18).rotateX(Math.PI / 2).translate(x, 6.4, z + 1.25), 0xffe2b0))
      halo(x, 6.35, z + 1.25, 0xffd9a0, 1.1)
      noMolhado(x, z + 1, 5, 2.4, 0xffc890, 0.1)
    }
    for (let z = fz - 6; z > -R.fundoBeco + 10; z -= 14) {
      fixas.push(...fio(new Vector3(-xb + 0.2, 9 + rnd(), z), new Vector3(xb - 0.2, 9 + rnd(), z - 2), 0.8, 0.05, new Vector3(0, 0, 1), 0x16171b, 3))
    }

    // ── dois carros parados no meio-fio de lá ──
    const parados = new InstancedMesh(carroParado(), new MeshLambertMaterial({ vertexColors: true }), 2)
    ;([[-15.5, 0x9aa0aa], [17, 0x2b2f6a]] as const).forEach(([x, c], k) => {
      o.position.set(x, 0, -R.rua + 0.95); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix()
      parados.setMatrixAt(k, o.matrix); parados.setColorAt(k, cor.setHex(c))
    })
    parados.computeBoundingSphere()
    this.refletido.add(parados)

    // ── o céu baixo, aceso por baixo, no fundo de tudo ──
    const ceu = new Mesh(new PlaneGeometry(220, 70).translate(0, 30, -110), new MeshBasicMaterial({ map: texCeu(), fog: false, depthWrite: false }))
    ceu.renderOrder = -10
    this.refletido.add(ceu)

    // as malhas juntadas
    const mesh = (gs: BufferGeometry[], m: MeshBasicMaterial | MeshLambertMaterial, onde: Group) => { if (gs.length) { const x = new Mesh(juntar(gs), m); onde.add(x); return x } return null }
    const texRua = texRuaToquio()
    this.texturas.push(texRua)
    mesh(daRua, materialDaRua(texRua), this.refletido)
    mesh(fixas, new MeshLambertMaterial({ vertexColors: true }), this.refletido)
    mesh(luzes, new MeshBasicMaterial({ vertexColors: true }), this.refletido)
    const aditivo = (map: CanvasTexture) => new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
    mesh(placas, aditivo(atlas.tex), this.refletido)
    mesh(verticais, aditivo(vert.tex), this.refletido)

    // ── o que não reflete: o asfalto molhado (por cima do reflexo), a calçada, as faixas, os riscos de luz e os halos ──
    const pocas = texPocas()
    this.texturas.push(pocas)
    const asfalto = new Mesh(
      // da viela até atrás da câmera (no PC, com os painéis, ela recua uns 30 m)
      new PlaneGeometry(R.ponta * 2 + 40, R.fundoBeco + 110).rotateX(-Math.PI / 2).translate(0, 0, -(R.fundoBeco + 110) / 2 + 70),
      new MeshPhongMaterial({ color: 0x0f1014, specular: 0x464950, shininess: 38, transparent: true, map: pocas, opacity: 0.95 }),
    )
    asfalto.renderOrder = -1
    this.resto.add(asfalto)
    mesh([...chao], new MeshLambertMaterial({ vertexColors: true }), this.resto)
    mesh(pintura, new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), this.resto)
    const h0 = texHalo()
    this.texturas.push(h0)
    const riscos = mesh(borroes, new MeshBasicMaterial({ map: h0, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), this.resto)
    if (riscos) riscos.renderOrder = 1
    const gh = new BufferGeometry(); gh.setAttribute("position", new Float32BufferAttribute(halos, 3)); gh.setAttribute("color", new Float32BufferAttribute(coresHalo, 3))
    this.resto.add(new Points(gh, new PointsMaterial({ map: h0, vertexColors: true, size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false })))

    // ── gente de guarda-chuva na calçada de lá e na da viela (torcida3d, `anda`) ──
    const lugares: Assento[] = [], N = leve ? R.gente.leve : R.gente.n
    for (let k = 0; k < N; k++) {
      const v = R.gente.vel[0] + rnd() * (R.gente.vel[1] - R.gente.vel[0])
      // (dono, 30/12: "as pessoas do nada diminuem e somem ... no meio da faixa de pedestre") quem
      // anda só some onde não se vê: a calçada de lá vai de uma ponta da rua à outra (some fora da
      // tela), e a viela passeia indo e voltando, do fundo (na névoa) até perto da boca, sem sumir
      if (k % 3 === 2) {
        const s = rnd() < 0.5 ? -1 : 1, perto = R.rua + R.calcada + 3 + rnd() * 6, comp = R.fundoBeco - perto - rnd() * 10
        lugares.push({ x: s * (R.beco + 0.75), h: M, z: -perto, giro: 0, pe: true, anda: { comp, vel: v, vaiVolta: true } })
        continue
      }
      const vai = rnd() < 0.5, z = fz + 0.9 + rnd() * (R.calcada - 1.6)
      lugares.push({ x: vai ? -R.ponta : R.ponta, h: M, z, giro: vai ? -Math.PI / 2 : Math.PI / 2, pe: true, anda: { comp: R.ponta * 2, vel: v } })
    }
    this.torcida = new Torcida(lugares, SEM_PISTA, 41, CHUVA)
    this.resto.add(this.torcida.malha)

    // ── a chuva fininha em volta do carro (uma chamada; os postes e o farol de quem passa acendem os riscos) ──
    this.chuva = null
    if (this.anima) {
      const C = R.chuva, n = leve ? C.leve : C.n, pos = new Float32Array(n * 6), cr = sorteio(4243)
      for (let k = 0; k < n; k++) {
        const x = (cr() * 2 - 1) * C.meia, y = cr() * C.alto, z = C.z[0] + cr() * (C.z[1] - C.z[0])
        // as duas pontas do risco no mesmo lugar; o shader estica a de cima (o y da 2ª é 1 a mais, a marca)
        pos.set([x, y, z, x, y + 1000, z], k * 6)
      }
      const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3))
      const mat = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
        uniforms: { uT: { value: 0 }, uLuz0: { value: this.poste.clone() }, uLuz1: { value: new Vector3(-this.poste.x, this.poste.y, this.poste.z) }, uFarol: { value: new Vector3(0, -50, 0) } },
        vertexShader: /* glsl */ `
          uniform float uT; uniform vec3 uLuz0; uniform vec3 uLuz1; uniform vec3 uFarol;
          varying float vA;
          void main() {
            vec3 p = position;
            float topo = step(500.0, p.y);
            p.y -= topo * 1000.0;
            // cai e volta para cima da caixa; o vento empurra de lado
            p.y = mod(p.y - uT * ${C.vel.toFixed(1)}, ${C.alto.toFixed(1)});
            p.x += (${C.alto.toFixed(1)} - p.y) * ${(C.vento / C.vel).toFixed(3)};
            p += topo * vec3(${(C.risco * C.vento / C.vel).toFixed(3)}, ${C.risco.toFixed(2)}, 0.0);
            // aceso perto dos postes e na frente do farol de quem passa; no escuro, um fio quase invisível
            float l = 0.06 + 0.9 * exp(-0.06 * dot(p - uLuz0, p - uLuz0)) + 0.9 * exp(-0.06 * dot(p - uLuz1, p - uLuz1)) + 1.2 * exp(-0.05 * dot(p - uFarol, p - uFarol));
            vA = min(0.55, l * 0.45) * smoothstep(0.0, 0.8, p.y) * (1.0 - smoothstep(${(C.alto - 1).toFixed(1)}, ${C.alto.toFixed(1)}, p.y));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vA;
          void main() { gl_FragColor = vec4(vec3(0.78, 0.82, 0.95) * vA, vA); }`,
      })
      const riscosDeChuva = new LineSegments(g, mat)
      riscosDeChuva.frustumCulled = false
      riscosDeChuva.renderOrder = 3
      this.resto.add(riscosDeChuva)
      this.chuva = mat
    }

    // ── o carro que passa na rua, atrás do carro escolhido: a lataria, os faróis, as lanternas com o rastro e o facho no chão ──
    {
      const g = new Group(), corpo = new Mesh(carroParado(), new MeshLambertMaterial({ vertexColors: true, color: R.passa.cor[0], emissive: 0x121318 }))
      g.add(corpo)
      const ls: BufferGeometry[] = [], q = new Matrix4()
      for (const z of [-0.62, 0.62]) {
        ls.push(borrao(0.8, 0.8, 0, 1, 0xfff4e0, 1, q.makeTranslation(2.2, 0.66, z)))
        ls.push(borrao(0.55, 0.45, 0, 1, 0xff2a1a, 0.9, q.makeTranslation(-2.2, 0.72, z)))
        // o rastro da lanterna (a foto de exposição longa): do miolo aceso para trás, apagando
        ls.push(borrao(7, 0.16, 1, 0.5, 0xff2a1a, 0.55, q.makeTranslation(-2.2 - 3.5, 0.72, z)))
      }
      // o facho no asfalto molhado, na frente do carro
      ls.push(borrao(11, 3.6, 0.5, 1, 0xfff0d0, 0.32, new Matrix4().makeRotationX(-Math.PI / 2).setPosition(2.3 + 5.5, 0.03, 0)))
      g.add(new Mesh(juntar(ls), new MeshBasicMaterial({ map: h0, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })))
      // a luz do farol fica fora do grupo (que some entre uma passada e outra): o número de luzes da
      // cena não muda, e os materiais não recompilam quando o carro aparece
      const luz = new PointLight(0xfff0dd, 0, 16, 2)
      luz.position.set(-R.passa.ponta, 0.8, R.passa.faixa)
      this.refletido.add(luz)
      g.position.set(-R.passa.ponta, 0, R.passa.faixa)
      g.visible = false
      this.refletido.add(g)
      this.passante = { g, luz, x: -R.passa.ponta, sentido: 1, espera: R.passa.primeiro, andando: false }
    }
  }

  /** Um quadro: a gente anda, a chuva cai, o carro passa, o letreiro falha. */
  animar(dt: number) {
    if (!this.anima) return
    const R = RUA_DO_LOBBY
    this.t += dt
    this.torcida.animar([], dt, 0)
    // o carro que passa: espera, cruza a rua inteira e some na névoa
    const p = this.passante
    if (!p.andando) {
      p.espera -= dt
      if (p.espera <= 0) {
        p.andando = true; p.sentido = this.r() < 0.6 ? 1 : -1; p.x = -p.sentido * R.passa.ponta
        p.g.rotation.y = p.sentido > 0 ? 0 : Math.PI
        const corpo = p.g.children[0] as Mesh
        ;(corpo.material as MeshLambertMaterial).color.setHex(R.passa.cor[Math.floor(this.r() * R.passa.cor.length)])
        p.g.visible = true
      }
    } else {
      p.x += p.sentido * R.passa.vel * dt
      p.g.position.x = p.x
      // a luz do farol no carro escolhido: forte quando passa perto
      p.luz.position.x = p.x + p.sentido * 3
      p.luz.intensity = 28 * Math.max(0, 1 - Math.abs(p.luz.position.x) / 16)
      if (Math.abs(p.x) > R.passa.ponta) {
        p.andando = false; p.g.visible = false; p.luz.intensity = 0
        p.espera = R.passa.espera[0] + this.r() * (R.passa.espera[1] - R.passa.espera[0])
      }
    }
    // o neon que falha: aceso quase sempre; de tempos em tempos, umas piscadas rápidas
    this.piscaEm -= dt
    let a = 1
    if (this.piscaEm < 0) {
      const u = -this.piscaEm
      a = Math.sin(u * 47) > 0.2 || Math.sin(u * 13) > 0.6 ? 0.15 : 1
      if (u > R.pisca.dura) this.piscaEm = R.pisca.cada[0] + this.r() * (R.pisca.cada[1] - R.pisca.cada[0])
    }
    this.pisca.opacity = a
    // a chuva: cai (o tempo) e o farol de quem passa acende os riscos na frente dele
    const c = this.chuva
    if (c) {
      c.uniforms.uT.value = this.t % 1000
      ;(c.uniforms.uFarol.value as Vector3).set(p.andando ? p.x + p.sentido * 4 : 0, p.andando ? 0.9 : -50, R.passa.faixa)
    }
  }

  /** As texturas que o `soltar` da vitrine não pega (a luz das janelas, as poças). */
  destruir() {
    for (const t of this.texturas) t.dispose()
  }
}

/** Conta o que a cena desenha: chamadas e triângulos (instâncias contadas uma a uma). Para o orçamento. */
export function medirDesenho(raiz: Object3D): { chamadas: number; triangulos: number } {
  let chamadas = 0, triangulos = 0
  raiz.traverseVisible((o) => {
    const m = o as Mesh & { isPoints?: boolean; isLine?: boolean; isInstancedMesh?: boolean; count?: number }
    if (!(m as Mesh).isMesh && !m.isPoints && !m.isLine) return
    chamadas++
    if (m.isPoints || m.isLine) return
    const g = m.geometry as BufferGeometry & { instanceCount?: number }
    const n = g.index ? g.index.count / 3 : (g.getAttribute("position")?.count ?? 0) / 3
    const vezes = m.isInstancedMesh ? (m.count ?? 1) : Number.isFinite(g.instanceCount) ? (g.instanceCount as number) : 1
    triangulos += n * vezes
  })
  return { chamadas, triangulos }
}
