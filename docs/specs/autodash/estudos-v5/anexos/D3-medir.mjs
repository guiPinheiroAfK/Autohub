// D3 (ambiente como dado + Rua do Porto): prints fixos, comparação de pixels, custo do
// quadro com a cena parada e o quadro real do jogo. Método do B3-medir.mjs (Cena3D própria,
// carro em posição fixa, desenhar + readPixels) e do 04-medir.mjs (laço real com o piloto
// automático, CPU normal e 4× mais lenta).
//
// Uso (na raiz do Autohub, com o dev server em :5174; feche o jogo aberto antes, __v4.destruir()):
//   node docs/specs/autodash/estudos-v5/anexos/D3-medir.mjs prints <rotulo> <pasta>   PNG das duas pistas atuais
//   node docs/specs/autodash/estudos-v5/anexos/D3-medir.mjs comparar <pastaA> <pastaB>  pixels diferentes (> 30/255)
//   node docs/specs/autodash/estudos-v5/anexos/D3-medir.mjs porto                     JPG D3-porto-*.jpg + custo parado
//   node docs/specs/autodash/estudos-v5/anexos/D3-medir.mjs quadros [pista...]        laço real, CPU 1× e 4×
// Grava os números em D3-medidas.json, ao lado deste arquivo. Sem dependências (Node 22+).
import { spawn } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const [MODO, ...ARGS] = process.argv.slice(2)
const PORTA = 9371

/** Roda dentro da página (aberta em /@vite/client, sem o jogo). */
async function naPagina() {
  const fonte = await (await fetch("/src/game/autodash/v4/render3d.ts")).text()
  const dep = (re) => fonte.match(re)[1]
  const { Cena3D } = await import("/src/game/autodash/v4/render3d.ts")
  const { PISTAS, montarPista, pontoLateral } = await import(dep(/from "(\/src\/game\/autodash\/v4\/pista\.ts[^"]*)"/))
  const { CARRO_TESTE, novoCarro } = await import(dep(/from "(\/src\/game\/autodash\/v4\/carro\.ts[^"]*)"/))
  let atual = null
  function montar(idPista, w, h) {
    if (atual) { atual.cena.destruir(); atual.cena.renderer.forceContextLoss(); atual.canvas.remove() }
    const canvas = document.createElement("canvas")
    document.body.replaceChildren(canvas)
    const pista = montarPista(PISTAS.find((p) => p.id === idPista))
    const t0 = performance.now()
    const cena = new Cena3D(canvas, pista, CARRO_TESTE)
    const montagem = performance.now() - t0
    cena.tamanho(w, h)
    cena.renderer.setPixelRatio(1)
    cena.montarRivais([{ nome: "Ana", pintura: 1 }, { nome: "Beto", pintura: 2 }, { nome: "Caio", pintura: 3 }])
    atual = { cena, canvas, pista, montagem }
    return atual
  }
  function carroEm(p, i, lado = 0, kmh = 110) {
    const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado)
    const c = novoCarro(CARRO_TESTE, q.x, q.y, p.rumo[j] + 0.08 * Math.sign(lado))
    c.vx = kmh / 3.6
    return { c, i: j }
  }
  function quadro(i, modo = 0) {
    const { cena, pista } = atual
    cena.modoCamera = modo
    const eu = carroEm(pista, i, -1.5), a = carroEm(pista, i + 10, 2.5), b = carroEm(pista, i + 22, -2), c = carroEm(pista, i + 36, 1)
    cena.desenharRivais([a.c, b.c, c.c], 1, [a.i, b.i, c.i])
    cena.desenhar(eu.c, false, null, 1, eu.i)
  }
  /** Índice da amostra `antes` m antes da curva ou reta com esse nome (ou o próprio número). */
  function onde(pista, ponto) {
    if (typeof ponto === "number") return ponto
    const [nome, antes] = ponto, c = pista.curvas.find((q) => q.nome === nome) ?? pista.retas.find((q) => q.nome === nome)
    return (c.ini - antes + pista.n) % pista.n
  }
  function foto(idPista, ponto, modo, tipo = "image/png") {
    montar(idPista, 1280, 720)
    const i = onde(atual.pista, ponto), r = atual.cena.renderer
    quadro(i, modo)
    r.info.autoReset = false; r.info.reset()
    quadro(i, modo)
    const chamadas = r.info.render.calls
    return { img: atual.canvas.toDataURL(tipo, 0.9).split(",")[1], chamadas }
  }
  async function diferenca(a64, b64) {
    const ler = async (b) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob())
      const cv = new OffscreenCanvas(bmp.width, bmp.height), x = cv.getContext("2d")
      x.drawImage(bmp, 0, 0)
      return x.getImageData(0, 0, bmp.width, bmp.height).data
    }
    const a = await ler(a64), b = await ler(b64)
    let dif = 0, max = 0
    for (let k = 0; k < a.length; k += 4) {
      const d = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]))
      if (d > 30) dif++
      max = Math.max(max, d)
    }
    return { pixels_diferentes: dif, pct: +(100 * dif / (a.length / 4)).toFixed(4), maior_diferenca: max }
  }
  const px = new Uint8Array(4)
  /** Custo do quadro com a cena parada (critério 3 do estudo): 120 quadros, desenhar + readPixels. */
  function medir(idPista, quadros = 120) {
    const { montagem } = montar(idPista, 1280, 720)
    const r = atual.cena.renderer, gl = r.getContext(), ts = []
    r.info.autoReset = false
    let chamadas = 0, pico = 0, tris = 0
    for (let k = -30; k < quadros; k++) {
      r.info.reset()
      const t = performance.now()
      quadro(30 + (k + 30) * 7)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      if (k >= 0) { ts.push(performance.now() - t); chamadas += r.info.render.calls; pico = Math.max(pico, r.info.render.calls); tris += r.info.render.triangles }
    }
    ts.sort((a, b) => a - b)
    const luzes = []
    atual.cena.scene.traverse((o) => { if (o.isLight) luzes.push(o.type) })
    return { montagem_ms: Math.round(montagem), med: +ts[ts.length >> 1].toFixed(2), p95: +ts[Math.floor(ts.length * 0.95)].toFixed(2), chamadas_media: Math.round(chamadas / quadros), chamadas_pico: pico, tris: Math.round(tris / quadros), luzes, tone: r.toneMapping }
  }
  /** Prédios (InstancedMesh com janelas no emissiveMap): a borda de cada um, a cada 0,5 m, contra o muro de todo trecho. */
  function conferirPredios(idPista) {
    const { cena, pista: p } = montar(idPista, 320, 180)
    let predios = 0, pior = Infinity
    cena.scene.traverse((o) => {
      if (!o.isInstancedMesh || !o.material.emissiveMap) return
      const mat = new o.matrixWorld.constructor(), v = new o.position.constructor()
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, mat); predios++
        const cantos = []
        for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { v.set(a, 0, b).applyMatrix4(mat); cantos.push([v.x, -v.z]) }
        for (let e = 0; e < 4; e++) {
          const [x0, y0] = cantos[e], [x1, y1] = cantos[(e + 1) % 4], L = Math.hypot(x1 - x0, y1 - y0)
          for (let t = 0; t <= L; t += 0.5) {
            const x = x0 + (x1 - x0) * t / L, y = y0 + (y1 - y0) * t / L
            let d2 = Infinity
            for (let j = 0; j < p.n; j++) d2 = Math.min(d2, (p.x[j] - x) ** 2 + (p.y[j] - y) ** 2)
            pior = Math.min(pior, Math.sqrt(d2) - p.muro)
          }
        }
      }
    })
    return { predios, menor_folga_alem_do_muro_m: +pior.toFixed(2) }
  }
  window.__d3 = { foto, diferenca, medir, conferirPredios }
  return "ok"
}

// ---------- navegador ----------
const perfil = mkdtempSync(join(tmpdir(), "d3-nav-"))
const proc = spawn(NAVEGADOR, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, "--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--enable-precise-memory-info", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--window-size=1280,720", "about:blank"], { stdio: "ignore" })
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
let ws
const medidas = join(AQUI, "D3-medidas.json")
const gravar = (o) => { const tudo = existsSync(medidas) ? JSON.parse(readFileSync(medidas, "utf8")) : []; tudo.push({ quando: new Date().toISOString(), ...o }); writeFileSync(medidas, JSON.stringify(tudo, null, 1)) }
try {
  let alvo
  for (let k = 0; k < 50 && !alvo; k++) {
    await espera(200)
    try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).find((t) => t.type === "page") } catch { /* subindo */ }
  }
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
  const erros = []
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.method === "Runtime.exceptionThrown" || (m.method === "Runtime.consoleAPICalled" && m.params.type === "error")) erros.push(JSON.stringify(m.params).slice(0, 300)) })
  const instalar = async () => { await cdp("Page.navigate", { url: `${BASE}/@vite/client` }); await espera(1500); await avaliar(`(${naPagina})()`) }
  const chamar = async (f, ...a) => {
    if (!(await avaliar("!!window.__d3"))) await instalar()
    return avaliar(`window.__d3.${f}(...${JSON.stringify(a)})`)
  }

  if (MODO === "prints") {
    const [rotulo, pasta] = ARGS, dir = resolve(pasta); mkdirSync(dir, { recursive: true })
    await instalar()
    const FOTOS = [
      ["autodromo-atras", "proto-1", 60, 0], ["autodromo-capo", "proto-1", 300, 1], ["autodromo-curva", "proto-1", ["Grampo", 60], 0],
      ["autodromo-lago", "proto-1", ["Curva do Lago", 40], 2],
      ["serra-atras", "serra-longa", 260, 0], ["serra-capo", "serra-longa", 700, 1], ["serra-subida", "serra-longa", 1500, 0],
      ["serra-rio", "serra-longa", ["Reta do Rio", -60], 0], ["serra-ponte", "serra-longa", ["Curva da Ponte", 60], 0],
      ["serra-mirante", "serra-longa", ["Chicane do Mirante", 40], 2], ["serra-curvona", "serra-longa", ["Curvona", -80], 0],
    ]
    const ch = {}
    for (const [nome, pista, ponto, modo] of FOTOS) {
      const r = await chamar("foto", pista, ponto, modo)
      writeFileSync(join(dir, `${rotulo}-${nome}.png`), Buffer.from(r.img, "base64")); ch[nome] = r.chamadas
      console.log(nome, "chamadas", r.chamadas)
    }
    gravar({ modo: "prints", rotulo, chamadas: ch, erros })
  } else if (MODO === "comparar") {
    const [a, b] = ARGS.map((p) => resolve(p))
    await instalar()
    const res = {}
    for (const f of readdirSync(a).filter((n) => n.endsWith(".png"))) {
      const nome = f.replace(/^[^-]+-/, ""), outro = readdirSync(b).find((n) => n.replace(/^[^-]+-/, "") === nome)
      if (!outro) continue
      res[nome] = await chamar("diferenca", readFileSync(join(a, f)).toString("base64"), readFileSync(join(b, outro)).toString("base64"))
      console.log(nome.padEnd(26), JSON.stringify(res[nome]))
    }
    gravar({ modo: "comparar", a, b, res })
  } else if (MODO === "porto") {
    await instalar()
    const FOTOS = [["largada", 30], ["mercado", ["Mercado", 40]], ["guindaste", ["Guindaste", 40]], ["cais", ["Cais", 50]], ["farol", ["Farol", 30]]]
    const ch = {}
    for (const [nome, ponto] of FOTOS) for (const [cam, modo] of [["atras", 0], ["capo", 1]]) {
      const r = await chamar("foto", "porto", ponto, modo, "image/jpeg")
      writeFileSync(join(AQUI, `D3-porto-${nome}-${cam}.jpg`), Buffer.from(r.img, "base64")); ch[`${nome}-${cam}`] = r.chamadas
      console.log(nome, cam, "chamadas", r.chamadas)
    }
    const parado = {}
    for (const pista of ["porto", "serra-longa", "proto-1"]) {
      let melhor = null
      for (let k = 0; k < 3; k++) { const m = await chamar("medir", pista); if (!melhor || m.med < melhor.med) melhor = m }
      parado[pista] = melhor; console.log("parado", pista, JSON.stringify(melhor))
    }
    const predios = await chamar("conferirPredios", "porto"); console.log("predios", JSON.stringify(predios))
    gravar({ modo: "porto", chamadas_prints: ch, parado, predios, erros })
  } else if (MODO === "quadros") {
    // o laço de verdade, como no 04-medir.mjs (quadros), com as chamadas por quadro do A3-medir.mjs
    const pistas = ARGS.length ? ARGS : ["porto"], res = []
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
    for (const pista of pistas) for (const cpu of [1, 4]) {
      await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
      await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
      await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "${pista}")`)
      await cdp("Page.navigate", { url: `${BASE}/autodash/v4` })
      // com o lobby (D1) o jogo só nasce no CORRER: aperta o botão enquanto ele estiver lá
      for (let k = 0; k < 150; k++) {
        await espera(200)
        try { if (await avaliar(`!!globalThis.__v4?.cena || ([...document.querySelectorAll("button")].find((b) => /correr/i.test(b.textContent))?.click(), false)`)) break } catch { /* navegando */ }
      }
      await avaliar(`(async () => {
        const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), L = await import("/src/game/autodash/v4/linha.ts")
        const t = L.linhaDeCorrida(j.pista), v = L.perfil(t, j.def, { fator: 0.85 })
        j.autopiloto = (w) => P.comandar(w, { trajeto: t, alvo: (_, i) => v[i] })
        const o = j.desenhar.bind(j); window.__ch = []
        j.desenhar = (dt) => { const inf = j.cena.renderer.info; inf.autoReset = false; inf.reset(); const ms = o(dt); __ch.push(inf.render.calls); return ms }
      })()`)
      await cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
      await espera(5000)
      const r = await avaliar(`new Promise((fim) => {
        const j = __v4, dts = []
        let ant = 0; __ch.length = 0
        const t0 = performance.now(), sim0 = j.estado.mundo.t
        const f = (t) => {
          if (ant) dts.push(t - ant); ant = t
          if (performance.now() - t0 < 8000) return requestAnimationFrame(f)
          const s = [...dts].sort((a, b) => a - b), q = (p) => +s[Math.floor((s.length - 1) * p)].toFixed(1), seg = (performance.now() - t0) / 1000
          fim({ pista: j.pista.def.id, fps: +(dts.length / seg).toFixed(1), mediana_ms: q(0.5), p95_ms: q(0.95), p99_ms: q(0.99), pior_ms: q(1),
            custo_ms: +(j.custo.reduce((a, b) => a + b, 0) / Math.max(1, j.custo.length)).toFixed(2), escala: +j.cena.escala.toFixed(2),
            retrovisor: j.cena.retrovisorLigado, jogo_andou_pct: Math.round(100 * (j.estado.mundo.t - sim0) / seg),
            chamadas_media: Math.round(__ch.reduce((a, b) => a + b, 0) / __ch.length), chamadas_pico: Math.max(...__ch) })
        }
        requestAnimationFrame(f)
      })`)
      res.push({ cpu, ...r }); console.log("quadros", pista, "cpu", cpu, JSON.stringify(r))
      await avaliar("globalThis.__v4?.destruir?.()").catch(() => {})
    }
    gravar({ modo: "quadros", res, erros })
  } else if (MODO === "jogo") {
    // o jogo de verdade: o lobby mostra a pista, X percorre as três, e duas voltas do piloto
    // a 92% na Rua do Porto deixam fantasma e telemetria salvos na chave da pista
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
    await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
    await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "porto")`)
    await cdp("Page.navigate", { url: `${BASE}/autodash/v4` }); await espera(4000)
    const lobby = await avaliar(`({ porto: document.body.innerText.includes("Rua do Porto"), pistas: ["Autódromo de Teste", "Circuito da Serra", "Rua do Porto"].map((n) => document.body.innerText.indexOf(n)) })`)
    console.log("lobby", JSON.stringify(lobby))
    for (let k = 0; k < 150; k++) {
      await espera(200)
      try { if (await avaliar(`!!globalThis.__v4?.cena || ([...document.querySelectorAll("button")].find((b) => /correr/i.test(b.textContent))?.click(), false)`)) break } catch { /* navegando */ }
    }
    const tecla = async () => { for (const type of ["keyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key: "x", code: "KeyX", windowsVirtualKeyCode: 88 }); await espera(1500); return avaliar("__v4.pista.def.id") }
    const ordem = [await avaliar("__v4.pista.def.id"), await tecla(), await tecla(), await tecla()]
    console.log("X", ordem.join(" → "))
    await avaliar(`(async () => {
      const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), L = await import("/src/game/autodash/v4/linha.ts")
      const t = L.linhaGuardada(j.pista), v = L.perfil(t, j.def, { fator: 0.92 })
      j.autopiloto = (w) => P.comandar(w, { trajeto: t, alvo: (_, i) => v[i] })
    })()`)
    let r
    for (let k = 0; k < 120; k++) {
      await espera(1000)
      r = await avaliar(`({ pista: __v4.pista.def.id, voltas: __v4.estado.mundo.voltas ?? null, ultima: __v4.estado.mundo.ultima, valida: __v4.estado.mundo.ultimaValida, melhor: __v4.estado.mundo.melhor,
        chaves: Object.keys(localStorage).filter((c) => c.includes(":porto:")) })`)
      if (r.chaves.some((c) => c.includes("fantasma")) && r.chaves.some((c) => c.includes("telemetria"))) break
    }
    console.log("volta", JSON.stringify(r))
    gravar({ modo: "jogo", lobby, ordemX: ordem, volta: r, erros })
  } else {
    console.log("modo? prints | comparar | porto | quadros | jogo")
  }
  if (erros.length) console.log("ERROS NO CONSOLE:", erros)
} finally {
  ws?.close()
  proc.kill()
}
