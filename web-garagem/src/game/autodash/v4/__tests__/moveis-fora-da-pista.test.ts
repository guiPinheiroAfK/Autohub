// (dono, 28/12: "a mesa poderia ficar em cima da pista, porém o pé dela não tem que ficar no meio"):
// nada do cenário do Quarto e da Garagem fica em cima do asfalto na altura do carro (de 0,4 m a 4 m
// acima da pista). O tampo da mesa e o vão da cama passam por cima, bem mais alto.
import { InstancedMesh, Matrix4, Mesh, Scene, Vector3 } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { montarCenario } from "../cenario"
import { PISTAS, montarPista, projetar } from "../pista"

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

describe("os móveis fora da pista", () => {
  for (const id of ["quarto", "subsolo"]) it(`${id}: nenhum vértice em cima do asfalto na altura do carro`, () => {
    const p = montarPista(PISTAS.find((d) => d.id === id)!)
    const s = new Scene(); montarCenario(s, p); s.updateMatrixWorld(true)
    const v = new Vector3(), m = new Matrix4(), dentro: string[] = []
    s.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const pos = o.geometry.getAttribute("position"); if (!pos) return
      const n = o instanceof InstancedMesh ? o.count : 1
      for (let k = 0; k < n; k++) {
        if (o instanceof InstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld) } else m.copy(o.matrixWorld)
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m)
          const pr = projetar(p, v.x, -v.z), z = p.z[pr.i]
          if (Math.abs(pr.lado) < p.meia - 0.3 && v.y > z + 0.4 && v.y < z + 4 && dentro.length < 5) dentro.push(`i=${pr.i} lado=${pr.lado.toFixed(1)} h=${(v.y - z).toFixed(1)}`)
        }
      }
    })
    expect(dentro).toEqual([])
  })
})
