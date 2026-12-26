// Testes das rotas da V4 com o banco em memória (bun test; sem o segredo do Neon).
import { describe, expect, test } from "bun:test"
import { deflateRawSync } from "node:zlib"
import { repoMemoria } from "../lib/autodash-v4-memoria.ts"
import { TURN_TTL, turnDoAmbiente } from "../lib/autodash-v4-turn.ts"
import { SORTEIO, rotasV4 } from "./autodash-v4.ts"

function compacto(extra: Record<string, unknown> = {}, n = 200) {
  const zeros = Array.from({ length: n }, () => 1)
  const obj = { v: 1, f: 7, pista: "serra-longa", carro: "carcara", nome: "GUI", tempo: Math.round((n / 20) * 1000), x: zeros, y: zeros, p: zeros, s: zeros, ...extra }
  return deflateRawSync(Buffer.from(JSON.stringify(obj))).toString("base64url")
}

const post = (app: ReturnType<typeof rotasV4>, dados: unknown) =>
  app.request("/autodash/v4/fantasma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dados }) })

describe("fantasma de amigo", () => {
  test("publica e abre pelo código", async () => {
    const app = rotasV4(repoMemoria())
    const dados = compacto()
    const r = await post(app, dados)
    expect(r.status).toBe(200)
    const { codigo, nome, tempoMs } = (await r.json()) as { codigo: string; nome: string; tempoMs: number }
    expect(codigo).toMatch(/^[A-Z2-9]{6}$/)
    expect(nome).toBe("GUI")
    expect(tempoMs).toBe(10_000)
    const g = await app.request(`/autodash/v4/fantasma/${codigo.toLowerCase()}`)
    expect(g.status).toBe(200)
    const f = (await g.json()) as { dados: string; pista: string; fisica: number }
    expect(f.dados).toBe(dados)
    expect(f.pista).toBe("serra-longa")
    expect(f.fisica).toBe(7)
  })

  test("o desafio vale por seis meses: publicar outro apaga os vencidos", async () => {
    let t = Date.UTC(2026, 0, 1)
    const app = rotasV4(repoMemoria(() => t))
    const publicar = async () => ((await (await post(app, compacto())).json()) as { codigo: string }).codigo
    const abre = async (c: string) => (await app.request(`/autodash/v4/fantasma/${c}`)).status
    const velho = await publicar()
    t += 100 * 86_400_000
    const meio = await publicar()
    expect(await abre(velho)).toBe(200)
    t += 81 * 86_400_000
    await publicar()
    expect(await abre(velho)).toBe(404)
    expect(await abre(meio)).toBe(200)
  })

  test("código desconhecido ou malformado", async () => {
    const app = rotasV4(repoMemoria())
    expect((await app.request("/autodash/v4/fantasma/ABCDEF")).status).toBe(404)
    expect((await app.request("/autodash/v4/fantasma/a'b")).status).toBe(400)
  })

  test("recusa lixo", async () => {
    const app = rotasV4(repoMemoria())
    const casos: unknown[] = [
      null, 42, "", "não é base64!", "AAAA",
      Buffer.from("{}").toString("base64url"), // não comprimido
      compacto({ v: 2 }),
      compacto({ f: "7" }),
      compacto({ pista: "../etc" }),
      compacto({ tempo: 99_000 }), // não bate com as amostras
      compacto({ x: [1, 2, 3] }),
      compacto({ y: Array.from({ length: 200 }, () => 0.5) }), // não inteiro
      compacto({ nome: "   " }),
      "A".repeat(40_001),
    ]
    for (const c of casos) {
      const r = await post(app, c)
      expect(r.status === 400 || r.status === 413).toBe(true)
    }
  })

  test("corta o nome em 12 caracteres", async () => {
    const app = rotasV4(repoMemoria())
    const r = await post(app, compacto({ nome: "UM NOME MUITO GRANDE MESMO" }))
    expect(((await r.json()) as { nome: string }).nome).toBe("UM NOME MUIT")
  })
})

// ── sinalização das salas ao vivo (E2, ADR 0017) ──

const OFERTA = JSON.stringify({ type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n" })
const RESPOSTA = JSON.stringify({ type: "answer", sdp: "v=0\r\no=- 3 4 IN IP4 127.0.0.1\r\n" })
const json = (app: ReturnType<typeof rotasV4>, caminho: string, corpo: unknown) =>
  app.request(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })

describe("sala ao vivo", () => {
  const HOST = "host-aaaaaaaa"

  async function criar(app: ReturnType<typeof rotasV4>) {
    const r = await json(app, "/autodash/v4/sala", { hostId: HOST, fisica: 7, pista: "proto-1", voltas: 3 })
    expect(r.status).toBe(200)
    return ((await r.json()) as { code: string }).code
  }

  test("oferta, resposta e limpeza do IP", async () => {
    const app = rotasV4(repoMemoria())
    const code = await criar(app)
    expect(code).toMatch(/^[A-Z2-9]{4}$/)
    const info = (await (await app.request(`/autodash/v4/sala/${code}`)).json()) as { pista: string; convidados: number }
    expect(info).toMatchObject({ pista: "proto-1", convidados: 0 })

    expect((await json(app, `/autodash/v4/sala/${code}/oferta`, { peerId: "conv-11111111", nome: "ANA", oferta: OFERTA })).status).toBe(200)
    // só o host lê as ofertas
    expect((await app.request(`/autodash/v4/sala/${code}/ofertas?hostId=outro-00000000`)).status).toBe(403)
    const of = (await (await app.request(`/autodash/v4/sala/${code}/ofertas?hostId=${HOST}`)).json()) as { ofertas: { peerId: string; nome: string; oferta: string }[] }
    expect(of.ofertas).toEqual([{ peerId: "conv-11111111", nome: "ANA", oferta: OFERTA }])

    // ainda sem resposta
    expect(((await (await app.request(`/autodash/v4/sala/${code}/resposta/conv-11111111`)).json()) as { resposta: unknown }).resposta).toBeNull()
    expect((await json(app, `/autodash/v4/sala/${code}/resposta`, { hostId: "outro-00000000", peerId: "conv-11111111", resposta: RESPOSTA })).status).toBe(403)
    expect((await json(app, `/autodash/v4/sala/${code}/resposta`, { hostId: HOST, peerId: "conv-11111111", resposta: RESPOSTA })).status).toBe(200)
    // a resposta sai uma vez só; depois oferta e resposta somem
    expect(((await (await app.request(`/autodash/v4/sala/${code}/resposta/conv-11111111`)).json()) as { resposta: unknown }).resposta).toBe(RESPOSTA)
    expect(((await (await app.request(`/autodash/v4/sala/${code}/resposta/conv-11111111`)).json()) as { resposta: unknown }).resposta).toBeNull()
    expect(((await (await app.request(`/autodash/v4/sala/${code}/ofertas?hostId=${HOST}`)).json()) as { ofertas: unknown[] }).ofertas).toEqual([])

    // fechar: só o host; depois a sala some
    expect((await json(app, `/autodash/v4/sala/${code}/fechar`, { hostId: "outro-00000000" })).status).toBe(403)
    expect((await json(app, `/autodash/v4/sala/${code}/fechar`, { hostId: HOST })).status).toBe(200)
    expect((await app.request(`/autodash/v4/sala/${code}`)).status).toBe(404)
    expect((await app.request(`/autodash/v4/sala/${code}/resposta/conv-11111111`)).status).toBe(404)
  })

  test("no máximo 11 entrando ao mesmo tempo (12 jogadores)", async () => {
    const app = rotasV4(repoMemoria())
    const code = await criar(app)
    for (let i = 0; i < 11; i++) expect((await json(app, `/autodash/v4/sala/${code}/oferta`, { peerId: `conv-${i}0000000`, nome: `P${i}`, oferta: OFERTA })).status).toBe(200)
    expect((await json(app, `/autodash/v4/sala/${code}/oferta`, { peerId: "outro-00000000", nome: "X", oferta: OFERTA })).status).toBe(409)
    // quem já está pode mandar oferta nova (reconectar)
    expect((await json(app, `/autodash/v4/sala/${code}/oferta`, { peerId: "conv-00000000", nome: "P0", oferta: OFERTA })).status).toBe(200)
  })

  test("quem já entrou, caiu ou desistiu não segura a vaga", async () => {
    let t = 1_000_000
    const app = rotasV4(repoMemoria(() => t))
    const code = await criar(app)
    const oferta = (peerId: string) => json(app, `/autodash/v4/sala/${code}/oferta`, { peerId, nome: "A", oferta: OFERTA })
    const ofertas = async () => ((await (await app.request(`/autodash/v4/sala/${code}/ofertas?hostId=${HOST}`)).json()) as { ofertas: unknown[] }).ofertas.length
    // 30 entradas seguidas (alguém recarregando a página usa um id novo a cada vez)
    for (let i = 0; i < 30; i++) {
      const p = `entrou-${i}-0000`
      expect((await oferta(p)).status).toBe(200)
      await json(app, `/autodash/v4/sala/${code}/resposta`, { hostId: HOST, peerId: p, resposta: RESPOSTA })
      expect((await app.request(`/autodash/v4/sala/${code}/resposta/${p}`)).status).toBe(200)
    }
    // 11 que desistiram esperando: em um minuto as ofertas vencem, e o dono não responde a elas
    for (let i = 0; i < 11; i++) expect((await oferta(`desistiu-${i}-00`)).status).toBe(200)
    expect((await oferta("novo-00000000")).status).toBe(409)
    t += 61_000
    expect(await ofertas()).toBe(0)
    expect((await oferta("novo-00000000")).status).toBe(200)
    expect(await ofertas()).toBe(1)
  })

  test("recusa lixo", async () => {
    const app = rotasV4(repoMemoria())
    expect((await json(app, "/autodash/v4/sala", { hostId: "curto", fisica: 7, pista: "proto-1", voltas: 3 })).status).toBe(400)
    expect((await json(app, "/autodash/v4/sala", { hostId: HOST, fisica: 7, pista: "../x", voltas: 3 })).status).toBe(400)
    expect((await json(app, "/autodash/v4/sala", { hostId: HOST, fisica: 7, pista: "proto-1", voltas: 50 })).status).toBe(400)
    const code = await criar(app)
    const ruins = [
      { peerId: "conv-11111111", nome: "A", oferta: RESPOSTA },          // resposta no lugar da oferta
      { peerId: "conv-11111111", nome: "A", oferta: "{nao json" },
      { peerId: "conv-11111111", nome: "A", oferta: JSON.stringify({ type: "offer", sdp: "v=0" + "x".repeat(13_000) }) },
      { peerId: "conv-11111111", nome: "", oferta: OFERTA },
      { peerId: HOST, nome: "A", oferta: OFERTA },                       // o host não entra na própria sala
      { peerId: "x", nome: "A", oferta: OFERTA },
    ]
    for (const c of ruins) expect((await json(app, `/autodash/v4/sala/${code}/oferta`, c)).status).toBe(400)
    expect((await app.request("/autodash/v4/sala/AB")).status).toBe(404)
  })
})

describe("TURN da sala", () => {
  const HOST_T = "host-turn-0001"
  const criar = async (app: ReturnType<typeof rotasV4>) =>
    ((await (await app.request("/autodash/v4/sala", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hostId: HOST_T, fisica: 7, pista: "proto-1", voltas: 3 }) })).json()) as { code: string }).code

  test("só para sala que existe; sem chave, lista vazia", async () => {
    const app = rotasV4(repoMemoria(), turnDoAmbiente({}))
    expect((await app.request("/autodash/v4/sala/ZZZZ/turn")).status).toBe(404)
    const code = await criar(app)
    const r = await app.request(`/autodash/v4/sala/${code}/turn`)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ iceServers: [] })
  })

  test("com a chave, pede ao Cloudflare e limpa a resposta", async () => {
    let pedido: { url: string; corpo: string; auth: string } | null = null
    const falso = (async (url: string, o: RequestInit) => {
      pedido = { url, corpo: String(o.body), auth: (o.headers as Record<string, string>).Authorization }
      return new Response(JSON.stringify({ iceServers: [{ urls: ["stun:stun.cloudflare.com:3478"] }, { urls: ["turn:turn.cloudflare.com:3478?transport=udp", "http://mal"], username: "u", credential: "c" }, { urls: 3 }] }), { status: 201 })
    }) as unknown as typeof fetch
    const app = rotasV4(repoMemoria(), turnDoAmbiente({ CLOUDFLARE_TURN_KEY_ID: "id1", CLOUDFLARE_TURN_KEY_TOKEN: "k1segredo" }, falso))
    const code = await criar(app)
    const j = (await (await app.request(`/autodash/v4/sala/${code}/turn`)).json()) as { iceServers: unknown[] }
    expect(j.iceServers).toEqual([{ urls: ["stun:stun.cloudflare.com:3478"] }, { urls: ["turn:turn.cloudflare.com:3478?transport=udp"], username: "u", credential: "c" }])
    expect(pedido!.url).toBe("https://rtc.live.cloudflare.com/v1/turn/keys/id1/credentials/generate-ice-servers")
    expect(pedido!.auth).toBe("Bearer k1segredo")
    expect(JSON.parse(pedido!.corpo)).toEqual({ ttl: TURN_TTL })
  })

  test("Cloudflare fora do ar: lista vazia, sem quebrar", async () => {
    const falso = (async () => { throw new Error("rede") }) as unknown as typeof fetch
    const app = rotasV4(repoMemoria(), turnDoAmbiente({ CLOUDFLARE_TURN_KEY_ID: "id1", CLOUDFLARE_TURN_KEY_TOKEN: "k" }, falso))
    const code = await criar(app)
    expect(await (await app.request(`/autodash/v4/sala/${code}/turn`)).json()).toEqual({ iceServers: [] })
  })
})

// ── sala de sorteio (estudo 22): achar a sala aberta, sem migração (a tabela das salas) ──
describe("sala de sorteio", () => {
  const criarSorteio = async (app: ReturnType<typeof rotasV4>, hostId: string, fisica = 7) =>
    ((await (await json(app, "/autodash/v4/sala", { hostId, fisica, pista: "sorteio", voltas: 3 })).json()) as { code: string }).code
  const procurar = async (app: ReturnType<typeof rotasV4>, fisica = 7) =>
    ((await (await app.request(`/autodash/v4/sorteio?fisica=${fisica}`)).json()) as { code: string | null }).code

  test("acha a mais antiga da mesma física; sala comum e outra física não entram", async () => {
    let agora = 1_000_000
    const app = rotasV4(repoMemoria(() => agora))
    expect(await procurar(app)).toBeNull()
    await json(app, "/autodash/v4/sala", { hostId: "host-comum-01", fisica: 7, pista: "proto-1", voltas: 3 })
    await criarSorteio(app, "host-outra-fis", 8)
    expect(await procurar(app)).toBeNull()
    const primeira = await criarSorteio(app, "host-sorteio-1")
    agora += 1000
    await criarSorteio(app, "host-sorteio-2")
    expect(await procurar(app)).toBe(primeira)
    expect(await procurar(app, 8)).not.toBeNull()
  })

  test("some ao fechar (a votação fecha) e quando passa do prazo", async () => {
    let agora = 1_000_000
    const app = rotasV4(repoMemoria(() => agora))
    const code = await criarSorteio(app, "host-sorteio-1")
    expect((await json(app, `/autodash/v4/sala/${code}/fechar`, { hostId: "host-sorteio-1" })).status).toBe(200)
    expect(await procurar(app)).toBeNull()
    await criarSorteio(app, "host-sorteio-2")
    agora += SORTEIO.vale * 1000 + 1
    expect(await procurar(app)).toBeNull()
  })

  test("física inválida: 400", async () => {
    const app = rotasV4(repoMemoria())
    expect((await app.request("/autodash/v4/sorteio?fisica=x")).status).toBe(400)
    expect((await app.request("/autodash/v4/sorteio")).status).toBe(400)
  })
})
