// Sinalização das salas (E2), critério 7: a API só é usada para entrar; da largada em diante,
// nenhuma chamada. A API aqui é falsa (a de verdade tem os testes dela em api/).
import { describe, expect, it } from "vitest"
import { SINAL, SinalHost, lerSala, pedirEntrada } from "../online/sinal"
import { RelogioVirtual } from "../online/transporte"

function apiFalsa(rel: RelogioVirtual) {
  const chamadas: { t: number; metodo: string; url: string }[] = []
  const ofertas = new Map<string, { nome: string; oferta: string; resposta: string | null }>()
  const resp = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } })
  const buscar = async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? "GET", corpo = init?.body ? JSON.parse(String(init.body)) : null
    chamadas.push({ t: rel.t, metodo, url })
    if (metodo === "POST" && url.endsWith("/sala")) return resp({ code: "ABCD", fisica: corpo.fisica, pista: corpo.pista, voltas: corpo.voltas })
    if (metodo === "GET" && url.endsWith("/sala/ABCD")) return resp({ fisica: 7, pista: "proto-1", voltas: 2, convidados: ofertas.size })
    if (url.endsWith("/oferta")) { ofertas.set(corpo.peerId, { nome: corpo.nome, oferta: corpo.oferta, resposta: null }); return resp({ ok: true }) }
    if (url.includes("/ofertas?")) return resp({ ofertas: [...ofertas].filter(([, o]) => !o.resposta).map(([peerId, o]) => ({ peerId, nome: o.nome, oferta: o.oferta })) })
    if (url.endsWith("/resposta")) { ofertas.get(corpo.peerId)!.resposta = corpo.resposta; return resp({ ok: true }) }
    if (url.includes("/resposta/")) { const o = ofertas.get(url.split("/").pop()!); const r = o?.resposta ?? null; if (o) o.resposta = null; return resp({ resposta: r }) }
    if (url.endsWith("/fechar")) return resp({ ok: true })
    return resp({ error: "?" }, 404)
  }
  return { chamadas, buscar }
}

/** Avança o relógio virtual deixando as promessas (fetch falso) andarem. */
async function andar(rel: RelogioVirtual, ms: number) {
  for (let t = 0; t < ms; t += 100) {
    rel.avancar(rel.t + 100)
    for (let k = 0; k < 30; k++) await Promise.resolve()
  }
}

describe("sinalização pela API", () => {
  it("convidado entra pela API; depois da largada ninguém chama mais a API", async () => {
    const rel = new RelogioVirtual(), api = apiFalsa(rel)
    const host = new SinalHost(rel, api.buscar)
    host.aoConvidado = async (_peer, nome, oferta) => `resposta para ${nome}: ${oferta}`
    const info = await host.criar({ fisica: 7, pista: "proto-1", voltas: 2 })
    expect(info.code).toBe("ABCD")
    expect((await lerSala("abcd", api.buscar)).pista).toBe("proto-1")
    const entrada = pedirEntrada(rel, "ABCD", "convidado-1", "ANA", "oferta-da-ana", api.buscar)
    await andar(rel, 5000)
    await expect(entrada).resolves.toBe("resposta para ANA: oferta-da-ana")
    // largada: o host fecha a sala (uma chamada, na hora) e daí em diante silêncio
    host.fechar()
    const largada = rel.t, antes = api.chamadas.length
    await andar(rel, 60_000)
    const depois = api.chamadas.filter((c) => c.t > largada)
    console.info(`[E2] API: ${antes} chamadas até a largada (a última é o fechar); ${depois.length} depois`)
    expect(api.chamadas[antes - 1].url).toMatch(/\/fechar$/)
    expect(depois).toEqual([])
  })

  it("convidado desiste se o dono não responde", async () => {
    const rel = new RelogioVirtual(), api = apiFalsa(rel)
    const entrada = pedirEntrada(rel, "ABCD", "convidado-2", "BETO", "oferta", api.buscar)
    const pegou = entrada.catch((e: Error) => e.message)
    await andar(rel, SINAL.desiste + 3000)
    expect(await pegou).toMatch(/não respondeu/)
  })
})
