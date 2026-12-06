// Estudo 11 (pistas longas): prints do Circuito do Planalto e do lobby com as 4 pistas.
// Método do D3-medir.mjs (Cena3D própria, carro do jogador e 3 rivais em posição fixa).
// Uso (na raiz do Autohub, dev server em :5174): node docs/specs/autodash/estudos-v5/anexos/11-prints.mjs
// Grava anexos/11-*.jpg. Node 22+, Chrome.
import { spawn } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url)), PORTA = 9391

/** Roda dentro da página (aberta em /@vite/client, sem o jogo). */
async function naPagina() {
  const fonte = await (await fetch("/src/game/autodash/v4/render3d.ts")).text()
  const dep = (re) => fonte.match(re)[1]
  const { Cena3D } = await import("/src/game/autodash/v4/render3d.ts")
  const { PISTAS, montarPista, pontoLateral } = await import(dep(/from "(\/src\/game\/autodash\/v4\/pista\.ts[^"]*)"/))
  const { CARRO_TESTE, novoCarro } = await import(dep(/from "(\/src\/game\/autodash\/v4\/carro\.ts[^"]*)"/))
  let atual = null
  function montar(idPista) {
    if (atual) { atual.cena.encerrar?.() ?? atual.cena.destruir(); atual.canvas.remove() }
    const canvas = document.createElement("canvas")
    document.body.replaceChildren(canvas)
    const pista = montarPista(PISTAS.find((p) => p.id === idPista))
    const cena = new Cena3D(canvas, pista, CARRO_TESTE)
    cena.tamanho(1280, 720)
    cena.renderer.setPixelRatio(1)
    cena.montarRivais([{ nome: "Ana", pintura: 1 }, { nome: "Beto", pintura: 2 }, { nome: "Caio", pintura: 3 }])
    atual = { cena, canvas, pista }
  }
  function carroEm(p, i, lado, kmh) {
    const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado)
    const c = novoCarro(CARRO_TESTE, q.x, q.y, p.rumo[j] + 0.08 * Math.sign(lado))
    c.vx = kmh / 3.6
    return { c, i: j }
  }
  function foto(idPista, nome, antes, modo) {
    if (atual?.pista.def.id !== idPista) montar(idPista)
    const { cena, pista } = atual
    const c = pista.curvas.find((q) => q.nome === nome) ?? pista.retas.find((q) => q.nome === nome)
    const i = c ? (c.ini - antes + pista.n) % pista.n : antes
    cena.modoCamera = modo
    for (let k = 0; k < 2; k++) {
      const eu = carroEm(pista, i, -1.5, 150), a = carroEm(pista, i + 14, 2.5, 150), b = carroEm(pista, i + 30, -2, 150), d = carroEm(pista, i + 48, 1, 150)
      cena.desenharRivais([a.c, b.c, d.c], 1, [a.i, b.i, d.i])
      cena.desenhar(eu.c, false, null, 1, eu.i)
    }
    return atual.canvas.toDataURL("image/jpeg", 0.85).split(",")[1]
  }
  window.__e11 = { foto }
  return "ok"
}

const perfil = mkdtempSync(join(tmpdir(), "e11p-"))
const proc = spawn(NAVEGADOR, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, "--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--mute-audio", "--window-size=1280,720", "about:blank"], { stdio: "ignore" })
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
let ws
try {
  let alvo
  for (let k = 0; k < 60 && !alvo; k++) { await espera(200); try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).find((t) => t.type === "page") } catch { /* subindo */ } }
  ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pend = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m); pend.delete(m.id) }
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const avaliar = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error ?? m.result.exceptionDetails, null, 1))
    return m.result.result.value
  }
  await cdp("Runtime.enable"); await cdp("Page.enable")
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  // o lobby com as 4 pistas, o Planalto escolhido
  await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
  await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "planalto")`)
  await cdp("Page.navigate", { url: `${BASE}/autodash/v4` }); await espera(4000)
  const lobby = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 85 })
  writeFileSync(join(AQUI, "11-lobby.jpg"), Buffer.from(lobby.result.data, "base64")); console.log("11-lobby.jpg")
  // a pista
  await cdp("Page.navigate", { url: `${BASE}/@vite/client` }); await espera(1500)
  await avaliar(`(${naPagina})()`)
  const FOTOS = [
    ["largada", "Reta dos Boxes", -60, 0], ["reta", "Gancho do Alto", 420, 0], ["gancho", "Gancho do Alto", 70, 0],
    ["descida", "Descida Grande", 60, 2], ["curva-longa", "Curva Longa", -40, 0], ["rio", "Reta do Rio", -80, 0],
    ["ponte", "Curva da Ponte", 90, 0], ["cotovelo", "Cotovelo", 120, 1],
  ]
  for (const [nome, ref, antes, modo] of FOTOS) {
    const img = await avaliar(`window.__e11.foto("planalto", ${JSON.stringify(ref)}, ${antes}, ${modo})`)
    writeFileSync(join(AQUI, `11-planalto-${nome}.jpg`), Buffer.from(img, "base64")); console.log(`11-planalto-${nome}.jpg`)
  }
} finally {
  ws?.close()
  proc.kill()
}
