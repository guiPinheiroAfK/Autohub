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
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { FAIXA_LIVRE, atlasDeLetreiros, carroParado, deFrente, emBlocos, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { bloco, cilindro, juntar } from "./posto-guincho3d"
import { FACHADA, type Predio, TONS_PREDIO, atributoDeFachada, caixaDePredio, fachadaDe, luzDe, materialDePredios } from "./predios-toquio"
import { ATLAS_RUA, LOJAS_TOQUIO, RUA, caixaSem, fio, lojaDe, materialDaRua, pinturaNoChao, prisma, quadro4, quadroDaRua, texRuaToquio, toldo } from "./rua-toquio"
import type { Andar } from "./torcida3d"
import { pontoDoVoo } from "./abertura"
import { type Facho, fachos } from "./refletores3d"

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
  /** A multidão do Cruzamento: gente em cada esquina da praça (dono, 28/12: "parece faltar gente ou movimento"; era 80). */
  gente: 160,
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
  longe: { de: 62, ate: 360, quadra: 32, ocupa: 0.6, lado: [12, 22] as const, alto: 170, amostra: 8, livreNoCruzamento: 140 },
  /** A luz vermelha que pisca no teto dos prédios a partir desta altura (m). */
  pisca: 54,
  /** Gente andando na calçada: chance de cada fachada ter gente, m/s mínimo e máximo. */
  calcada: { chance: 0.75, vel: [1.05, 1.6] as const, perto: 180, chancePerto: 1, maisPerto: 0.95, grupo: [2, 4] as const },
  /** Quem atravessa as faixas do Cruzamento quando o sinal abre: gente por faixa e m/s. */
  travessia: { gente: 90, vel: [1.5, 1.95] as const, diagonal: 45 },
  /**
   * O calçadão em volta da praça (dono, 28/12: "naquela região aberta de Shibuya, parece faltar
   * gente ou movimento"): `gente` passeando, cada um num trecho reto de `trecho` m, até `raio` m do
   * meio da praça; e quanto (m) a multidão das esquinas se espalha (era um quadrado de 7 m).
   */
  calcadao: { gente: 150, trecho: [6, 18] as const, raio: 60, vel: [0.9, 1.5] as const, esquina: 13 },
  /** Os parados na entrada de cada beco, conversando: de tantos a tantos. */
  noBeco: [4, 8] as const,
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
  /** O que sai do atlas da rua (vitrines, máquinas, bicicletas, pintura, outdoors, treliça): uma malha só. */
  const daRua: BufferGeometry[] = []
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
        const a = sa * (Q + 1 + rnd() * T.calcadao.esquina), l = sl * (Q + 1 + rnd() * T.calcadao.esquina)
        const x = v.x + ux * a - uy * l, y = v.y + uy * a + ux * l
        if (!sc.cabe(x, y) || pistaPerto(x, y, p.muro + 1)) continue
        lugares.push(new Vector3(x, alt(x, y), -y))
        giros.push(Math.atan2(x - v.x, v.y - y) + (rnd() - 0.5) * 0.8) // o -z da pessoa olha para o meio da praça
      }
    }
    if (lugares.length) { const g = new Object3D(); g.userData = { lugares, giros, emPe: true }; s.add(g) }
  }

  // ── prédios: altos e finos, colados; uma textura de fachada para todos ──
  // (cada prédio tem o seu tipo de fachada, a sua luz e os seus andares: predios-toquio.ts)
  const tipos = T.predios.map((h) => ({ h, g: caixaDePredio(h, T.andar), lista: [] as Predio[] }))
  const CORES = TONS_PREDIO
  const fachadas: { i: number; lado: number; dist: number; larg: number; h: number; perto: boolean; b: Predio }[] = []
  const vagas: { i: number; lado: number; dist: number }[] = []
  /** As fileiras de trás (2ª e 3ª): a frente delas e quanto a da frente tapa (`na frente`, m; 0 no beco). */
  const deTras: { i: number; lado: number; dist: number; larg: number; h: number; naFrente: number; b: Predio }[] = []
  const becos: { i: number; lado: number; dist: number; larg: number }[] = []
  /** O chão de cada prédio (para quem anda não atravessar parede). */
  const chaos: { x: number; y: number; ux: number; uy: number; larg: number; fundo: number }[] = []
  // o que é novo (fileiras de trás, becos, gente andando) sorteia à parte: a primeira fileira fica como era
  const rnd2 = sorteio(2613)
  // e o que veio depois (o tipo de fachada, os recuos, o miúdo da rua, os marcos), à parte também
  const rnd3 = sorteio(2614)
  const ds = p.comprimento / p.n
  const pertoDoCruzamento = (x: number, y: number) => !!v && Math.hypot(x - v.x, y - v.y) < T.perto
  // o caminho do helicóptero da abertura (abertura.ts): prédio de trás nenhum fica mais alto que ele ali
  const voo = v ? Array.from({ length: 21 }, (_, k) => pontoDoVoo(v, k / 20)) : []
  const tetoNoVoo = (x: number, y: number, raio: number) => {
    let teto = Infinity
    for (const [cx, cy, ch] of voo) if (Math.hypot(x - cx, y - cy) < raio + 16) teto = Math.min(teto, ch - 6)
    return teto
  }
  /** A chance de recuo no alto por altura (índice de `predios`): na 1ª fileira, nas de trás e na cidade de longe. */
  const RECUO = [[0, 0.25, 0.55, 0.55], [0, 0.08, 0.2, 0.22], [0, 0, 0, 0.06]] as const
  /**
   * Os recuos do alto (o prédio em degraus): uma caixa menor em cima do corpo, às vezes duas, sem
   * passar do `teto`; nos escritórios o último degrau é a coroa de LED. `ax, ay`: para longe da rua.
   */
  const recuar = (k: number, b: Predio, teto: number, chance: number, ax: number, ay: number) => {
    let topo = T.predios[k], larg = b.larg, fundo = b.fundo, x = b.x, y = b.y
    if (rnd3() > chance) return topo
    for (let n = 0; n < 2; n++) {
      const kk = n === 0 && k >= 2 && rnd3() < 0.55 ? 1 : 0, h = T.predios[kk]
      if (topo + h > teto) break
      const e = 0.55 + rnd3() * 0.25, recuo = ((1 - e) * fundo / 2) * rnd3()
      x += ax * recuo; y += ay * recuo; larg *= e; fundo *= e
      const coroa = b.fachada === FACHADA.escritorio && (kk === 0 || rnd3() < 0.4)
      tipos[kk].lista.push({
        x, y, rumo: b.rumo, larg, fundo, cor: coroa ? 0x8a90a0 : b.cor, base: topo, chao: b.chao,
        fachada: coroa ? FACHADA.coroa : b.fachada === FACHADA.departamento ? FACHADA.grade : b.fachada, luz: coroa ? 1.15 : b.luz, desloc: rnd3(),
      })
      topo += h
      if (kk === 0 || rnd3() > 0.3) break
    }
    return topo
  }
  /** Um prédio de `k` na lista, com o tipo de fachada, a luz, os andares e (às vezes) os recuos. */
  const novoPredio = (k: number, x: number, y: number, rumo: number, larg: number, fundo: number, cor: number, o2: { perto: boolean; longe: boolean; atras?: boolean; lado?: number; teto: number; antes?: number }) => {
    const fachada = fachadaDe(k, larg, o2.perto, rnd3, o2.antes)
    const b: Predio = { x, y, rumo, larg, fundo, cor, base: 0, chao: alt(x, y), fachada, luz: luzDe(rnd3), desloc: rnd3() }
    if (fachada === FACHADA.departamento) b.esticar = T.andar * 8 / T.predios[k]
    tipos[k].lista.push(b)
    // para longe da rua: a esquerda da pista (−sen, cos) do lado do prédio; na cidade de longe, para qualquer lado
    const sl = o2.lado ?? (rnd3() < 0.5 ? 1 : -1), ax = -Math.sin(rumo) * sl, ay = Math.cos(rumo) * sl
    b.topo = recuar(k, b, o2.teto, RECUO[o2.longe ? 2 : o2.atras ? 1 : 0][k], ax, ay)
    return b
  }
  const porPredio = (k0: number, x: number, y: number, rumo: number, larg: number, fundo: number, o2: { perto: boolean; longe: boolean; atras?: boolean; lado?: number } = { perto: false, longe: true }) => {
    let k = k0
    const teto = tetoNoVoo(x, y, Math.hypot(larg, fundo) / 2)
    while (k >= 0 && T.predios[k] > teto) k--
    if (k < 0) return false
    const b = novoPredio(k, x, y, rumo, larg, fundo, CORES[Math.floor(rnd2() * CORES.length)], { ...o2, teto })
    chaos.push({ x, y, ux: Math.cos(rumo), uy: Math.sin(rumo), larg, fundo })
    return { h: T.predios[k], b }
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
      const r = porPredio(k, c.x, c.y, h, larg, fundo, { perto, longe: false, atras: true, lado })
      if (r === false) return
      const hp = r.h
      deTras.push({ i: j, lado, dist: d, larg, h: hp, naFrente: alto, b: r.b })
      alto = Math.max(alto, hp)
      d += fundo
    }
  }
  const antes = [-1, -1]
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
    const teto = tetoNoVoo(c.x, c.y, Math.hypot(larg, fundo) / 2)
    while (k > 0 && T.predios[k] > teto) k--
    const corDaFrente = CORES[Math.floor(rnd() * CORES.length)]
    // o beco: a quadra reta fica sem o prédio da frente, e a vista entra até as fileiras de trás
    if (!perto && !comVaga && Math.abs(p.k[i]) < 1 / 400 && rnd2() < T.becos) {
      becos.push({ i, lado, dist, larg })
      fileirasDeTras(i, lado, dist + fundo, 0, false)
      continue
    }
    // o tipo da fachada não repete o do vizinho do mesmo lado
    const b = novoPredio(k, c.x, c.y, h, larg, fundo, corDaFrente, { perto, longe: false, lado, teto, antes: antes[lado > 0 ? 0 : 1] })
    antes[lado > 0 ? 0 : 1] = b.fachada
    chaos.push({ x: c.x, y: c.y, ux: Math.cos(h), uy: Math.sin(h), larg, fundo })
    fachadas.push({ i, lado, dist, larg, h: T.predios[k], perto, b })
    if (comVaga) vagas.push({ i, lado, dist: lim + 1.4 })
    fileirasDeTras(i, lado, dist + fundo, T.predios[k], perto)
  }
  // ── os marcos lá longe (silhuetas que só esta cidade tem): a torre de treliça laranja, a torre
  // fina com os anéis acesos e o arranha-céu de coroa. No meio da cidade de longe (a névoa ainda
  // deixa ver), cada um tirando os prédios de longe do lugar dele ──
  const piscasDosMarcos: number[] = []
  const marcos = () => {
    if (!v) return
    const dPista = (x: number, y: number) => { let d = Infinity; for (let i = 0; i < p.n; i += 8) d = Math.min(d, Math.hypot(p.x[i] - x, p.y[i] - y)); return d }
    const lugar = (ang: number) => {
      for (let r = 300; r <= 540; r += 20) { const x = v.x + Math.cos(ang) * r, y = v.y + Math.sin(ang) * r; if (dPista(x, y) > 150) return { x, y } }
      return null
    }
    const tirar = (x: number, y: number, raio: number) => { for (const t of tipos) for (const b of t.lista) if (Math.hypot(b.x - x, b.y - y) < raio + Math.hypot(b.larg, b.fundo) / 2) b.fora = true }
    const P = (x: number, h: number, y: number) => new Vector3(x, h, -y)
    // 1 · a torre de treliça: quatro faces recortadas em dois lances, os dois mirantes acesos e a antena
    const t1 = lugar(v.rumo + 0.9)
    if (t1) {
      tirar(t1.x, t1.y, 26)
      const z0 = alt(t1.x, t1.y), { x, y } = t1
      for (const [h0, h1, w0, w1] of [[0, 135, 19, 7], [143, 226, 6, 2.2]] as const) for (let f = 0; f < 4; f++) {
        const th = (f * Math.PI) / 2, nx = Math.cos(th), ny = Math.sin(th), tx = -ny, ty = nx
        const c = (w: number, sl: number, h: number) => P(x + nx * w + tx * w * sl, z0 + h, y + ny * w + ty * w * sl)
        daRua.push(quadro4(c(w0, -1, h0), c(w0, 1, h0), c(w1, 1, h1), c(w1, -1, h1), 0xffffff, ATLAS_RUA.trelica))
      }
      luzes.push(caixaSem(17, 8, 17, x, z0 + 139, -y, 0xffd9a0, "y"), caixaSem(6, 4, 6, x, z0 + 228, -y, 0xfff2e0, "y"), prisma(0.9, 0.3, 32, x, z0 + 230, -y, 0xff7a2a, 4))
      halo(x, z0 + 139, -y, cor.setHex(0xffb060), 1.4); halo(x, z0 + 228, -y, cor.setHex(0xfff0d0), 1.2)
      piscasDosMarcos.push(x, z0 + 263, -y)
    }
    // 2 · a torre fina: o fuste azulado, o anel do mirante e o de cima acesos, a faixa de LED e a agulha
    const t2 = lugar(v.rumo + 2.7)
    if (t2) {
      tirar(t2.x, t2.y, 20)
      const z0 = alt(t2.x, t2.y), x = t2.x, z = -t2.y
      luzes.push(
        prisma(9, 4.6, 300, x, z0, z, 0x2a3450, 6), prisma(14, 14, 10, x, z0 + 178, z, 0xbfe8ff, 8), prisma(9.5, 9.5, 6, x, z0 + 255, z, 0xd9b8ff, 8),
        prisma(7.6, 7.4, 3, x, z0 + 120, z, 0x9ff5ff, 6), prisma(3, 0.4, 70, x, z0 + 300, z, 0x6a7490, 4),
      )
      halo(x, z0 + 183, z, cor.setHex(0xbfe8ff), 1.4); halo(x, z0 + 258, z, cor.setHex(0xd9b8ff), 1.2)
      piscasDosMarcos.push(x, z0 + 372, z)
    }
    // 3 · o arranha-céu: a caixa de escritório esticada (os andares do mesmo tamanho), a coroa de LED e o mastro
    const t3 = lugar(v.rumo + 4.5)
    if (t3) {
      tirar(t3.x, t3.y, 24)
      const z0 = alt(t3.x, t3.y), e = 2.2, H = T.predios[3] * e
      tipos[3].lista.push({ x: t3.x, y: t3.y, rumo: v.rumo, larg: 30, fundo: 30, cor: 0x7f8f9a, chao: z0, base: 0, fachada: FACHADA.escritorio, luz: 1, desloc: 0.3, esticar: e, alto: e, topo: H, marco: true })
      tipos[0].lista.push({ x: t3.x, y: t3.y, rumo: v.rumo, larg: 22, fundo: 22, cor: 0x8a90a0, chao: z0, base: H, fachada: FACHADA.coroa, luz: 1.2, desloc: 0, marco: true })
      luzes.push(prisma(0.5, 0.2, 40, t3.x, z0 + H + 16, -t3.y, 0x9aa0aa, 4))
      piscasDosMarcos.push(t3.x, z0 + H + 56.5, -t3.y)
    }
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
    marcos()
  }
  const matPredio = materialDePredios()
  for (const t of tipos) {
    const lista = t.lista.filter((b) => !b.fora)
    if (!lista.length) continue
    t.g.setAttribute("aFachada", atributoDeFachada(lista))
    const m = new InstancedMesh(t.g, matPredio, lista.length)
    lista.forEach((b, k) => {
      o.position.set(b.x, b.chao + b.base, -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, b.alto ?? 1, b.fundo); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(b.cor))
    })
    s.add(m)
  }

  // ── o térreo: cada fachada uma loja do atlas (a conveniência branca, o lámen quente, o pachinko
  // rosa, a porta de aço fechada...), o toldo nas que têm, as máquinas de bebida em fileira e as
  // bicicletas paradas na calçada. (O sorteio de antes fica: o tom e o toldo, para o resto não mudar.) ──
  const toldos = [0xd11a2a, 0x1d5fd6, 0xf2c014, 0x0f8a5f, 0x7f3fbf, 0x2a2a30]
  const lojas: number[] = []
  for (const f of fachadas) {
    const z = alt(p.x[f.i], p.y[f.i])
    const m = naRua(p, f.i, f.lado * (f.dist - 0.1), z, deFrente(f.lado))
    rnd() // (era o tom da vitrine, entre seis)
    const k = lojaDe(rnd3()), L = LOJAS_TOQUIO[k]
    lojas.push(k)
    daRua.push(quadroDaRua(f.larg * 0.82, 3.2, ATLAS_RUA.lojas[k], m, k === 4 ? 0.45 : 1, 0, 1.75, 0.02)) // só a frente: de trás é parede
    const corToldo = toldos[Math.floor(rnd() * toldos.length)]
    if (L.toldo) fixas.push(...toldo(f.larg * 0.86, corToldo, m))
    cor.set(L.cor)
    if (rnd() < 0.5) reflexo(f.i, f.lado, f.larg * 0.6, cor, 0.25 * L.forca)
    // as máquinas de bebida: uma fileira de 2 ou 3, a frente acesa, de frente para a rua
    if (rnd() < 0.3) {
      const q = pontoLateral(p, f.i + 4, f.lado * (f.dist - 1.2))
      if (cabe(q.x, q.y)) {
        rnd(); rnd() // (eram as cores das duas máquinas)
        const mm = naRua(p, f.i + 4, f.lado * (f.dist - 1.2), z, deFrente(f.lado))
        const n = RUA.maquinas[0] + Math.floor(rnd3() * (RUA.maquinas[1] - RUA.maquinas[0] + 1)), v2 = rnd3() < 0.35 ? 1 : 0, r = ATLAS_RUA.maquinas[v2]
        fixas.push(caixaSem(n * 0.95, 1.85, 0.75, 0, 0.93, 0, v2 ? 0xc8202a : 0xe8e8ec, "yZ").applyMatrix4(mm))
        daRua.push(quadroDaRua(n * 0.95, 1.85, [r[0], r[1], r[0] + (r[2] - r[0]) * n / 3, r[3]], mm, 1, 0, 0.93, 0.38))
        halo(q.x, z + 1.3, -q.y, cor.setHex(0xdff0ff), 0.5)
      }
    }
    // as bicicletas (ou as motinhas) encostadas na frente da loja
    if (rnd3() < RUA.bicicletas) {
      const q = pontoLateral(p, f.i - 2, f.lado * (f.dist - 1))
      if (cabe(q.x, q.y)) daRua.push(quadroDaRua(2.6, 1.3, rnd3() < 0.4 ? ATLAS_RUA.motos : ATLAS_RUA.bicicletas, naRua(p, f.i - 2, f.lado * (f.dist - 1), z, deFrente(f.lado)), 1, 0, 0.65, 0))
    }
  }

  // ── no telhado: a caixa d'água, a antena e o outdoor iluminado de frente para a rua ──
  const piscasDoTeto: number[] = []
  for (const f of fachadas) {
    const b = f.b, topo = b.topo ?? f.h, liso = topo === f.h // sem recuo: o teto inteiro é do corpo
    const mr = new Matrix4().makeRotationY(b.rumo).setPosition(b.x, b.chao + topo, -b.y)
    if (liso && f.h <= 32 && rnd3() < RUA.outdoor) {
      const w = Math.min(f.larg * 0.85, 8), hB = w / 2, mo = naRua(p, f.i, f.lado * (f.dist + 1.2), b.chao + topo, deFrente(f.lado))
      daRua.push(quadroDaRua(w, hB, ATLAS_RUA.outdoors[Math.floor(rnd3() * ATLAS_RUA.outdoors.length)], mo, 0.95, 0, 1.4 + hB / 2, 0))
      for (const sx of [-0.4, 0.4]) fixas.push(prisma(0.08, 0.08, 1.4 + hB, sx * w, 0, -0.12, 0x26282e, 4).applyMatrix4(mo))
      const q = new Vector3(0, 1.4 + hB + 0.3, 0.6).applyMatrix4(mo)
      halo(q.x, q.y, q.z, cor.setHex(0xfff0d0), 0.6)
    } else if (liso && f.h <= 32 && rnd3() < RUA.caixaDagua) {
      fixas.push(caixaSem(2.4, 1.8, 2.4, (rnd3() - 0.5) * b.larg * 0.4, 0.9, (rnd3() - 0.5) * b.fundo * 0.4, 0x9fb0bc, "y").applyMatrix4(mr))
    }
    if (f.h >= 54 && rnd3() < RUA.antena) {
      const ha = 6 + rnd3() * 9
      fixas.push(prisma(0.12, 0.05, ha, 0, 0, 0, 0x8a8e96, 3).applyMatrix4(mr))
      const q = new Vector3(0, ha, 0).applyMatrix4(mr)
      piscasDoTeto.push(q.x, q.y + 0.3, q.z)
    }
  }
  for (const d of deTras) {
    const b = d.b, topo = b.topo ?? d.h
    if (topo !== d.h || d.h > 54 || rnd3() > RUA.caixaDagua * 0.7) continue
    fixas.push(caixaSem(2.4, 1.8, 2.4, 0, topo + 0.9, 0, 0x9fb0bc, "y").applyMatrix4(new Matrix4().makeRotationY(b.rumo).setPosition(b.x, b.chao, -b.y)))
  }

  // ── os postes de concreto com os fios (o emaranhado de Tóquio): um a cada tantas fachadas, na
  // beira da calçada entre uma loja e a outra, e os fios pendurados de um ao outro do mesmo lado ──
  {
    const F = RUA.fios, postes: { i: number; lado: number; m: Matrix4; olha: Vector3 }[] = []
    let nPoste = 0
    for (const f of fachadas) {
      if (Math.round(f.i / T.quadra) % F.cada !== 0 || f.perto) continue
      const i = f.i - 4, l = f.lado * (f.dist - 1.05), q = pontoLateral(p, i, l)
      if (!cabe(q.x, q.y) || pistaPerto(q.x, q.y, p.muro + 1)) continue
      const z = alt(q.x, q.y), m = naRua(p, i, l, z, deFrente(f.lado))
      fixas.push(prisma(0.17, 0.12, F.alto, 0, 0, 0, 0x8c8e92, 4).applyMatrix4(m), caixaSem(0.1, 0.1, 1.5, 0, F.alto - 0.6, 0, 0x2a2c30, "Zz").applyMatrix4(m))
      if (nPoste++ % 3 === 0) fixas.push(prisma(0.3, 0.3, 1, 0, F.alto - 2.6, -0.4, 0x7a7e84, 6).applyMatrix4(m)) // o transformador
      postes.push({ i, lado: f.lado, m, olha: new Vector3(0, 0, 1).transformDirection(m) })
    }
    const ponta = (m: Matrix4, z: number, h: number) => new Vector3(0, h, z).applyMatrix4(m)
    for (let a = 0; a < postes.length; a++) for (let b = a + 1; b < postes.length && b < a + 4; b++) {
      const A = postes[a], B = postes[b], vao = (B.i - A.i) * ds
      if (A.lado !== B.lado || vao > F.vao || vao <= 0) continue
      const meio = ponta(A.m, 0, 0).lerp(ponta(B.m, 0, 0), 0.5)
      if (pistaPerto(meio.x, -meio.z, p.muro + 1)) break
      for (const [zz, h, g] of [[0.6, F.alto - 0.55, 0.05], [-0.6, F.alto - 0.55, 0.05], [0, F.alto - 2, 0.09]] as const) fixas.push(...fio(ponta(A.m, zz, h), ponta(B.m, zz, h), F.flecha, g, A.olha, 0x16171b))
      break
    }
    // e um fio ou outro atravessando a rua por cima da pista, de um poste ao da frente
    for (const A of postes) {
      if (A.lado < 0 || rnd3() > F.travessa) continue
      const B = postes.find((q) => q.lado < 0 && Math.abs(q.i - A.i) * ds < 2)
      if (!B || Math.abs(p.k[((A.i % p.n) + p.n) % p.n]) > 1 / 200) continue
      const h = p.rumo[((A.i % p.n) + p.n) % p.n], olha = new Vector3(-Math.cos(h), 0, Math.sin(h))
      fixas.push(...fio(ponta(A.m, 0, F.alto - 0.3), ponta(B.m, 0, F.alto - 0.3), 1.1, 0.06, olha, 0x16171b, 4))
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
      fixas.push(caixaSem(1.7, alto + 0.3, 0.1, 0, 0, 0, 0x1b1c22, "XxYy").applyMatrix4(naRua(p, j, f.lado * (f.dist - 1.1), z0 + z, Math.PI / 2)))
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
      fixas.push(caixaSem(2.4, alto + 0.4, 0.12, 0, 0, 0, 0x1b1c22, "XxYy").applyMatrix4(naRua(p, j, b.lado * (b.dist - 1.3), z0 + z, Math.PI / 2)))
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
    for (let k = 0, nk = T.noBeco[0] + Math.floor(rnd2() * (T.noBeco[1] - T.noBeco[0] + 1)); k < nk; k++) {
      const g = pontoLateral(p, bc.i + Math.round((rnd2() - 0.5) * bc.larg * 0.6 / ds), bc.lado * (bc.dist + 0.8 + rnd2() * 2.5))
      gentePara.push(new Vector3(g.x, alt(g.x, g.y), -g.y)); girosPara.push(rnd2() * Math.PI * 2); andam.push(null)
    }
  }

  // ── a luz vermelha que pisca no teto dos prédios mais altos (o horizonte de Tóquio de noite) ──
  const piscas: number[] = []
  // (no alto do último recuo; o prédio tapado por um marco sorteia do mesmo jeito, para o resto não mudar)
  for (const t of tipos) if (t.h >= T.pisca) for (const b of t.lista) if (!b.marco && rnd2() < 0.7 && !b.fora) piscas.push(b.x, b.chao + (b.topo ?? t.h) + 0.6, -b.y)
  piscas.push(...piscasDosMarcos, ...piscasDoTeto)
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
    // perto do Cruzamento a calçada enche (dono, 26/12: "aumentar a densidade populacional em algumas regiões")
    const cheio = v ? Math.hypot(p.x[f.i] - v.x, p.y[f.i] - v.y) < T.calcada.perto : false
    if (rnd2() > (cheio ? T.calcada.chancePerto : T.calcada.chance)) continue
    const h = p.rumo[f.i], ux = Math.cos(h), uy = Math.sin(h), meio = f.larg * 0.45
    for (let k = 0, nk = rnd2() < (cheio ? T.calcada.maisPerto : 0.5) ? T.calcada.grupo[cheio ? 1 : 0] : 1; k < nk; k++) {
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
    // a travessia em diagonal (a do Cruzamento de verdade): de esquina a esquina, só onde a pista não passa
    const caminhoLivre = (A: { x: number; y: number }, B: { x: number; y: number }, praca: boolean) => {
      for (let t = 0; t <= 1; t += 0.0625) {
        const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t
        if (pistaPerto(x, y, p.muro + 1.5) || dentroDePredio(x, y) || (!praca && !cabe(x, y))) return false
      }
      return true
    }
    const canto = Q - 1
    for (const d of [1, -1]) for (let k = 0; k < T.travessia.diagonal; k++) {
      const sen = rnd2() < 0.5 ? 1 : -1, de = (rnd2() - 0.5) * 2.4
      const A = ponto(sen * canto + de, sen * d * canto - de), B = ponto(-sen * canto + de, -sen * d * canto - de)
      if (!caminhoLivre(A, B, true)) continue
      gentePara.push(new Vector3(A.x, alt(A.x, A.y), -A.y)); girosPara.push(giroDe(A.x, A.y, B.x, B.y))
      andam.push({ comp: Math.hypot(B.x - A.x, B.y - A.y), vel: T.travessia.vel[0] + rnd2() * (T.travessia.vel[1] - T.travessia.vel[0]), sinal: true })
    }
    // e o calçadão: gente indo e vindo pelo chão aberto em volta da praça
    const C = T.calcadao
    for (let k = 0, tentou = 0; k < C.gente && tentou < C.gente * 8; tentou++) {
      const r = Q + 2 + rnd2() * (C.raio - Q - 2), ang = rnd2() * Math.PI * 2
      const A = { x: v.x + Math.cos(ang) * r, y: v.y + Math.sin(ang) * r }
      const rumo = rnd2() * Math.PI * 2, L = C.trecho[0] + rnd2() * (C.trecho[1] - C.trecho[0])
      const B = { x: A.x + Math.cos(rumo) * L, y: A.y + Math.sin(rumo) * L }
      if (!caminhoLivre(A, B, false)) continue
      gentePara.push(new Vector3(A.x, alt(A.x, A.y), -A.y)); girosPara.push(giroDe(A.x, A.y, B.x, B.y))
      andam.push({ comp: L, vel: C.vel[0] + rnd2() * (C.vel[1] - C.vel[0]), vaiVolta: true })
      k++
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
  const conesDosPostes: Facho[] = []
  for (let i = 6; i < p.n; i += Math.round(T.poste / (p.comprimento / p.n)), ladoPoste = -ladoPoste) {
    const pe = pontoLateral(p, i, ladoPoste * (p.muro + 0.8))
    const q = viz.perto(pe.x, pe.y, p.muro + 2)
    if (q && q.i !== i && Math.abs(q.i - i) > 20 && Math.abs(q.i - i) < p.n - 20) continue // colado em outro trecho
    if (naPraca(pe.x, pe.y) && v && Math.hypot(pe.x - v.x, pe.y - v.y) < Q - 3) continue // no meio da praça não
    const A = T.altoPoste, B = T.braco, h = alt(pe.x, pe.y), cab = pontoLateral(p, i, ladoPoste * (p.muro + 0.8 - B))
    o.position.set(pe.x, h, -pe.y); o.rotation.set(0, p.rumo[i] + (ladoPoste > 0 ? 0 : Math.PI), 0); o.scale.setScalar(1); o.updateMatrix()
    // a haste de quatro lados sem tampa e o braço sem as pontas (8 triângulos cada, em vez de 12)
    const haste = juntar([prisma(0.09, 0.09, A, 0, 0, 0, 0x3a3f4a, 4), caixaSem(0.1, 0.1, B, 0, A - 0.1, B / 2, 0x3a3f4a, "Zz")])
    fixas.push(haste.applyMatrix4(o.matrix))
    luzes.push(tingir(new BoxGeometry(1, 0.16, 0.36).translate(cab.x, h + A - 0.26, -cab.y), cor.setHex(0xf2f6ff)))
    halo(cab.x, h + A - 0.45, -cab.y, cor.setHex(0xe8f0ff), 0.85)
    conesDosPostes.push({ topo: { x: cab.x, y: h + A - 0.35, z: -cab.y }, chao: { x: cab.x, y: p.z[i] + 0.06, z: -cab.y }, raio: 8, cor: 0xdfe8ff })
    brilhos.push(manchaNoChao(cab.x, p.z[i] + 0.06, -cab.y, 13, 13, 0, cor.setHex(0x8fa4d8).multiplyScalar(0.5)))
    reflexo(i, ladoPoste, 3, cor.setHex(0xdfe8ff), 0.3)
  }

  const cones = fachos(conesDosPostes)
  if (cones) s.add(cones)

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

  // ── o asfalto de Tóquio: o 止まれ pintado antes das faixas, as setas, as tampas de bueiro, as poças
  // devolvendo o neon e o vapor saindo do bueiro da calçada e dos becos ──
  for (const c of p.curvas) {
    if (c.raio > 25 || c.nome.endsWith("(saída)")) continue
    const i = (c.ini - 17 + p.n) % p.n
    daRua.push(pinturaNoChao(Math.min(4, p.meia * 0.8), 2.2, ATLAS_RUA.pare, naRua(p, i, 0, p.z[i] + 0.016), 0.42))
    const j = (c.ini - 34 + p.n) % p.n
    for (const l of [-p.meia * 0.5, p.meia * 0.5]) daRua.push(pinturaNoChao(1.2, 3.2, ATLAS_RUA.seta, naRua(p, j, l, p.z[j] + 0.016), 0.4))
  }
  for (let i = 20; i < p.n; i += RUA.bueiro) {
    const l = (rnd3() - 0.5) * p.meia * 1.2
    daRua.push(pinturaNoChao(0.9, 0.9, ATLAS_RUA.bueiro, naRua(p, i, l, p.z[i] + 0.015), 0.55))
  }
  for (let k = 0; k < RUA.pocas; k++) {
    // a poça na sarjeta (o asfalto afunda na beira): uma mancha comprida na cor de um neon qualquer
    const i = Math.floor(rnd3() * p.n), lado = rnd3() < 0.5 ? 1 : -1, n = NEON_TOQUIO[Math.floor(rnd3() * NEON_TOQUIO.length)]
    const q = pontoLateral(p, i, lado * (p.meia - 0.9 - rnd3() * 1.5))
    brilhos.push(manchaNoChao(q.x, p.z[i] + 0.025, -q.y, 2.5 + rnd3() * 4, 1.1 + rnd3() * 1.2, p.rumo[i] + (rnd3() - 0.5) * 0.4, cor.set(n[1]).multiplyScalar(0.22)))
  }
  const vapor = (x: number, z: number, y: number) => {
    // duas nuvens cruzadas, uma em cima da outra (aditivas, na textura do halo)
    for (const [h, t] of [[0.9, 1.6], [2.3, 2.6]] as const) for (const g of [0, Math.PI / 2]) {
      const pl = new PlaneGeometry(t, t * 1.15).rotateY(g + rnd3()).translate(x, z + h, -y)
      brilhos.push(tingir(pl, cor.setRGB(0.1, 0.1, 0.11)))
    }
  }
  for (const bc of becos.slice(0, Math.ceil(RUA.vapor / 2))) { const q = pontoLateral(p, bc.i, bc.lado * (bc.dist + 3)); vapor(q.x, zDe(bc.i), q.y) }
  for (const [k, f] of fachadas.entries()) {
    if (lojas[k] !== 1 || rnd3() > 0.35) continue // a saída do exaustor do lámen
    const q = pontoLateral(p, f.i + 3, f.lado * (f.dist - 0.7))
    if (cabe(q.x, q.y)) vapor(q.x, zDe(f.i), q.y)
  }

  // ── o Cruzamento de verdade: os semáforos nas quatro esquinas (o de carro de três luzes deitado e o
  // de pedestre), o posto policial (koban) numa esquina de fora e o portão vermelho no primeiro beco ──
  if (v) {
    const ux = Math.cos(v.rumo), uy = Math.sin(v.rumo)
    const ponto = (a: number, l: number) => ({ x: v.x + ux * a - uy * l, y: v.y + uy * a + ux * l })
    let aceso = 0
    for (const [sa, sl] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const q = ponto(sa * (Q + 0.6), sl * (Q + 0.6))
      if (!sc.cabe(q.x, q.y) || pistaPerto(q.x, q.y, p.muro + 1)) continue
      const z = alt(q.x, q.y), m = new Matrix4().makeRotationY(Math.atan2(q.x - v.x, v.y - q.y) + Math.PI).setPosition(q.x, z, -q.y) // +z para o meio da praça
      fixas.push(prisma(0.09, 0.07, 5.4, 0, 0, 0, 0x6c7079, 4).applyMatrix4(m), caixaSem(1.25, 0.42, 0.3, 0, 5.1, 0.25, 0x2a2e36, "y").applyMatrix4(m))
      const vermelho = aceso++ % 2 === 0
      for (const [k, corL] of [[-0.4, 0x2fd07a], [0, 0xffb020], [0.4, 0xff2a2a]] as const) {
        const ligado = vermelho ? k > 0.2 : k < -0.2
        luzes.push(tingir(new PlaneGeometry(0.28, 0.28).translate(k, 5.1, 0.41).applyMatrix4(m), cor.setHex(corL).multiplyScalar(ligado ? 1 : 0.18)))
        if (ligado) { const h = new Vector3(k, 5.1, 0.6).applyMatrix4(m); halo(h.x, h.y, h.z, cor.setHex(corL), 0.9) }
      }
      // o de pedestre, mais embaixo: o boneco vermelho ou o verde (o contrário do de carro)
      fixas.push(caixaSem(0.36, 0.7, 0.22, 0, 2.6, 0.18, 0x2a2e36, "y").applyMatrix4(m))
      luzes.push(tingir(new PlaneGeometry(0.26, 0.26).translate(0, vermelho ? 2.45 : 2.78, 0.3).applyMatrix4(m), cor.setHex(vermelho ? 0x2fd07a : 0xff2a2a)))
    }
    // o koban: a casinha do posto policial com a lâmpada vermelha em cima da porta
    for (const [a, l] of [[Q + 12, Q + 4], [-(Q + 12), Q + 4], [-(Q + 12), -(Q + 4)], [Q + 4, Q + 13], [-(Q + 4), Q + 13]] as const) {
      const c0 = ponto(a, l), giro = Math.atan2(-l, -a) + v.rumo // de frente para o meio da praça
      const m = new Matrix4().makeRotationY(giro + Math.PI / 2).setPosition(c0.x, alt(c0.x, c0.y), -c0.y)
      const cantos = [[-2.4, -2.2], [2.4, -2.2], [-2.4, 2.2], [2.4, 2.2], [0, 0]].map(([x, z]) => new Vector3(x, 0, z).applyMatrix4(m))
      if (cantos.some((q) => !cabe(q.x, -q.z) || pistaPerto(q.x, -q.z, p.muro + FAIXA_LIVRE) || dentroDePredio(q.x, -q.z))) continue
      fixas.push(caixaSem(4.2, 3.2, 3.8, 0, 1.6, 0, 0xcfd2d6, "y").applyMatrix4(m), caixaSem(4.8, 0.3, 4.4, 0, 3.35, 0, 0x2a2e36, "y").applyMatrix4(m))
      daRua.push(quadroDaRua(3.4, 0.85, ATLAS_RUA.koban, m, 1, 0, 2.55, 1.92))
      luzes.push(tingir(new PlaneGeometry(1.6, 2.2).translate(0, 1.1, 1.91).applyMatrix4(m), cor.setHex(0xfff4dc)), tingir(new BoxGeometry(0.3, 0.3, 0.3).translate(0, 3.15, 2.05).applyMatrix4(m), cor.setHex(0xff2020)))
      const h = new Vector3(0, 3.15, 2.3).applyMatrix4(m); halo(h.x, h.y, h.z, cor.setHex(0xff2020), 1.2)
      chaos.push({ x: c0.x, y: c0.y, ux: Math.cos(giro + Math.PI / 2), uy: Math.sin(giro + Math.PI / 2), larg: 4.8, fundo: 4.4 })
      break
    }
  }
  if (becos.length) {
    // o torii do santuário no fundo do primeiro beco (vermelho, sem luz: a cor própria) e a plaquinha
    const bc = becos[0], z0 = zDe(bc.i), m = naRua(p, bc.i, bc.lado * (bc.dist + 7), z0, deFrente(bc.lado)), w = Math.min(bc.larg * 0.7, 4.6)
    for (const sx of [-0.5, 0.5]) luzes.push(prisma(0.17, 0.15, 3.9, sx * w * 0.82, 0, 0, 0xa8221a, 6).applyMatrix4(m))
    luzes.push(caixaSem(w * 1.25, 0.28, 0.4, 0, 4.05, 0, 0x8e1c14, "").applyMatrix4(m), caixaSem(w * 1.3, 0.14, 0.5, 0, 4.25, 0, 0x1a1414, "y").applyMatrix4(m), caixaSem(w, 0.2, 0.25, 0, 3.4, 0, 0xa8221a, "Xx").applyMatrix4(m))
    daRua.push(quadroDaRua(1.4, 0.36, ATLAS_RUA.torii, m, 0.8, 0, 3.72, 0.14))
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
  if (daRua.length) s.add(new Mesh(juntar(daRua), materialDaRua(texRuaToquio())))
  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [sc.bloqueio, (x, y) => naPraca(x, y)]
}
