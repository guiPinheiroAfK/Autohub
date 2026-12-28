// AutoDash V4 — o reflexo capturado da própria cena (PLANO.md, decisão 4; pacote B implementa).
// No Médio e no Alto, uma CubeCamera tira o cubo da pista uma vez ao montar (sem os carros), e a
// lataria, o vidro, as poças e o asfalto molhado refletem o céu, os morros e o skyline de verdade.
// No Baixo fica o cubo pintado de 64 px (reflexo.ts). Por enquanto (pacote A): só os ganchos.
import type { CubeTexture, Scene, Vector3, WebGLRenderer } from "three"
import type { Ambiente } from "./ambiente"

/**
 * Tira o cubo da cena em `origem` (Three) com `px` de lado. render3d.ts chama uma vez, com a
 * cena montada e antes dos carros, só no Médio/Alto e com renderer de verdade. O chão grande e o
 * terreno têm nome ("chao", "terreno") para o pacote B esconder na captura.
 */
export function capturarReflexo(_renderer: WebGLRenderer, _scene: Scene, _origem: Vector3, _amb: Ambiente, _px: number): void {
  // TODO(B): WebGLCubeRenderTarget + CubeCamera, `usarReflexo` (reflexo.ts)
}

/** O cubo capturado (flip 1: de render target) ou null (vale o pintado). */
export function reflexoDaCena(): { tex: CubeTexture; flip: 1 | -1 } | null {
  return null
}

/** Solta o cubo capturado (render3d.ts `destruir`): o lobby volta ao pintado. */
export function soltarReflexo(): void {
  // TODO(B): rt.dispose()
}
