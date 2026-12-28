// AutoDash V4 — os prédios de Shibuya com cara própria (dono, 26/12: "falta cidade mais real, não
// só prédios repetidos, falta personalidade nos prédios e nas ruas"). Os prédios continuam sendo as
// mesmas caixas instanciadas (uma InstancedMesh por altura, a mesma chamada de desenho), mas cada
// um ganha um TIPO de fachada: uma coluna de um atlas de fachadas escolhida por instância, no
// shader (o atributo `aFachada`), sem triângulo a mais. Os tipos são os de Tóquio à noite:
//
// - grade: a janela de sempre, acesa aqui e ali;
// - escritório: vidro escuro com as faixas acesas de ponta a ponta em cada andar;
// - apartamento: as varandas (a laje de cada andar, o guarda-corpo e o ar-condicionado);
// - zakkyo: o prédio fino de lojas empilhadas (cada andar uma luz, as plaquinhas no vidro e a
//   escada de fora na quina); a parede do lado é cega, como a dos de verdade, colados no vizinho;
// - loja de departamento: o paredão de painel aceso de cima a baixo (o tipo inteiro numa altura);
// - coroa: as faixas de LED do topo dos escritórios (o recuo do alto);
// - parede cega: a lateral dos zakkyo, de concreto com cano e janelinha;
// - telhado: o teto de cima de todo prédio (as caixas do ar-condicionado, sem janela acesa).
//
// E cada prédio tem o quanto de luz acende (`luz`), a altura do andar deslocada (os andares de dois
// vizinhos não se alinham) e, nos do tipo loja de departamento, a textura esticada na altura dele.
import { comInteriores } from "./interiores"
import { BoxGeometry, type BufferAttribute, CanvasTexture, ClampToEdgeWrapping, InstancedBufferAttribute, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace } from "three"

/** Os tipos de fachada: a coluna de cada um no atlas. */
export const FACHADA = { grade: 0, escritorio: 1, apartamento: 2, zakkyo: 3, departamento: 4, coroa: 5, cega: 6, telhado: 7 } as const
export type Fachada = (typeof FACHADA)[keyof typeof FACHADA]
const COLUNAS = 8

/** Os tons das fachadas (multiplicam a textura): concreto, azulejo bege, tijolo, vidro, branco. */
export const TONS_PREDIO = [
  0x6c6f8c, 0x7d7590, 0x5e6a86, 0x8a8296, 0x4f5874, 0x9a90a2, 0x585070,
  0xb3a58f, 0x9c7c68, 0xc9c6bd, 0x7f8f9a, 0x8c9488, 0xa89a8a, 0x6a7280,
]

/** Um prédio (ou um recuo dele) na lista de uma altura. */
export interface Predio {
  x: number; y: number; rumo: number; larg: number; fundo: number; cor: number
  /** A altura do chão no pé do prédio (a do corpo, também nos recuos) e a da base acima dele: o recuo fica em cima do corpo. */
  chao: number; base: number
  /** Até onde vai o último recuo (m acima do chão), o quanto a caixa estica na altura (os marcos) e se um marco o tapou. */
  topo?: number; alto?: number; fora?: boolean; marco?: boolean
  /** Tipo de fachada, quanto da luz acende (0..1,3) e o deslocamento dos andares. */
  fachada: Fachada; luz: number; desloc: number
  /** Esticar a textura na altura (os andares ficam do tamanho certo num prédio esticado). */
  esticar?: number
}

/**
 * O tipo de fachada de um prédio de `k` (índice de TOQUIO.predios), `larg` m de frente, perto do
 * Cruzamento ou não, sem repetir o do vizinho (`antes`).
 */
export function fachadaDe(k: number, larg: number, perto: boolean, r: () => number, antes = -1): Fachada {
  const sorteia = (): Fachada => {
    const a = r()
    if (k >= 3) return perto && a < 0.14 ? FACHADA.departamento : a < 0.5 ? FACHADA.escritorio : a < 0.8 ? FACHADA.grade : FACHADA.apartamento
    if (k === 2) return perto && a < 0.14 ? FACHADA.departamento : a < 0.3 ? FACHADA.escritorio : a < 0.55 ? FACHADA.apartamento : a < 0.75 && larg < 12 ? FACHADA.zakkyo : FACHADA.grade
    if (k === 1) return a < 0.42 && larg < 13 ? FACHADA.zakkyo : a < 0.72 ? FACHADA.apartamento : FACHADA.grade
    return a < 0.55 ? FACHADA.zakkyo : a < 0.75 ? FACHADA.apartamento : FACHADA.grade
  }
  const f = sorteia()
  return f === antes ? sorteia() : f
}

/** O quanto acende: a maioria no meio, um ou outro quase apagado (o prédio velho) e uns bem acesos. */
export const luzDe = (r: () => number) => { const a = r(); return a < 0.1 ? 0.28 : a > 0.9 ? 1.25 : 0.6 + r() * 0.5 }

/** A caixa de um tipo de prédio: `h` m, a textura repetindo 8 andares de `andar` m, sem a face de baixo. */
export function caixaDePredio(h: number, andar: number): BoxGeometry {
  const g = new BoxGeometry(1, h, 1).translate(0, h / 2, 0)
  const uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * h / andar / 8)
  // sem a face de baixo (encostada no chão, ninguém vê): 2 triângulos a menos em cada prédio
  const ix = g.getIndex()!.array, sem = [...Array.from(ix).slice(0, 18), ...Array.from(ix).slice(24)]
  g.setIndex(sem); g.clearGroups()
  return g
}

/** O atributo por instância (tipo, luz, deslocamento, esticar) da lista de prédios. */
export function atributoDeFachada(lista: readonly Predio[]): InstancedBufferAttribute {
  const a = new Float32Array(4 * lista.length)
  lista.forEach((b, k) => { a[4 * k] = b.fachada; a[4 * k + 1] = b.luz; a[4 * k + 2] = b.desloc; a[4 * k + 3] = b.esticar ?? 1 })
  return new InstancedBufferAttribute(a, 4)
}

/**
 * O material dos prédios: o Lambert de sempre com a textura e a luz da janela, mais o remendo que
 * escolhe a coluna do atlas por instância (e a lateral cega dos zakkyo, o telhado no teto).
 */
export function materialDePredios(): MeshLambertMaterial {
  const [map, acesas] = texFachadasToquio()
  const m = new MeshLambertMaterial({ map, emissiveMap: acesas, emissive: 0xffffff })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aFachada;\nvarying float vLuz;")
      .replace("#include <uv_vertex>", `#include <uv_vertex>
	{
		float col = aFachada.x, esc = aFachada.w;
		// a lateral (a face de través da rua): o zakkyo é cego dos lados; a loja de departamento tem janela
		if (abs(normal.x) > 0.5 && col > 2.5 && col < 4.5) { col = col < 3.5 ? 6.0 : 0.0; esc = 1.0; }
		vec2 q = vec2((col + clamp(uv.x, 0.02, 0.98)) / ${COLUNAS}.0, uv.y * esc + aFachada.z);
		vLuz = aFachada.y;
		if (normal.y > 0.5) { q = vec2((7.0 + clamp(uv.x, 0.02, 0.98)) / ${COLUNAS}.0, uv.y); vLuz = 1.0; }
		vMapUv = q;
		vEmissiveMapUv = q;
	}`)
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLuz;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vLuz;")
  }
  m.customProgramCacheKey = () => "predios-toquio"
  // cada janela acesa abre para uma sala (interiores.ts): o atlas tem 8 colunas de 8 janelas
  return comInteriores(m, [8 * COLUNAS, 8], "emissivo")
}

/**
 * O atlas das fachadas: 8 colunas de 256 px (uma por tipo), cada uma com 8 andares de 32 px. Duas
 * telas: a cor da parede (multiplicada pelo tom do prédio) e a luz (o que acende de noite).
 */
export function texFachadasToquio(): [CanvasTexture, CanvasTexture] {
  const W = 256, H = 256, cvs = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = W * COLUNAS; c.height = H; return c })
  const [f, e] = cvs.map((c) => c.getContext("2d")!)
  let semente = 2614
  const a = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  e.fillStyle = "#000000"; e.fillRect(0, 0, W * COLUNAS, H)
  const quentes = ["#ffd58a", "#ffe2a8", "#fff1cf", "#ffb347"], frias = ["#a9dcff", "#cfe8ff", "#8fc7ff", "#e8f4ff"]
  const umaDe = (l: readonly string[]) => l[Math.floor(a() * l.length)]
  const ret = (c: CanvasRenderingContext2D, cor: string, x: number, y: number, w: number, h: number) => { c.fillStyle = cor; c.fillRect(x, y, w, h) }

  // 0 · grade: a janela quadrada de sempre
  {
    const X = FACHADA.grade * W
    ret(f, "#7a7e8a", X, 0, W, H)
    for (let andar = 0; andar < 8; andar++) {
      ret(f, "rgba(40,42,50,.35)", X, andar * 32 + 28, W, 4)
      for (let c = 0; c < 8; c++) {
        const x0 = X + c * 32 + 6, y0 = andar * 32 + 6, r = a()
        ret(f, "#1b2030", x0, y0, 20, 20); ret(f, "rgba(255,255,255,.08)", x0, y0, 20, 3)
        if (r < 0.42) {
          ret(e, umaDe(a() < 0.7 ? quentes : frias), x0, y0, 20, 20)
          if (a() < 0.35) ret(e, "#3a2a18", x0, y0, 20, 6 + a() * 8)
        } else if (r < 0.52) ret(e, "#26365a", x0, y0, 20, 20)
      }
    }
  }
  // 1 · escritório: vidro escuro, montantes finos e a faixa acesa de ponta a ponta em cada andar
  {
    const X = FACHADA.escritorio * W
    ret(f, "#39404e", X, 0, W, H)
    for (let andar = 0; andar < 8; andar++) {
      const y0 = andar * 32
      ret(f, "#252b38", X, y0 + 3, W, 21); ret(f, "rgba(160,190,230,.10)", X, y0 + 3, W, 4) // o vidro e o reflexo
      ret(f, "#6a7080", X, y0 + 26, W, 6) // o peitoril
      const r = a()
      if (r < 0.62) {
        // a faixa acesa: o andar inteiro ou um trecho dele (a sala vazia apagada)
        const ini = a() < 0.6 ? 0 : Math.floor(a() * 140), fim = a() < 0.6 ? W : ini + 60 + Math.floor(a() * (W - ini - 60))
        ret(e, a() < 0.75 ? umaDe(frias) : "#fff6dc", X + ini, y0 + 5, fim - ini, 18)
        ret(e, "rgba(0,0,0,.35)", X + ini, y0 + 5, fim - ini, 3) // o forro por cima da luz
      } else if (r < 0.75) ret(e, "#1c2a44", X, y0 + 5, W, 18)
    }
    for (let c = 0; c < W; c += 16) { ret(f, "#59606e", X + c, 0, 2, H); ret(e, "#000000", X + c, 0, 2, H) }
  }
  // 2 · apartamento: a laje de cada varanda, o guarda-corpo, a divisória entre os apês e o ar-condicionado
  {
    const X = FACHADA.apartamento * W
    ret(f, "#a8a398", X, 0, W, H)
    for (let andar = 0; andar < 8; andar++) {
      const y0 = andar * 32
      for (let u = 0; u < 4; u++) {
        const x0 = X + u * 64
        ret(f, "#1f2430", x0 + 6, y0 + 3, 52, 15) // a porta de vidro da varanda
        if (a() < 0.5) { ret(e, umaDe(a() < 0.6 ? quentes : frias), x0 + 6, y0 + 3, 52, 15); if (a() < 0.5) ret(e, "#5a3a1c", x0 + 6 + Math.floor(a() * 30), y0 + 3, 22, 15) } // a cortina
        ret(f, "#d8d8d0", x0 + 8 + Math.floor(a() * 36), y0 + 13, 12, 8) // o ar-condicionado no chão da varanda
        if (a() < 0.3) ret(f, "#e8e2f0", x0 + 30, y0 + 4, 18, 6) // a roupa no varal
      }
      ret(f, "#5d626b", X, y0 + 18, W, 7) // o guarda-corpo
      for (let c = 0; c < W; c += 5) ret(f, "#3d4149", X + c, y0 + 18, 1, 7)
      ret(f, "#d2cdc2", X, y0 + 25, W, 5) // a laje (a beira da varanda)
      for (let u = 0; u <= 4; u++) ret(f, "#c4bfb3", X + u * 64 - 2, y0, 4, 25) // a divisória
    }
  }
  // 3 · zakkyo: cada andar uma loja (luz de uma cor), plaquinhas no vidro e a escada de fora na quina
  {
    const X = FACHADA.zakkyo * W, cores = ["#ffd58a", "#ff8fc8", "#8fd8ff", "#fff1cf", "#c8a0ff", "#ffb070", "#a0ffcf"]
    ret(f, "#8a8478", X, 0, W, H)
    for (let andar = 0; andar < 8; andar++) {
      const y0 = andar * 32
      ret(f, "#1a1d26", X + 8, y0 + 5, 170, 20)
      if (a() < 0.75) {
        const c = umaDe(cores)
        ret(e, c, X + 8, y0 + 5, 170, 20)
        // as letras coladas no vidro (o nome do bar, do karaokê, do salão)
        for (let k = 0, x0 = X + 14 + Math.floor(a() * 40); k < 4 + Math.floor(a() * 4); k++, x0 += 14) ret(e, a() < 0.5 ? "#ffffff" : "#ff3f6e", x0, y0 + 9, 10, 10)
        if (a() < 0.4) ret(e, "#2a1a10", X + 8, y0 + 5, 170, 6) // a persiana meio baixa
      }
      ret(f, "#5a5650", X, y0 + 27, 186, 5) // a laje
      // a plaquinha de pé saindo da fachada, um andar sim outro não
      if (a() < 0.45) { ret(f, "#202024", X + 180, y0 + 2, 10, 26); ret(e, umaDe(cores), X + 181, y0 + 4, 8, 22) }
      // a escada de fora: o guarda-corpo, os degraus em diagonal e a lâmpada do patamar
      ret(f, "#3a3a40", X + 196, y0 + 2, 56, 28)
      for (let d = 0; d < 7; d++) ret(f, "#6d6d74", X + 200 + d * 7, y0 + 24 - d * 3, 8, 2)
      ret(f, "#55555c", X + 196, y0 + 26, 56, 3)
      if (a() < 0.7) ret(e, "#fff2c0", X + 244, y0 + 6, 5, 4)
    }
  }
  // 4 · loja de departamento: o paredão de painel aceso (o prédio inteiro numa altura só da textura)
  {
    const X = FACHADA.departamento * W
    ret(f, "#bdb5a8", X, 0, W, H)
    ret(f, "#1a1a20", X + 16, 14, W - 32, H - 46)
    const g = e.createLinearGradient(X, 14, X + W, H - 32)
    g.addColorStop(0, "#ff3fa4"); g.addColorStop(0.5, "#7a3cff"); g.addColorStop(1, "#3fd0ff")
    e.fillStyle = g; e.fillRect(X + 16, 14, W - 32, H - 46)
    // a imagem do painel: a modelo de perfil em silhueta e as faixas de texto (inventado)
    ret(e, "rgba(0,0,0,.55)", X + 40, 40, 70, 160)
    ret(e, "rgba(255,255,255,.85)", X + 130, 60, 96, 14); ret(e, "rgba(255,255,255,.6)", X + 130, 86, 70, 8); ret(e, "rgba(255,240,120,.9)", X + 130, 170, 90, 20)
    for (let k = 0; k < 30; k++) ret(e, "rgba(255,255,255,.25)", X + 16 + a() * (W - 40), 14 + a() * (H - 60), 3, 3)
    // embaixo, a faixa de vitrine e as janelas pequenas do térreo
    for (let c = 0; c < 8; c++) { ret(f, "#202430", X + c * 32 + 4, H - 28, 24, 22); ret(e, umaDe(quentes), X + c * 32 + 4, H - 28, 24, 22) }
  }
  // 5 · coroa: as faixas de LED do topo dos escritórios (o recuo aceso lá no alto)
  {
    const X = FACHADA.coroa * W, leds = ["#9ff5ff", "#ffffff", "#c77dff", "#ff3fbf", "#3fa9ff"]
    ret(f, "#2a2c34", X, 0, W, H)
    for (let y = 0; y < H; y += 8) {
      ret(f, "#3a3d48", X, y + 5, W, 2)
      if (a() < 0.55) ret(e, umaDe(leds), X, y + 5, W, 2)
    }
    for (let c = 0; c < W; c += 32) ret(e, "#000000", X + c, 0, 2, H)
  }
  // 6 · parede cega: o concreto da lateral, com o cano, a mancha da chuva e a janelinha do banheiro
  {
    const X = FACHADA.cega * W
    ret(f, "#77736c", X, 0, W, H)
    for (let k = 0; k < 14; k++) ret(f, "rgba(30,30,30,.12)", X + a() * W, 0, 6 + a() * 20, H) // a mancha escorrida
    ret(f, "#4a4c50", X + 210, 0, 5, H); ret(f, "#4a4c50", X + 40, 0, 3, H) // os canos
    for (let andar = 0; andar < 8; andar++) if (a() < 0.4) {
      const x0 = X + 60 + Math.floor(a() * 120), y0 = andar * 32 + 10
      ret(f, "#1b2030", x0, y0, 10, 10)
      if (a() < 0.5) ret(e, umaDe(frias), x0, y0, 10, 10)
    }
  }
  // 7 · telhado: o concreto do teto com as caixas do ar-condicionado e os respiros
  {
    const X = FACHADA.telhado * W
    ret(f, "#4c4d52", X, 0, W, H)
    for (let k = 0; k < 18; k++) { const x0 = X + a() * (W - 30), y0 = a() * (H - 20); ret(f, "#8d8f94", x0, y0, 22, 14); ret(f, "#2a2b30", x0 + 6, y0 + 3, 10, 8) }
    for (let k = 0; k < 10; k++) ret(f, "#36373c", X + a() * W, a() * H, 8, 8)
    ret(f, "#5e6066", X, 0, W, 4); ret(f, "#5e6066", X, H - 4, W, 4)
  }
  const tex = cvs.map((c) => { const t = new CanvasTexture(c); t.wrapS = ClampToEdgeWrapping; t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; return t })
  return tex as [CanvasTexture, CanvasTexture]
}
