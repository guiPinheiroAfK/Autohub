// Volante de verdade (volante.ts): calibração, pedais, direção 1:1 e o volante da tela.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, novoCarro } from "../carro"
import { GARAGEM } from "../carros"
import { HELI, cameraDoAlto } from "../camera-replay"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "../controle"
import { doVolante } from "../gamepad"
import { CONTROLES_PADRAO } from "../controles"
import { PISTA_SERRA, montarPista } from "../pista"
import {
  Calibracao, GIRO_DO_CARRO, ehVolante, giroDoCarro, lerMapaVolante, lerPedal, lerVolante, noCarro, relacaoDeDirecao,
} from "../volante"

const RAD = Math.PI / 180
const def = (id: string) => GARAGEM.find((c) => c.id === id)!.def
const SEM_TECLA = { esq: false, dir: false, gas: false, freio: false, mao: false }

describe("volante de verdade", () => {
  it("reconhece G29, MOZA e afins pelo nome, e não um controle comum", () => {
    expect(ehVolante("Logitech G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)")).toBe(true)
    expect(ehVolante("MOZA R3 Base (Vendor: 346e Product: 0005)")).toBe(true)
    expect(ehVolante("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe(false)
    expect(ehVolante("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe(false)
  })

  it("pedal: solto é 0 e no fundo é 1, nos dois sentidos de eixo", () => {
    const desce = { eixo: 2, solto: 1, fundo: -1 }, sobe = { eixo: 2, solto: -1, fundo: 1 }
    expect(lerPedal(1, desce)).toBe(0)
    expect(lerPedal(-1, desce)).toBe(1)
    expect(lerPedal(0, desce)).toBeCloseTo(0.495, 2)
    expect(lerPedal(-1, sobe)).toBe(0)
    expect(lerPedal(0.98, sobe)).toBe(1)
    expect(lerPedal(0.95, null)).toBe(0)
  })

  it("o volante lê o ângulo de verdade: eixo no fundo é metade dos graus", () => {
    const m = { id: "x", eixo: 0, inverte: false, gas: null, freio: null, embreagem: null, graus: 900 }
    expect(lerVolante([-1], m).giro).toBeCloseTo(450 * RAD) // eixo < 0 é a esquerda
    expect(lerVolante([0.2], m).giro).toBeCloseTo(-90 * RAD)
    expect(lerVolante([0.2], { ...m, inverte: true }).giro).toBeCloseTo(90 * RAD)
  })

  it("relação de direção de carro de verdade: rua ~13:1, GT ~8,6:1, protótipo ~6:1", () => {
    expect(relacaoDeDirecao(def("faisca"))).toBeGreaterThan(12)
    expect(relacaoDeDirecao(def("faisca"))).toBeLessThan(16)
    expect(relacaoDeDirecao(def("carcara"))).toBeGreaterThan(8)
    expect(relacaoDeDirecao(def("carcara"))).toBeLessThan(11)
    expect(relacaoDeDirecao(def("zenite"))).toBeGreaterThan(5.5)
    expect(relacaoDeDirecao(def("zenite"))).toBeLessThan(8)
    // os acertos de asa são o mesmo carro
    const brasa = GARAGEM.find((c) => c.id === "brasa")!
    expect(giroDoCarro(brasa.acertos[1].def)).toBeCloseTo(GIRO_DO_CARRO.gt * RAD)
  })

  it("1:1: o volante do carro gira o mesmo que o da mão e para no batente", () => {
    const d = def("carcara") // GT: 540°
    const a = noCarro(90 * RAD, 900, d)
    expect(a.volante).toBeCloseTo(90 * RAD)
    expect(a.roda).toBeCloseTo((90 / 270) * d.esterco)
    const b = noCarro(400 * RAD, 900, d)
    expect(b.volante).toBeCloseTo(270 * RAD)
    expect(b.roda).toBeCloseTo(d.esterco)
    // volante de verdade girando menos que o do carro: estica para chegar ao batente
    const c = noCarro(270 * RAD, 540, def("faisca"))
    expect(c.volante).toBeCloseTo(450 * RAD)
  })

  it("com o volante, a assistida não mexe nas rodas: elas vão aonde a mão manda", () => {
    const c = novoCarro(CARRO_TESTE)
    c.vx = 40
    const m = { id: "g29", eixo: 0, inverte: false, gas: { eixo: 1, solto: 1, fundo: -1 }, freio: { eixo: 2, solto: 1, fundo: -1 }, embreagem: null, graus: 900 }
    const pad = doVolante([-0.05, -1, 1], [], CONTROLES_PADRAO.botoes, m) // 22,5° para a esquerda, gás no fundo
    expect(pad.gas).toBe(1)
    expect(pad.freio).toBe(0)
    const cmd = lerTeclas(novoControle(), SEM_TECLA, c, AJUDAS_PADRAO, 1 / 240, pad)
    expect(cmd.angulo).toBeCloseTo(noCarro(22.5 * RAD, 900, CARRO_TESTE).roda)
    expect(cmd.angulo!).toBeGreaterThan(0)
  })

  it("calibração: vira o volante, pisa cada pedal e acha eixo, sentido e curso", () => {
    const k = new Calibracao("g29", 900), repouso = [0, 1, 1, 1, 0]
    k.ver(repouso) // ainda no centro: espera o Seguir
    expect(k.passo).toBe("centro")
    k.seguir(repouso)
    k.ver([-0.2, 1, 1, 1, 0]) // vira para a esquerda: o eixo 0 desce
    expect(k.passo).toBe("gas")
    expect(k.resultado.inverte).toBe(false)
    // o acelerador é o eixo 2: desce até -1 e volta
    for (const v of [0.5, -0.2, -1, -0.6, 0.95]) k.ver([0, 1, v, 1, 0])
    expect(k.passo).toBe("freio")
    expect(k.resultado.gas).toEqual({ eixo: 2, solto: 1, fundo: -1 })
    // o freio é o eixo 1, mas o jogador encosta no acelerador de leve (não conta)
    for (const v of [0.2, -0.9, 1]) k.ver([0, v, 0.9, 1, 0])
    expect(k.resultado.freio).toEqual({ eixo: 1, solto: 1, fundo: -0.9 })
    expect(k.passo).toBe("embreagem")
    k.seguir(repouso) // sem embreagem
    expect(k.passo).toBe("pronto")
    expect(k.resultado.embreagem).toBeNull()
  })

  it("o mapa salvo estragado não vale; graus fora da faixa ficam no limite", () => {
    expect(lerMapaVolante("{")).toBeNull()
    expect(lerMapaVolante(JSON.stringify({ id: 3 }))).toBeNull()
    const m = lerMapaVolante(JSON.stringify({ id: "g29", eixo: 0, graus: 99999, gas: { eixo: 1, solto: 1, fundo: 1 } }))!
    expect(m.graus).toBe(2520)
    expect(m.gas).toBeNull() // curso zero
  })
})

describe("câmera de helicóptero do replay", () => {
  it("o rumo segue suave: o ponto da pista pulando não teleporta a câmera", () => {
    const p = montarPista(PISTA_SERRA)
    // o ponto mais fechado da pista: lá o rumo muda mais de um ponto para o outro
    let i = 0
    for (let k = 0; k < p.n; k++) if (Math.abs(p.k[k]) > Math.abs(p.k[i])) i = k
    const alvo = (j: number) => ({ x: p.x[j], y: p.y[j], z: p.z[j], psi: p.rumo[j], i: j })
    const h = { r: NaN, z: 0 }
    const a = cameraDoAlto(p, alvo(i), h, 1 / 60)
    // o carro anda 2 m (um quadro da fita a 60 m/s): sem suavizar, a câmera pularia junto com o rumo
    const seco = cameraDoAlto(p, alvo(i + 6)), suave = cameraDoAlto(p, alvo(i + 6), h, 1 / 60)
    const pulo = (o: { de: number[] }) => Math.hypot(o.de[0] - a.de[0], o.de[1] - a.de[1])
    expect(pulo(suave)).toBeLessThan(pulo(seco))
    // e chega no rumo certo depois de um tempo
    for (let k = 0; k < 5 * HELI.rumo * 60; k++) cameraDoAlto(p, alvo(i + 6), h, 1 / 60)
    const fim = cameraDoAlto(p, alvo(i + 6), h, 1 / 60)
    expect(Math.hypot(fim.de[0] - seco.de[0], fim.de[1] - seco.de[1])).toBeLessThan(0.2)
  })
})
