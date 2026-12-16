// O som da equipe no box: perto da câmera é cheio, e cai com a distância.
import { describe, expect, it } from "vitest"
import { SOM_BOX, volumeDoBox } from "../som-do-box"

describe("o som do box", () => {
  it("cheio perto, metade a cada dobro, mudo longe", () => {
    expect(volumeDoBox(2)).toBe(1)
    expect(volumeDoBox(SOM_BOX.perto * 2)).toBeCloseTo(0.5)
    expect(volumeDoBox(SOM_BOX.alcance)).toBe(0)
  })
  it("os trechos da gravação estão dentro dela (9,3 s a pistola, 6,6 s o martelo)", () => {
    for (const [a, b] of SOM_BOX.rajadas) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeGreaterThan(a); expect(b).toBeLessThanOrEqual(9.3) }
    for (const a of SOM_BOX.batidas) expect(a + SOM_BOX.batida).toBeLessThanOrEqual(6.6)
  })
})
