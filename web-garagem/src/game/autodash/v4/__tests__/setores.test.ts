// Setores: fecham nos limites, colorem pelo recorde e a volta inválida não vale.
import { describe, expect, it } from "vitest"
import { cruzarLinha, novosSetores, passoSetores, zerarVolta } from "../setores"

/** Uma volta de 300 m com setores de `ts` segundos cada, começando em `t0`. */
function volta(st: ReturnType<typeof novosSetores>, t0: number, ts: [number, number, number], invalida = false) {
  const cores: string[] = []
  let t = t0
  for (const k of [0, 1]) {
    t += ts[k]
    const lim = st.limites[k]
    const s = passoSetores(st, lim - 0.5, lim + 0.5, t, invalida)
    cores.push(s!.cor)
  }
  t += ts[2]
  const r = cruzarLinha(st, t, ts[0] + ts[1] + ts[2], !invalida)
  cores.push(r.setor!.cor)
  return { cores, melhor: r.melhor, t }
}

describe("setores", () => {
  it("divide a pista em três e só começa na linha", () => {
    const st = novosSetores(300)
    expect(st.limites).toEqual([100, 200])
    expect(passoSetores(st, 99, 101, 5, false)).toBeNull() // antes da primeira linha
  })

  it("roxo no recorde, verde melhor que a melhor volta, amarelo mais lento", () => {
    const st = novosSetores(300)
    cruzarLinha(st, 0, null, true) // saiu do grid
    let r = volta(st, 0, [10, 10, 10])
    expect(r.cores).toEqual(["roxo", "roxo", "roxo"]); expect(r.melhor).toBe(true)
    r = volta(st, r.t, [9, 11, 10.5]) // 1º recorde; 2º e 3º piores
    expect(r.cores).toEqual(["roxo", "amarelo", "amarelo"]); expect(r.melhor).toBe(false)
    // a melhor volta segue a de 30 s (10/10/10): 9,5 não bate o roxo (9) mas bate o
    // setor da melhor volta, verde; 9,8 é o melhor 2º da sessão, roxo; 10,2 é amarelo
    r = volta(st, r.t, [9.5, 9.8, 10.2])
    expect(r.cores).toEqual(["verde", "roxo", "amarelo"])
    expect(r.melhor).toBe(true) // 29,5 < 30
  })

  it("verde: melhor que o setor da melhor volta, mas não o melhor da sessão", () => {
    const st = novosSetores(300)
    cruzarLinha(st, 0, null, true)
    let r = volta(st, 0, [10, 10, 10])         // melhor volta: 10/10/10
    r = volta(st, r.t, [9, 12, 12])            // 1º roxo (9), volta pior
    r = volta(st, r.t, [9.5, 11, 11])          // 9,5: não bate o roxo (9), bate a melhor volta (10)
    expect(r.cores[0]).toBe("verde")
  })

  it("volta inválida não vale recorde nem vira a melhor", () => {
    const st = novosSetores(300)
    cruzarLinha(st, 0, null, true)
    const r = volta(st, 0, [5, 5, 5], true)
    expect(r.cores).toEqual(["invalido", "invalido", "invalido"])
    expect(r.melhor).toBe(false)
    expect(st.melhores).toEqual([null, null, null])
  })

  it("recomeçar zera a volta, não os recordes", () => {
    const st = novosSetores(300)
    cruzarLinha(st, 0, null, true)
    volta(st, 0, [10, 10, 10])
    zerarVolta(st)
    expect(st.inicio).toBeNull()
    expect(st.melhores).toEqual([10, 10, 10])
  })
})
