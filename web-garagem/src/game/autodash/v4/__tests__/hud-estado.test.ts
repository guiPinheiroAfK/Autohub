// O carrinho do estado do carro no HUD (hud-estado.ts, dono 26/12: "tipo o que fizemos pro carro"):
// o que o dano e os pneus viram no desenho (cores por nível, avisos curtos, o motor no lugar dele).
import { describe, expect, it } from "vitest"
import { novoCarro } from "../carro"
import { CARROS } from "../carros"
import { novoDano } from "../dano"
import { lugarDoMotor, MAX_AVISOS, vistaDoCarro, corDoNivel, desenharEstado } from "../hud-estado"
import { novoPneu, PNEU_GASTO } from "../pneus"
import { COR, usarPaleta, PALETA_DALTONICO, PALETA_PADRAO } from "../acessivel"

const carro = (id: string) => novoCarro(CARROS.find((c) => c.id === id)!.def)

describe("o carrinho do estado do carro", () => {
  it("sem pneus e sem dano não mostra nada; só pneus, sem as peças do dano", () => {
    const c = carro("kitsune")
    expect(vistaDoCarro(c)).toBeNull()
    c.pneu = novoPneu("medio")
    const v = vistaDoCarro(c)!
    expect(v.zonas).toBeNull(); expect(v.blocoDoMotor).toBeNull()
    expect(v.rodas.every((r) => r.freio === null && r.resta === 100)).toBe(true)
    expect(v.composto?.letra).toBeTruthy()
  })

  it("carro novo: tudo inteiro e nenhum aviso", () => {
    const c = carro("kitsune"); c.dano = novoDano(); c.pneu = novoPneu("medio", PNEU_GASTO.volta, 1)
    const v = vistaDoCarro(c)!
    expect(v.avisos).toEqual([])
    expect(Object.values(v.zonas!)).toEqual(["bom", "bom", "bom", "bom"])
    expect(v.rodas.map((r) => [r.pneu, r.suspensao, r.freio, r.brasa])).toEqual(Array(4).fill(["bom", "metal", "metal", 0]))
    expect(v.blocoDoMotor).toBe("metal")
  })

  it("o motor fica onde o carro tem", () => {
    expect(lugarDoMotor("kitsune-1")).toBe("frente")
    expect(lugarDoMotor("zenite-1")).toBe("meio")
    expect(lugarDoMotor("sucuarana-1")).toBe("meio")
    expect(lugarDoMotor("cangaceiro-1")).toBe("atras")
    expect(vistaDoCarro(Object.assign(carro("cangaceiro"), { dano: novoDano() }))!.motor).toBe("atras")
  })

  it("cada peça gasta vira cor no lugar dela e um aviso curto, o pior primeiro", () => {
    const c = carro("zenite"), d = novoDano(); c.dano = d; c.pneu = novoPneu("medio", PNEU_GASTO.volta, 1)
    d.frente = 0.3; d.esquerda = 0.6; d.rodas = [0.6, 0, 0, 0]; d.disco = 900; d.motorVida = 0.15
    const v = vistaDoCarro(c)!
    expect(v.zonas).toEqual({ frente: "aviso", traseira: "bom", esquerda: "ruim", direita: "bom" })
    expect(v.rodas[0].suspensao).toBe("ruim"); expect(v.rodas[1].suspensao).toBe("metal")
    // o disco medido é o da frente: só as rodas da frente ficam em brasa
    expect(v.rodas[0].brasa).toBeGreaterThan(0.5); expect(v.rodas[2].brasa).toBe(0)
    expect(v.blocoDoMotor).not.toBe("metal")
    const textos = v.avisos.map((a) => a.texto)
    expect(textos[0]).toBe("SUSP. TORTA DE")
    expect(textos.some((t) => t.startsWith("FREIO QUENTE"))).toBe(true)
    expect(textos.some((t) => t.startsWith("MOTOR GASTO"))).toBe(true)
    expect(textos.some((t) => t.startsWith("DANO "))).toBe(true)
    expect(v.avisos.length).toBeLessThanOrEqual(MAX_AVISOS)
  })

  it("furo, motor quebrado, lataria e o pneu frio", () => {
    const c = carro("kitsune"), d = novoDano(); c.dano = d; c.pneu = novoPneu("medio", PNEU_GASTO.volta, 0.4)
    d.furos = [false, true, false, false]; d.motorVida = 0; d.lataria = 1.2; d.traseira = 0.2
    const v = vistaDoCarro(c)!
    expect(v.rodas[1].furo).toBe(true); expect(v.motorQuebrou).toBe(true); expect(v.lataria).toBe("fragil")
    expect(v.rodas.every((r) => r.calor === "frio")).toBe(true)
    expect(v.avisos.map((a) => a.texto)).toEqual(["MOTOR QUEBROU", "PNEU FURADO DD", "DANO 5% · FRÁGIL", "PNEU FRIO"])
  })

  it("a pastilha gasta e quente numa linha só", () => {
    const c = carro("kitsune"), d = novoDano(); c.dano = d
    d.pastilha = 0.1; d.disco = 900
    const freio = vistaDoCarro(c)!.avisos.filter((a) => /FREIO|PASTILHA/.test(a.texto))
    expect(freio).toHaveLength(1)
    expect(freio[0].texto).toMatch(/^FREIO QUENTE \d+% · PASTILHA$/)
  })

  it("as cores saem da paleta valendo (daltônico)", () => {
    usarPaleta(true)
    expect(corDoNivel("bom")).toBe(PALETA_DALTONICO.bom); expect(corDoNivel("quente")).not.toBe(COR.ruim)
    usarPaleta(false)
    expect(corDoNivel("ruim")).toBe(PALETA_PADRAO.ruim)
  })

  it("desenha sem quebrar num contexto de mentira (sem canvas no teste)", () => {
    const chamadas: string[] = []
    const x = new Proxy({} as Record<string, unknown>, {
      get: (_, k: string) => (k === "measureText" ? () => ({ width: 50 }) : (...a: unknown[]) => { chamadas.push(k); return a }),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D
    const c = carro("zenite"); c.dano = novoDano(); c.pneu = novoPneu("macio"); c.dano.golpe = 0.5; c.dano.rodas = [0.4, 0, 0, 0]
    desenharEstado(x, 960, 540, c, 1.3)
    expect(chamadas).toContain("fillText"); expect(chamadas).toContain("roundRect")
  })
})
