// Chave da sala ao vivo (E2): código da API, convite e resposta por copiar e colar.
import { describe, expect, it } from "vitest"
import { criarConvite, criarResposta, lerChave, linkDoConvite } from "../online/chave"
import { VERSAO_PROTOCOLO } from "../online/protocolo"

const OFERTA = JSON.stringify({ type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n" + "a=candidate:1 1 udp 2122260223 192.168.0.10 50000 typ host\r\n".repeat(6) })
const RESPOSTA = JSON.stringify({ type: "answer", sdp: "v=0\r\no=- 3 4 IN IP4 127.0.0.1\r\n" })

describe("chave da sala", () => {
  it("4 letras é o código da API (maiúsculo)", async () => {
    expect(await lerChave(" ab2c ")).toEqual({ tipo: "codigo", code: "AB2C" })
  })

  it("convite vai e volta, em texto ou em link", async () => {
    const c = { v: VERSAO_PROTOCOLO, fisica: 7, pista: "porto", voltas: 3, oferta: OFERTA }
    const texto = await criarConvite(c)
    expect(texto.startsWith("AD4C.")).toBe(true)
    console.info(`[E2] convite de exemplo: ${texto.length} caracteres (oferta de ${OFERTA.length})`)
    expect(await lerChave(texto)).toEqual({ tipo: "convite", convite: c })
    expect(await lerChave(linkDoConvite(texto, "http://localhost:5174"))).toEqual({ tipo: "convite", convite: c })
  })

  it("resposta vai e volta", async () => {
    expect(await lerChave(await criarResposta(RESPOSTA))).toEqual({ tipo: "resposta", resposta: RESPOSTA })
  })

  it("recusa convite de outra versão, cortado ou de fora", async () => {
    const outra = await criarConvite({ v: VERSAO_PROTOCOLO + 1, fisica: 7, pista: "porto", voltas: 3, oferta: OFERTA })
    expect((await lerChave(outra)).tipo).toBe("erro")
    const bom = await criarConvite({ v: VERSAO_PROTOCOLO, fisica: 7, pista: "porto", voltas: 3, oferta: OFERTA })
    expect((await lerChave(bom.slice(0, bom.length - 20))).tipo).toBe("erro")
    expect((await lerChave(await criarConvite({ v: VERSAO_PROTOCOLO, fisica: 7, pista: "porto", voltas: 3, oferta: RESPOSTA }))).tipo).toBe("erro")
    expect((await lerChave(await criarResposta(OFERTA))).tipo).toBe("erro")
    expect((await lerChave("olá, tudo bem?")).tipo).toBe("erro")
  })
})
