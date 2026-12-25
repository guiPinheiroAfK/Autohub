// AutoDash V4 — a pintura de outro nível (estudo 19, 24/12; dono: "quero mais modificações
// estéticas... nível NFS"). Tudo dentro do material da tinta, sem chamada nem triângulo a mais:
// - envelopamento: um padrão (listras, camuflagem, chamas, fibra, rasgo) pintado numa textura só
//   do carro e projetado pela lataria pela posição (sem depender do uv da malha pronta);
// - duas cores: o teto (acima da linha das janelas) numa cor, o corpo na outra;
// - perolizado (o tom muda com o ângulo) e metálico com flocos (pontinhos que brilham);
// - o adesivo de lado e o número da porta (adesivos.ts), que eram uma malha colada por fora da
//   lataria (uma chamada e até 900 triângulos por carro): agora a mesma textura vai na tinta;
// - as faixas de corrida e a do capô, que eram fitas assentadas na lataria (até 200 triângulos):
//   agora são a cor do detalhe onde a lataria olha para cima, na largura delas; o capô de carbono
//   também (a trama 2 × 2 calculada no shader, com o verniz da tinta).
// Só desenho (decisão C2). A textura do canal vermelho é a cor A, a do verde é a cor B: trocar a
// cor (V na pista) muda só os uniformes, sem pintar a textura de novo.
import { CanvasTexture, ClampToEdgeWrapping, Color, type MeshPhongMaterial, RepeatWrapping, type Texture, Vector2, Vector4 } from "three"
import { ACABAMENTOS, ENVELOPES, type Envelope, PINTURAS, type VisualCarro, coresDe, estetica19 } from "./visual"

/** Os números que a tinta usa (uniformes do shader). */
export interface Pinta {
  uEnv: { value: Texture | null }
  /** 0 sem envelope, 1 repetido pela lataria, 2 de ponta a ponta do carro. */
  uEnvModo: { value: number }
  uEnvPasso: { value: number }
  /** A caixa do carro para o envelope de ponta a ponta: x de trás, x da frente, meia largura, altura (m). */
  uCaixa: { value: Vector4 }
  uCorA: { value: Color }
  uCorB: { value: Color }
  /** Acima desta altura (m), a cor do teto; 1e3 é sem. */
  uTetoY: { value: number }
  uCorTeto: { value: Color }
  uAd: { value: Texture | null }
  uAdLiga: { value: number }
  /** Comprimento do perfil, o x do meio dele, a altura da placa e a faixa de alturas onde o adesivo pega. */
  uAdL: { value: number }
  uAdX: { value: number }
  uAdYMax: { value: number }
  uAdFaixa: { value: Vector2 }
  uPerola: { value: Color }
  uPerolaForca: { value: number }
  uFlocos: { value: number }
  /** As fitas de cima: |z| de dentro e de fora, x de trás e da frente (m); a cor e se estão ligadas. */
  uFitas: { value: Vector4 }
  uCorFita: { value: Color }
  uFitaLiga: { value: number }
  /** O capô de carbono: meia largura, x de trás e da frente (m) e se está ligado. */
  uCarbono: { value: Vector4 }
}

export function novaPinta(): Pinta {
  return {
    uEnv: { value: null }, uEnvModo: { value: 0 }, uEnvPasso: { value: 1 }, uCaixa: { value: new Vector4(-2, 2, 0.9, 1.3) },
    uCorA: { value: new Color() }, uCorB: { value: new Color() }, uTetoY: { value: 1e3 }, uCorTeto: { value: new Color() },
    uAd: { value: null }, uAdLiga: { value: 0 }, uAdL: { value: 4 }, uAdX: { value: 0 }, uAdYMax: { value: 1 }, uAdFaixa: { value: new Vector2(-1e3, 1e3) },
    uPerola: { value: new Color() }, uPerolaForca: { value: 0 }, uFlocos: { value: 0 },
    uFitas: { value: new Vector4(0, 0, 0, 0) }, uCorFita: { value: new Color() }, uFitaLiga: { value: 0 },
    uCarbono: { value: new Vector4(0, 0, 0, 0) },
  }
}

/** O quanto o perolizado puxa para o outro tom na quina (0 a 1) e quanto brilham os flocos. */
export const PINTA = { perola: 0.55, desvioPerola: 0.14, flocos: 0.9 }

/** As cores da pintura de outro nível que a receita pede (null: aquilo está desligado). */
export function coresDaPinta(v: VisualCarro) {
  const e = estetica19(v), c = coresDe(v), env = ENVELOPES[e.envelope] ?? ENVELOPES[0]
  const escolhida = e.corEnvelope >= 0 ? PINTURAS[e.corEnvelope].corpo : null
  const ac = c.acabamento.id
  return {
    teto: e.pinturaTeto >= 0 ? PINTURAS[e.pinturaTeto].corpo : null,
    envelope: env.id === "nenhum" ? null : { id: env.id, a: escolhida ?? (env.corA >= 0 ? env.corA : c.detalhe), b: env.corB },
    // o perolizado vai para um tom vizinho, mais claro (o branco perolado puxa para o creme)
    perola: ac === "perolizado" ? new Color(c.corpo).offsetHSL(PINTA.desvioPerola, 0, 0.12).getHex() : null,
    flocos: ac === "flocos" ? PINTA.flocos : 0,
  }
}

/** Se a receita precisa do shader da tinta (sem nada disto, a tinta é a de sempre, sem custo). */
export const precisaDaPinta = (v: VisualCarro, temAdesivo: boolean) => {
  const p = coresDaPinta(v)
  return temAdesivo || p.teto !== null || p.envelope !== null || p.perola !== null || p.flocos > 0
}

/** Põe as cores da receita nos uniformes (montar e o V da pista). `yTeto`: onde o teto começa nesta lataria (m). */
export function tingirPinta(u: Pinta, v: VisualCarro, yTeto: number) {
  const p = coresDaPinta(v)
  u.uCorTeto.value.setHex(p.teto ?? 0)
  u.uTetoY.value = p.teto === null ? 1e3 : yTeto
  if (p.envelope) { u.uCorA.value.setHex(p.envelope.a); u.uCorB.value.setHex(p.envelope.b) }
  u.uPerola.value.setHex(p.perola ?? 0); u.uPerolaForca.value = p.perola === null ? 0 : PINTA.perola
  u.uFlocos.value = p.flocos
  u.uCorFita.value.setHex(coresDe(v).detalhe)
}

const DECL_V = "varying vec3 vPosC;\nvarying vec3 vNorC;\nvoid main() {"
const DECL_F = `uniform sampler2D uEnv; uniform float uEnvModo; uniform float uEnvPasso; uniform vec4 uCaixa; uniform vec3 uCorA; uniform vec3 uCorB;
uniform float uTetoY; uniform vec3 uCorTeto;
uniform sampler2D uAd; uniform float uAdLiga; uniform float uAdL; uniform float uAdX; uniform float uAdYMax; uniform vec2 uAdFaixa;
uniform vec3 uPerola; uniform float uPerolaForca; uniform float uFlocos;
uniform vec4 uFitas; uniform vec3 uCorFita; uniform float uFitaLiga; uniform vec4 uCarbono;
varying vec3 vPosC; varying vec3 vNorC;
void main() {`
// a cor da lataria: teto, envelope, fitas de cima e adesivo, nessa ordem (o adesivo fica por cima)
const COR_F = `#include <color_fragment>
	{
		vec3 nC = normalize(vNorC);
		if (vPosC.y > uTetoY) diffuseColor.rgb = uCorTeto;
		if (uEnvModo > 0.5) {
			vec3 w = pow(abs(nC), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5);
			vec4 t;
			if (uEnvModo < 1.5) {
				t = texture2D(uEnv, vPosC.xy / uEnvPasso) * w.z + texture2D(uEnv, vPosC.xz / uEnvPasso) * w.y + texture2D(uEnv, vPosC.zy / uEnvPasso) * w.x;
			} else {
				float u = clamp((vPosC.x - uCaixa.x) / (uCaixa.y - uCaixa.x), 0.0, 1.0);
				vec4 lado = texture2D(uEnv, vec2(u, 0.5 + 0.5 * clamp(vPosC.y / uCaixa.w, 0.01, 0.99)));
				vec4 topo = texture2D(uEnv, vec2(u, 0.5 * clamp((vPosC.z + uCaixa.z) / (2.0 * uCaixa.z), 0.01, 0.99)));
				t = lado * (w.z + w.x) + topo * w.y;
			}
			diffuseColor.rgb = mix(diffuseColor.rgb, uCorA, clamp(t.r, 0.0, 1.0));
			diffuseColor.rgb = mix(diffuseColor.rgb, uCorB, clamp(t.g, 0.0, 1.0));
		}
		if (uFitaLiga > 0.5 && nC.y > 0.25 && abs(vPosC.z) > uFitas.x && abs(vPosC.z) < uFitas.y && vPosC.x > uFitas.z && vPosC.x < uFitas.w) diffuseColor.rgb = uCorFita;
		if (uCarbono.w > 0.5 && nC.y > 0.25 && abs(vPosC.z) < uCarbono.x && vPosC.x > uCarbono.y && vPosC.x < uCarbono.z) {
			// a trama: fios de 12 mm, dois por cima e dois por baixo, cada um mais claro no meio
			vec2 q = vPosC.xz / 0.012; vec2 f = fract(q);
			float fio = mod(floor(q.x) + floor(q.y), 4.0) < 2.0 ? f.x : f.y;
			diffuseColor.rgb = mix(vec3(0.045, 0.048, 0.054), vec3(0.15, 0.16, 0.18), sin(fio * 3.14159));
		}
		if (uAdLiga > 0.5 && abs(nC.z) > 0.7 && vPosC.y > uAdFaixa.x && vPosC.y < uAdFaixa.y) {
			float s = nC.z > 0.0 ? 1.0 : -1.0;
			vec4 d = texture2D(uAd, vec2(0.5 + s * (vPosC.x - uAdX) / uAdL, (s > 0.0 ? 0.5 : 0.0) + clamp(vPosC.y / uAdYMax, 0.0, 0.996) * 0.5));
			diffuseColor.rgb = mix(diffuseColor.rgb, d.rgb, d.a);
		}
	}`
// o perolizado: na quina (vista de lado), o tom vizinho
const PEROLA_F = `#include <normal_fragment_maps>
	if (uPerolaForca > 0.0) { float fr = 1.0 - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb = mix(diffuseColor.rgb, uPerola, uPerolaForca * fr * fr); }`
// os flocos: cada célula de ~4 mm tem um floco virado para um lado; brilha quando ele aponta para a câmera
const FLOCOS_F = `#include <lights_fragment_end>
	if (uFlocos > 0.0) {
		float h = fract(sin(dot(floor(vPosC * 260.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
		float a = abs(dot(normal, normalize(vViewPosition)));
		float brilho = step(0.86, h) * smoothstep(0.55 + 0.4 * fract(h * 13.0), 1.0, a);
		reflectedLight.directSpecular += uFlocos * brilho * (0.18 + 1.5 * reflectedLight.directSpecular);
	}`

/**
 * O shader da tinta de outro nível no material (encadeado com o que ele já mudava, como o avesso
 * escuro da malha). Os uniformes ficam em `m.userData.pinta` e as texturas são soltas com ele.
 */
export function pintarLataria(m: MeshPhongMaterial, u: Pinta): MeshPhongMaterial {
  m.userData.pinta = u
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey()
  m.customProgramCacheKey = () => chave + "|pinta19"
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r)
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace("void main() {", DECL_V).replace("#include <begin_vertex>", "#include <begin_vertex>\n\tvPosC = transformed; vNorC = objectNormal;")
    s.fragmentShader = s.fragmentShader.replace("void main() {", DECL_F).replace("#include <color_fragment>", COR_F)
      .replace("#include <normal_fragment_maps>", PEROLA_F).replace("#include <lights_fragment_end>", FLOCOS_F)
  }
  // as texturas são do carro: vão embora com o material (soltar.ts só conhece o `map`)
  m.addEventListener("dispose", () => { u.uEnv.value?.dispose(); u.uAd.value?.dispose() })
  return m
}

/** Sorteio repetível (a mesma receita, o mesmo desenho). */
function sorteio(semente: number) {
  let s = (Math.floor(semente * 7919) % 2147483647) || 1
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
}

/**
 * A textura do envelope: preto onde fica a pintura, vermelho onde vai a cor A, verde onde vai a
 * B (sem transparência: o navegador não mexe nas cores). Nos de ponta a ponta, a metade de cima é
 * o carro de lado (x para a direita, a frente no fim; altura para cima) e a de baixo, visto de
 * cima (largura para baixo). null sem canvas (testes no Node).
 */
export function texturaDoEnvelope(id: Envelope, px: number, semente = 1): CanvasTexture | null {
  if (id === "nenhum" || typeof document === "undefined") return null
  const cv = document.createElement("canvas"); cv.width = cv.height = px
  const x = cv.getContext("2d")
  if (!x) return null
  const env = ENVELOPES.find((e) => e.id === id)!, r = sorteio(semente + px), W = px, H = px, meia = H / 2
  const A = "rgb(255,0,0)", B = "rgb(0,255,0)"
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H)
  if (id === "listras") {
    // de lado: a faixa larga baixa e um filete em cima; de cima: as duas faixas de ponta a ponta com filete
    x.fillStyle = A; x.fillRect(0, meia * 0.62, W, meia * 0.07)
    x.fillStyle = B; x.fillRect(0, meia * 0.56, W, meia * 0.018)
    for (const s of [-1, 1]) {
      const c = meia + meia / 2 + s * meia * 0.12
      x.fillStyle = A; x.fillRect(0, c - meia * 0.07, W, meia * 0.14)
      x.fillStyle = B; x.fillRect(0, c + s * meia * 0.09 - meia * 0.012, W, meia * 0.024)
    }
  } else if (id === "chamas") {
    // de lado: línguas de fogo saindo do bico (à direita) para trás; de cima, no capô
    const lingua = (y0: number, alto: number, ate: number, cor: string, encolhe: number) => {
      x.fillStyle = cor; x.beginPath(); x.moveTo(W, y0 - alto / 2)
      const n = 5
      for (let k = 0; k < n; k++) {
        const a = y0 - alto / 2 + (alto * (k + 0.5)) / n, fim = W * (ate + 0.12 * Math.sin(k * 2.3 + semente)) + encolhe
        x.quadraticCurveTo(fim + W * 0.12, a - alto / n, fim, a)
        x.quadraticCurveTo(fim + W * 0.1, a + alto / (2 * n), W * 0.92, y0 - alto / 2 + (alto * (k + 1)) / n)
      }
      x.lineTo(W, y0 + alto / 2); x.closePath(); x.fill()
    }
    lingua(meia * 0.5, meia * 0.42, 0.34, A, 0); lingua(meia * 0.5, meia * 0.26, 0.5, B, W * 0.06)
    lingua(meia * 1.5, meia * 0.6, 0.58, A, 0); lingua(meia * 1.5, meia * 0.34, 0.7, B, W * 0.04)
  } else if (id === "rasgo") {
    // três rasgos de garra na diagonal, a borda escura (B) em volta da cor de baixo (A)
    const rasgo = (cx: number, cy: number, comp: number, larg: number, borda: number, cor: string) => {
      x.fillStyle = cor; x.beginPath()
      const n = 9, pts: [number, number][] = []
      for (let k = 0; k <= n; k++) { const t = k / n; pts.push([cx - comp / 2 + comp * t, cy - comp * 0.25 + comp * 0.5 * t - (larg + borda) * Math.sin(Math.PI * t) * (0.7 + 0.6 * r())]) }
      for (let k = n; k >= 0; k--) { const t = k / n; pts.push([cx - comp / 2 + comp * t, cy - comp * 0.25 + comp * 0.5 * t + (larg + borda) * Math.sin(Math.PI * t) * (0.7 + 0.6 * r())]) }
      pts.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill()
    }
    for (const [cy, comp] of [[meia * 0.35, W * 0.3], [meia * 0.5, W * 0.36], [meia * 0.65, W * 0.3], [meia * 1.5, W * 0.4]] as const) {
      const cx = W * (0.45 + 0.1 * r())
      rasgo(cx, cy, comp, meia * 0.03, meia * 0.025, B); rasgo(cx, cy, comp * 0.94, meia * 0.03, 0, A)
    }
  } else if (id === "camuflagem") {
    // manchas que se emendam nas bordas (o desenho se repete pela lataria)
    for (let k = 0; k < 46; k++) {
      const cx = r() * W, cy = r() * H, rx = W * (0.05 + 0.08 * r()), ry = rx * (0.5 + 0.5 * r()), a = r() * Math.PI, cor = k % 3 === 0 ? B : A
      for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { x.fillStyle = cor; x.beginPath(); x.ellipse(cx + dx, cy + dy, rx, ry, a, 0, Math.PI * 2); x.fill() }
    }
  } else if (id === "fibra") {
    // a trama 2 × 2 do carbono: tudo coberto, as tiras claras (A) e escuras (B) alternando
    const n = 8, c = W / n
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const deitada = ((i + j) >> 1) % 2 === 0
      const g = deitada ? x.createLinearGradient(i * c, 0, (i + 1) * c, 0) : x.createLinearGradient(0, j * c, 0, (j + 1) * c)
      g.addColorStop(0, "rgb(90,165,0)"); g.addColorStop(0.5, "rgb(255,0,0)"); g.addColorStop(1, "rgb(90,165,0)")
      x.fillStyle = g; x.fillRect(i * c, j * c, c, c)
    }
  }
  const t = new CanvasTexture(cv)
  t.wrapS = t.wrapT = env.mapa ? ClampToEdgeWrapping : RepeatWrapping
  t.anisotropy = 4
  return t
}

/** O modo do envelope nos uniformes: 0 sem, 1 repetido (`passo` m), 2 de ponta a ponta. */
export const modoDoEnvelope = (id: Envelope) => { const e = ENVELOPES.find((x) => x.id === id)!; return id === "nenhum" ? 0 : e.mapa ? 2 : 1 }

/** Reflexo de cada acabamento (o REFLEXO de reflexo.ts nos três de antes, `refl` nos novos). */
export const reflexoDoAcabamento = (id: string, base: Readonly<Record<string, number>>) => base[id] ?? ACABAMENTOS.find((a) => a.id === id)?.refl ?? 0.3
