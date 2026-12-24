// A bancada do pacote do carro (bancada.ts, F7): pacote do carro, 24/12.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { ITENS_BANCADA, aplicarBancada, linhasDaBancada, novaBancada } from "../bancada"
import { novoMundo, passoMundo } from "../mundo"
import { PISTA_PORTO, montarPista } from "../pista"
import { TEMPERATURA, calorDe } from "../pneus"

const K = CARROS.find((c) => c.id === "kitsune")!.def

describe("bancada", () => {
  it("cada tecla põe o carro no estado e o painel mostra", () => {
    const w = novoMundo(montarPista(PISTA_PORTO), K), b = novaBancada()
    expect(aplicarBancada(b, w, "1")).toMatch(/Híbrido ligado/)
    expect(w.carro.def.hibrido?.kw).toBeGreaterThan(0)
    expect(w.carro.bateria).toBe(w.carro.def.hibrido!.kj)
    expect(aplicarBancada(b, w, "2")).toBeTruthy()
    expect(calorDe(w.carro.pneu!)).toBe(TEMPERATURA.box)
    aplicarBancada(b, w, "4")
    expect(w.carro.combustivel).toBe(2)
    expect(w.box.tanque).toBeGreaterThan(2)
    aplicarBancada(b, w, "6")
    expect(w.carro.motorCalor).toBeGreaterThan(1)
    expect(linhasDaBancada(w.carro).join("\n")).toMatch(/bateria 100%.*\n.*Pneus: 41/s)
    aplicarBancada(b, w, "0")
    expect(w.carro.motorCalor).toBe(0)
    expect(aplicarBancada(b, w, "1")).toBe("Híbrido tirado")
    expect(w.carro.def.hibrido).toBeUndefined()
    expect(aplicarBancada(b, w, "9")).toBeNull()
    expect(b.usou).toBe(true)
    expect(ITENS_BANCADA.map((i) => i.tecla).join("")).toBe("1234560")
  })
  it("o carro mexido segue andando (o mundo aceita o def trocado)", () => {
    const w = novoMundo(montarPista(PISTA_PORTO), K), b = novaBancada()
    for (const t of ["1", "3", "5", "6"]) aplicarBancada(b, w, t)
    for (let q = 0; q < 5 * HZ; q++) passoMundo(w, { volante: 0, gas: 1, freio: 0, mao: false, ers: true })
    expect(w.carro.vx).toBeGreaterThan(10)
    expect(w.carro.bateria!).toBeLessThan(w.carro.def.hibrido!.kj)
    expect(w.carro.combustivel!).toBeLessThan(60)
  })
})
