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
  // conta quantas vezes o Three refaz os parâmetros de programa por quadro
  const CASOS = [
    ["como está", ""],
    ["espelho no mesmo espaço de cor da tela", "j.cena.retroAlvo.isXRRenderTarget = true"],
    ["linha de corrida em passada única", "j.cena.linhaMesh.material.forceSinglePass = true"],
    ["os dois acima", "j.cena.retroAlvo.isXRRenderTarget = true; j.cena.linhaMesh.material.forceSinglePass = true"],
    ["sem retrovisor", "j.cena.retrovisorLigado = false"],
    ["sem rivais", "j.rivaisLigados = false; j.criarRivais()"],
    ["HUD sem sombra de texto", "Object.defineProperty(j.hud, 'shadowBlur', { configurable: true, set() {}, get() { return 0 } })"],
    ["sem painel de teclas e ajuda", "j.mostrarTeclas = false; j.mostrarAjuda = false"],
  ]
  const LIMPA = `delete j.hud.shadowBlur; j.cena.retrovisorLigado = true; j.mostrarTeclas = true; j.mostrarAjuda = true; j.cena.retroAlvo.isXRRenderTarget = false; j.cena.linhaMesh.material.forceSinglePass = false; if (!j.rivais.length) { j.rivaisLigados = true; j.criarRivais() }`
  for (let k = 0; k < 4; k++) await nav.avaliar(MEDIDA) // aquece
  const res = CASOS.map(() => [])
  for (let rodada = 0; rodada < 5; rodada++) for (let k = 0; k < CASOS.length; k++) {
    const i = rodada % 2 ? CASOS.length - 1 - k : k
    await nav.avaliar(`(() => { const j = __v4; ${LIMPA}; j.recomecar(); j.largada = null; ${CASOS[i][1]} })()`)
    await nav.avaliar(MEDIDA)
    res[i].push(await nav.avaliar(MEDIDA))
  }
  const meio = (l) => [...l].sort((a, b) => a - b)[l.length >> 1]
  saida.ab = CASOS.map(([caso], i) => ({ caso, cena_3d: meio(res[i].map((r) => r.cena_3d)), cena_rodadas: res[i].map((r) => r.cena_3d), hud: meio(res[i].map((r) => r.hud)), fisica_4_passos: meio(res[i].map((r) => r.fisica_4_passos)) }))
  for (const r of saida.ab) console.log(JSON.stringify(r))
  // programas refeitos: perfil curto com e sem o ajuste
  saida.refeitos = []
  for (const i of [0, 3]) {
    await nav.avaliar(`(() => { const j = __v4; ${LIMPA}; ${CASOS[i][1]} })()`); await nav.avaliar(MEDIDA)
    await nav.cdp("Profiler.enable"); await nav.cdp("Profiler.setSamplingInterval", { interval: 200 }); await nav.cdp("Profiler.start")
    for (let k = 0; k < 3; k++) await nav.avaliar(MEDIDA)
    const p = (await nav.cdp("Profiler.stop")).result.profile, nos = new Map(p.nodes.map((n) => [n.id, n]))
    let tot = 0, prog = 0, uni = 0
    p.samples.forEach((id, n) => { const f = nos.get(id).callFrame.functionName, d = p.timeDeltas[n] || 0; if (f === "(idle)") return; tot += d; if (/getParameters|getProgram|setupLights|needsProgramChange/.test(f)) prog += d; if (/^uniform/.test(f)) uni += d })
    saida.refeitos.push({ caso: CASOS[i][0], programas_refeitos_pct: +(100 * prog / tot).toFixed(1), envio_de_uniforms_pct: +(100 * uni / tot).toFixed(1) })
    console.log(JSON.stringify(saida.refeitos.at(-1)))
  }
  writeFileSync(join(AQUI, "04-medidas-ab.json"), JSON.stringify(saida, null, 1))
} finally {
  nav.fechar(); servidor.close()
}
