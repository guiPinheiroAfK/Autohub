// AutoDash V4 — o cenário do Circuito de Shibuya (estudo 22, frente 3; dono, 26/12: "cidade pique
// Shibuya (inclusive tinha que ter uma track de Shibuya né?)… neon e pá, bgl bem legal"). Inspirado
// no centro de Tóquio à noite, sem loja, placa ou marca de verdade: o Cruzamento com as faixas de
// pedestre em diagonal e a multidão esperando nas quatro esquinas, prédios altos e finos colados
// uns nos outros, telões que trocam de anúncio, letreiros de neon (os de pé, na vertical, saindo da
// fachada), lanternas vermelhas na Rua das Lanternas, máquinas de bebida acesas na calçada, a linha
// elevada do trem por cima da reta Sob o Trilho (com o trem passando), o viaduto da Avenida Expressa
// e o chão molhado devolvendo o neon.
//
// Desempenho (o mesmo orçamento do Centro): o que se repete é `InstancedMesh` ou malha juntada de
// cor por vértice; uma textura de fachada para todos os prédios; nenhuma luz de verdade (janela,
// letreiro, telão e lanterna são cor própria do material, o brilho no chão é mancha aditiva). O que
// mexe (o anúncio do telão e o trem) anda no `onBeforeRender` da própria malha: um número por quadro,
// sem objeto novo.
import {
  AdditiveBlending, BoxGeometry, type BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, OctahedronGeometry, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, type Scene, SRGBColorSpace, Vector3,
} from "three"
import { pintarVertices } from "./feicao"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { FAIXA_LIVRE, atlasDeLetreiros, carroParado, deFrente, emBlocos, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { bloco, cilindro, juntar } from "./posto-guincho3d"
import { texFachadaNoite } from "./texturas"
import type { Andar } from "./torcida3d"
import { pontoDoVoo } from "./abertura"

/** Letreiros de neon na fachada (marcas inventadas ou palavras comuns) e a cor do tubo. */
export const NEON_TOQUIO = [
  ["KARAOKE 24H", "#3fa9ff"], ["RAMEN YOKOCHO", "#ff5a3f"], ["GAME CENTER", "#4dff88"], ["HOTEL NEON", "#c77dff"],
  ["SUSHI BAR", "#ff3fa4"], ["AUTODASH", "#ffd23f"], ["カフェ 夜", "#9ff5ff"], ["BAR TURBO", "#ff8a1f"],
  ["DRIFT CLUB", "#ff3f5e"], ["MANGÁ CAFÉ", "#ffe23f"], ["ネオン", "#ff3fbf"], ["TÓQUIO 24", "#3fe0ff"],
] as const

/** Os letreiros de pé (escritos de cima para baixo), saindo da fachada para a rua: palavras comuns. */
export const VERTICAIS_TOQUIO = [
  ["ラーメン", "#ff4060"], ["カラオケ", "#3fd0ff"], ["居酒屋", "#ffb13f"], ["ホテル", "#c77dff"], ["ゲーム", "#4dff88"], ["寿司", "#ff5ad1"],
  ["薬", "#3fffe0"], ["喫茶", "#ffd23f"], ["焼肉", "#ff6b3f"], ["本屋", "#9fb7ff"], ["二十四時間", "#ff3f5e"], ["音楽", "#3fa9ff"],
  ["夜", "#b78cff"], ["駐車場", "#7fd0ff"], ["DASH", "#ffd23f"], ["NEON", "#ff3fbf"],
] as const

export const TOQUIO = {
  /** Alturas (m) dos quatro tipos de prédio e a chance de cada um (mais altos e finos que os do Centro). */
  predios: [16, 32, 54, 92] as const, chance: [0.2, 0.34, 0.3, 0.16] as const,
  /** Andar (m): a textura repete 8 andares a cada ladrilho. */
  andar: 3.3,
  /** m entre um prédio e o outro ao longo da rua, e a frente de cada um (os de Tóquio são estreitos). */
  quadra: 9, frente: [7, 13] as const, fundo: [11, 19] as const,
  /** Perto do Cruzamento (m) os prédios são os mais altos e os telões nascem. */
  perto: 140,
  /** Poste: a cada `poste` m, trocando de lado. */
  poste: 30, altoPoste: 8, braco: 2.6,
  /** O largo do Cruzamento: meio lado da praça (m) e o comprimento das ruas que saem dela sem a pista. */
  praca: 24, braco_rua: 70,
  /** A linha do trem: altura do trilho, meia largura do tabuleiro e m entre os pórticos. */
  trilho: { alto: 10.5, meia: 4.6, porticos: 32 },
  /** O trem: carros, comprimento de cada um (m), velocidade (m/s) e a parada na estação (s). */
  trem: { carros: 5, carro: 19, vel: 17, parada: 9 },
  /** O viaduto da Avenida Expressa. */
  expressa: { alto: 9.5, meia: 8 },
  /** A multidão do Cruzamento: gente em cada esquina da praça. */
  gente: 55,
  /** Quanto o véu molhado escurece o asfalto (o neon brilha mais por cima). */
  veu: 0.22,
  /**
   * A cidade atrás da primeira fileira (dono, 26/12: "nível Tokyo Drift"): mais duas fileiras de
   * prédios, cada vez mais altos, com um beco de `beco` m entre uma e outra, e a chance de cada
   * quadra ter a 2ª e a 3ª fileira. Os tipos (índices de `predios`) que cada fileira sorteia.
   */
  atras: { beco: [3, 6] as const, chance: [0.9, 0.75] as const, tipos: [[1, 2, 2, 3], [2, 3, 3]] as const },
  /** Fração das quadras retas da primeira fileira que viram beco aceso (a vista entra até a 2ª fileira). */
  becos: 0.1,
  /** Letreiro no alto das fileiras de trás (por cima da primeira, o paredão de neon empilhado). */
  noAlto: 0.6,
  /**
   * O resto da cidade, das fileiras até a silhueta: m da pista onde começa e até onde vai, o lado
   * da quadra (m), a fração das quadras com prédio, o lado (m) de cada prédio, a partir de que
   * distância só nascem os altos, e de quantas em quantas amostras da pista se mede a distância.
   */
  longe: { de: 62, ate: 360, quadra: 32, ocupa: 0.62, lado: [12, 22] as const, alto: 170, amostra: 8, livreNoCruzamento: 140 },
  /** A luz vermelha que pisca no teto dos prédios a partir desta altura (m). */
  pisca: 54,
  /** Gente andando na calçada: chance de cada fachada ter gente, m/s mínimo e máximo. */
  calcada: { chance: 0.42, vel: [1.05, 1.6] as const },
  /** Quem atravessa as faixas do Cruzamento quando o sinal abre: gente por faixa e m/s. */
  travessia: { gente: 26, vel: [1.5, 1.95] as const },
}

/** Um quadro (dois triângulos) de `larg` × `alto`, de frente para +z (`adiante` m à frente), com a coluna `u` do atlas vertical. */
function quadroDaColuna(larg: number, alto: number, u: [number, number], m: Matrix4, adiante = 0): BufferGeometry {
  const g = new PlaneGeometry(larg, alto).translate(0, 0, adiante)
  const uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) > 0.5 ? u[1] : u[0])
  return g.applyMatrix4(m)
}

/** Atlas dos letreiros de pé: uma coluna por texto, as letras empilhadas, na cor do tubo sobre o preto (aditivo). */
function atlasVertical(textos: readonly (readonly [string, string])[]): { tex: CanvasTexture; u: (k: number) => [number, number] } {
  const L = 64, A = 512, n = textos.length, cv = document.createElement("canvas"); cv.width = L * n; cv.height = A
  const x = cv.getContext("2d")!
  x.fillStyle = "#000000"; x.fillRect(0, 0, L * n, A)
  textos.forEach(([texto, cor], k) => {
    const letras = [...texto], passo = Math.min(58, (A - 36) / letras.length), y0 = (A - passo * letras.length) / 2
    // a moldura de tubo em volta da placa e as letras com o brilho do vidro por baixo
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

/** Onde fica a torre do telão grande: m à frente do vértice do Cruzamento e à esquerda dele (< 0, à direita). */
const TORRE = { a: TOQUIO.praca + 14, l: -(TOQUIO.praca + 12) }

/** Quantos anúncios o telão tem (faixas da textura) e quantos segundos cada um fica. */
export const TELAO = { anuncios: 4, troca: 3.5 }

/**
 * Os anúncios dos telões (inventados): um por faixa da textura, de cima para baixo. O telão mostra
 * uma faixa e troca de anúncio deslocando a textura (TELAO.troca), sem desenhar nada de novo.
 */
function texTelao(): CanvasTexture {
  const W = 512, H = 256, cv = document.createElement("canvas"); cv.width = W; cv.height = H * TELAO.anuncios
  const x = cv.getContext("2d")!
  const fundo = (k: number, a: string, b: string) => {
    const g = x.createLinearGradient(0, k * H, W, (k + 1) * H); g.addColorStop(0, a); g.addColorStop(1, b)
    x.fillStyle = g; x.fillRect(0, k * H, W, H)
  }
  const texto = (t: string, px: number, cx: number, cy: number, cor: string, sombra = "#000000") => {
    x.font = `900 italic ${px}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"
    x.shadowColor = sombra; x.shadowBlur = 10; x.fillStyle = cor; x.fillText(t, cx, cy); x.shadowBlur = 0
  }
  // 1: o jogo, com riscos de velocidade
  fundo(0, "#ff2d95", "#3a0ca3")
  x.fillStyle = "rgba(255,255,255,.18)"
  for (let k = 0; k < 14; k++) x.fillRect(0, 20 + k * 17, 120 + ((k * 73) % 300), 3)
  texto("AUTODASH", 96, W / 2, 112, "#ffffff", "#ff2d95"); texto("V4 · 夜の走り", 40, W / 2, 190, "#ffe23f")
  // 2: o carro de perfil, em silhueta, num pôr do sol de neon
  fundo(1, "#00d1ff", "#0b1d51")
  x.fillStyle = "#0b0b14"
  x.beginPath(); x.moveTo(90, H + 190); x.lineTo(130, H + 150); x.lineTo(220, H + 132); x.lineTo(300, H + 104); x.lineTo(360, H + 108); x.lineTo(430, H + 150); x.lineTo(440, H + 190); x.closePath(); x.fill()
  for (const cx of [165, 380]) { x.beginPath(); x.arc(cx, H + 192, 26, 0, 7); x.fill() }
  texto("TURBO NIGHT", 54, W / 2, H + 50, "#ffffff", "#00d1ff")
  // 3: a corrida da noite, com a bandeira quadriculada
  fundo(2, "#111111", "#2b2b2b")
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.fillStyle = "#f4f4f4"; x.fillRect(i * 32, 2 * H + 196 + j * 15, 32, 15) }
  texto("レース", 110, W / 2, 2 * H + 96, "#ff3f5e", "#ff3f5e")
  // 4: karaokê, com notas e estrelas
  fundo(3, "#7b2ff7", "#f107a3")
  texto("♪ KARAOKE ♪", 72, W / 2, 3 * H + 100, "#ffffff", "#7b2ff7"); texto("24H · 音楽", 44, W / 2, 3 * H + 186, "#ffe23f")
  x.fillStyle = "#ffffff"
  for (let k = 0; k < 18; k++) x.fillRect((k * 97) % W, 3 * H + ((k * 53) % H), 3, 3)
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.wrapT = RepeatWrapping
  return tex
}

/** Faixa `v` (de baixo para cima) do anúncio `k` na textura do telão. */
const faixaDoAnuncio = (k: number): [number, number] => { const n = TELAO.anuncios, j = ((k % n) + n) % n; return [1 - (j + 1) / n, 1 - j / n] }

/** Uma mancha de luz deitada no chão (Three), `comp` ao longo do giro `ang` e `larg` de través, com a cor por vértice. */
function manchaNoChao(x: number, h: number, z: number, comp: number, larg: number, ang: number, cor: Color): BufferGeometry {
  const g = new PlaneGeometry(comp, larg).rotateX(-Math.PI / 2).rotateY(ang).translate(x, h, z)
  const n = g.getAttribute("position").count, c = new Float32Array(3 * n)
  for (let k = 0; k < n; k++) { c[3 * k] = cor.r; c[3 * k + 1] = cor.g; c[3 * k + 2] = cor.b }
  g.setAttribute("color", new Float32BufferAttribute(c, 3))
  return g
}

/** Pinta a geometria toda numa cor só (por vértice), já com a força do brilho. */
function tingir(g: BufferGeometry, cor: Color): BufferGeometry {
  const n = g.getAttribute("position").count, c = new Float32Array(3 * n)
  for (let k = 0; k < n; k++) { c[3 * k] = cor.r; c[3 * k + 1] = cor.g; c[3 * k + 2] = cor.b }
  g.setAttribute("color", new Float32BufferAttribute(c, 3))
  return g
}

/** O vértice do Cruzamento: onde as duas ruas retas se encontrariam, e o rumo da que chega. */
export function verticeDoCruzamento(p: Pista): { x: number; y: number; rumo: number } | null {
  const c = p.curvas.find((q) => q.nome === "Cruzamento")
  if (!c) return null
  const h = p.rumo[c.ini], d = c.raio * Math.tan(Math.abs(p.rumo[(c.fim + 1) % p.n] - h) / 2)
  return { x: p.x[c.ini] + Math.cos(h) * d, y: p.y[c.ini] + Math.sin(h) * d, rumo: h }
}

export function toquio(s: Scene, p: Pista, alt: Altura): ((x: number, y: number) => boolean)[] {
  const rnd = sorteio(2612), o = new Object3D(), viz = vizinhanca(p), T = TOQUIO, cor = new Color()
  const fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = [], noChao: BufferGeometry[] = [], brilhos: BufferGeometry[] = []
  const halos: number[] = [], coresHalo: number[] = []
  const halo = (x: number, h: number, z: number, c: Color, f = 1) => { halos.push(x, h, z); coresHalo.push(c.r * f, c.g * f, c.b * f) }
  /** O reflexo de uma luz no asfalto molhado: um risco de través, da beira para o meio da pista. */
  const reflexo = (i: number, lado: number, larg: number, c: Color, forca: number) => {
    const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado * p.meia * 0.45)
    brilhos.push(manchaNoChao(q.x, p.z[j] + 0.02, -q.y, p.meia * 1.5, larg, p.rumo[j] + Math.PI / 2, cor.copy(c).multiplyScalar(forca)))
  }

  // ── o Cruzamento: a praça, as ruas que saem dela, as faixas em diagonal e a multidão ──
  const v = verticeDoCruzamento(p)
  const Q = T.praca
  const naPraca = (x: number, y: number) => {
    if (!v) return false
    const ux = Math.cos(v.rumo), uy = Math.sin(v.rumo), dx = x - v.x, dy = y - v.y
    const a = dx * ux + dy * uy, l = -dx * uy + dy * ux // à frente do vértice e à esquerda dele
    const caixa = Math.abs(a) < Q + 2 && Math.abs(l) < Q + 2
    // as duas ruas que continuam além da praça (a leste e ao sul de quem chega), sem a pista
    const ruaFrente = a > 0 && a < Q + T.braco_rua && Math.abs(l) < 9
    const ruaDireita = l < 0 && l > -(Q + T.braco_rua) && Math.abs(a) < 9
    return caixa || ruaFrente || ruaDireita
  }
  // a torre do telão grande, na esquina de fora da praça: o chão dela é só dela
  const torre = v ? { x: v.x + Math.cos(v.rumo) * TORRE.a - Math.sin(v.rumo) * TORRE.l, y: v.y + Math.sin(v.rumo) * TORRE.a + Math.cos(v.rumo) * TORRE.l } : null
  const naTorre = (x: number, y: number) => !!torre && Math.hypot(x - torre.x, y - torre.y) < 15
  const duro = () => false
  const sc = guardarSocorro(p, duro, viz)
  const cabe = (x: number, y: number) => sc.cabe(x, y) && !naPraca(x, y) && !naTorre(x, y)
  const cabeRet = (cx: number, cy: number, h: number, larg: number, fundo: number) => {
    const ux = Math.cos(h), uy = Math.sin(h), vx = -uy, vy = ux
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) for (const b of [-0.5, -0.25, 0, 0.25, 0.5]) {
      if (!cabe(cx + ux * a * larg + vx * b * fundo, cy + uy * a * larg + vy * b * fundo)) return false
    }
    return true
  }
  const pistaPerto = (x: number, y: number, folga: number) => { const q = viz.perto(x, y, folga + 2); return !!q && Math.abs(q.lado) < folga }

  if (v) {
    const m = new Matrix4().makeRotationY(v.rumo).setPosition(v.x, alt(v.x, v.y) - 0.012, -v.y)
    // o asfalto da praça e das ruas que saem dela, um palmo abaixo da pista (ela fica por cima)
    fixas.push(bloco(2 * Q, 0.01, 2 * Q, 0, 0, 0, 0x22232a).applyMatrix4(m))
    fixas.push(bloco(T.braco_rua, 0.01, 16, Q + T.braco_rua / 2, 0, 0, 0x22232a).applyMatrix4(m))
    fixas.push(bloco(16, 0.01, T.braco_rua, 0, 0, Q + T.braco_rua / 2, 0x22232a).applyMatrix4(m)) // +z local é a direita
    // as faixas de pedestre: as quatro em volta da praça (de través em cada rua) e as duas diagonais
    const listra = (cx: number, cz: number, ang: number, comp: number) =>
      noChao.push(new PlaneGeometry(comp, 0.6).rotateX(-Math.PI / 2).rotateY(ang).translate(cx, 0, cz).applyMatrix4(new Matrix4().makeRotationY(v.rumo).setPosition(v.x, alt(v.x, v.y) + 0.013, -v.y)))
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // a faixa atravessa a rua do lado (ax, az) da praça: as listras vão de lado a lado
      for (let t = -Q + 2; t <= Q - 2; t += 1.25) listra(ax * (Q - 2.5) + az * t, az * (Q - 2.5) + ax * t, ax ? 0 : Math.PI / 2, 4)
    }
    for (const d of [1, -1]) {
      // a diagonal anda na direção (c, sn) da praça; as listras ficam de través nela
      const c = Math.SQRT1_2, sn = d * Math.SQRT1_2, L = 2 * Math.SQRT2 * (Q - 5)
      for (let t = -L / 2; t <= L / 2; t += 1.25) listra(c * t, sn * t, Math.atan2(-c, -sn), 4.2)
    }
    // a multidão nas quatro esquinas da praça, esperando o sinal, de frente para o meio dela
    const lugares: Vector3[] = [], giros: number[] = []
    const ux = Math.cos(v.rumo), uy = Math.sin(v.rumo)
    for (const [sa, sl] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      for (let k = 0; k < T.gente; k++) {
        const a = sa * (Q + 1 + rnd() * 7), l = sl * (Q + 1 + rnd() * 7)
        const x = v.x + ux * a - uy * l, y = v.y + uy * a + ux * l
        if (!sc.cabe(x, y) || pistaPerto(x, y, p.muro + 1)) continue
        lugares.push(new Vector3(x, alt(x, y), -y))
        giros.push(Math.atan2(x - v.x, v.y - y) + (rnd() - 0.5) * 0.8) // o -z da pessoa olha para o meio da praça
      }
    }
    if (lugares.length) { const g = new Object3D(); g.userData = { lugares, giros, emPe: true }; s.add(g) }
  }

  // ── prédios: altos e finos, colados; uma textura de fachada para todos ──
  const [fachada, acesas] = texFachadaNoite()
  const tipos = T.predios.map((h) => {
    const g = new BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = g.getAttribute("uv") as BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * h / T.andar / 8)
    // sem a face de baixo (encostada no chão, ninguém vê): 2 triângulos a menos em cada prédio
    const ix = g.getIndex()!.array, sem = [...Array.from(ix).slice(0, 18), ...Array.from(ix).slice(24)]
    g.setIndex(sem); g.clearGroups()
    return { h, g, lista: [] as { x: number; y: number; rumo: number; larg: number; fundo: number; cor: number }[] }
  })
  const CORES = [0x6c6f8c, 0x7d7590, 0x5e6a86, 0x8a8296, 0x4f5874, 0x9a90a2, 0x585070]
  const fachadas: { i: number; lado: number; dist: number; larg: number; h: number; perto: boolean }[] = []
  const vagas: { i: number; lado: number; dist: number }[] = []
  /** As fileiras de trás (2ª e 3ª): a frente delas e quanto a da frente tapa (`na frente`, m; 0 no beco). */
  const deTras: { i: number; lado: number; dist: number; larg: number; h: number; naFrente: number }[] = []
  const becos: { i: number; lado: number; dist: number; larg: number }[] = []
  /** O chão de cada prédio (para quem anda não atravessar parede). */
  const chaos: { x: number; y: number; ux: number; uy: number; larg: number; fundo: number }[] = []
  // o que é novo (fileiras de trás, becos, gente andando) sorteia à parte: a primeira fileira fica como era
  const rnd2 = sorteio(2613)
  const ds = p.comprimento / p.n
  const pertoDoCruzamento = (x: number, y: number) => !!v && Math.hypot(x - v.x, y - v.y) < T.perto
  // o caminho do helicóptero da abertura (abertura.ts): prédio de trás nenhum fica mais alto que ele ali
  const voo = v ? Array.from({ length: 21 }, (_, k) => pontoDoVoo(v, k / 20)) : []
  const tetoNoVoo = (x: number, y: number, raio: number) => {
    let teto = Infinity
    for (const [cx, cy, ch] of voo) if (Math.hypot(x - cx, y - cy) < raio + 16) teto = Math.min(teto, ch - 6)
    return teto
  }
  const porPredio = (k0: number, x: number, y: number, rumo: number, larg: number, fundo: number) => {
    let k = k0
    const teto = tetoNoVoo(x, y, Math.hypot(larg, fundo) / 2)
    while (k >= 0 && T.predios[k] > teto) k--
    if (k < 0) return false
    tipos[k].lista.push({ x, y, rumo, larg, fundo, cor: CORES[Math.floor(rnd2() * CORES.length)] })
    chaos.push({ x, y, ux: Math.cos(rumo), uy: Math.sin(rumo), larg, fundo })
    return T.predios[k]
  }
  /** As fileiras de trás da quadra (i, lado), a partir de `d0` m da pista, atrás de um prédio de `hFrente` m. */
  const fileirasDeTras = (i: number, lado: number, d0: number, hFrente: number, perto: boolean) => {
    let d = d0, alto = hFrente
    for (let f = 0; f < 2; f++) {
      if (rnd2() > T.atras.chance[f]) return
      const larg = T.frente[0] + rnd2() * (T.frente[1] - T.frente[0]) + 2, fundo = T.fundo[0] + rnd2() * (T.fundo[1] - T.fundo[0])
      const opcoes = T.atras.tipos[f], k0 = opcoes[Math.floor(rnd2() * opcoes.length)], k = perto ? 3 : k0
      d += T.atras.beco[0] + rnd2() * (T.atras.beco[1] - T.atras.beco[0])
      // um pouco para o lado: a de trás não fica alinhada com a da frente (as frestas mostram mais longe)
      const j = i + Math.round((rnd2() - 0.5) * 6 / ds)
      const c = pontoLateral(p, j, lado * (d + fundo / 2)), h = p.rumo[((j % p.n) + p.n) % p.n]
      if (!cabeRet(c.x, c.y, h, larg, fundo)) return
      const hp = porPredio(k, c.x, c.y, h, larg, fundo)
      if (hp === false) return
      deTras.push({ i: j, lado, dist: d, larg, h: hp, naFrente: alto })
      alto = Math.max(alto, hp)
      d += fundo
    }
  }
  for (let i = 0; i < p.n; i += T.quadra) for (const lado of [1, -1]) {
    const larg = T.frente[0] + rnd() * (T.frente[1] - T.frente[0]), fundo = T.fundo[0] + rnd() * (T.fundo[1] - T.fundo[0]), r = rnd()
    const lim = sc.limite(i, lado)
    const comVaga = Math.abs(p.k[i]) < 1 / 300 && rnd() < 0.22
    const dist = lim + 1 + (comVaga ? 3 : 0) + rnd() * 0.7 // o recuo varia: duas fachadas vizinhas não ficam no mesmo plano
    const c = pontoLateral(p, i, lado * (dist + fundo / 2)), h = p.rumo[i]
    if (!cabeRet(c.x, c.y, h, larg, fundo)) continue
    // perto do Cruzamento só os dois mais altos (o paredão de telões)
    const perto = pertoDoCruzamento(c.x, c.y)
    let k = 0, acc = T.chance[0]
    while (r > acc && k < 3) acc += T.chance[++k]
    if (perto) k = Math.max(2, k)
    // no caminho do helicóptero da abertura o prédio fica mais baixo que ele
    for (const teto = tetoNoVoo(c.x, c.y, Math.hypot(larg, fundo) / 2); k > 0 && T.predios[k] > teto;) k--
    const corDaFrente = CORES[Math.floor(rnd() * CORES.length)]
    // o beco: a quadra reta fica sem o prédio da frente, e a vista entra até as fileiras de trás
    if (!perto && !comVaga && Math.abs(p.k[i]) < 1 / 400 && rnd2() < T.becos) {
      becos.push({ i, lado, dist, larg })
      fileirasDeTras(i, lado, dist + fundo, 0, false)
      continue
    }
    tipos[k].lista.push({ x: c.x, y: c.y, rumo: h, larg, fundo, cor: corDaFrente })
    chaos.push({ x: c.x, y: c.y, ux: Math.cos(h), uy: Math.sin(h), larg, fundo })
    fachadas.push({ i, lado, dist, larg, h: T.predios[k], perto })
    if (comVaga) vagas.push({ i, lado, dist: lim + 1.4 })
    fileirasDeTras(i, lado, dist + fundo, T.predios[k], perto)
  }
  // ── o resto da cidade: do fim das fileiras até a silhueta do horizonte, quadras de prédios por
  // toda parte (dono, 26/12: "quando a câmera sobe de Shibuya... tem um vazio ali na cidade") ──
  {
    const F = T.longe, amostras: number[] = []
    for (let i = 0; i < p.n; i += F.amostra) amostras.push(i)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const i of amostras) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
    for (let gx = x0 - F.ate; gx <= x1 + F.ate; gx += F.quadra) for (let gy = y0 - F.ate; gy <= y1 + F.ate; gy += F.quadra) {
      const x = gx + (rnd2() - 0.5) * F.quadra * 0.5, y = gy + (rnd2() - 0.5) * F.quadra * 0.5
      let d = Infinity, perto = 0
      for (const i of amostras) { const dd = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (dd < d) { d = dd; perto = i } }
      d = Math.sqrt(d)
      if (d < F.de || d > F.ate || rnd2() > F.ocupa) continue
      // em volta do Cruzamento fica o voo do helicóptero da abertura (abertura.ts, raio de 78 m a 58 m de altura)
      if (!cabe(x, y) || (v && Math.hypot(x - v.x, y - v.y) < F.livreNoCruzamento)) continue
      const larg = F.lado[0] + rnd2() * (F.lado[1] - F.lado[0]), fundo = F.lado[0] + rnd2() * (F.lado[1] - F.lado[0])
      const h = p.rumo[perto], ux = Math.cos(h), uy = Math.sin(h)
      // não entra em prédio de fileira (os cantos e o meio)
      let livre = true
      for (const [a, b] of [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
        const px = x + ux * a * larg - uy * b * fundo, py = y + uy * a * larg + ux * b * fundo
        if (chaos.some((c) => { const dx = px - c.x, dy = py - c.y; if (Math.abs(dx) > 35 || Math.abs(dy) > 35) return false; return Math.abs(dx * c.ux + dy * c.uy) < c.larg / 2 + 1 && Math.abs(-dx * c.uy + dy * c.ux) < c.fundo / 2 + 1 })) { livre = false; break }
      }
      if (!livre) continue
      // mais longe, mais alto (o miolo de Tóquio sobe para o horizonte)
      const k = d > F.alto ? (rnd2() < 0.55 ? 3 : 2) : (rnd2() < 0.5 ? 2 : 1 + Math.floor(rnd2() * 3))
      porPredio(Math.min(3, k), x, y, h, larg, fundo)
    }
  }
  const matPredio = new MeshLambertMaterial({ map: fachada, emissiveMap: acesas, emissive: 0xffffff })
  for (const t of tipos) {
    if (!t.lista.length) continue
    const m = new InstancedMesh(t.g, matPredio, t.lista.length)
    t.lista.forEach((b, k) => {
      o.position.set(b.x, alt(b.x, b.y), -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, 1, b.fundo); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(b.cor))
    })
    s.add(m)
  }

  // ── o térreo: lojas acesas, toldos coloridos e máquinas de bebida na calçada ──
  const tons = [0xf4f8ff, 0xfff1cf, 0xcfe8ff, 0xffd0e8, 0xd8ffe8, 0xffe2a8]
  const toldos = [0xd11a2a, 0x1d5fd6, 0xf2c014, 0x0f8a5f, 0x7f3fbf, 0x2a2a30]
  for (const f of fachadas) {
    const z = alt(p.x[f.i], p.y[f.i])
    const m = naRua(p, f.i, f.lado * (f.dist - 0.1), z, deFrente(f.lado))
    cor.setHex(tons[Math.floor(rnd() * tons.length)]).multiplyScalar(0.9)
    luzes.push(tingir(new PlaneGeometry(f.larg * 0.82, 3).translate(0, 1.7, 0.02).applyMatrix4(m), cor)) // só a frente: de trás é parede
    fixas.push(bloco(f.larg * 0.86, 0.12, 1.4, 0, 3.4, 0.7, toldos[Math.floor(rnd() * toldos.length)]).applyMatrix4(m))
    if (rnd() < 0.5) reflexo(f.i, f.lado, f.larg * 0.6, cor, 0.25)
    // as máquinas de bebida: duas caixas com a frente acesa, de frente para a rua
    if (rnd() < 0.3) {
      const q = pontoLateral(p, f.i + 4, f.lado * (f.dist - 1.2))
      if (cabe(q.x, q.y)) {
        const mm = naRua(p, f.i + 4, f.lado * (f.dist - 1.2), z, deFrente(f.lado))
        for (const dx of [-0.55, 0.55]) {
          fixas.push(bloco(1, 1.85, 0.75, dx, 0.93, 0, 0xe8e8ec).applyMatrix4(mm))
          luzes.push(tingir(new PlaneGeometry(0.8, 1.1).translate(dx, 1.15, 0.38).applyMatrix4(mm), cor.setHex(rnd() < 0.5 ? 0xbfe6ff : 0xffe0e0)))
        }
      }
    }
  }

  // ── neon: os letreiros na fachada (atlas) e os de pé, saindo dela para a rua ──
  const atlas = atlasDeLetreiros(NEON_TOQUIO), vert = atlasVertical(VERTICAIS_TOQUIO)
  const placas: BufferGeometry[] = [], deFrenteRua: BufferGeometry[] = []
  fachadas.forEach((f, k) => {
    const z0 = alt(p.x[f.i], p.y[f.i])
    if (rnd() < 0.6) {
      const n = k % NEON_TOQUIO.length, larg = Math.min(f.larg * 0.9, 7 + rnd() * 4), alto = larg / 6.5
      const z = 4.6 + rnd() * Math.min(14, f.h - 7)
      placas.push(quadroDoAtlas(larg, alto, atlas.v(n), naRua(p, f.i, f.lado * (f.dist - 0.2), z0 + z, deFrente(f.lado))))
      const q = pontoLateral(p, f.i, f.lado * (f.dist - 0.6)), c = cor.set(NEON_TOQUIO[n][1])
      halo(q.x, z0 + z, -q.y, c, 0.9)
      reflexo(f.i, f.lado, larg * 0.5, c, 0.55)
    }
    // o letreiro de pé: um quadro de través (lido por quem vem pela rua), preso na quina da fachada
    if (rnd() < (f.perto ? 0.8 : 0.55)) {
      const n = (k * 7 + 3) % VERTICAIS_TOQUIO.length, alto = Math.min(f.h - 5, 6 + rnd() * 7), z = 4 + alto / 2 + rnd() * Math.max(0, Math.min(10, f.h - alto - 6))
      const ponta = (rnd() < 0.5 ? -1 : 1) * f.larg * 0.42
      const j = f.i + Math.round(ponta / (p.comprimento / p.n))
      // de través: a placa fica de frente para quem vem e para quem vai, uma face de cada lado da chapa
      for (const g of [Math.PI / 2, -Math.PI / 2]) deFrenteRua.push(quadroDaColuna(1.5, alto, vert.u(n), naRua(p, j, f.lado * (f.dist - 1.1), z0 + z, g), 0.07))
      fixas.push(bloco(1.7, alto + 0.3, 0.1, 0, 0, 0, 0x1b1c22).applyMatrix4(naRua(p, j, f.lado * (f.dist - 1.1), z0 + z, Math.PI / 2)))
      const q = pontoLateral(p, j, f.lado * (f.dist - 1.1)), c = cor.set(VERTICAIS_TOQUIO[n][1])
      halo(q.x, z0 + z, -q.y, c, 1)
      reflexo(j, f.lado, 1.6, c, 0.7)
    }
  })
  const halo0 = texHalo()
  const zDe = (i: number) => { const j = ((i % p.n) + p.n) % p.n; return alt(p.x[j], p.y[j]) }
  // ── o alto das fileiras de trás: letreiros por cima da primeira (o paredão de neon empilhado) ──
  for (const b of deTras) {
    const livre = b.h - b.naFrente, z0 = zDe(b.i)
    if (livre < 8) continue // a da frente tapa tudo
    if (rnd2() < T.noAlto) {
      const n = Math.floor(rnd2() * NEON_TOQUIO.length), larg = Math.min(b.larg * 0.88, 8 + rnd2() * 6), alto = larg / 6.5
      const z = Math.min(b.h - 2 - alto, b.naFrente + 2 + rnd2() * (livre - 6))
      placas.push(quadroDoAtlas(larg, alto, atlas.v(n), naRua(p, b.i, b.lado * (b.dist - 0.2), z0 + z, deFrente(b.lado))))
      const q = pontoLateral(p, b.i, b.lado * (b.dist - 0.8))
      halo(q.x, z0 + z, -q.y, cor.set(NEON_TOQUIO[n][1]), 1.1)
    }
    // o letreiro de pé enorme, na quina, acima da primeira fileira
    if (livre >= 14 && rnd2() < 0.4) {
      const n = Math.floor(rnd2() * VERTICAIS_TOQUIO.length), alto = Math.min(livre - 5, 8 + rnd2() * 10)
      const z = b.naFrente + 2.5 + alto / 2, j = b.i + Math.round((rnd2() < 0.5 ? -1 : 1) * b.larg * 0.42 / ds)
      for (const g of [Math.PI / 2, -Math.PI / 2]) deFrenteRua.push(quadroDaColuna(2.2, alto, vert.u(n), naRua(p, j, b.lado * (b.dist - 1.3), z0 + z, g), 0.07))
      fixas.push(bloco(2.4, alto + 0.4, 0.12, 0, 0, 0, 0x1b1c22).applyMatrix4(naRua(p, j, b.lado * (b.dist - 1.3), z0 + z, Math.PI / 2)))
      const q = pontoLateral(p, j, b.lado * (b.dist - 1.3))
      halo(q.x, z0 + z, -q.y, cor.set(VERTICAIS_TOQUIO[n][1]), 1.2)
    }
  }

  // ── os becos: varais de lâmpadas de través, o chão aceso lá dentro e um letreiro de pé na entrada ──
  // a lâmpada do varal: um losango de frente para a rua (2 triângulos; o octaedro gastava 8)
  const lampada = new PlaneGeometry(0.22, 0.22).rotateZ(Math.PI / 4)
  const gentePara: Vector3[] = [], girosPara: number[] = [], andam: (Andar | null)[] = []
  for (const bc of becos) {
    const z0 = zDe(bc.i), h = p.rumo[((bc.i % p.n) + p.n) % p.n]
    for (const fundoB of [1.2, 5, 9]) {
      const m = naRua(p, bc.i, bc.lado * (bc.dist + fundoB), z0, deFrente(bc.lado)), H = 4.3 + rnd2() * 0.6
      fixas.push(bloco(bc.larg * 0.95, 0.025, 0.025, 0, H, 0, 0x1a1a1a).applyMatrix4(m))
      for (let a = -bc.larg * 0.44, k = 0; a <= bc.larg * 0.44; a += 1.05, k++) {
        const c = cor.setHex([0xffd9a0, 0xff6fae, 0xfff3d6, 0x9fe8ff][(k + Math.round(fundoB)) % 4]), y = H - 0.18 - 0.12 * Math.sin((a / bc.larg) * Math.PI + 1.57)
        luzes.push(tingir(lampada.clone().translate(a, y, 0).applyMatrix4(m), c))
        if (k % 3 === 0) { const q = new Vector3(a, y, 0).applyMatrix4(m); halo(q.x, q.y, q.z, c, 0.45) }
      }
    }
    const q = pontoLateral(p, bc.i, bc.lado * (bc.dist + 6))
    brilhos.push(manchaNoChao(q.x, z0 + 0.03, -q.y, 13, bc.larg * 0.8, h + Math.PI / 2, cor.setHex(0xff9a6a).multiplyScalar(0.35)))
    reflexo(bc.i, bc.lado, bc.larg * 0.5, cor.setHex(0xffb98a), 0.35)
    // o letreiro de pé da entrada, preso na parede do vizinho
    const n = Math.floor(rnd2() * VERTICAIS_TOQUIO.length), alto = 4 + rnd2() * 4, j = bc.i + Math.round((rnd2() < 0.5 ? -1 : 1) * bc.larg * 0.46 / ds)
    for (const g of [Math.PI / 2, -Math.PI / 2]) deFrenteRua.push(quadroDaColuna(1.3, alto, vert.u(n), naRua(p, j, bc.lado * (bc.dist + 0.4), z0 + 3 + alto / 2, g), 0.07))
    const qv = pontoLateral(p, j, bc.lado * (bc.dist + 0.4))
    halo(qv.x, z0 + 3 + alto / 2, -qv.y, cor.set(VERTICAIS_TOQUIO[n][1]), 1)
    // uns parados na entrada do beco, conversando
    for (let k = 0, nk = 2 + Math.floor(rnd2() * 3); k < nk; k++) {
      const g = pontoLateral(p, bc.i + Math.round((rnd2() - 0.5) * bc.larg * 0.6 / ds), bc.lado * (bc.dist + 0.8 + rnd2() * 2.5))
      gentePara.push(new Vector3(g.x, alt(g.x, g.y), -g.y)); girosPara.push(rnd2() * Math.PI * 2); andam.push(null)
    }
  }

  // ── a luz vermelha que pisca no teto dos prédios mais altos (o horizonte de Tóquio de noite) ──
  const piscas: number[] = []
  for (const t of tipos) if (t.h >= T.pisca) for (const b of t.lista) if (rnd2() < 0.7) piscas.push(b.x, alt(b.x, b.y) + t.h + 0.6, -b.y)
  if (piscas.length) {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(piscas, 3))
    const mp = new PointsMaterial({ map: halo0, color: 0xff2a2a, size: 5, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false })
    const pts = new Points(g, mp)
    // todas juntas, como as de verdade: acende um pouco, apaga um tanto
    pts.onBeforeRender = () => { mp.opacity = (performance.now() / 1000) % 1.6 < 0.55 ? 0.95 : 0.08 }
    s.add(pts)
  }

  // ── gente andando: na calçada, em frente às lojas (some na porta numa ponta e sai na outra) ──
  const dentroDePredio = (x: number, y: number) => chaos.some((c) => {
    const dx = x - c.x, dy = y - c.y
    return Math.abs(dx * c.ux + dy * c.uy) < c.larg / 2 + 0.3 && Math.abs(-dx * c.uy + dy * c.ux) < c.fundo / 2 + 0.3
  })
  const giroDe = (ax: number, ay: number, bx: number, by: number) => Math.atan2(-(bx - ax), by - ay) // o -z olha de A para B
  for (const f of fachadas) {
    if (rnd2() > T.calcada.chance) continue
    const h = p.rumo[f.i], ux = Math.cos(h), uy = Math.sin(h), meio = f.larg * 0.45
    for (let k = 0, nk = rnd2() < 0.35 ? 2 : 1; k < nk; k++) {
      const c0 = pontoLateral(p, f.i, f.lado * (f.dist - 0.45 - rnd2() * 0.15)), sen = rnd2() < 0.5 ? 1 : -1
      if (pistaPerto(c0.x, c0.y, p.muro + 1)) continue
      const ax = c0.x - ux * meio * sen, ay = c0.y - uy * meio * sen, bx = c0.x + ux * meio * sen, by = c0.y + uy * meio * sen
      gentePara.push(new Vector3(ax, alt(ax, ay), -ay)); girosPara.push(giroDe(ax, ay, bx, by))
      andam.push({ comp: 2 * meio, vel: T.calcada.vel[0] + rnd2() * (T.calcada.vel[1] - T.calcada.vel[0]) })
    }
  }
  // ── e o Cruzamento: quando o sinal abre, a multidão atravessa as duas faixas das ruas sem a pista ──
  if (v) {
    const ux = Math.cos(v.rumo), uy = Math.sin(v.rumo)
    const ponto = (a: number, l: number) => ({ x: v.x + ux * a - uy * l, y: v.y + uy * a + ux * l })
    const ponta = Q + 1.5
    for (const faixa of [0, 1]) for (let k = 0; k < T.travessia.gente; k++) {
      // faixa 0: a da rua da frente (de través nela, l de um lado ao outro); faixa 1: a da rua da direita
      const sen = rnd2() < 0.5 ? 1 : -1, fixo = Q - 2.5 + (rnd2() - 0.5) * 3
      const A = faixa === 0 ? ponto(fixo, sen * ponta) : ponto(sen * ponta, -fixo)
      const B = faixa === 0 ? ponto(fixo, -sen * ponta) : ponto(-sen * ponta, -fixo)
      let livre = true
      for (let t = 0; t <= 1 && livre; t += 0.125) {
        const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t
        if (pistaPerto(x, y, p.muro + 1) || dentroDePredio(x, y)) livre = false
      }
      if (!livre) continue
      gentePara.push(new Vector3(A.x, alt(A.x, A.y), -A.y)); girosPara.push(giroDe(A.x, A.y, B.x, B.y))
      andam.push({ comp: Math.hypot(B.x - A.x, B.y - A.y), vel: T.travessia.vel[0] + rnd2() * (T.travessia.vel[1] - T.travessia.vel[0]), sinal: true })
    }
  }
  if (gentePara.length) { const g = new Object3D(); g.userData = { lugares: gentePara, giros: girosPara, emPe: true, andam }; s.add(g) }

  const aditivo = (map: CanvasTexture) => new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  if (placas.length) s.add(new Mesh(juntar(placas), aditivo(atlas.tex)))
  if (deFrenteRua.length) s.add(new Mesh(juntar(deFrenteRua), aditivo(vert.tex)))

  // ── os telões: nas fachadas altas perto do Cruzamento e um enorme no alto da esquina ──
  const telas: BufferGeometry[] = []
  const CORES_TELA = [0xff2d95, 0x00d1ff, 0xff3f5e, 0xb04bff]
  let nTela = 0
  for (const f of fachadas) {
    if (!f.perto || f.h < 50 || rnd() < 0.45) continue
    const larg = Math.min(f.larg * 0.95, 12), alto = larg * 0.56, z = 12 + rnd() * 14, z0 = alt(p.x[f.i], p.y[f.i])
    const m = naRua(p, f.i, f.lado * (f.dist - 0.35), z0 + z, deFrente(f.lado))
    telas.push(quadroDoAtlas(larg, alto, faixaDoAnuncio(nTela), m))
    fixas.push(bloco(larg + 0.6, alto + 0.6, 0.3, 0, 0, -0.2, 0x111116).applyMatrix4(m))
    const c = cor.setHex(CORES_TELA[nTela % CORES_TELA.length])
    reflexo(f.i, f.lado, larg * 0.7, c, 0.45)
    nTela++
  }
  if (v) {
    // o telão grande da esquina, no alto da torre da diagonal de fora, de frente para o meio da praça
    const { x, y } = torre!, a = TORRE.a, l = TORRE.l
    const m = new Matrix4().makeRotationY(v.rumo + Math.atan2(-l, -a) + Math.PI / 2).setPosition(x, alt(x, y) + 30, -y)
    telas.push(quadroDoAtlas(26, 14.6, faixaDoAnuncio(nTela + 1), m))
    fixas.push(bloco(27, 15.6, 0.6, 0, 0, -0.4, 0x0e0e12).applyMatrix4(m), bloco(16, 30, 16, 0, -15, -8.4, 0x4a4660).applyMatrix4(m))
  }
  if (telas.length) {
    const tex = texTelao(), mt = new Mesh(juntar(telas), new MeshBasicMaterial({ map: tex, side: DoubleSide }))
    // o anúncio troca de tempos em tempos: só o deslocamento da textura, no quadro em que o telão aparece
    mt.onBeforeRender = () => { tex.offset.y = -Math.floor(performance.now() / 1000 / TELAO.troca) / TELAO.anuncios }
    s.add(mt)
  }

  // ── a Rua das Lanternas: lanternas vermelhas de papel penduradas nas duas calçadas ──
  const ruaL = p.retas.find((r) => r.nome === "Rua das Lanternas")
  if (ruaL) {
    // no beiral de cada loja da rua, uma fileira presa num fio, balançando um pouco na altura
    const lanterna = new OctahedronGeometry(0.32, 0).scale(1, 1.3, 1)
    for (const f of fachadas) {
      if (f.i < ruaL.ini || f.i > ruaL.fim) continue
      const z0 = alt(p.x[f.i], p.y[f.i]), m = naRua(p, f.i, f.lado * (f.dist - 0.9), z0, deFrente(f.lado))
      fixas.push(bloco(f.larg * 0.9, 0.03, 0.03, 0, 4.05, 0, 0x202020).applyMatrix4(m))
      for (let a = -f.larg * 0.42, k = 0; a <= f.larg * 0.42; a += 1.5, k++) {
        const c = cor.setHex((f.i + k) % 5 === 0 ? 0xfff0d0 : 0xff3a2a), h = 3.65 + 0.12 * Math.sin(f.i + k * 1.7)
        luzes.push(tingir(lanterna.clone().translate(a, h, 0).applyMatrix4(m), c))
        if (k % 2 === 0) { const q = new Vector3(a, h, 0).applyMatrix4(m); halo(q.x, q.y, q.z, c, 0.5) }
      }
      reflexo(f.i, f.lado, f.larg * 0.5, cor.setHex(0xff3a2a), 0.4)
    }
  }

  // ── postes: a luz branca de Tóquio, com a mancha no chão molhado ──
  let ladoPoste = 1
  for (let i = 6; i < p.n; i += Math.round(T.poste / (p.comprimento / p.n)), ladoPoste = -ladoPoste) {
    const pe = pontoLateral(p, i, ladoPoste * (p.muro + 0.8))
    const q = viz.perto(pe.x, pe.y, p.muro + 2)
    if (q && q.i !== i && Math.abs(q.i - i) > 20 && Math.abs(q.i - i) < p.n - 20) continue // colado em outro trecho
    if (naPraca(pe.x, pe.y) && v && Math.hypot(pe.x - v.x, pe.y - v.y) < Q - 3) continue // no meio da praça não
    const A = T.altoPoste, B = T.braco, h = alt(pe.x, pe.y), cab = pontoLateral(p, i, ladoPoste * (p.muro + 0.8 - B))
    o.position.set(pe.x, h, -pe.y); o.rotation.set(0, p.rumo[i] + (ladoPoste > 0 ? 0 : Math.PI), 0); o.scale.setScalar(1); o.updateMatrix()
    const haste = juntar([new BoxGeometry(0.18, A, 0.18).translate(0, A / 2, 0), new BoxGeometry(0.1, 0.1, B).translate(0, A - 0.1, B / 2)])
    pintarVertices(haste, 0x3a3f4a)
    fixas.push(haste.applyMatrix4(o.matrix))
    luzes.push(tingir(new BoxGeometry(1, 0.16, 0.36).translate(cab.x, h + A - 0.26, -cab.y), cor.setHex(0xf2f6ff)))
    halo(cab.x, h + A - 0.45, -cab.y, cor.setHex(0xe8f0ff), 0.85)
    brilhos.push(manchaNoChao(cab.x, p.z[i] + 0.06, -cab.y, 13, 13, 0, cor.setHex(0x8fa4d8).multiplyScalar(0.5)))
    reflexo(i, ladoPoste, 3, cor.setHex(0xdfe8ff), 0.3)
  }

  // ── a linha elevada do trem por cima da reta Sob o Trilho, os pórticos, a estação e o trem ──
  const sob = p.retas.find((r) => r.nome === "Sob o Trilho"), est = p.curvas.find((c) => c.nome === "Esquina da Estação")
  if (sob && est) {
    // a linha segue a segunda metade da reta (depois da chicane) e passa por cima da pista ali;
    // antes da chicane a pista desvia dela (a "pilastra" da Chicane do Trem)
    const i1 = (est.ini - 8 + p.n) % p.n, h = p.rumo[i1], ux = Math.cos(h), uy = Math.sin(h)
    const fim = { x: p.x[i1] + ux * 150, y: p.y[i1] + uy * 150 } // passa da esquina e some na névoa
    const comp = 150 + (i1 - sob.ini) * (p.comprimento / p.n) + 160
    const ini = { x: fim.x - ux * comp, y: fim.y - uy * comp }
    const meio = { x: (ini.x + fim.x) / 2, y: (ini.y + fim.y) / 2 }, z0 = alt(meio.x, meio.y), TR = T.trilho
    const m = new Matrix4().makeRotationY(h).setPosition(meio.x, z0, -meio.y)
    fixas.push(bloco(comp, 1.3, 2 * TR.meia, 0, TR.alto - 0.65, 0, 0x7b7f88).applyMatrix4(m))
    for (const sl of [-1, 1]) fixas.push(bloco(comp, 1.1, 0.3, 0, TR.alto + 0.55, sl * (TR.meia - 0.15), 0x9a9ea6).applyMatrix4(m))
    for (const sl of [-1, 1]) fixas.push(bloco(comp, 0.12, 0.12, 0, TR.alto + 0.06, sl * 0.75, 0xb8bcc4).applyMatrix4(m))
    // as colunas: longe da pista, uma no meio do tabuleiro; em cima dela, um pórtico com uma coluna de
    // cada lado, além da faixa do guincho, e a viga de través (só onde as duas colunas cabem)
    const coluna = TR.alto - 1.3, vao = p.muro + FAIXA_LIVRE + 1.6
    // o +z do tabuleiro é a direita de quem anda nele: no chão, (sen h, -cos h)
    const noChaoDe = (a: number, zz: number) => ({ x: meio.x + ux * a + uy * zz, y: meio.y + uy * a - ux * zz })
    for (let a = -comp / 2 + 10; a < comp / 2; a += TR.porticos) {
      const c0 = noChaoDe(a, 0)
      if (cabe(c0.x, c0.y) && !pistaPerto(c0.x, c0.y, p.muro + FAIXA_LIVRE)) { fixas.push(bloco(1.6, coluna, 2.4, a, coluna / 2, 0, 0x6c7079).applyMatrix4(m)); continue }
      const lados = [-1, 1].filter((sl) => { const q = noChaoDe(a, sl * vao); return cabe(q.x, q.y) })
      for (const sl of lados) fixas.push(bloco(1.4, coluna, 1.4, a, coluna / 2, sl * vao, 0x6c7079).applyMatrix4(m))
      if (lados.length === 2) fixas.push(bloco(1.2, 1, 2 * vao + 1.4, a, TR.alto - 1.8, 0, 0x6c7079).applyMatrix4(m))
    }
    // a estação em cima da esquina: a plataforma coberta, as janelas acesas e a placa
    const ae = comp / 2 - 150 + 10
    fixas.push(bloco(90, 0.4, 2 * TR.meia + 7, ae, TR.alto + 1.2, 0, 0x8d9098).applyMatrix4(m), bloco(90, 0.5, 2 * TR.meia + 8, ae, TR.alto + 6.8, 0, 0x55585f).applyMatrix4(m))
    for (const sl of [-1, 1]) {
      fixas.push(bloco(90, 5.4, 0.3, ae, TR.alto + 4, sl * (TR.meia + 3.8), 0x6a6d75).applyMatrix4(m))
      for (let a = ae - 42; a < ae + 42; a += 4) luzes.push(tingir(new BoxGeometry(2.6, 1.4, 0.06).translate(a, TR.alto + 4.4, sl * (TR.meia + 3.98)).applyMatrix4(m), cor.setHex(0xfff2d6)))
    }
    luzes.push(tingir(new BoxGeometry(90, 0.12, 0.5).translate(ae, TR.alto + 6.45, 0).applyMatrix4(m), cor.setHex(0xe8f4ff)))
    // o trem: cinco carros prateados com a faixa verde, janelas acesas e o farol; anda pelo trilho
    // de ponta a ponta e para na estação (no `onBeforeRender`, sem objeto novo por quadro)
    const TM = T.trem, partes: BufferGeometry[] = []
    for (let k = 0; k < TM.carros; k++) {
      const x0 = -k * (TM.carro + 0.8)
      partes.push(tingir(new BoxGeometry(TM.carro, 3, 2.9).translate(x0, 1.9, 0), cor.setHex(0x6d7380)))
      partes.push(tingir(new BoxGeometry(TM.carro + 0.02, 0.35, 2.92).translate(x0, 1.1, 0), cor.setHex(0x1f9e5a)))
      for (let w = -TM.carro / 2 + 1.5; w < TM.carro / 2 - 1; w += 2.4) partes.push(tingir(new BoxGeometry(1.8, 0.9, 2.95).translate(x0 + w, 2.25, 0), cor.setHex(0xfff0c8)))
    }
    partes.push(tingir(new BoxGeometry(0.06, 0.4, 2).translate(TM.carro / 2 + 0.02, 1.4, 0), cor.setHex(0xffffff)))
    const trem = new Mesh(juntar(partes), new MeshBasicMaterial({ vertexColors: true }))
    trem.frustumCulled = false // ele anda: a esfera do lugar de partida não vale para o resto do trilho
    const curso = comp - TM.carros * (TM.carro + 0.8), ida = curso / TM.vel, ciclo = 2 * (ida + TM.parada)
    const base = new Vector3(ini.x, z0 + TR.alto, -ini.y)
    trem.rotation.y = h
    trem.onBeforeRender = () => {
      const t = (performance.now() / 1000) % ciclo
      // vai até a estação, para, volta de ré (o trem de mão dupla) e para na outra ponta
      const u = t < ida ? t / ida : t < ida + TM.parada ? 1 : t < 2 * ida + TM.parada ? 1 - (t - ida - TM.parada) / ida : 0
      const a = TM.carros * (TM.carro + 0.8) - TM.carro / 2 + u * curso
      trem.position.set(base.x + ux * a, base.y, base.z - uy * a)
      trem.updateMatrixWorld()
    }
    trem.position.copy(base)
    s.add(trem)
    // a luz da plataforma no chão e no tabuleiro molhado
    const pe = pontoLateral(p, est.ini, 0)
    halo(pe.x, z0 + TR.alto + 6, -pe.y, cor.setHex(0xe8f4ff), 1)
  }

  // ── o viaduto da Avenida Expressa, com o trânsito parado e as luzes dos carros ──
  const retaE = p.retas.find((x) => x.nome === "Avenida Expressa")
  const carros: { m: Matrix4; cor: number }[] = []
  if (retaE) {
    const E = T.expressa, i = Math.round(retaE.ini + (retaE.fim - retaE.ini) * 0.55), z = alt(p.x[i], p.y[i])
    const alcance = (lado: number) => { let d = p.muro + 10; while (d < 110 && sc.bloqueio(pontoLateral(p, i, lado * (d + 4)).x, pontoLateral(p, i, lado * (d + 4)).y)) d += 4; return d }
    const a = alcance(1), b = alcance(-1), comp = a + b, centro = (a - b) / 2
    const m = naRua(p, i, centro, z, Math.PI / 2)
    fixas.push(bloco(comp, 1.5, 2 * E.meia, 0, E.alto + 0.75, 0, 0x80838c).applyMatrix4(m))
    for (const s2 of [-1, 1]) fixas.push(bloco(comp, 1.1, 0.35, 0, E.alto + 2, s2 * (E.meia - 0.2), 0x9fa3aa).applyMatrix4(m))
    for (const l of [p.muro + FAIXA_LIVRE + 1.5, -(p.muro + FAIXA_LIVRE + 1.5)]) {
      const pt = pontoLateral(p, i, l)
      if (cabe(pt.x, pt.y)) fixas.push(bloco(1.8, E.alto, 2 * E.meia - 2, l - centro, E.alto / 2, 0, 0x70737b).applyMatrix4(m))
    }
    // a placa verde da expressa por cima da pista (texto inventado)
    luzes.push(tingir(new BoxGeometry(0.2, 2.2, 7).translate(0, E.alto + 3.6, 0).applyMatrix4(naRua(p, i - 2, 0, z, 0)), cor.setHex(0x1f7a46)))
    for (let x = -comp / 2 + 4; x < comp / 2 - 4; x += 6 + rnd() * 4) for (const faixa of [-1, 1]) {
      if (rnd() < 0.4) continue
      const mc = new Matrix4().makeRotationY(faixa > 0 ? 0 : Math.PI).setPosition(x, E.alto + 1.5, faixa * 3).premultiply(m)
      carros.push({ m: mc, cor: [0xf2f2f2, 0x1f2937, 0xeab308, 0x0ea5e9, 0xb91c1c, 0x64748b][Math.floor(rnd() * 6)] })
      for (const [xx, cl] of [[2.16, 0xfff4d6], [-2.16, 0xff2a2a]] as const) for (const zz of [-0.6, 0.6]) luzes.push(bloco(0.05, 0.18, 0.35, xx, 0.75, zz, cl).applyMatrix4(mc))
    }
  }
  // táxis e carros parados na calçada das quadras com vaga
  for (const vg of vagas) for (const a of [-4, 4]) {
    if (rnd() < 0.4) continue
    carros.push({ m: naRua(p, vg.i + a, vg.lado * vg.dist, alt(p.x[vg.i], p.y[vg.i])), cor: [0x1f2937, 0xeab308, 0xf2f2f2, 0x7c3aed, 0x0f766e, 0xd11a2a][Math.floor(rnd() * 6)] })
  }
  if (carros.length) emBlocos(s, carroParado(), new MeshLambertMaterial({ vertexColors: true }), carros, 4)

  // ── faixas de pedestre antes das esquinas fechadas e os semáforos (amarelo piscando) ──
  for (const c of p.curvas) {
    if (c.raio > 25 || c.nome.endsWith("(saída)")) continue
    const i = (c.ini - 12 + p.n) % p.n
    for (let l = -p.meia + 0.9; l < p.meia - 0.5; l += 1.1) noChao.push(new PlaneGeometry(3, 0.55).rotateX(-Math.PI / 2).applyMatrix4(naRua(p, i, l, p.z[i] + 0.012)))
    const j = (c.fim + 6) % p.n, lado = -c.lado, ms = naRua(p, j, lado * (p.muro + 0.7), p.z[j], deFrente(lado) + Math.PI / 2)
    fixas.push(cilindro(0.08, 3.4, 0, 1.7, 0, 0x2b2f36, 6).applyMatrix4(ms), bloco(1.1, 0.36, 0.3, 0.4, 3.6, 0, 0x1d2026).applyMatrix4(ms))
    luzes.push(bloco(0.22, 0.22, 0.05, 0.4, 3.6, 0.16, 0xffb020).applyMatrix4(ms))
  }

  // ── o véu molhado: o asfalto fica escuro e o neon por cima brilha mais (a pista chove de noite) ──
  const veu: number[] = [], idx: number[] = []
  // a cada 2 amostras (na esquina de 15 m a corda fica a 3 cm do arco), fechando na amostra 0
  const nVeu = Math.ceil(p.n / 2)
  for (let k = 0; k <= nVeu; k++) {
    const j = k === nVeu ? 0 : 2 * k, a = pontoLateral(p, j, p.meia), b = pontoLateral(p, j, -p.meia)
    veu.push(a.x, p.z[j] + 0.006, -a.y, b.x, p.z[j] + 0.006, -b.y)
    if (k) { const q = 2 * k; idx.push(q - 2, q - 1, q, q - 1, q + 1, q) }
  }
  const gVeu = new BufferGeometry(); gVeu.setAttribute("position", new Float32BufferAttribute(veu, 3)); gVeu.setIndex(idx)
  const mVeu = new Mesh(gVeu, new MeshBasicMaterial({ color: 0x05040a, transparent: true, opacity: T.veu, depthWrite: false }))
  mVeu.renderOrder = -2
  s.add(mVeu)

  // ── o que fica no chão: as faixas (uma malha), o brilho do neon e dos postes no molhado (outra) ──
  if (noChao.length) s.add(new Mesh(juntar(noChao), new MeshLambertMaterial({ color: 0xe6e6e2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))
  if (brilhos.length) {
    const mb = new Mesh(juntar(brilhos), new MeshBasicMaterial({ map: halo0, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    mb.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
    s.add(mb)
  }
  if (halos.length) {
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(halos, 3)); g.setAttribute("color", new Float32BufferAttribute(coresHalo, 3))
    s.add(new Points(g, new PointsMaterial({ map: halo0, vertexColors: true, size: 7, sizeAttenuation: true, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })))
  }
  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [sc.bloqueio, (x, y) => naPraca(x, y)]
}
