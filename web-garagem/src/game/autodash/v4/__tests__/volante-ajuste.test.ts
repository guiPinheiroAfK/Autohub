import { describe, expect, it } from "vitest"
import { AJUSTE_PADRAO, type MapaVolante, curvaDoVolante, fatorEmAlta, lerMapaVolante, lerPedal, lerVolante, normalizarAjuste, suavizar } from "../volante"
import { REGISTRO, RegistroControle } from "../registro-controle"

const mapa = (ajuste = AJUSTE_PADRAO): MapaVolante => ({ id: "G29", eixo: 0, inverte: false, gas: { eixo: 2, solto: 1, fundo: -1 }, freio: { eixo: 3, solto: 1, fundo: -1 }, embreagem: null, graus: 900, ajuste })

// dono, 16/12: "um menu pro cara poder settar sensibilidade, resposta, enfim, configurar por conta"
describe("ajuste fino do volante", () => {
  it("o padrão é 1:1 e linear, como antes do menu", () => {
    const l = lerVolante([-0.5, 0, 1, 1], mapa())
    expect((l.giro * 180) / Math.PI).toBeCloseTo(225)
    expect(lerPedal(0, mapa().gas)).toBeCloseTo((0.5 - 0.03) / 0.95)
  })
  it("sensibilidade multiplica o giro; linearidade acima de 1 amansa o centro e mantém o fim", () => {
    const s = lerVolante([-0.5, 0], mapa({ ...AJUSTE_PADRAO, sensibilidade: 1.5 }))
    expect((s.giro * 180) / Math.PI).toBeCloseTo(337.5)
    const a = { ...AJUSTE_PADRAO, linearidade: 2 }
    expect(curvaDoVolante(0.5, a)).toBeCloseTo(0.25)
    expect(curvaDoVolante(1, a)).toBeCloseTo(1)
    expect(curvaDoVolante(-0.5, a)).toBeCloseTo(-0.25)
  })
  it("o centro e a zona morta: o volante reto que lê 0,02 fica em zero", () => {
    const a = { ...AJUSTE_PADRAO, centro: 0.02, zonaMorta: 0.01 }
    expect(curvaDoVolante(0.02, a)).toBe(0)
    expect(curvaDoVolante(0.025, a)).toBe(0)
    expect(curvaDoVolante(1, a)).toBeGreaterThan(0.99)
  })
  it("a curva do freio dá mais curso no começo; a folga do fim satura antes do fundo", () => {
    const p = { eixo: 3, solto: 1, fundo: -1 }
    expect(lerPedal(0, p, 0, 0, 2)).toBeCloseTo(0.25)
    expect(lerPedal(-0.9, p, 0, 0.05, 1)).toBe(1)
  })
  it("menos giro em alta cai até 200 km/h e para", () => {
    expect(fatorEmAlta(0.3, 0)).toBe(1)
    expect(fatorEmAlta(0.3, 100 / 3.6)).toBeCloseTo(0.85)
    expect(fatorEmAlta(0.3, 300 / 3.6)).toBeCloseTo(0.7)
  })
  it("suavização desligada passa direto; ligada anda para o lido sem passar", () => {
    expect(suavizar(0, 1, 0, 1 / 60)).toBe(1)
    const v = suavizar(0, 1, 1, 1 / 60)
    expect(v).toBeGreaterThan(0.1); expect(v).toBeLessThan(0.3)
  })
  it("o salvo antigo (sem ajuste) ganha o padrão; valores fora do limite são presos", () => {
    const velho = lerMapaVolante(JSON.stringify({ id: "G29", eixo: 0, inverte: false, gas: null, freio: null, embreagem: null, graus: 900 }))
    expect(velho!.ajuste).toEqual(AJUSTE_PADRAO)
    expect(normalizarAjuste({ sensibilidade: 99, curvaFreio: "x" })).toMatchObject({ sensibilidade: 2.5, curvaFreio: 1 })
  })
})

// dono, 16/12: "algo de LOGS... que identifique que tipo de controle está sendo usado"
describe("logs do controle", () => {
  const pad = (axes: number[], ts: number, apertado = -1) => ({ id: "Logitech G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)", mapping: "", axes, buttons: Array.from({ length: 4 }, (_, i) => ({ pressed: i === apertado, value: i === apertado ? 1 : 0, touched: false })), timestamp: ts })
  it("anota ligar e desligar e o tipo, para qualquer controle", () => {
    const r = new RegistroControle()
    r.ver(pad([0], 1), "controle"); r.ver(null, null)
    const e = r.exportar(null).eventos.map((x) => x.tipo)
    expect(e).toEqual(["ligado", "desligado"])
    expect(r.exportar(null).amostras).toHaveLength(0) // controle comum: sem amostras
  })
  it("com volante guarda as leituras cruas, o mínimo e o máximo de cada eixo e os botões", () => {
    const r = new RegistroControle()
    r.ver(pad([0.1, 1], 1), "volante", { giro: 0.5, gas: 0, freio: 0, embreagem: 0 })
    r.ver(pad([-0.4, -1], 2, 2), "volante", { giro: 0.5, gas: 1, freio: 0, embreagem: 0 })
    const x = r.exportar(null)
    expect(x.amostras.length).toBeGreaterThanOrEqual(1)
    expect(x.amostras[0].eixos).toEqual([0.1, 1])
    expect(x.resumo.eixos[0]).toMatchObject({ min: -0.4, max: 0.1 })
    expect(x.eventos.some((e) => e.tipo === "botao")).toBe(true)
    expect(x.resumo.dispositivo?.mapping).toBe("(vazio)")
  })
  it("não passa do limite de amostras", () => {
    const r = new RegistroControle()
    for (let k = 0; k < REGISTRO.amostras + 50; k++) {
      ;(r as unknown as { ultimaAmostra: number }).ultimaAmostra = -Infinity
      r.ver(pad([k / 1e4], k), "volante")
    }
    expect(r.exportar(null).amostras).toHaveLength(REGISTRO.amostras)
  })
})
