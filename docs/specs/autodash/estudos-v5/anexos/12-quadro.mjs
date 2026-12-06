// Estudo 12 (bots): o quadro com 3 e 7 rivais páreo na Serra, CPU 1× e 4× (método do 10-medir.mjs).
// Uso (na raiz do Autohub, dev server em :5174): node docs/specs/autodash/estudos-v5/anexos/12-quadro.mjs [pista]
// (ROTULO=nome marca a rodada). Grava 12-quadro.json ao lado. Node 22+, Chrome.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const PISTA = process.argv[2] ?? "serra-longa"
const PORTA = 9383, SEG = 8
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const MODOS = { rivais3: { rivais: "pareo", transito: "0", quantos: "3" }, rivais7: { rivais: "pareo", transito: "0", quantos: "7" } }

const perfil = mkdtempSync(join(tmpdir(), "e12-"))
const proc = spawn(NAVEGADOR, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, "--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--enable-precise-memory-info", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--window-size=1280,720", "about:blank"], { stdio: "ignore" })
let ws
const erros = []
try {
  let alvo
  for (let k = 0; k < 60 && !alvo; k++) { await espera(200); try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).find((t) => t.type === "page") } catch { /* subindo */ } }
  ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description)
    pend.get(m.id)?.(m); pend.delete(m.id)
  }
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const avaliar = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error ?? m.result.exceptionDetails.exception?.description))
    return m.result.result.value
  }
  await cdp("Page.enable"); await cdp("Runtime.enable")
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })

  /** Abre o jogo no modo, já passando do lobby, com o piloto da disputa no lugar do teclado. */
  async function abrir(modo) {
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
    await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
    const m = MODOS[modo]
    await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "${PISTA}"); localStorage.setItem("autodash_v4_rivais", "${m.rivais}"); localStorage.setItem("autodash_v4_transito", "${m.transito}"); localStorage.setItem("autodash_v4_semente", "1"); localStorage.setItem("autodash_v4_quantos", "${m.quantos}"); localStorage.setItem("autodash_v4_largada", "ultimo")`)
    await cdp("Page.navigate", { url: `${BASE}/autodash/v4` })
    for (let k = 0; k < 150; k++) {
      await espera(200)
      try { if (await avaliar("!!globalThis.__v4?.cena")) break; await avaliar(`(() => { const b = [...document.querySelectorAll("button")].find((b) => /correr/i.test(b.textContent)); b?.click() })()`) } catch { /* navegando */ }
    }
    await espera(1500)
    // o jogador: a mente da disputa (segue, emparelha e passa quem vai mais devagar), sem erro
    await avaliar(`(async () => {
      // funções puras: o módulo pode ser outra cópia do do jogo sem problema
      const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), D = await import("/src/game/autodash/v4/disputa.ts"), L = await import("/src/game/autodash/v4/linha.ts")
      const t = L.linhaGuardada(j.pista), v = L.perfilGuardado(t, j.def, 0.86)
      const m = D.novaMente(t, v, 0.86, { constancia: 0, erro: 0, agressao: 0.7 }, 1, j.estado.mundo.carro, 0)
      j.autopiloto = (w) => {
        const outros = [...(j.transito?.carros ?? []), ...j.rivais]
        return P.comandar(D.conduzir(m, w, [w, ...outros], j.pista, 1 / 240), m.piloto)
      }
      j.largada = null
      const o = j.desenhar.bind(j); window.__ch = []
      j.desenhar = (dt) => { const inf = j.cena.renderer.info; inf.autoReset = false; inf.reset(); const ms = o(dt); __ch.push(inf.render.calls); return ms }
    })()`)
  }

  const quadros = []
  for (const modo of Object.keys(MODOS)) for (const cpu of [1, 4]) {
    await abrir(modo)
    await cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
    await espera(4000)
    const q = await avaliar(`new Promise((fim) => {
      const j = __v4, dts = []
      let ant = 0; __ch.length = 0
      const t0 = performance.now(), sim0 = j.estado.mundo.t
      const f = (t) => {
        if (ant) dts.push(t - ant); ant = t
        if (performance.now() - t0 < ${SEG * 1000}) return requestAnimationFrame(f)
        const s = [...dts].sort((a, b) => a - b), q = (p) => +s[Math.floor((s.length - 1) * p)].toFixed(1), seg = (performance.now() - t0) / 1000
        fim({ fps: +(dts.length / seg).toFixed(1), mediana_ms: q(0.5), p95_ms: q(0.95), pior_ms: q(1),
          custo_ms: +(j.custo.reduce((a, b) => a + b, 0) / Math.max(1, j.custo.length)).toFixed(2), escala: +j.cena.escala.toFixed(2),
          retrovisor: j.cena.retrovisorLigado, jogo_andou_pct: Math.round(100 * (j.estado.mundo.t - sim0) / seg),
          chamadas_media: Math.round(__ch.reduce((a, b) => a + b, 0) / __ch.length), chamadas_pico: Math.max(...__ch), chamadas_p95: [...__ch].sort((a, b) => a - b)[Math.floor(__ch.length * 0.95)], acima_180_pct: +(100 * __ch.filter((c) => c > 180).length / __ch.length).toFixed(1), chamadas_quando_pico: __ch.indexOf(Math.max(...__ch)) + '/' + __ch.length,
          transito: j.transito?.carros.length ?? 0, rivais: j.rivais.length })
      }
      requestAnimationFrame(f)
    })`)
    const r = { pista: PISTA, modo, cpu, ...q }
    quadros.push(r); console.log(JSON.stringify(r))
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
  }

  const arq = join(AQUI, "12-quadro.json"), tudo = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : []
  tudo.push({ quando: new Date().toISOString(), rotulo: process.env.ROTULO ?? "", quadros, erros })
  writeFileSync(arq, JSON.stringify(tudo, null, 1))
  if (erros.length) console.log("ERROS:", erros)
} finally {
  ws?.close()
  proc.kill()
}
