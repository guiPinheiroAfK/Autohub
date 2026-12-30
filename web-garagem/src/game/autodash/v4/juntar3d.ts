// AutoDash V4 — o cenário parado juntado (30/12, dono: "vamos fazer aquela otimização tipo Sodium",
// "só vamos tentar não deixar feio"). O raio-x da cena mostrou ~70 peças de cenário, quase sempre
// uma malha por material, e materiais lisos que só diferem na cor: cada uma é uma chamada na tela, no
// espelho da chuva, no retrovisor e na sombra. Aqui a cor do material desce para os vértices e as
// peças com o mesmo material (fora a cor) viram uma malha só: a mesma cor, a mesma luz, a mesma
// sombra; só o número de chamadas muda.
//
// Só entra o que é parado de verdade: malha comum (não instanciada), visível com todos os pais,
// material Lambert, Basic ou Phong sem textura, sem transparência e sem shader próprio, sem
// `onBeforeRender`, fora dos carros, e que ninguém guarda (`guardados`: o que a cena tem nos campos,
// que o código pode mexer, esconder ou animar depois). Roda na montagem, antes do primeiro desenho.
import { type BufferGeometry, Float32BufferAttribute, Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, Object3D, type Scene } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

export const JUNTAR = {
  /** Desligado: cada peça com o seu material, como antes (para comparar). */
  ligado: !(typeof localStorage !== "undefined" && localStorage.getItem("autodash_v4_sem_juntar") === "1"),
  /** Vértices no máximo por malha juntada (passou, abre outra). */
  maxVertices: 600_000,
}

type Liso = MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial
const MAPAS = ["map", "alphaMap", "aoMap", "lightMap", "emissiveMap", "envMap", "specularMap", "normalMap", "bumpMap", "displacementMap"] as const

function liso(m: Material | Material[]): m is Liso {
  if (Array.isArray(m)) return false
  const l = m as Liso & Record<string, unknown>
  if (!(l instanceof MeshLambertMaterial || l instanceof MeshBasicMaterial || l instanceof MeshPhongMaterial)) return false
  if (l.transparent || l.opacity < 1 || l.alphaTest > 0 || l.wireframe) return false
  if (MAPAS.some((k) => l[k])) return false
  return l.onBeforeCompile === Material.prototype.onBeforeCompile && l.customProgramCacheKey === Material.prototype.customProgramCacheKey
}

/** O que separa um material do outro, fora a cor (que vai para os vértices). */
function chave(o: Mesh, m: Liso): string {
  const x = m as Liso & { emissive?: { getHex(): number }; emissiveIntensity?: number; specular?: { getHex(): number }; shininess?: number; flatShading?: boolean }
  return [
    m.type, m.side, m.fog, x.flatShading, m.polygonOffset ? `${m.polygonOffsetFactor},${m.polygonOffsetUnits}` : "", m.depthTest, m.depthWrite, m.colorWrite, m.toneMapped, m.dithering, m.blending,
    x.emissive?.getHex(), x.emissiveIntensity, x.specular?.getHex(), x.shininess, JSON.stringify(m.defines ?? {}),
    o.castShadow, o.receiveShadow, o.renderOrder, o.frustumCulled, o.layers.mask,
  ].join("|")
}

/** Tudo o que se alcança dos campos da cena (até `fundo` níveis): o que o código guarda. */
export function guardados(dono: object, fundo = 3): Set<Object3D> {
  const achados = new Set<Object3D>(), vistos = new Set<unknown>()
  const ir = (v: unknown, n: number) => {
    if (!v || typeof v !== "object" || vistos.has(v)) return
    vistos.add(v)
    if (v instanceof Object3D) { achados.add(v); if (n > 0) ir(v.userData, n - 1); return }
    if (n <= 0 || ArrayBuffer.isView(v)) return
    if (v instanceof Map) { for (const [k, x] of v) { ir(k, n - 1); ir(x, n - 1) } return }
    if (v instanceof Set || Array.isArray(v)) { for (const x of v) ir(x, n - 1); return }
    for (const k of Object.keys(v)) ir((v as Record<string, unknown>)[k], n - 1)
  }
  for (const k of Object.keys(dono)) ir((dono as Record<string, unknown>)[k], fundo)
  return achados
}

/** A geometria da peça no mundo, sem índice, com a cor do material em cada vértice. */
function noMundo(o: Mesh, m: Liso, comNormal: boolean): BufferGeometry {
  let g = o.geometry.clone()
  if (g.index) g = g.toNonIndexed()
  g.applyMatrix4(o.matrixWorld)
  const pos = g.attributes.position, n = pos.count
  // espelhada (escala negativa): a ordem dos vértices inverte, e a face sumiria
  if (o.matrixWorld.determinant() < 0) {
    for (const nome of Object.keys(g.attributes)) {
      const a = g.attributes[nome], t = a.itemSize, arr = a.array as Float32Array
      for (let i = 0; i + 2 < n; i += 3) for (let c = 0; c < t; c++) { const p = arr[(i + 1) * t + c]; arr[(i + 1) * t + c] = arr[(i + 2) * t + c]; arr[(i + 2) * t + c] = p }
    }
  }
  const cor = new Float32Array(n * 3), base = m.color, vc = m.vertexColors ? g.attributes.color : null
  for (let i = 0; i < n; i++) {
    cor[i * 3] = base.r * (vc ? vc.getX(i) : 1); cor[i * 3 + 1] = base.g * (vc ? vc.getY(i) : 1); cor[i * 3 + 2] = base.b * (vc ? vc.getZ(i) : 1)
  }
  for (const nome of Object.keys(g.attributes)) if (nome !== "position" && !(comNormal && nome === "normal")) g.deleteAttribute(nome)
  if (comNormal && !g.attributes.normal) g.computeVertexNormals()
  g.setAttribute("color", new Float32BufferAttribute(cor, 3))
  g.morphAttributes = {}
  g.clearGroups()
  return g
}

/**
 * Junta o cenário parado de `cena` (fora `fora` e o que estiver embaixo deles). Devolve quantas
 * peças viraram quantas malhas.
 */
export function juntarParado(cena: Scene, fora: Set<Object3D>): { antes: number; depois: number } {
  cena.updateMatrixWorld(true)
  const grupos = new Map<string, Mesh[]>()
  const ver = (o: Object3D, livre: boolean) => {
    if (!o.visible) return
    const pode = livre && !fora.has(o) && o.userData.raioRoda === undefined && o.onBeforeRender === Object3D.prototype.onBeforeRender && o.onAfterRender === Object3D.prototype.onAfterRender
    const m = o as Mesh
    if (pode && m.isMesh && !(o as { isInstancedMesh?: boolean }).isInstancedMesh && !(o as { isSkinnedMesh?: boolean }).isSkinnedMesh && o.children.length === 0
      && !Object.keys(m.geometry.morphAttributes).length && m.geometry.attributes.position && liso(m.material)) {
      const k = chave(m, m.material as Liso)
      let g = grupos.get(k); if (!g) grupos.set(k, g = [])
      g.push(m)
    }
    for (const f of o.children) ver(f, pode)
  }
  for (const f of cena.children) ver(f, true)
  let antes = 0, depois = 0
  for (const pecas of grupos.values()) {
    if (pecas.length < 2) continue
    const m0 = pecas[0].material as Liso, comNormal = !(m0 instanceof MeshBasicMaterial)
    let lote: BufferGeometry[] = [], vertices = 0
    const fechar = () => {
      if (!lote.length) return
      const g = mergeGeometries(lote, false)
      for (const x of lote) x.dispose()
      lote = []; vertices = 0
      if (!g) return
      const mat = m0.clone(); mat.vertexColors = true; mat.color.set(0xffffff); mat.name = `${m0.name || m0.type}.juntado`
      const malha = new Mesh(g, mat)
      malha.name = "cenario-juntado"
      malha.castShadow = pecas[0].castShadow; malha.receiveShadow = pecas[0].receiveShadow
      malha.renderOrder = pecas[0].renderOrder; malha.frustumCulled = pecas[0].frustumCulled; malha.layers.mask = pecas[0].layers.mask
      malha.matrixAutoUpdate = false
      cena.add(malha)
      depois++
    }
    for (const p of pecas) {
      const g = noMundo(p, p.material as Liso, comNormal)
      if (vertices + g.attributes.position.count > JUNTAR.maxVertices) fechar()
      lote.push(g); vertices += g.attributes.position.count
      p.removeFromParent()
      antes++
    }
    fechar()
  }
  return { antes, depois }
}
