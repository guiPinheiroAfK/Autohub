// AutoDash — medir.ts. Medida de desempenho repetível (Fase 9), só para o dev.
//
// Roda um engine próprio num canvas à parte, avançando os quadros à mão (sem
// requestAnimationFrame), por cenas fixas, e devolve mediana e p95. No console
// do dev server, em qualquer página:
//
//   const m = await import("/src/game/autodash/medir.ts")
//   await m.medir()                     // todas as cenas
//   await m.medir({ cenas: ["shibuya"], quadros: 120 })
//
// O "total" inclui a rasterização (um getImageData de 1 px força o canvas a
// terminar). Compare sempre na mesma máquina, antes e depois.
import { AutoDashEngine } from "./engine"
import { startRace, correrComBots } from "./modes/race"
import { update } from "./sim/update"
import { SEG_LEN } from "./data"
import { mulberry32 } from "./math"
import { type TipoTrecho } from "./world/cenario"

interface Cena { bioma?: string; clima?: "limpo" | "chuva" | "neblina"; hora?: "noite" | "dia"; trecho?: TipoTrecho; corrida?: boolean }

export const CENAS: Record<string, Cena> = {
  shibuya: { trecho: "shibuya" },
  shinjukuChuva: { trecho: "shinjuku", clima: "chuva" },
  serraMeio: { bioma: "serra", trecho: "serraMeio" },
  costaOrla: { bioma: "costa", hora: "dia", trecho: "orla" },
  neblina: { trecho: "suburbio", clima: "neblina" },
  corrida: { corrida: true },
}

export interface Medida { cena: string; js: number; total: number; p95: number }

const pct = (l: number[], q: number) => +[...l].sort((a, b) => a - b)[Math.floor(l.length * q)].toFixed(2)
const respiro = () => new Promise<void>((r) => setTimeout(r, 0))

export async function medir(opts: { cenas?: string[]; quadros?: number } = {}): Promise<Medida[]> {
  const quadros = opts.quadros ?? 150
  const saida: Medida[] = []
  const nomes = opts.cenas ?? Object.keys(CENAS)
  // a primeira cena roda duas vezes: a primeira passada só esquenta (JIT, fontes) e é descartada
  for (const [vez, nome] of [nomes[0], ...nomes].entries()) {
    const cena = CENAS[nome]
    if (!cena) continue
    const sorte = Math.random
    const cv = document.createElement("canvas")
    cv.style.cssText = "position:fixed;left:0;top:0;width:100%;z-index:99999"
    cv.dataset.medida = nome
    document.querySelectorAll("canvas[data-medida]").forEach((c) => c.remove())
    document.body.appendChild(cv)
    let eng: AutoDashEngine | null = null
    try {
      Math.random = mulberry32(7)
      eng = new AutoDashEngine(cv)
      cancelAnimationFrame(eng.raf); eng.destroyed = true; eng.unbind()
      // cópia da config: nada daqui vai para o que o jogador salvou
      eng.cfg = { ...eng.cfg, sound: false, biome: cena.bioma ?? "cidade", clima: cena.clima ?? "limpo", hora: cena.hora ?? "noite", climaCorrida: cena.clima ?? "limpo", horaCorrida: cena.hora ?? "noite" }
      if (cena.corrida) { eng.raceBots = 3; correrComBots(eng) } else { eng.mode = "solo"; startRace(eng, 1234) }
      for (let g = 0; eng.state !== "racing" && g < 900; g++) update(eng, 1 / 60)
      eng.keys.add("w")
      const t = cena.trecho && eng.cenario.find((c) => c.tipo === cena.trecho)
      if (t) eng.position = (t.a + 60) * SEG_LEN
      for (let i = 0; i < 90; i++) { eng.immuneT = 99; update(eng, 1 / 60); eng.render() }
      const js: number[] = [], total: number[] = []
      for (let i = 0; i < quadros; i++) {
        eng.immuneT = 99
        const a = performance.now(); update(eng, 1 / 60)
        const b = performance.now(); eng.render()
        const c = performance.now(); eng.ctx.getImageData(0, 0, 1, 1)
        js.push(c - b); total.push(performance.now() - a)
        if (i % 50 === 49) await respiro()
      }
      if (vez > 0) saida.push({ cena: nome, js: pct(js, 0.5), total: pct(total, 0.5), p95: pct(total, 0.95) })
    } finally {
      Math.random = sorte
      eng?.audio.dispose()
    }
  }
  return saida
}
