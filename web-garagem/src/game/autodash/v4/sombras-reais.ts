// AutoDash V4 — a sombra de verdade do sol, só no Alto (PLANO.md, decisão 5; pacote E implementa):
// shadow map de 2048 que segue o jogador (±18 m, encaixado no texel), o jogador e até 3 rivais a
// menos de 30 m projetam, o asfalto, o chão e o terreno recebem. A sombra pintada continua para
// todos (o miolo de contato). Por enquanto (pacote A): os ganchos, que não fazem nada.
import type { DirectionalLight, Mesh, Object3D, Scene, Vector3, WebGLRenderer } from "three"
import type { Ambiente } from "./ambiente"
import type { NivelGrafico } from "./graficos"

export interface SombrasReais {
  /** Troca de nível ao vivo (liga ou desliga o shadow map). */
  ligar(n: NivelGrafico): void
  /** Um carro da cena (o do jogador com `jogador`): quem projeta sombra. */
  marcarCarro(g: Object3D, jogador: boolean): void
  /** Uma malha de chão que recebe sombra. */
  marcarChao(m: Mesh): void
  /** Um quadro: a luz segue `alvo` (a posição do jogador no Three); os rivais perto projetam. */
  quadro(alvo: Vector3, rivais: readonly Object3D[]): void
  destruir(): void
}

/** Monta as sombras do nível (render3d.ts, logo depois do sol). */
export function montarSombras(_renderer: WebGLRenderer, _sol: DirectionalLight, _scene: Scene, _nivel: NivelGrafico, _amb: Ambiente): SombrasReais {
  // TODO(E)
  return { ligar() {}, marcarCarro() {}, marcarChao() {}, quadro() {}, destruir() {} }
}
