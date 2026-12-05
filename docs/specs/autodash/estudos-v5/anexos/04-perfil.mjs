// Anexo da frente 4 (parte 2): o que gasta a CPU lenta (A/B e perfil) e quem gera lixo.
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


const nav = await abrir(9348, ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
const saida = { quando: new Date().toISOString(), ab: [], perfil: null, lixo: null, escala_fixa: [] }
try {
  await nav.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  await nav.cdp("Page.navigate", { url: `${DEV}/favicon.svg` }); await espera(300)
  await nav.avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "serra")`)
  await nav.cdp("Page.navigate", { url: `${DEV}/autodash/v4` })
  for (let k = 0; k < 150; k++) { await espera(200); try { if (await nav.avaliar("!!globalThis.__v4")) break } catch {} }
  await nav.avaliar(`(async () => {
    const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), L = await import("/src/game/autodash/v4/linha.ts")
    const t = L.linhaDeCorrida(j.pista), v = L.perfil(t, j.def, { fator: 0.85 })
    j.autopiloto = (w) => P.comandar(w, { trajeto: t, alvo: (_, i) => v[i] })
    window.__a = j.autopiloto
    // chama os pedaços à mão, com o laço parado, para medir só CPU
    cancelAnimationFrame(j.raf); j.raf = -1; j.largada = null
  })()`)
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: 4 })
  const MEDIDA = `(() => {
    const j = __v4, c = j.cena, o = c.desenhar.bind(c); let tc = 0
    c.desenhar = (...a) => { const t = performance.now(); o(...a); tc = performance.now() - t }
    const f = [], cena = [], hud = []
    for (let k = 0; k < 300; k++) { const a = performance.now(); j.passos(4); const b = performance.now(); const ms = j.desenhar(1 / 60); if (k >= 60) { f.push(b - a); cena.push(tc); hud.push(ms - tc) } if (k % 20 === 19) c.renderer.getContext().finish() }
    c.desenhar = o
    const med = (l) => +[...l].sort((x, y) => x - y)[l.length >> 1].toFixed(2)
    return { fisica_4_passos: med(f), cena_3d: med(cena), hud: med(hud) }
  })()`
  const CASOS = [
    ["como está", ""],
    ["sem retrovisor", "j.cena.retrovisorLigado = false"],
    ["sem rivais", "j.rivaisLigados = false; j.criarRivais()"],
    ["sem linha de corrida", "j.cena.linhaVisivel = false"],
    ["sem painel de teclas e ajuda", "j.mostrarTeclas = false; j.mostrarAjuda = false"],
    ["HUD sem sombra de texto", "const x = j.hud; Object.defineProperty(x, 'shadowBlur', { configurable: true, set() {}, get() { return 0 } })"],
  ]
  for (const [nome, js] of CASOS) {
    await nav.avaliar(`(() => { const j = __v4; delete j.hud.shadowBlur; j.cena.retrovisorLigado = true; j.cena.linhaVisivel = true; j.mostrarTeclas = true; j.mostrarAjuda = true; j.rivaisLigados = true; j.criarRivais(); ${js} })()`)
    await nav.avaliar(MEDIDA)
    saida.ab.push({ caso: nome, ...(await nav.avaliar(MEDIDA)) }); console.log(JSON.stringify(saida.ab.at(-1)))
  }
  await nav.avaliar(`(() => { const j = __v4; delete j.hud.shadowBlur; j.cena.retrovisorLigado = true; j.mostrarTeclas = true; j.mostrarAjuda = true })()`)

  // perfil de CPU: tempo próprio por função
  await nav.cdp("Profiler.enable"); await nav.cdp("Profiler.setSamplingInterval", { interval: 200 }); await nav.cdp("Profiler.start")
  for (let k = 0; k < 3; k++) await nav.avaliar(MEDIDA)
  const p = (await nav.cdp("Profiler.stop")).result.profile
  const proprio = new Map(), nos = new Map(p.nodes.map((n) => [n.id, n]))
  p.samples.forEach((id, i) => { const f = nos.get(id).callFrame, k = `${f.functionName || "(anônima)"} ${f.url.split("/").pop().split("?")[0]}`; proprio.set(k, (proprio.get(k) ?? 0) + (p.timeDeltas[i] || 0)) })
  const total = [...proprio.values()].reduce((a, b) => a + b, 0)
  saida.perfil = [...proprio].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => [k, +(100 * v / total).toFixed(1)])
  console.log(JSON.stringify(saida.perfil))

  // lixo: quem aloca (amostragem de heap, contando o que já foi coletado)
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
  await nav.cdp("HeapProfiler.enable")
  await nav.cdp("HeapProfiler.startSampling", { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
  for (let k = 0; k < 4; k++) await nav.avaliar(MEDIDA)
  const h = (await nav.cdp("HeapProfiler.stopSampling")).result.profile
  const por = new Map()
  const anda = (n) => { const f = n.callFrame, k = `${f.functionName || "(anônima)"} ${f.url.split("/").pop().split("?")[0]}:${f.lineNumber + 1}`; por.set(k, (por.get(k) ?? 0) + n.selfSize); n.children.forEach(anda) }
  anda(h.head)
  const soma = [...por.values()].reduce((a, b) => a + b, 0)
  saida.lixo = { KB_por_quadro: +(soma / 1024 / 1200).toFixed(1), maiores_pct: [...por].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, +(100 * v / soma).toFixed(1)]) }
  console.log(JSON.stringify(saida.lixo))

  // com a CPU 4× mais lenta, a resolução muda o custo de CPU?
  await nav.cdp("Emulation.setCPUThrottlingRate", { rate: 4 })
  for (const e of [1, 0.5]) {
    await nav.avaliar(`__v4.cena.escala = ${e}; __v4.ajustar()`)
    await nav.avaliar(MEDIDA)
    saida.escala_fixa.push({ escala: e, ...(await nav.avaliar(MEDIDA)) }); console.log(JSON.stringify(saida.escala_fixa.at(-1)))
  }
  writeFileSync(join(AQUI, "04-medidas-perfil.json"), JSON.stringify(saida, null, 1))
} finally {
  nav.fechar(); servidor.close()
}
