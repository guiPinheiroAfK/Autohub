// AutoDash V4 — a variação do chão (PLANO.md; pacote C implementa): um ruído de mundo em 1 ou 2
// escalas (graficos.ts `ruidoChao`) multiplica a cor do asfalto, da grama, da faixa e da neve, e a
// repetição do ladrilho de 24 m some da câmera de trás. Por enquanto (pacote A): só o gancho.
//
// Quem remendar o shader: SEMPRE encadeie o `onBeforeCompile` e a chave de cache que o material já
// tem (o molhado do asfalto, molhado3d.ts, entra depois deste), como envelope.ts `pintarLataria`:
//   const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey()
//   mat.customProgramCacheKey = () => chave + "|ruido-<tipo>-<n>"
//   mat.onBeforeCompile = (s, r) => { antes.call(mat, s, r); ...replace(...) }
// e mantenha o `#include <map_fragment>` no texto (acrescente depois dele, não no lugar).
import type { MeshLambertMaterial, MeshPhongMaterial } from "three"
import type { NivelGrafico } from "./graficos"

export type TipoDeChao = "asfalto" | "chao" | "faixa" | "neve"

/** Põe o ruído no material do chão (render3d.ts chama no plano, no terreno, na faixa e no asfalto). */
export function variarChao(_mat: MeshLambertMaterial | MeshPhongMaterial, _tipo: TipoDeChao, _nivel: NivelGrafico): void {
  // TODO(C)
}
