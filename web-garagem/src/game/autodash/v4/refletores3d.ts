// AutoDash V4 — o facho dos refletores (dono, 28/12, do vídeo dos 12 termos: "luz volumétrica,
// o cone do poste no ar"). De noite os postes já tinham a lâmpada brilhando e a mancha clara no
// chão, mas o ar entre as duas era vazio: a luz parecia pintada no asfalto. Agora cada poste tem o
// cone de luz da lâmpada até a mancha, um tubo aberto que soma luz (aditivo), forte junto da
// lâmpada e no meio do cone, sumindo na borda dele (visto de lado, o cone não tem contorno duro).
// Na chuva e na névoa o cone fica bem mais forte: é a água no ar que acende a luz (render3d.ts
// põe a força a cada quadro em `FACHO.forca`).
//
// Custo: todos os cones de uma pista numa malha só (uma chamada), 32 triângulos cada; no Baixo a
// malha some (render3d.ts).
import { AdditiveBlending, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

/** Um cone: a lâmpada (`topo`) até o centro da mancha no chão (`chao`, raio em m), na cor da luz. */
export interface Facho { topo: { x: number; y: number; z: number }; chao: { x: number; y: number; z: number }; raio: number; cor: number }

export const FACHO = {
  /** A força agora (0..1+), que render3d põe a cada quadro: seco de noite, chuva e névoa. */
  forca: { value: 0 },
  seco: 0.22, chuva: 0.85, nevoa: 0.6,
  /** O cone embaixo cobre esta fração da mancha (a mancha tem a borda que some) e a boca da lâmpada. */
  boca: 0.25, base: 0.7,
  /** Quanto o meio do cone (de frente) brilha mais que a borda; e quanto junto da lâmpada. */
  meio: 1.6, perto: 0.35,
  /** m da câmera: perto some (a câmera dentro do cone não pinta a tela toda) e longe some na névoa. */
  some: [3, 9] as const, longe: [140, 380] as const,
  /** O ganho geral da luz somada. */
  ganho: 0.16,
  lados: 16,
}

const VERT = /* glsl */ `
attribute vec3 aCor;
attribute float aT;
varying vec3 vCor;
varying float vT;
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 m = modelMatrix * vec4(position, 1.0);
  vCor = aCor; vT = aT;
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - m.xyz;
  gl_Position = projectionMatrix * viewMatrix * m;
}
`
const FRAG = /* glsl */ `
uniform float uForca;
varying vec3 vCor;
varying float vT;
varying vec3 vN;
varying vec3 vV;
void main() {
  float d = length(vV);
  float frente = abs(dot(vN, vV / d)); // 1 no meio do cone visto de frente, 0 na borda
  float k = pow(frente, ${FACHO.meio.toFixed(2)});
  k *= mix(1.0, ${FACHO.perto.toFixed(2)}, vT); // mais forte junto da lâmpada
  k *= smoothstep(0.0, 0.08, vT) * (1.0 - smoothstep(0.85, 1.0, vT)); // as duas pontas somem
  k *= smoothstep(${FACHO.some[0].toFixed(1)}, ${FACHO.some[1].toFixed(1)}, d) * (1.0 - smoothstep(${FACHO.longe[0].toFixed(1)}, ${FACHO.longe[1].toFixed(1)}, d));
  gl_FragColor = vec4(vCor * k * uForca * ${FACHO.ganho.toFixed(3)}, 1.0);
}
`

/** Os cones de uma lista de postes, numa malha só (null sem postes). `userData.facho` marca a malha. */
export function fachos(lista: readonly Facho[]): Mesh | null {
  if (!lista.length) return null
  const F = FACHO, cor = new Color(), cima = new Vector3(0, 1, 0), eixo = new Vector3(), q = new Quaternion(), m = new Matrix4(), meio = new Vector3()
  const partes: BufferGeometry[] = []
  for (const f of lista) {
    eixo.set(f.topo.x - f.chao.x, f.topo.y - f.chao.y, f.topo.z - f.chao.z)
    const alto = eixo.length()
    if (alto < 1) continue
    const g = new CylinderGeometry(Math.max(0.15, f.raio * F.boca * 0.3), f.raio * F.base, alto, F.lados, 1, true)
    // aT: 0 na lâmpada, 1 no chão (o cilindro do Three vai de +alto/2 a -alto/2 em y)
    const pos = g.getAttribute("position"), t = new Float32Array(pos.count), cores = new Float32Array(pos.count * 3)
    cor.setHex(f.cor)
    for (let i = 0; i < pos.count; i++) { t[i] = 0.5 - pos.getY(i) / alto; cores.set([cor.r, cor.g, cor.b], i * 3) }
    g.setAttribute("aT", new BufferAttribute(t, 1)); g.setAttribute("aCor", new BufferAttribute(cores, 3))
    g.deleteAttribute("uv")
    q.setFromUnitVectors(cima, eixo.normalize())
    meio.set((f.topo.x + f.chao.x) / 2, (f.topo.y + f.chao.y) / 2, (f.topo.z + f.chao.z) / 2)
    partes.push(g.applyMatrix4(m.compose(meio, q, new Vector3(1, 1, 1))))
  }
  if (!partes.length) return null
  const geo = mergeGeometries(partes)!
  for (const p of partes) p.dispose()
  const mat = new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: { uForca: F.forca },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
  })
  const malha = new Mesh(geo, mat)
  malha.userData.facho = true
  malha.name = "fachos"
  return malha
}
