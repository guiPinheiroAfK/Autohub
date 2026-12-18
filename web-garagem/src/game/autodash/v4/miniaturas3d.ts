// AutoDash V4 — a foto de cada carro para a fila do lobby: o mesmo modelo do jogo, de
// três-quartos, com a pintura que o jogador deu. Um renderer só por leva, solto no fim.
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from "three"
import type { CarroDef } from "./carro"
import { montarCarro, posarRodas } from "./modelo"
import { soltar } from "./soltar"
import type { VisualCarro } from "./visual"

export interface Pedido { id: string; chave: string; def: CarroDef; visual: VisualCarro }
const L = 208, A = 104

/** Fotografa um por vez, com respiro entre eles (montar um carro custa uns ms). Devolve como parar. */
export function fotografar(pedidos: Pedido[], aoFicar: (p: Pedido, url: string) => void): () => void {
  const canvas = document.createElement("canvas")
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(L, A, false)
  const cena = new Scene(), camera = new PerspectiveCamera(22, L / A, 0.1, 60)
  cena.add(new HemisphereLight(0xe8eeff, 0x3a3a36, 1.4))
  const sol = new DirectionalLight(0xffffff, 2); sol.position.set(4, 6, 5); cena.add(sol)
  const fila = [...pedidos]
  let id: ReturnType<typeof setTimeout> | 0 = 0
  // uma vez só: a fila acaba sozinha e depois a página ainda chama a limpeza (perder o contexto
  // duas vezes dava "loseContext: context already lost" no console)
  let acabou = false
  const fim = () => { clearTimeout(id); fila.length = 0; if (acabou) return; acabou = true; renderer.dispose(); renderer.forceContextLoss() }
  const proximo = () => {
    const p = fila.shift()
    if (!p) { fim(); return }
    const g = montarCarro(p.def, p.visual, "rival"), d = 3.4 + p.def.comprimento * 0.8
    g.rotation.y = -0.62
    posarRodas(g, 0.3, 0)
    cena.add(g)
    camera.position.set(0, d * 0.2, d); camera.lookAt(0, 0.55, 0)
    renderer.render(cena, camera)
    const url = canvas.toDataURL("image/png")
    cena.remove(g); soltar(g)
    aoFicar(p, url)
    id = setTimeout(proximo, 30)
  }
  id = setTimeout(proximo, 120)
  return fim
}
