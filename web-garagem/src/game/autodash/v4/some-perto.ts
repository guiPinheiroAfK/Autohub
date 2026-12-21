// AutoDash V4 — quem cola atrás não tapa a vista: a viatura, o rival ou o caminhão que fica
// entre a câmera e o carro do jogador se desfaz em pontinhos (só no miolo da tela; ao lado
// ninguém some). No retrovisor eles aparecem inteiros.
import { type Material, Mesh, type Object3D, type PerspectiveCamera, Points, Vector4 } from "three"

/** m: a traseira do jogador, o degradê até sumir e a meia largura do miolo. */
const PERTO = { traseira: 2.5, some: 1.5, meia: 2.1 }

/** Compartilhado por todos os materiais: some até x, inteiro de y em diante; z = px → m de lado por m de fundo, w = meia tela (px). */
const limite = { value: new Vector4(-1, 0, 0, 0) }

function noMaterial(m: Material) {
  if (m.userData.somePerto) return
  m.userData.somePerto = true
  // o que o material já mudava (o avesso escuro da lataria, o disco em brasa) continua valendo
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey()
  m.customProgramCacheKey = () => chave + "|some-perto"
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r)
    s.uniforms.somePerto = limite
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform vec4 somePerto;\nvoid main() {")
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
  if (somePerto.y > 0.0) {
    float fundo = 1.0 / gl_FragCoord.w;
    if (fundo < somePerto.y) {
      float inteiro = max(smoothstep(somePerto.x, somePerto.y, fundo), smoothstep(${PERTO.meia.toFixed(1)}, ${(PERTO.meia + 0.8).toFixed(1)}, abs(gl_FragCoord.x - somePerto.w) * somePerto.z * fundo));
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= inteiro) discard;
    }
  }`)
  }
}

/** Os materiais de `raiz` passam a se desfazer entre a câmera e o carro. */
export function sumirPerto(raiz: Object3D) {
  raiz.traverse((o) => {
    if (o instanceof Mesh || o instanceof Points) for (const m of ([] as Material[]).concat(o.material)) noMaterial(m)
  })
}

/** Antes da vista de trás do carro: `dist` m da câmera ao jogador, `largura` px do quadro. Com null ninguém some (retrovisor, capô, replay). */
export function ligarSomePerto(dist: number | null, camera?: PerspectiveCamera, largura = 1) {
  if (dist === null || !camera) { limite.value.set(-1, 0, 0, 0); return }
  const fim = dist - PERTO.traseira, meia = largura / 2
  limite.value.set(fim - PERTO.some, fim, Math.tan(camera.fov * Math.PI / 360) * camera.aspect / meia, meia)
}
