// Anexo da frente 4: carga, quadros reais, CPU lento, GPU por software, lixo e áudio.
// Não muda código do jogo. Abre o Edge sem janela e fala o protocolo de depuração.
//
// Uso (na raiz do Autohub):
//   npm --prefix web-garagem run build            (ou `npx vite build --outDir <pasta>`)
//   node docs/specs/autodash/estudos-v5/anexos/04-medir.mjs <pasta-do-dist>
// O jogo em modo dev precisa estar em http://localhost:5174 (ou AUTODASH_URL).
import { spawn } from "node:child_process"
import { createServer } from "node:http"
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, extname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { brotliCompressSync } from "node:zlib"

const DEV = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(process.argv[2] ?? "web-garagem/dist")
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- servidor do build, com brotli como em produção ----------
const TIPOS = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".mp3": "audio/mpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png" }
const servidor = createServer((q, r) => {
  const caminho = join(DIST, decodeURIComponent(q.url.split("?")[0]))
  const arq = caminho.startsWith(DIST) && existsSync(caminho) && statSync(caminho).isFile() ? caminho : join(DIST, "index.html")
  let corpo = readFileSync(arq)
  const cab = { "content-type": TIPOS[extname(arq)] ?? "application/octet-stream", "cache-control": "no-store" }
  if (/\.(js|css|html|json|svg)$/.test(arq)) { corpo = brotliCompressSync(corpo); cab["content-encoding"] = "br" }
  r.writeHead(200, cab); r.end(corpo)
})
await new Promise((r) => servidor.listen(0, "127.0.0.1", r))
const PROD = `http://localhost:${servidor.address().port}`

// ---------- navegador ----------
async function abrir(porta, extras) {
  const perfil = mkdtempSync(join(tmpdir(), "04-edge-"))
  const proc = spawn(NAVEGADOR, ["--headless=new", `--remote-debugging-port=${porta}`, `--user-data-dir=${perfil}`, "--no-first-run", "--enable-precise-memory-info", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--window-size=1280,720", ...extras, "about:blank"], { stdio: "ignore" })
  let alvo
  for (let k = 0; k < 60 && !alvo; k++) {
    await espera(200)
    try { alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((t) => t.type === "page") } catch { /* subindo */ }
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m); pend.delete(m.id) }
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const avaliar = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error ?? m.result.exceptionDetails.exception?.description))
    return m.result.result.value
  }
  await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Runtime.enable")
  return { cdp, avaliar, fechar: () => { ws.close(); proc.kill() } }
}

// injetado antes da página: primeiro desenho 3D e tarefas longas
const SONDA = `
window.__s = { desenho: null, longas: [] };
for (const n of ["drawElements","drawArrays"]) { const o = WebGL2RenderingContext.prototype[n];
  WebGL2RenderingContext.prototype[n] = function (...a) { window.__s.desenho ??= performance.now(); return o.apply(this, a) } }
new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__s.longas.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: "longtask", buffered: true });
`

async function carga(nav, { cpu, mbps, rtt }) {
  await nav.cdp("Network.setCacheDisabled", { cacheDisabled: true })
  await nav.cdp("Network.setBypassServiceWorker", { bypass: true })
  await nav.cdp("Network.emulateNetworkConditions", { offline: false, latency: rtt, downloadThroughput: mbps ? mbps * 125000 : -1, uploadThroughput: -1 })
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
  await nav.cdp("Page.navigate", { url: "about:blank" })
  await nav.cdp("Page.navigate", { url: `${PROD}/autodash/v4` })
  for (let k = 0; k < 300; k++) { await espera(100); try { if (await nav.avaliar("window.__s?.desenho != null")) break } catch { /* navegando */ } }
  await espera(2000)
  return nav.avaliar(`(() => {
    const r = performance.getEntriesByType("resource")
    const nav = performance.getEntriesByType("navigation")[0]
    return { primeiro_desenho_ms: Math.round(__s.desenho), transferido_KB: Math.round((r.reduce((a, e) => a + e.encodedBodySize, 0) + nav.encodedBodySize) / 1024),
      tarefas_longas_ms: __s.longas.map((l) => l[1]), arquivos: r.map((e) => [e.name.split("/").pop(), Math.round(e.encodedBodySize / 1024)]).filter((a) => a[1] > 0) }
  })()`)
}

/** Roda o laço de verdade do jogo com o piloto automático e mede os intervalos entre quadros. */
async function quadros(nav, { cpu, tela, pista, segundos = 8 }) {
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
  await nav.cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await nav.cdp("Emulation.setDeviceMetricsOverride", { width: tela.w, height: tela.h, deviceScaleFactor: tela.dpr, mobile: !!tela.toque })
  await nav.cdp("Page.navigate", { url: `${DEV}/favicon.svg` })
  await espera(300)
  await nav.avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "${pista}")`)
  await nav.cdp("Page.navigate", { url: `${DEV}/autodash/v4` })
  for (let k = 0; k < 150; k++) { await espera(200); try { if (await nav.avaliar("!!globalThis.__v4")) break } catch { /* navegando */ } }
  await nav.avaliar(`(async () => {
    const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), L = await import("/src/game/autodash/v4/linha.ts")
    const t = L.linhaDeCorrida(j.pista), v = L.perfil(t, j.def, { fator: 0.85 })
    j.autopiloto = (w) => P.comandar(w, { trajeto: t, alvo: (_, i) => v[i] })
  })()`)
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
  await espera(5000) // semáforo e a escala automática se acomodando
  return nav.avaliar(`new Promise((fim) => {
    const j = __v4, dts = [], lixo = { KB: 0, coletas: 0 }
    let ant = 0, mem = performance.memory.usedJSHeapSize
    const t0 = performance.now(), sim0 = j.estado.mundo.t
    const f = (t) => {
      if (ant) dts.push(t - ant); ant = t
      const m = performance.memory.usedJSHeapSize
      if (m > mem) lixo.KB += (m - mem) / 1024; else if (mem - m > 500000) lixo.coletas++
      mem = m
      if (performance.now() - t0 < ${segundos * 1000}) return requestAnimationFrame(f)
      const s = [...dts].sort((a, b) => a - b), q = (p) => +s[Math.floor((s.length - 1) * p)].toFixed(1)
      const seg = (performance.now() - t0) / 1000
      fim({ fps: +(dts.length / seg).toFixed(1), mediana_ms: q(0.5), p95_ms: q(0.95), p99_ms: q(0.99), pior_ms: q(1),
        quadros_acima_20ms_pct: +(100 * dts.filter((d) => d > 20).length / dts.length).toFixed(1),
        custo_medido_pelo_jogo_ms: +(j.custo.reduce((a, b) => a + b, 0) / Math.max(1, j.custo.length)).toFixed(2),
        escala: +j.cena.escala.toFixed(2), buffer: j.gl.width + "x" + j.gl.height, hud: j.hud.canvas.width + "x" + j.hud.canvas.height,
        jogo_andou_pct: Math.round(100 * (j.estado.mundo.t - sim0) / seg),
        lixo_KB_por_quadro: +(lixo.KB / dts.length).toFixed(1), coletas: lixo.coletas, heap_MB: Math.round(mem / 1048576) })
    }
    requestAnimationFrame(f)
  })`)
}

async function extras(nav) {
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
  await nav.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "h", code: "KeyH", windowsVirtualKeyCode: 72 })
  await nav.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "h", code: "KeyH", windowsVirtualKeyCode: 72 })
  await espera(4000)
  return nav.avaliar(`(() => {
    const j = __v4, c = j.estado.mundo.carro
    const som = performance.getEntriesByType("resource").filter((e) => /autodash\\/som|worklet/.test(e.name)).map((e) => [e.name.split("/").pop().split("?")[0], Math.round(e.decodedBodySize / 1024)])
    let us = null
    if (j.som) { const t = performance.now(); for (let k = 0; k < 2000; k++) { j.som.atualizar(c, { gas: 1, zebra: 0, grama: 0, brita: 0, impacto: 0, ar: 30 }); j.som.rival(j.somDoRival()) } us = +((performance.now() - t) / 2).toFixed(1) }
    // quantas malhas sobrariam por carro juntando as que têm o mesmo pai e o mesmo material
    const rodas = new Set(j.cena.carro.userData.rodas)
    const conta = (g) => { let malhas = 0; const juntas = new Set(); g.traverse((o) => { if (!o.isMesh && !o.isSprite) return; let v = o; while (v) { if (!v.visible) return; if (v === g) break; v = v.parent } malhas++; juntas.add((rodas.has(o) ? o.uuid : o.parent.uuid) + o.material.uuid) }); return { malhas, apos_juntar: juntas.size } }
    return { som_ligado: !!j.som, motor: j.motor, arquivos_de_som: som, us_por_quadro_no_fio_principal: us, carro_do_jogador: conta(j.cena.carro), rival: j.cena.rivais[0] ? conta(j.cena.rivais[0]) : null }
  })()`)
}

const saida = { quando: new Date().toISOString(), carga: [], quadros: [], extras: null }
const GPU = ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"]
const SOFT = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
const PC = { w: 1280, h: 720, dpr: 1 }, FHD = { w: 1920, h: 1080, dpr: 1 }, CEL = { w: 844, h: 390, dpr: 3, toque: true }
const grava = () => writeFileSync(join(AQUI, "04-medidas.json"), JSON.stringify(saida, null, 1))
let nav
try {
  nav = await abrir(9344, GPU)
  saida.gpu = await nav.avaliar(`(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL) })()`)
  await nav.cdp("Page.addScriptToEvaluateOnNewDocument", { source: SONDA })
  for (const c of [{ cpu: 1, mbps: 0, rtt: 0 }, { cpu: 1, mbps: 10, rtt: 40 }, { cpu: 4, mbps: 10, rtt: 40 }, { cpu: 4, mbps: 1.6, rtt: 150 }]) {
    saida.carga.push({ ...c, ...(await carga(nav, c)) }); grava(); console.log("carga", JSON.stringify(saida.carga.at(-1)))
  }
  nav.fechar()
  nav = await abrir(9345, GPU)
  for (const pista of ["serra", "proto-1"]) for (const [nome, tela] of [["1280x720", PC], ["1920x1080", FHD], ["celular 844x390@3", CEL]]) for (const cpu of [1, 4, 6]) {
    if (pista === "proto-1" && (nome !== "1280x720" || cpu === 6)) continue
    saida.quadros.push({ gpu: "radeon", pista, tela: nome, cpu, ...(await quadros(nav, { cpu, tela, pista })) }); grava(); console.log("quadros", JSON.stringify(saida.quadros.at(-1)))
  }
  await quadros(nav, { cpu: 1, tela: PC, pista: "serra", segundos: 1 })
  saida.extras = await extras(nav); grava(); console.log("extras", JSON.stringify(saida.extras))
  nav.fechar()
  nav = await abrir(9346, SOFT)
  for (const [nome, tela] of [["1280x720", PC], ["celular 844x390@3", CEL]]) {
    saida.quadros.push({ gpu: "software (SwiftShader)", pista: "serra", tela: nome, cpu: 1, ...(await quadros(nav, { cpu: 1, tela, pista: "serra", segundos: 12 })) }); grava(); console.log("quadros", JSON.stringify(saida.quadros.at(-1)))
  }
} finally {
  nav?.fechar()
  servidor.close()
}
