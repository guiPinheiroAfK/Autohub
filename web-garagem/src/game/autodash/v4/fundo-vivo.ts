// AutoDash V4 — o fundo vivo (estudo 22, frente 8; dono, 26/12: "mapas bem detalhados de fundo -
// não qualidade alta, mas com todo o conteúdo que faz um cenário vivo e meio que cria uma história
// daquela terra"). O que cada terra tem longe da pista e que se mexe sem pedir nada à física: bando
// de pássaro, fumaça de chaminé, carro e caminhão passando na estrada lá longe, barco balançando,
// roupa no varal, pipa, gente, luz de janela à noite, farol girando.
//
// Desempenho: tudo vai em três malhas por pista, montadas uma vez (pesquisa-podio-cenario.md, 3.1):
// - `terra`: o que é sólido e iluminado (Lambert, cor por vértice);
// - `luz`: o que tem cor própria (janela acesa, lanterna, farol de carro) e a silhueta do horizonte,
//   sem névoa (já vem com a cor da distância);
// - `nevoa`: o que é transparente (fumaça, facho do farol).
// Cada vértice leva o pivô da peça e o movimento dela (tipo, velocidade, fase, amplitude, eixo); o
// shader anima pela hora (um uniforme só). Por quadro nada é criado: só o uniforme do tempo muda.
// Gráficos leves: metade da vida que se mexe e nada de fumaça.
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, type Scene } from "three"
import type { Ambiente } from "./ambiente"
import { type Altura, caixa, livre, sorteio } from "./cenario-pecas"
import { aparelhoDeToque, graficosLeves, lerOpcoes } from "./opcoes"
import { naFrenteDasGaragens } from "./pit"
import { type Pista, pontoLateral, projetar } from "./pista"

/** Os movimentos que o shader sabe fazer (o primeiro número de `Mov`). */
export const MOV = { parado: 0, orbita: 1, linha: 2, balanco: 3, giro: 4, boia: 5, fumaca: 6, pisca: 7, vaivem: 8 } as const

/**
 * [tipo, velocidade, fase, amplitude]. Por tipo:
 * - órbita: rad/s (o sinal é o sentido), fase (rad), raio (m); `eixo.y` é o sobe-e-desce (m);
 * - linha: voltas por segundo (1 / período), fase (0–1), pisca (0 não; 10 × ciclos/s + fase do pisca);
 *   `eixo` é o caminho inteiro (m, do começo ao fim);
 * - balanço: rad/s, fase, ângulo máximo (rad); `eixo` é o eixo do giro;
 * - giro: rad/s, fase; `eixo` o eixo; amplitude > 0 vira a opacidade (na malha transparente);
 * - boia: rad/s, fase, quanto sobe e desce (m); `eixo` é o eixo em que ela rola;
 * - fumaça: ciclos/s, fase (0–1), opacidade; `eixo` é a subida (m, com o vento);
 * - pisca: ciclos/s, fase (0–1);
 * - vaivem: rad/s, fase; `eixo` é o caminho de ponta a ponta (a peça vira para onde anda).
 */
export type Mov = readonly [number, number, number, number]
export const PARADO: Mov = [0, 0, 0, 0]
type V3 = readonly [number, number, number]
const ALTO: V3 = [0, 1, 0]

/**
 * Para os testes: `leve` força os gráficos leves (sem isso valem as opções do aparelho), `desligado`
 * monta a pista sem o fundo vivo (a medida de antes) e `ultimo` guarda o último fundo montado.
 */
export const FUNDO_VIVO = { leve: undefined as boolean | undefined, desligado: false, ultimo: null as FundoVivo | null }
export const vidaLeve = () => FUNDO_VIVO.leve ?? graficosLeves(lerOpcoes(), aparelhoDeToque())

// ── o shader ───────────────────────────────────────────────────────────────

const DECL = /* glsl */ `
uniform float uTempo;
attribute vec3 aPivo;
attribute vec4 aMov;
attribute vec3 aEixo;
varying float vVida;
vec3 fvGira(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
float fvAng(out vec3 k) {
  float tipo = aMov.x, t = uTempo * aMov.y + aMov.z;
  k = vec3(0.0, 1.0, 0.0);
  if (tipo > 0.5 && tipo < 1.5) return t + (aMov.y >= 0.0 ? 1.5708 : -1.5708);
  if (tipo > 2.5 && tipo < 3.5) { k = aEixo; return aMov.w * sin(t); }
  if (tipo > 3.5 && tipo < 4.5) { k = aEixo; return t; }
  if (tipo > 4.5 && tipo < 5.5) { k = aEixo; return 0.1 * sin(t * 0.8 + 1.3); }
  if (tipo > 7.5 && tipo < 8.5) return cos(t) >= 0.0 ? 0.0 : 3.14159;
  return 0.0;
}
vec3 fvPos(vec3 p) {
  float tipo = aMov.x, t = uTempo * aMov.y + aMov.z;
  vVida = 1.0;
  if (tipo > 5.5 && tipo < 6.5) {
    float c = fract(t);
    vVida = aMov.w * (1.0 - c) * smoothstep(0.0, 0.15, c);
    return aPivo + p * (0.5 + 2.5 * c) + aEixo * c;
  }
  if (tipo > 0.5 && tipo < 1.5) p.y += abs(p.z) * 0.7 * sin(uTempo * 9.0 + aMov.z * 7.0);
  vec3 k; float a = fvAng(k);
  p = fvGira(p, k, a);
  vec3 d = vec3(0.0);
  if (tipo > 0.5 && tipo < 1.5) d = vec3(cos(t) * aMov.w, sin(t * 2.3) * aEixo.y, -sin(t) * aMov.w);
  else if (tipo > 1.5 && tipo < 2.5) {
    float f = fract(t);
    d = aEixo * (f - 0.5);
    p *= clamp(min(f, 1.0 - f) * 25.0, 0.0, 1.0);
    if (aMov.w > 0.0) vVida = 0.15 + 0.85 * step(0.55, fract(uTempo * floor(aMov.w) * 0.1 + fract(aMov.w)));
  }
  else if (tipo > 3.5 && tipo < 4.5) { if (aMov.w > 0.0) vVida = aMov.w; }
  else if (tipo > 4.5 && tipo < 5.5) d.y = aMov.w * sin(t);
  else if (tipo > 6.5 && tipo < 7.5) vVida = 0.15 + 0.85 * step(0.55, fract(t));
  else if (tipo > 7.5 && tipo < 8.5) d = aEixo * (0.5 * sin(t));
  return aPivo + p + d;
}
void main() {`

/**
 * Liga o movimento no material: o vértice anda, a luz pisca (`rgb`) ou a fumaça some (`alfa`). Na
 * linha a peça encolhe na ponta do caminho (não pula do fim para o começo). Só ASCII no GLSL.
 */
function animar<M extends Material>(m: M, tempo: { value: number }, frag: "" | "rgb" | "alfa"): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTempo = tempo
    s.vertexShader = s.vertexShader.replace("void main() {", DECL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n\t{ vec3 fvK; float fvA = fvAng(fvK); objectNormal = fvGira(objectNormal, fvK, fvA); }")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed = fvPos(transformed);")
    const mexe = frag === "rgb" ? "diffuseColor.rgb *= vVida;" : frag === "alfa" ? "diffuseColor.a *= vVida;" : ""
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vVida;\nvoid main() {").replace("#include <color_fragment>", `#include <color_fragment>\n\t${mexe}`)
  }
  m.customProgramCacheKey = () => `fundo-vivo-${frag}`
  return m
}

// ── o lote: a malha juntada com o movimento de cada peça ───────────────────

/** Muitas peças numa geometria só: cada vértice leva o pivô e o movimento da peça dele. */
export class Lote {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly cor: number[] = []
  readonly piv: number[] = []; readonly mov: number[] = []; readonly eixo: number[] = []; readonly idx: number[] = []
  private c = new Color()
  private feitos = -1
  get triangulos() { return this.feitos >= 0 ? this.feitos : this.idx.length / 3 }
  /** Junta `g` (em volta do pivô, já girada) com a cor e o movimento. */
  juntar(g: BufferGeometry, cor: number, pivo: V3, mov: Mov = PARADO, eixo: V3 = ALTO) {
    const P = g.getAttribute("position"), N = g.getAttribute("normal"), I = g.getIndex(), base = this.pos.length / 3
    this.c.setHex(cor)
    for (let k = 0; k < P.count; k++) {
      this.pos.push(P.getX(k), P.getY(k), P.getZ(k))
      if (N) this.nor.push(N.getX(k), N.getY(k), N.getZ(k)); else this.nor.push(0, 1, 0)
      this.cor.push(this.c.r, this.c.g, this.c.b)
      this.piv.push(pivo[0], pivo[1], pivo[2]); this.mov.push(mov[0], mov[1], mov[2], mov[3]); this.eixo.push(eixo[0], eixo[1], eixo[2])
    }
    if (I) for (let k = 0; k < I.count; k++) this.idx.push(base + I.getX(k))
    else for (let k = 0; k < P.count; k++) this.idx.push(base + k)
  }
  geometria(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3))
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3))
    g.setAttribute("color", new Float32BufferAttribute(this.cor, 3))
    g.setAttribute("aPivo", new Float32BufferAttribute(this.piv, 3))
    g.setAttribute("aMov", new Float32BufferAttribute(this.mov, 4))
    g.setAttribute("aEixo", new Float32BufferAttribute(this.eixo, 3))
    g.setIndex(this.idx)
    // a geometria ficou com os números: as listas vão embora (o fundo fica guardado para os testes)
    this.feitos = this.idx.length / 3
    for (const l of [this.pos, this.nor, this.cor, this.piv, this.mov, this.eixo, this.idx]) l.length = 0
    return g
  }
}

/** A malha de um lote, com o tempo do shader andando a cada desenho (o vértice está em volta do pivô: sem frustum). */
export function malhaViva(lote: Lote, mat: Material, tempo: { value: number }): Mesh {
  const m = new Mesh(lote.geometria(), mat)
  m.frustumCulled = false
  m.onBeforeRender = () => { tempo.value = performance.now() / 1000 }
  m.name = "fundo-vivo"
  return m
}

/** Material das peças sólidas e animadas (para quem monta uma malha viva fora do fundo, como o cata-vento do Sertão). */
export const materialVivo = (tempo: { value: number }) => animar(new MeshLambertMaterial({ vertexColors: true }), tempo, "")

// ── as peças (em metros, base no chão, a frente para +x) ───────────────────

/** Um pedaço de peça: a geometria e a cor. `acende`: de noite vira luz dessa cor; `nevoa`: transparente; `so`: só de dia ou só de noite. */
export interface Parte { g: BufferGeometry; cor: number; acende?: number; nevoa?: boolean; so?: "dia" | "noite"; mov?: Mov; eixo?: V3 }

const cx = (w: number, h: number, d: number, x: number, y: number, z: number) => new BoxGeometry(w, h, d).translate(x, y, z)
/** Caixa com a base em `y`. */
const bx = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => cx(w, h, d, x, y + h / 2, z)
const cil = (r0: number, r1: number, h: number, lados: number, x = 0, y = 0, z = 0) => new CylinderGeometry(r1, r0, h, lados, 1, false).translate(x, y + h / 2, z)
/** Telhado de duas águas: a cumeeira ao longo de x, com beiral. */
const telhado = (w: number, d: number, h: number, y: number) => new CylinderGeometry(0.5, 0.5, 1, 3).rotateX(-Math.PI / 2).translate(0, 0.25, 0).scale(d / 0.866, h / 0.75, w).rotateY(Math.PI / 2).translate(0, y, 0)
const P = (g: BufferGeometry, cor: number, extra: Partial<Parte> = {}): Parte => ({ g, cor, ...extra })

export const PECAS = {
  /** Casa de alvenaria: parede, telha de barro, porta, janela que acende e (às vezes) a caixa d'água azul em cima. */
  casa(parede: number, telha: number, comCaixa: boolean, w = 7, d = 6, h = 2.8): Parte[] {
    const l = [P(bx(w, h, d), parede), P(telhado(w + 0.6, d + 0.6, 1.6, h), telha), P(bx(0.9, 2, 0.08, -w / 4, 0, d / 2 + 0.02), 0x5b3a22), P(bx(1.1, 0.9, 0.08, w / 5, 1.2, d / 2 + 0.03), 0x2b2f38, { acende: 0xffd58a })]
    if (comCaixa) l.push(P(bx(1.3, 1, 1.3, w / 4, h + 0.6, 0), 0x2f6fbf))
    return l
  },
  /** O barraco do morro: tijolo à vista ou reboco colorido, laje e a caixa d'água azul. */
  barraco(parede: number, w: number, h: number): Parte[] {
    return [P(bx(w, h, w * 0.85), parede), P(bx(w * 0.8, 0.12, 0.06, 0, h * 0.5, w * 0.43), 0x23262e, { acende: 0xffcf7a }), P(bx(0.9, 0.7, 0.9, w * 0.2, h, 0), 0x2f6fbf)]
  },
  /** A igreja matriz: nave branca, telhado, torre com o sino e a cruz no alto. */
  igreja(cor = 0xf4f1e8): Parte[] {
    return [
      P(bx(14, 7, 8), cor), P(telhado(14.4, 8.6, 3.2, 7), 0xa3552f), P(bx(4, 15, 4, 8.5, 0, 0), cor),
      P(cil(2.9, 0, 4, 4, 8.5, 15, 0), 0x8a4a2a), P(bx(0.25, 2.6, 0.25, 8.5, 19, 0), 0x3a3a3a), P(bx(0.25, 0.25, 1.4, 8.5, 20.4, 0), 0x3a3a3a),
      P(bx(0.08, 3, 1.8, 10.53, 0, 0), 0x5b3a22), P(bx(0.08, 1.2, 1, 10.54, 9, 0), 0x2b2f38, { acende: 0xffe2a8 }),
    ]
  },
  /** Capela pequena de pedra (Sertão), com o cruzeiro na frente. */
  capela(): Parte[] {
    return [P(bx(7, 4.2, 5), 0xd8cdb8), P(telhado(7.3, 5.5, 2, 4.2), 0x9c5a36), P(bx(1.6, 7.5, 1.6, 4.2, 0, 0), 0xd8cdb8), P(bx(0.2, 1.4, 0.2, 4.2, 7.5, 0), 0x4a3a2a), P(bx(0.2, 0.2, 0.9, 4.2, 8.3, 0), 0x4a3a2a),
      P(bx(0.25, 4, 0.25, 9, 0, 0), 0x6a5a48), P(bx(0.25, 0.25, 1.8, 9, 3, 0), 0x6a5a48), P(bx(0.06, 2, 1.1, 3.53, 0, 0), 0x4a3322)]
  },
  /** A caixa d'água da cidade: a taça de concreto no alto do pé. */
  caixaDagua(): Parte[] { return [P(cil(0.9, 0.9, 16, 6), 0xbdbab2), P(cil(2.2, 4, 5, 8, 0, 16, 0), 0xd6d2c8), P(cil(4, 4, 0.4, 8, 0, 21, 0), 0x9a978f)] },
  /** A antena de rádio no morro: a torre afinando, listrada, e a luz vermelha que pisca de noite. */
  antena(h = 42): Parte[] {
    const l: Parte[] = []
    for (let k = 0; k < 4; k++) l.push(P(cil(0.9 - k * 0.18, 0.72 - k * 0.18, h / 4, 4, 0, (k * h) / 4, 0), k % 2 ? 0xd11a2a : 0xf2f2f2))
    l.push(P(bx(0.7, 0.7, 0.7, 0, h, 0), 0x6b1010, { acende: 0xff2020, mov: [MOV.pisca, 0.7, 0, 0] }))
    return l
  },
  /** Chaminé de usina (ou de olaria): a fumaça é posta à parte, na ponta dela. */
  chamine(h = 32): Parte[] { return [P(cil(1.8, 1.1, h, 8), 0x9a6a50), P(cil(1.25, 1.25, 1.2, 8, 0, h - 1.2, 0), 0x5a3a2a), P(bx(6, 4, 6), 0x8a7a6a)] },
  /** Galpão (armazém, usina, oficina): bloco e telhado baixo. */
  galpao(cor: number, w = 30, d = 16, h = 8): Parte[] { return [P(bx(w, h, d), cor), P(telhado(w + 0.8, d + 0.8, 2.6, h), 0x8a9096), P(bx(5, 4.5, 0.1, 0, 0, d / 2 + 0.04), 0x4b5058)] },
  /** Ave em voo: corpo e asas (as pontas das asas batem no shader). */
  ave(cor: number, envergadura = 1.4): Parte[] { return [P(bx(envergadura * 0.45, 0.14, 0.14, 0, -0.07, 0), cor), P(bx(envergadura * 0.28, 0.04, envergadura, -0.04, -0.02, 0), cor)] },
  carro(cor: number): Parte[] {
    return [P(bx(4.2, 0.75, 1.8, 0, 0.3, 0), cor), P(bx(2.1, 0.55, 1.6, -0.2, 1.05, 0), 0x262a33), P(bx(0.05, 0.2, 1.4, 2.12, 0.6, 0), 0xdedede, { acende: 0xfff4d6, so: "noite" }), P(bx(0.05, 0.2, 1.4, -2.12, 0.6, 0), 0x8a1010, { acende: 0xff2a2a, so: "noite" })]
  },
  /** Caminhão: cabine e baú (ou a carroceria de grãos), com os faróis de noite. */
  caminhao(cab: number, bau: number, h = 3.2): Parte[] {
    return [P(bx(2.2, 2.6, 2.4, 3.6, 0.5, 0), cab), P(bx(8, h, 2.5, -1.6, 0.6, 0), bau), P(bx(0.05, 0.25, 2, 4.72, 0.9, 0), 0xdedede, { acende: 0xfff4d6, so: "noite" }), P(bx(0.05, 0.25, 2, -5.62, 0.9, 0), 0x8a1010, { acende: 0xff2a2a, so: "noite" })]
  },
  /** Caminhão-tanque (ou o caminhão-pipa do Sertão). */
  tanque(cab: number, tanque: number): Parte[] {
    return [P(bx(2.2, 2.6, 2.4, 3.6, 0.5, 0), cab), P(new CylinderGeometry(1.2, 1.2, 7.5, 8).rotateZ(Math.PI / 2).translate(-1.5, 2, 0), tanque), P(bx(8, 0.4, 2, -1.4, 0.5, 0), 0x2a2a2a), P(bx(0.05, 0.25, 2, 4.72, 0.9, 0), 0xdedede, { acende: 0xfff4d6, so: "noite" })]
  },
  /** Ônibus (urbano, interestadual ou o escolar amarelo), com a faixa de janelas que acende. */
  onibus(cor: number, faixa = 0x1f2937): Parte[] {
    return [P(bx(11.5, 2.6, 2.5, 0, 0.4, 0), cor), P(bx(9.5, 0.9, 2.52, -0.6, 1.6, 0), faixa, { acende: 0xfff0c8 }), P(bx(0.05, 0.25, 2, 5.77, 0.8, 0), 0xdedede, { acende: 0xfff4d6, so: "noite" })]
  },
  /** Moto de entrega com o baú colorido e o motoboy. */
  moto(bau: number): Parte[] {
    return [P(bx(1.9, 0.6, 0.35, 0, 0.3, 0), 0x1f2228), P(bx(0.55, 0.55, 0.55, -0.7, 0.95, 0), bau), P(bx(0.4, 0.75, 0.45, 0.1, 0.9, 0), 0x3a4a6a), P(bx(0.3, 0.3, 0.3, 0.15, 1.65, 0), 0xe6e6e6), P(bx(0.05, 0.15, 0.2, 0.97, 0.75, 0), 0xdedede, { acende: 0xfff4d6, so: "noite" })]
  },
  /** Viatura com o giroflex (vermelho e azul, piscando trocado). */
  viatura(): Parte[] {
    return [...PECAS.carro(0xf2f2f2), P(bx(0.35, 0.18, 0.5, -0.2, 1.6, 0.35), 0x7a1010, { acende: 0xff2a2a, mov: [MOV.pisca, 2.2, 0, 0], so: "noite" }), P(bx(0.35, 0.18, 0.5, -0.2, 1.6, -0.35), 0x10207a, { acende: 0x2a5cff, mov: [MOV.pisca, 2.2, 0.5, 0], so: "noite" })]
  },
  /** Bolota de fumaça (o shader faz subir, crescer e sumir). */
  fumaca: (r: number): Parte[] => [P(new IcosahedronGeometry(r, 0), 0xffffff, { nevoa: true })],
  /** Gente de pé: pernas, camisa e cabeça. */
  pessoa(camisa: number, calca = 0x2a3550): Parte[] { return [P(bx(0.3, 0.85, 0.22), calca), P(bx(0.42, 0.65, 0.26, 0, 0.85, 0), camisa), P(bx(0.22, 0.24, 0.22, 0, 1.52, 0), 0x8a5a3c)] },
  /** Pipa: o losango e a rabiola (balança no vento lá no alto). */
  pipa(cor: number): Parte[] { return [P(new OctahedronGeometry(0.6, 0).scale(0.06, 1, 0.8), cor), P(bx(0.03, 2.2, 0.08, 0, -3, 0), 0xf4f4f4)] },
  /** Barco de pesca de madeira: casco, casaria e mastro. */
  barco(casco: number): Parte[] { return [P(bx(7, 1.3, 2.4, 0, -0.5, 0), casco), P(bx(2, 1.4, 1.8, -1.2, 0.8, 0), 0xf2f2f2), P(bx(0.12, 4.5, 0.12, 1.2, 0.8, 0), 0x6b4f35), P(bx(0.06, 0.4, 0.4, -1.2, 1.2, 0.92), 0x2b2f38, { acende: 0xffcf7a })] },
  /** Jangada: o tablado e a vela triangular. */
  jangada(vela: number): Parte[] { return [P(bx(5, 0.35, 1.8, 0, -0.1, 0), 0x8b6a4a), P(bx(0.12, 5.5, 0.12, 0.6, 0.25, 0), 0x6b4f35), P(new ConeGeometry(1.6, 4.6, 3).scale(1, 1, 0.05).translate(-0.4, 3.1, 0), vela)] },
  /** Navio cargueiro ao longe: casco, superestrutura e contêineres. */
  navio(): Parte[] {
    const l = [P(bx(70, 6, 11, 0, -2, 0), 0x2a3a4a), P(bx(70.5, 1, 11.2, 0, -2.4, 0), 0x8a2020), P(bx(9, 9, 10, -28, 4, 0), 0xe8e8e8), P(bx(9.2, 0.8, 10, -28, 11, 0), 0x2b2f38, { acende: 0xffe2a8 })]
    const cores = [0xb3412e, 0x2e6fb3, 0x3f8f4a, 0xc9a227, 0x7a3fa0, 0x9a9a9a]
    for (let k = 0; k < 6; k++) l.push(P(bx(7, 2.6 * (1 + (k % 3)), 9.5, -15 + k * 8, 4, 0), cores[k]))
    l.push(P(bx(0.6, 0.6, 0.6, 34, 4.5, 0), 0x1a6a1a, { acende: 0x3aff6a, so: "noite" }), P(bx(0.6, 0.6, 0.6, -33, 14, 0), 0x6a1a1a, { acende: 0xff3a3a, mov: [MOV.pisca, 0.5, 0, 0], so: "noite" }))
    return l
  },
  /** Pórtico de contêiner do cais: as pernas, a viga e a lança por cima da água (o carrinho anda à parte). */
  portico(cor = 0xd9a400): Parte[] {
    return [
      ...[[-8, -9], [8, -9], [-8, 9], [8, 9]].map(([x, z]) => P(bx(1, 34, 1, x, 0, z), cor)), P(bx(18, 2, 1.2, 0, 32, -9), cor), P(bx(18, 2, 1.2, 0, 32, 9), cor),
      P(bx(1.4, 1.6, 58, 0, 34, 14), cor), P(bx(5, 4, 5, 0, 36, -6), 0xe8e8e8), P(bx(0.6, 0.6, 0.6, 0, 40.5, -6), 0x6a1a1a, { acende: 0xff3a3a, mov: [MOV.pisca, 0.6, 0.3, 0], so: "noite" }),
    ]
  },
  /** O farol: a torre listrada, a lanterna que pisca de noite e o facho que gira (de noite). */
  farol(h = 22): Parte[] {
    const l: Parte[] = []
    for (let k = 0; k < 4; k++) l.push(P(cil(2.2 - k * 0.3, 1.9 - k * 0.3, h / 4, 8, 0, (k * h) / 4, 0), k % 2 ? 0xd11a2a : 0xf4f4f4))
    l.push(P(cil(1.3, 1.3, 2, 8, 0, h, 0), 0x3a4a5a, { acende: 0xfff2b0, mov: [MOV.pisca, 0.2, 0, 0] }), P(cil(1.6, 0, 1.4, 8, 0, h + 2, 0), 0xb0302a))
    // o facho: um cone deitado, da lanterna para +x
    l.push(P(new ConeGeometry(9, 160, 10, 1, true).rotateZ(Math.PI / 2).translate(80, h + 1, 0), 0xfff4c8, { nevoa: true, so: "noite", mov: [MOV.giro, 0.9, 0, 0.16], eixo: ALTO }))
    return l
  },
  /** Bananeira: o tronco e as folhas largas caídas (balançam no vento). */
  bananeira(): Parte[] {
    const l: Parte[] = [P(cil(0.22, 0.16, 3.4, 5), 0x6a7a3a)]
    for (let k = 0; k < 5; k++) l.push(P(bx(2.6, 0.04, 0.55, 1.2, 0, 0).rotateZ(-0.5).rotateY((k * Math.PI * 2) / 5).translate(0, 3.3, 0), k % 2 ? 0x4a8a2a : 0x5a9a32))
    return l
  },
  /** Banca de feira: a mesa, os caixotes coloridos e o toldo. */
  banca(toldo: number): Parte[] {
    return [P(bx(3, 0.9, 1.6), 0x8b6a4a), P(bx(2.6, 0.3, 1.3, 0, 0.9, 0), [0xe8a020, 0x5aa83a, 0xd03a2a][Math.abs(toldo) % 3]), ...[[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]].map(([x, z]) => P(bx(0.08, 2.4, 0.08, x, 0, z), 0x6b4f35)), P(bx(3.4, 0.06, 2.2, 0, 2.4, 0).rotateX(0.12), toldo)]
  },
  /** Jegue puxando a carroça, com o carroceiro. */
  carroca(): Parte[] {
    return [
      P(bx(1.2, 0.5, 0.42, 1.9, 0.75, 0), 0x6a5a4a), P(bx(0.3, 0.5, 0.25, 2.55, 1.15, 0), 0x6a5a4a), P(bx(0.1, 0.35, 0.08, 2.55, 1.6, 0.08), 0x4a3a2a), P(bx(0.1, 0.35, 0.08, 2.55, 1.6, -0.08), 0x4a3a2a),
      ...[[1.5, -0.15], [1.5, 0.15], [2.3, -0.15], [2.3, 0.15]].map(([x, z]) => P(bx(0.1, 0.75, 0.1, x, 0, z), 0x5a4a3a)),
      P(bx(2.4, 0.5, 1.5, 0, 0.6, 0), 0x8b6a4a), P(new CylinderGeometry(0.6, 0.6, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.6, 0.85), 0x5a4030), P(new CylinderGeometry(0.6, 0.6, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.6, -0.85), 0x5a4030),
      P(bx(0.4, 0.7, 0.4, 0.4, 1.1, 0), 0xc8a878), P(bx(0.5, 0.12, 0.5, 0.4, 2.05, 0), 0xc9a24a),
    ]
  },
  /** Cisterna de placas (o tambor de cimento branco do Sertão). */
  cisterna(): Parte[] { return [P(cil(2.4, 2.4, 1.9, 10), 0xe6e1d6), P(cil(2.5, 0.4, 0.5, 10, 0, 1.9, 0), 0xcfc9bc)] },
  /** Torre de alta tensão: quatro pernas afinando, os braços e os isoladores. */
  torreAlta(h = 34): Parte[] {
    const l: Parte[] = []
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push(P(new BoxGeometry(0.25, h, 0.25).translate(0, h / 2, 0).rotateZ(-x * 0.06).rotateX(z * 0.06).translate(x * 2.1, 0, z * 2.1), 0x9aa0a6))
    l.push(P(bx(0.4, 0.4, 14, 0, h * 0.78, 0), 0x9aa0a6), P(bx(0.4, 0.4, 9, 0, h * 0.96, 0), 0x9aa0a6))
    return l
  },
  /** Trem de minério: a locomotiva e os vagões em fila para trás (-x). */
  trem(vagoes: number): Parte[] {
    const l = [P(bx(16, 3.8, 3, 0, 0.9, 0), 0xf2b705), P(bx(16.2, 0.9, 3.05, 0, 2.2, 0), 0x1f3f8a), P(bx(0.05, 0.4, 0.4, 8.03, 3.2, 0), 0xdedede, { acende: 0xfff4d6 })]
    for (let k = 0; k < vagoes; k++) l.push(P(bx(12, 2.6, 3, -15 - k * 13, 0.9, 0), k % 4 === 3 ? 0x6a3a2a : 0x8a4a2a), P(bx(11.5, 0.5, 2.6, -15 - k * 13, 3.5, 0), 0x2a2420))
    return l
  },
  /** Vaca (ou cavalo, com outra cor) pastando. */
  vaca(cor: number): Parte[] { return [P(bx(1.8, 0.9, 0.8, 0, 0.7, 0), cor), P(bx(0.55, 0.55, 0.5, 1.05, 0.8, 0), cor), ...[[-0.65, -0.28], [-0.65, 0.28], [0.65, -0.28], [0.65, 0.28]].map(([x, z]) => P(bx(0.2, 0.75, 0.2, x, 0, z), cor))] },
  /** Quiosque de coco: o balcão, o toldo listrado e o cacho de coco verde. */
  quiosque(listra: number): Parte[] {
    const l: Parte[] = [P(bx(3.2, 1.1, 1.8), 0xf2e8d0), P(bx(0.8, 0.6, 0.8, 1, 1.1, 0), 0x4a8a2a)]
    for (let k = 0; k < 4; k++) l.push(P(bx(0.85, 0.08, 2.6, -1.3 + k * 0.85, 2.6, 0), k % 2 ? 0xf4f4f4 : listra))
    for (const x of [-1.6, 1.6]) l.push(P(bx(0.1, 2.6, 0.1, x, 0, 0.9), 0x8b6a4a))
    return l
  },
  /** Torre do salva-vidas: as pernas, a cabine e a bandeira (balança no vento, à parte). */
  salvaVidas(): Parte[] { return [...[[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => P(bx(0.15, 3, 0.15, x, 0, z), 0xf4f4f4)), P(bx(2.2, 1.6, 2.2, 0, 3, 0), 0xd11a2a), P(bx(2.6, 0.12, 2.6, 0, 4.6, 0), 0xf4f4f4), P(bx(0.06, 3, 0.06, 1, 4.6, 1), 0x9a9a9a)] },
  bandeira: (cor: number): Parte[] => [P(bx(0.04, 0.8, 1.3, 0, -0.8, 0.65), cor)],
  /** O varal: dois paus, o fio e a roupa (a roupa balança à parte). */
  varal(): Parte[] { return [P(bx(0.1, 2, 0.1, 0, 0, -3), 0x6b4f35), P(bx(0.1, 2, 0.1, 0, 0, 3), 0x6b4f35), P(bx(0.03, 0.03, 6, 0, 1.95, 0), 0xdadada)] },
  roupa: (cor: number, larg = 0.8, alto = 0.7): Parte[] => [P(bx(0.04, alto, larg, 0, -alto, 0), cor)],
  /** Empilhadeira (porto): o corpo, o mastro e o garfo. */
  empilhadeira(): Parte[] { return [P(bx(2.4, 1.3, 1.3, 0, 0.3, 0), 0xf2b705), P(bx(0.15, 3.2, 0.9, 1.3, 0, 0), 0x2a2a2a), P(bx(1.1, 0.08, 0.9, 1.9, 0.5, 0), 0x2a2a2a), P(bx(1.1, 0.9, 1.1, 1.9, 0.58, 0), 0x8b6a4a)] },
  /** Mesa de bar com as cadeiras de plástico (bar de porto, quiosque). */
  mesa(cadeira: number): Parte[] { return [P(bx(0.9, 0.72, 0.9), cadeira), P(bx(0.45, 0.45, 0.45, 0.85, 0, 0), cadeira), P(bx(0.45, 0.45, 0.45, -0.85, 0, 0), cadeira), P(bx(0.07, 0.25, 0.07, 0, 0.72, 0), 0x2a6a2a)] },
  /** Paletes e sacas empilhados. */
  pilha(cor: number): Parte[] { return [P(bx(1.2, 0.15, 1.2), 0x8b6a4a), P(bx(1.1, 1, 1.1, 0, 0.15, 0), cor), P(bx(1.2, 0.15, 1.2, 1.4, 0, 0), 0x8b6a4a), P(bx(1.1, 0.7, 1.1, 1.4, 0.15, 0), cor)] },
  /** A árvore grande sozinha no descampado (o juazeiro do Sertão, que fica verde na seca). */
  arvoreSo(copa: number): Parte[] { return [P(cil(0.6, 0.45, 4, 6), 0x5a4030), P(new IcosahedronGeometry(1, 1).scale(7, 3.4, 7).translate(0, 6.4, 0), copa)] },
  /** Avião passando lá no alto à noite: o corpo e as luzes de navegação piscando. */
  aviao(): Parte[] {
    return [P(bx(30, 3.5, 3.5), 0x9aa0a8), P(bx(7, 0.4, 32, 1, 0, 0), 0x9aa0a8), P(bx(4, 5, 0.4, -14, 2, 0), 0x9aa0a8),
      P(bx(0.8, 0.8, 0.8, 1, 0, 16.2), 0x1a6a1a, { acende: 0x3aff6a, mov: [MOV.pisca, 1, 0, 0], so: "noite" }), P(bx(0.8, 0.8, 0.8, 1, 0, -16.2), 0x6a1a1a, { acende: 0xff3a3a, mov: [MOV.pisca, 1, 0, 0], so: "noite" }),
      P(bx(0.8, 0.8, 0.8, 0, 2.2, 0), 0x6a6a6a, { acende: 0xffffff, mov: [MOV.pisca, 1.3, 0.5, 0], so: "noite" })]
  },
}

// ── o fundo de uma pista ───────────────────────────────────────────────────

/** Um lugar no chão achado para uma peça (física: x, y; `rumo` da pista ali; `lado` da pista). */
export interface Lugar { x: number; y: number; i: number; lado: number; rumo: number }

/** Uma peça posta: o pivô no chão (física) e o raio que ela ocupa (para os testes e para a árvore não nascer em cima). */
export interface Posta { x: number; y: number; z: number; r: number; tipo: number; caminho?: V3; ceu?: boolean }

export interface OpcoesPor {
  giro?: number; escala?: number; dz?: number; mov?: Mov; eixo?: V3; r?: number
  /** Peça no céu (ave, pipa, avião): não ocupa o chão. */
  ceu?: boolean
  /** Peça que se mexe (some pela metade nos gráficos leves). */
  viva?: boolean
}

export class FundoVivo {
  readonly rnd: () => number
  readonly terra = new Lote(); readonly luz = new Lote(); readonly nevoa = new Lote()
  readonly postas: Posta[] = []
  readonly cx: number; readonly cy: number; readonly raio: number
  readonly escuro: boolean
  /** A distância do centro em que o pé dos morros encosta no chão (a silhueta do horizonte fica ali). */
  peDoMorro = 0
  private tempo = { value: 0 }
  private m = new Matrix4(); private esc = new Matrix4()

  /**
   * `evitar`: o que o cenário já pôs no chão (ali não nasce nada daqui); `horizonte`: até onde (m do
   * centro) vai o chão livre antes do pé dos morros.
   */
  readonly s: Scene; readonly p: Pista; readonly alt: Altura; readonly amb: Ambiente; readonly horizonte: number; readonly leve: boolean
  evitar: (x: number, y: number) => boolean
  constructor(s: Scene, p: Pista, alt: Altura, amb: Ambiente, evitar: (x: number, y: number) => boolean, horizonte: number, semente: number, leve = vidaLeve()) {
    this.s = s; this.p = p; this.alt = alt; this.amb = amb; this.evitar = evitar; this.horizonte = horizonte; this.leve = leve
    this.rnd = sorteio(semente)
    const c = caixa(p); this.cx = c.cx; this.cy = c.cy; this.raio = c.raio
    this.escuro = !!amb.escuro
    FUNDO_VIVO.ultimo = this
  }

  /** Quanto a pista é grande (as quantidades de sítio e de bando crescem com ela). */
  get tamanho() { return Math.min(1.8, Math.max(0.8, this.p.comprimento / 3500)) }
  /** `n` vezes o tamanho, arredondado. */
  quantos(n: number) { return Math.round(n * this.tamanho) }

  /** Pista comprida e aberta (a rodovia): o "longe" é para os lados, não em volta do centro. */
  get reta() { return !!this.amb.rodovia || this.raio > 3000 }

  /** O que esta camada ocupa no chão (as árvores e o entorno não nascem em cima). */
  ocupa = (x: number, y: number) => {
    for (const q of this.postas) if (!q.ceu && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + 2) ** 2) return true
    return false
  }

  private naGaragem(x: number, y: number) {
    const pit = this.p.pit
    if (!pit) return false
    const pr = projetar(this.p, x, y)
    return naFrenteDasGaragens(pit, pr.s, pr.lado, 30) && Math.abs(pr.lado) < 140
  }

  /** Dá para pôr uma peça de raio `r` em (x, y)? Longe da pista (`folga` além do muro), do cenário e do que já foi posto aqui. */
  cabe(x: number, y: number, r: number, folga = 25) {
    if (!livre(this.p, x, y, this.p.muro + folga + r) || this.evitar(x, y)) return false
    for (const q of this.postas) if (!q.ceu && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + r + 1) ** 2) return false
    return !this.naGaragem(x, y)
  }

  /** Um lugar de `de` a `ate` m além do muro, de um dos lados da pista. */
  aoLado(de: number, ate: number, r: number, folga = 25, tent = 60): Lugar | null {
    const p = this.p
    for (let t = 0; t < tent; t++) {
      const i = Math.floor(this.rnd() * p.n), lado = this.rnd() < 0.5 ? -1 : 1, d = p.muro + de + this.rnd() * (ate - de), q = pontoLateral(p, i, lado * d)
      if (this.cabe(q.x, q.y, r, folga)) return { x: q.x, y: q.y, i, lado, rumo: p.rumo[i] }
    }
    return null
  }

  /**
   * Um lugar longe: de `de` a `ate` m além do muro (do trecho mais perto) e aquém do pé dos morros;
   * pode ser por fora do circuito ou no miolo dele. Na rodovia, só para os lados.
   */
  longe(de: number, ate: number, r: number, tent = 60): Lugar | null {
    if (this.reta) return this.aoLado(de, ate, r, 40, tent)
    const p = this.p, folga = Math.min(de, 60)
    for (let t = 0; t < tent; t++) {
      const i = Math.floor(this.rnd() * p.n), lado = this.rnd() < 0.5 ? -1 : 1, d = p.muro + de + this.rnd() * (ate - de), q = pontoLateral(p, i, lado * d)
      if (Math.hypot(q.x - this.cx, q.y - this.cy) > this.horizonte - r) continue
      if (this.cabe(q.x, q.y, r, folga)) return { x: q.x, y: q.y, i, lado, rumo: p.rumo[i] }
    }
    return null
  }

  /** Um lugar perto de `c` (a até `raio` m), onde a peça caiba. */
  perto(c: { x: number; y: number }, raio: number, r: number, tent = 20): { x: number; y: number } | null {
    for (let t = 0; t < tent; t++) {
      const a = this.rnd() * 6.283, u = raio * Math.sqrt(this.rnd()), x = c.x + Math.cos(a) * u, y = c.y + Math.sin(a) * u
      if (this.cabe(x, y, r, 18)) return { x, y }
    }
    return null
  }

  /** Põe as partes com o pivô em (x, y) no chão. Devolve falso se a peça viva foi cortada (gráficos leves). */
  por(partes: Parte[], x: number, y: number, o: OpcoesPor = {}): boolean {
    const mov = o.mov ?? PARADO, viva = o.viva ?? mov[0] !== MOV.parado
    if (viva && this.leve && this.rnd() < 0.5) return false
    const z = this.alt(x, y) + (o.dz ?? 0), pivo: V3 = [x, z, -y]
    this.m.makeRotationY(o.giro ?? 0).multiply(this.esc.makeScale(o.escala ?? 1, o.escala ?? 1, o.escala ?? 1))
    for (const q of partes) {
      if (q.so === "noite" && !this.escuro) continue
      if (q.so === "dia" && this.escuro) continue
      if (q.nevoa && this.leve) continue
      const g = q.g.clone().applyMatrix4(this.m)
      let mv = q.mov ?? mov
      const ex = q.eixo ?? o.eixo ?? ALTO
      // a luz que pisca numa peça que anda (o avião, a viatura, o navio passando) vai junto com ela
      if (q.mov?.[0] === MOV.pisca && mov[0] === MOV.linha) mv = [MOV.linha, mov[1], mov[2], Math.round(q.mov[1] * 10) + q.mov[2]]
      if (q.nevoa) this.nevoa.juntar(g, q.cor, pivo, mv, ex)
      else if (q.acende !== undefined && this.escuro) this.luz.juntar(g, q.acende, pivo, mv, ex)
      else this.terra.juntar(g, q.cor, pivo, mv, ex)
      g.dispose()
    }
    this.postas.push({ x, y, z, r: o.r ?? 0, tipo: mov[0], caminho: mov[0] === MOV.linha || mov[0] === MOV.vaivem ? o.eixo : undefined, ceu: o.ceu })
    return true
  }

  // ── receitas que as terras usam ──

  /** `n` bandos de `aves` aves rodando no céu, de `altura` m, em volta de lugares longe. */
  bandos(n: number, aves: number, cor: number, o: { altura: [number, number]; raio: [number, number]; vel: number; envergadura?: number; de?: number; ate?: number; onde?: () => { x: number; y: number } | null }) {
    if (this.escuro) return
    for (let b = 0; b < n; b++) {
      const c = o.onde ? o.onde() : this.longe(o.de ?? 40, o.ate ?? 500, 0, 30) ?? this.aoLado(60, 300, 0)
      if (!c) continue
      const h = o.altura[0] + this.rnd() * (o.altura[1] - o.altura[0]), R = o.raio[0] + this.rnd() * (o.raio[1] - o.raio[0]), fase = this.rnd() * 6.3, sentido = this.rnd() < 0.5 ? -1 : 1
      for (let k = 0; k < aves; k++) {
        const v = o.vel * (0.92 + this.rnd() * 0.16) * sentido
        this.por(PECAS.ave(cor, o.envergadura), c.x, c.y, { dz: h + (this.rnd() - 0.5) * 6, mov: [MOV.orbita, v / R, fase + k * 0.06 + this.rnd() * 0.05, R + (this.rnd() - 0.5) * 8], eixo: [0, 1.5 + this.rnd() * 2, 0], ceu: true })
      }
    }
  }

  /** Fumaça subindo do ponto (x, y) a `dz` m do chão: `puffs` bolotas em fila, levadas pelo vento. */
  fumaca(x: number, y: number, dz: number, o: { cor: number; tam: number; sobe: number; puffs?: number; periodo?: number; opacidade?: number; vento?: [number, number] }) {
    if (this.leve) return
    const n = o.puffs ?? 6, ven = o.vento ?? [0.35, 0.15]
    for (let k = 0; k < n; k++) this.por(PECAS.fumaca(o.tam).map((q) => ({ ...q, cor: o.cor })), x, y, { dz, mov: [MOV.fumaca, 1 / (o.periodo ?? 9), k / n, o.opacidade ?? 0.55], eixo: [ven[0] * o.sobe, o.sobe, -ven[1] * o.sobe], ceu: true })
  }

  /**
   * Estrada reta lá longe com o trânsito dela indo e vindo: a faixa no chão e `veiculos` peças
   * andando nas duas mãos a `vel` m/s. Devolve o começo e o fim (ou nada, se não coube).
   */
  estrada(comp: number, larg: number, cor: number, veiculos: Parte[][], vel: number, o: { de: number; ate: number; folga?: number; noChao?: number }): { a: { x: number; y: number }; b: { x: number; y: number } } | null {
    for (let t = 0; t < 40; t++) {
      const c = this.longe(o.de, o.ate, 0, 10)
      if (!c) continue
      // ao longo do anel (tangente), e um pouco torta
      const h = c.rumo + (this.rnd() - 0.5) * 0.5, ux = Math.cos(h), uy = Math.sin(h)
      const pontos: { x: number; y: number }[] = []
      let ok = true
      for (let s = -comp / 2; s <= comp / 2 && ok; s += 15) {
        const x = c.x + ux * s, y = c.y + uy * s
        ok = livre(this.p, x, y, this.p.muro + (o.folga ?? 60)) && !this.evitar(x, y) && !this.postas.some((q) => !q.ceu && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + larg) ** 2) && !this.naGaragem(x, y)
        pontos.push({ x, y })
      }
      if (!ok) continue
      // a faixa: um quadro por trecho de 15 m, assentado no chão
      for (let k = 1; k < pontos.length; k++) {
        const a = pontos[k - 1], b = pontos[k], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
        this.por([P(new BoxGeometry(15.4, 0.08, larg), cor)], mx, my, { giro: h, dz: o.noChao ?? 0.03, r: larg / 2 })
      }
      const A = pontos[0], B = pontos[pontos.length - 1], zA = this.alt(A.x, A.y), zB = this.alt(B.x, B.y)
      for (let k = 0; k < veiculos.length; k++) {
        const mao = k % 2 ? -1 : 1, off = (mao * larg) / 4, ox = -uy * off, oy = ux * off
        const mx = (A.x + B.x) / 2 + ox, my = (A.y + B.y) / 2 + oy, dzMeio = (zA + zB) / 2 - this.alt(mx, my)
        const caminho: V3 = [mao * (B.x - A.x), mao * (zB - zA), -mao * (B.y - A.y)]
        this.por(veiculos[k], mx, my, { giro: h + (mao < 0 ? Math.PI : 0), dz: dzMeio + 0.1, mov: [MOV.linha, vel / comp * (0.8 + this.rnd() * 0.4), this.rnd(), 0], eixo: caminho, r: 0 })
      }
      return { a: A, b: B }
    }
    return null
  }

  /** Uma vila: `n` casas (de `casa(k)`) em volta de `c`, viradas para o meio; devolve onde ficaram. */
  vila(c: { x: number; y: number }, n: number, raio: number, casa: (k: number) => Parte[], r = 6): { x: number; y: number; giro: number }[] {
    const out: { x: number; y: number; giro: number }[] = []
    for (let k = 0; k < n; k++) {
      const q = this.perto(c, raio, r)
      if (!q) continue
      const giro = Math.atan2(c.y - q.y, c.x - q.x) + Math.PI / 2 + (this.rnd() - 0.5) * 0.4 // a frente (+z) para o meio
      this.por(casa(k), q.x, q.y, { giro, r })
      out.push({ ...q, giro })
    }
    return out
  }

  /** Gente em volta de `c`: parada ou andando de um lado para o outro. */
  gente(c: { x: number; y: number }, n: number, raio: number, camisas: readonly number[], andando = 0.5) {
    for (let k = 0; k < n; k++) {
      const q = this.perto(c, raio, 0.4, 8)
      if (!q) continue
      const giro = this.rnd() * 6.3
      if (this.rnd() < andando) {
        const L = 3 + this.rnd() * 8
        this.por(PECAS.pessoa(camisas[k % camisas.length]), q.x, q.y, { giro, mov: [MOV.vaivem, (0.9 + this.rnd() * 0.5) / L * 2, this.rnd() * 6.3, 0], eixo: [Math.cos(giro) * L, 0, -Math.sin(giro) * L], r: 0.5 })
      } else this.por(PECAS.pessoa(camisas[k % camisas.length]), q.x, q.y, { giro, r: 0.5, viva: false })
    }
  }

  /** O varal ao lado de (x, y), com a roupa colorida balançando no vento. */
  varal(x: number, y: number, giro: number) {
    this.por(PECAS.varal(), x, y, { giro, r: 3.5 })
    // o fio é o +z local: no Three ele vai para (sen giro, 0, cos giro), na física (sen giro, −cos giro)
    const ax: V3 = [Math.sin(giro), 0, Math.cos(giro)]
    const cores = [0xd11a2a, 0x2f7fd6, 0xf5c518, 0xf4f4f4, 0x18a39a, 0xe86fa0, 0x6b4f9a]
    for (let k = 0; k < 6; k++) {
      const s = -2.4 + k * 0.95
      this.por(PECAS.roupa(cores[Math.floor(this.rnd() * cores.length)], 0.6 + this.rnd() * 0.4, 0.5 + this.rnd() * 0.5), x + Math.sin(giro) * s, y - Math.cos(giro) * s, { giro, dz: 1.95, mov: [MOV.balanco, 1.6 + this.rnd(), this.rnd() * 6.3, 0.35], eixo: ax, ceu: true })
    }
  }

  /** Pipas no céu por cima de `c` (de dia), balançando. */
  pipas(c: { x: number; y: number }, n: number, raio: number) {
    if (this.escuro) return
    const cores = [0xd11a2a, 0xf5c518, 0x2f7fd6, 0x18a39a, 0xf07b2a, 0xe23bd0]
    for (let k = 0; k < n; k++) {
      const a = this.rnd() * 6.3, u = raio * this.rnd(), giro = this.rnd() * 6.3
      this.por(PECAS.pipa(cores[k % cores.length]), c.x + Math.cos(a) * u, c.y + Math.sin(a) * u, { giro, dz: 28 + this.rnd() * 26, escala: 1.6, mov: [MOV.balanco, 1.1 + this.rnd(), this.rnd() * 6.3, 0.35], eixo: [Math.cos(giro), 0, -Math.sin(giro)], ceu: true })
    }
  }

  /**
   * Sítios espalhados no longe (a roça que conta quem mora ali): a casa, o curral de pau com os
   * bichos, às vezes o varal e a fumaça do fogão a lenha.
   */
  sitios(n: number, o: { casa: (k: number) => Parte[]; bicho?: (k: number) => Parte[]; bichos?: number; de: number; ate: number; fumaca?: number }) {
    for (let k = 0; k < n; k++) {
      const c = this.longe(o.de, o.ate, 12, 30)
      if (!c) continue
      const giro = this.rnd() * 6.3
      this.por(o.casa(k), c.x, c.y, { giro, r: 7 })
      // o curral: um quadrado de mourões ao lado da casa
      const cx = c.x + Math.cos(giro) * 14, cy = c.y + Math.sin(giro) * 14
      if (this.cabe(cx, cy, 7, 18)) {
        const pau: Parte[] = []
        for (let a = -6; a <= 6; a += 2) for (const [x, z] of [[a, -6], [a, 6], [-6, a], [6, a]]) pau.push(P(bx(0.12, 1.3, 0.12, x, 0, z), 0x7a5a3a))
        for (const z of [-6, 6]) pau.push(P(bx(12, 0.08, 0.06, 0, 1.05, z), 0x7a5a3a), P(bx(0.06, 0.08, 12, z, 1.05, 0), 0x7a5a3a))
        this.por(pau, cx, cy, { giro, r: 7 })
        if (o.bicho) for (let b = 0; b < (o.bichos ?? 3); b++) this.por(o.bicho(b), cx + (this.rnd() - 0.5) * 9, cy + (this.rnd() - 0.5) * 9, { giro: this.rnd() * 6.3, viva: false })
      }
      if (this.rnd() < 0.5) this.varal(c.x - Math.sin(giro) * 7, c.y + Math.cos(giro) * 7, giro)
      if (this.rnd() < (o.fumaca ?? 0.5)) this.fumaca(c.x, c.y, 4.4, { cor: 0xd8d8d8, tam: 0.8, sobe: 13, puffs: 4, periodo: 8 })
    }
  }

  /** O avião cruzando o céu de noite, de ponta a ponta. */
  aviao() {
    if (!this.escuro) return
    const a = this.rnd() * 6.3, L = Math.max(2400, this.raio * 3), h = 380 + this.rnd() * 120
    const dx = Math.cos(a), dy = Math.sin(a)
    this.por(PECAS.aviao(), this.cx, this.cy, { giro: a, dz: h, mov: [MOV.linha, 1 / 95, this.rnd(), 0], eixo: [dx * L, 0, -dy * L], ceu: true })
  }

  /**
   * A silhueta de casario no horizonte (cor própria, sem névoa: já vem misturada com o horizonte),
   * em arco, a `r` m do centro, de `a0` a `a1` rad; com as janelinhas acesas de noite.
   */
  silhueta(r: number, a0: number, a1: number, cor: number, altura: [number, number], torres = 0.08) {
    const fog = this.amb.neblina, f = Math.min(0.88, Math.max(0, (r - fog[0]) / (fog[1] - fog[0]))) * 0.8
    const c = new Color(cor).lerp(new Color(this.amb.horizonte), f).getHex()
    let a = a0
    while (a < a1) {
      const larg = (6 + this.rnd() * 18) / r, h = this.rnd() < torres ? altura[1] * (1.2 + this.rnd() * 0.8) : altura[0] + this.rnd() * (altura[1] - altura[0])
      const am = a + larg / 2, x = this.cx + Math.cos(am) * r, y = this.cy + Math.sin(am) * r, w = larg * r
      const giro = am // o +x da peça ao longo do arco: a face (+z) para o centro
      const g = new BoxGeometry(w, h, 0.2).translate(0, h / 2 - 3, 0).rotateY(giro - Math.PI / 2)
      this.luz.juntar(g, c, [x, 0, -y])
      if (this.escuro) for (let k = 0; k < Math.floor(h / 6); k++) if (this.rnd() < 0.45) this.luz.juntar(new BoxGeometry(1.2, 1, 0.3).translate((this.rnd() - 0.5) * (w - 2), 2 + k * 6 - 3 + this.rnd(), 0.2).rotateY(giro - Math.PI / 2), this.rnd() < 0.8 ? 0xffd58a : 0xa9dcff, [x, 0, -y])
      a += larg + this.rnd() * 3 / r
    }
  }

  /** Monta as malhas (até três chamadas de desenho) e devolve quantas foram. */
  fechar(): number {
    let n = 0
    if (this.terra.triangulos) { this.s.add(malhaViva(this.terra, materialVivo(this.tempo), this.tempo)); n++ }
    if (this.luz.triangulos) { this.s.add(malhaViva(this.luz, animar(new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }), this.tempo, "rgb"), this.tempo)); n++ }
    if (this.nevoa.triangulos) {
      const m = malhaViva(this.nevoa, animar(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), this.tempo, "alfa"), this.tempo)
      m.renderOrder = 2
      this.s.add(m); n++
    }
    return n
  }
}

/** Uma terra: o que ela põe no fundo (cada cenario-*.ts tem a sua). */
export type VidaDaTerra = (f: FundoVivo) => void
