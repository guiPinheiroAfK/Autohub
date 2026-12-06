// Estudo 10 (trânsito): o modo Trânsito no jogo de verdade, sem mudar nenhum arquivo.
// 1) Quadro real com piloto automático, CPU 1× e 4× mais lenta, em três modos na mesma pista:
//    contra o relógio, rivais páreo e trânsito. Chamadas de desenho por quadro (média e pico).
//    Método do 11-medir.mjs (que veio do D3-medir.mjs e do A3-medir.mjs).
// 2) A prova inteira (3 voltas) pelo `passos()` do jogo, sem desenhar: o jogador é guiado pela
//    mente dos rivais (disputa.ts), que passa o trânsito como passa rivais. Conta voltas,
//    pontos, toques, o carro do trânsito mais tempo parado e o recorde salvo.
//
// Uso (na raiz do Autohub, dev server em :5174): node docs/specs/autodash/estudos-v5/anexos/10-medir.mjs [pista]
// Grava em 10-medidas.json, ao lado deste arquivo. Node 22+, Chrome.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const PISTA = process.argv[2] ?? "serra-longa"
const PORTA = 9382, SEG = 8
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const MODOS = { livre: { rivais: "0", transito: "0" }, rivais: { rivais: "pareo", transito: "0" }, transito: { rivais: "0", transito: "1" } }

const perfil = mkdtempSync(join(tmpdir(), "e10-"))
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
    await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "${PISTA}"); localStorage.setItem("autodash_v4_rivais", "${m.rivais}"); localStorage.setItem("autodash_v4_transito", "${m.transito}"); localStorage.setItem("autodash_v4_semente", "1")`)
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
          chamadas_media: Math.round(__ch.reduce((a, b) => a + b, 0) / __ch.length), chamadas_pico: Math.max(...__ch),
          transito: j.transito?.carros.length ?? 0, rivais: j.rivais.length })
      }
      requestAnimationFrame(f)
    })`)
    const r = { pista: PISTA, modo, cpu, ...q }
    quadros.push(r); console.log(JSON.stringify(r))
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
  }

  // a prova inteira, pela física do jogo (sem desenhar): 3 voltas
  await abrir("transito")
  const prova = await avaliar(`(() => {
    const j = __v4
    cancelAnimationFrame(j.raf) // só a física: o laço de desenho para
    let presoMax = 0, n = 0, toques = 0, fundo = 0
    const C = j.longe
    const t0 = performance.now()
    while (!j.placar.fim && n < 600 * 240) {
      j.passos(24); n += 24
      for (const c of j.transito.carros) presoMax = Math.max(presoMax, c.parado)
    }
    const pl = j.placar
    return { voltas: pl.voltas.map((v) => +v.toFixed(2)), fim: pl.fim, pontos: pl.pontos, quase: pl.quase, passou: pl.passou, maior_combo: pl.maiorCombo,
      batidas: pl.batidas, preso_max_s: +presoMax.toFixed(2), repostos: j.transito.carros.reduce((a, c) => a + c.repostos, 0),
      resgates: j.transito.carros.reduce((a, c) => a + c.resgates, 0),
      recorde_salvo: localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("autodash_v4_transito_recorde")) ?? "") ,
      fisica_ms_por_s: +((performance.now() - t0) / (n / 240)).toFixed(2) }
  })()`)
  console.log("PROVA", JSON.stringify(prova))

  const arq = join(AQUI, "10-medidas.json"), tudo = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : []
  tudo.push({ quando: new Date().toISOString(), quadros, prova, erros })
  writeFileSync(arq, JSON.stringify(tudo, null, 1))
  if (erros.length) console.log("ERROS:", erros)
} finally {
  ws?.close()
  proc.kill()
}
