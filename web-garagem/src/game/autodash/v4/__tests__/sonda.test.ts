// Sonda de conexão (E1): as contas e o texto para copiar, que não pode levar IP.
import { describe, expect, it } from "vitest"
import { percentil, semEnderecos, textoSemIp } from "../online/sonda"
import { lerDescricao } from "../online/rtc"

describe("sonda", () => {
  it("mediana e p95", () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1)
    expect(percentil(v, 0.5)).toBe(50)
    expect(percentil(v, 0.95)).toBe(95)
    expect(percentil([], 0.5)).toBeNull()
  })

  it("texto do resultado sem endereço", () => {
    const t = textoSemIp({ conectou: true, segundosAteConectar: 0.4, par: { local: "srflx", remoto: "host", protocolo: "udp", rttMs: 20 }, enviados: 900, recebidos: 891, pingMediana: 42.3, pingP95: 80.9, perda: 0.01 }, "quem convidou")
    expect(t).toMatch(/mediana 42 ms · p95 81 ms/)
    expect(t).toMatch(/perda: 1,0% \(891\/900\)/)
    expect(semEnderecos("a 192.168.0.10 b 2804:14c:65a1:9b00::1 c")).toBe("a [ip] b [ip] c")
  })

  it("descrição colada: só oferta/resposta de verdade", () => {
    expect(() => lerDescricao('{"type":"offer","sdp":"x"}', "offer")).toThrow()
    expect(() => lerDescricao('{"type":"answer","sdp":"v=0\\r\\n"}', "offer")).toThrow()
    expect(lerDescricao('{"type":"offer","sdp":"v=0\\r\\n"}', "offer").type).toBe("offer")
    expect(() => lerDescricao("x".repeat(30_000), "offer")).toThrow()
  })
})
