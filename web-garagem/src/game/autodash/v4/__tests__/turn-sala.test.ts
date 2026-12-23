// O TURN da sala (23/12): com a lista da API, entra junto do STUN; sem ela, o STUN de sempre.
import { describe, expect, it } from "vitest"
import { CONFIG_RTC, STUN, configDaSala } from "../online/rtc"

const resp = (corpo: unknown, status = 200) => (async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch

describe("configDaSala", () => {
  it("com o TURN da API, STUN e TURN juntos", async () => {
    const turn = { urls: ["turn:turn.cloudflare.com:3478?transport=udp"], username: "u", credential: "c" }
    expect(await configDaSala("ABCD", resp({ iceServers: [turn] }))).toEqual({ iceServers: [{ urls: STUN }, turn] })
  })
  it("sem chave, erro ou API fora: o STUN de sempre", async () => {
    expect(await configDaSala("ABCD", resp({ iceServers: [] }))).toBe(CONFIG_RTC)
    expect(await configDaSala("ABCD", resp({ error: "x" }, 404))).toBe(CONFIG_RTC)
    expect(await configDaSala("ABCD", (async () => { throw new Error("rede") }) as unknown as typeof fetch)).toBe(CONFIG_RTC)
    expect(await configDaSala("ABCD", resp({ iceServers: [{ nada: 1 }] }))).toBe(CONFIG_RTC)
  })
  it("pede a rota da sala", async () => {
    let url = ""
    await configDaSala("AB CD", (async (u: string) => { url = u; return new Response("{}") }) as unknown as typeof fetch)
    expect(url).toBe("/api/autodash/v4/sala/AB%20CD/turn")
  })
})
