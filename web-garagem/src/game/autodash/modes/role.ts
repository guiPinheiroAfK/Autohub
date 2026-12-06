// AutoDash — modes/role.ts. Modo ROLÊ (Fase 19 do PROMPT-V3).
//
// Cruzeiro sem pontuação: pista limpa, sem relógio, sem fim. Só dirigir e olhar
// a cidade. A graça é o MODO FOTO: [V] congela o jogo, esconde o HUD e deixa a
// câmera livre (lado e altura) para enquadrar o carro; [ENTER] salva o PNG.
// A câmera só desloca o desenho (render/road.ts e render/player.ts): nada aqui
// toca a posição de colisão.
import { type AutoDashEngine } from "../engine"
import { clamp } from "../math"
import { ROAD_WIDTH } from "../data"

export const ROLE = {
  voltas: 9999,        // o rolê não acaba: a "prova" tem voltas demais para terminar
  xMax: ROAD_WIDTH * 1.6, // quanto a câmera anda para os lados (unidades de mundo)
  hMax: 350,           // e para cima (mais que isso o carro sai de quadro: não há inclinação de câmera)
  vel: 1500,           // unidades por segundo
  pxPorX: 0.24,        // px de tela por unidade de lado, na distância do carro
  pxPorH: 0.27,        // ... e de altura
}

export interface Foto { x: number; h: number; salvas: number; aviso: string; avisoT: number }

export const novaFoto = (): Foto => ({ x: 0, h: 0, salvas: 0, aviso: "", avisoT: 0 })

/** Deslocamento do carro na tela (o carro fica no chão; é a câmera que anda). */
export const deslocamentoDoCarro = (f: Foto) => ({ dx: -f.x * ROLE.pxPorX, dy: f.h * ROLE.pxPorH })

/** Um quadro do modo foto: lê as teclas e move a câmera. */
export function passoFoto(eng: AutoDashEngine, dt: number) {
  const f = eng.foto
  if (!f) return
  const k = eng.keys
  const lado = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0)
  const alto = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0)
  f.x = clamp(f.x + lado * ROLE.vel * dt, -ROLE.xMax, ROLE.xMax)
  f.h = clamp(f.h + alto * ROLE.vel * 0.6 * dt, 0, ROLE.hMax)
  if (f.avisoT > 0) f.avisoT -= dt
}

/** Entra no modo foto (só no rolê, andando). */
export function abrirFoto(eng: AutoDashEngine) {
  if (eng.race?.regra !== "role" || eng.state !== "racing") return
  eng.foto = novaFoto()
  eng.state = "paused"
  eng.audio.uiLow()
}

export function fecharFoto(eng: AutoDashEngine) {
  eng.foto = null
  eng.state = "racing"
}

/** Baixa o quadro atual como PNG (o navegador abre o download; sem rede). */
export function salvarFoto(eng: AutoDashEngine) {
  const f = eng.foto
  if (!f) return
  const canvas = eng.ctx.canvas as HTMLCanvasElement
  canvas.toBlob((blob) => {
    if (!blob) { f.aviso = "não deu para salvar"; f.avisoT = 2; return }
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `autodash-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    f.salvas++; f.aviso = "FOTO SALVA"; f.avisoT = 2
  }, "image/png")
}
