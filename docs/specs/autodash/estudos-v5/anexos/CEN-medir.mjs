// Cenário (hora, névoa, sombras pintadas, Litoral, vida): chamadas de desenho e quadro no
// jogo de verdade, com o piloto automático, CPU 1× e 4× mais lenta (método do 11-medir.mjs),
// e prints de pontos fixos (método do 11-prints.mjs: Cena3D própria, carro e 3 rivais).
//
// Uso (na raiz do Autohub, dev server em :5174; Node 22+, Chrome):
//   node docs/specs/autodash/estudos-v5/anexos/CEN-medir.mjs medir <etiqueta> pista[:hora[:nevoa]] ...
//   node docs/specs/autodash/estudos-v5/anexos/CEN-medir.mjs prints <etiqueta> pista[:hora[:nevoa]] ...
// hora: pista | manha | tarde | por | noite (chave autodash_v4_hora); nevoa: 0 ou 1.
// "lobby" grava CEN-<etiqueta>-lobby.jpg com a primeira escolha marcada.
// "medir" acrescenta em CEN-medidas.json; "prints" grava CEN-<etiqueta>-<pista>[-hora][-nevoa]-<ponto>.jpg.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const [MODO, ETIQUETA, ...ALVOS] = process.argv.slice(2)
const PORTA = +(process.env.PORTA ?? 9401), SEG = 8
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

/** Pontos dos prints: [nome, trecho, metros antes do início dele, câmera]. */
const PONTOS = {
  "proto-1": [["largada", "Reta dos Boxes", -60, 0], ["grampo", "Grampo", 60, 0]],
  "serra-longa": [["ponte", "Curva da Ponte", 70, 0], ["rio", "Reta do Rio", -80, 0], ["largada", 0, 60, 0]],
  porto: [["avenida", "Avenida", -40, 0]],
  planalto: [["largada", "Reta dos Boxes", -60, 0], ["rio", "Reta do Rio", -80, 0]],
  litoral: [["largada", 0, 60, 0], ["praia", "Orla", -60, 0], ["pier", "Pier", 60, 0]],
}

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
  function foto(idPista, nome, antes, modo, remontar) {
    if (remontar || atual?.pista.def.id !== idPista) montar(idPista)
    const { cena, pista } = atual
    const c = typeof nome === "string" ? pista.curvas.find((q) => q.nome === nome) ?? pista.retas.find((q) => q.nome === nome) : null
    const i = c ? (c.ini - antes + pista.n) % pista.n : (antes + pista.n) % pista.n
    cena.modoCamera = modo
    for (let k = 0; k < 2; k++) {
      const eu = carroEm(pista, i, -1.5, 150), a = carroEm(pista, i + 14, 2.5, 150), b = carroEm(pista, i + 30, -2, 150), d = carroEm(pista, i + 48, 1, 150)
      cena.desenharRivais([a.c, b.c, d.c], 1, [a.i, b.i, d.i])
      cena.desenhar(eu.c, false, null, 1, eu.i)
    }
    const inf = cena.renderer.info
    return { img: atual.canvas.toDataURL("image/jpeg", 0.85).split(",")[1], chamadas: inf.render.calls }
  }
  window.__cen = { foto }
  return "ok"
}

const perfil = mkdtempSync(join(tmpdir(), "cen-"))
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
  // sem resposta em 60 s (aba caiu no meio de uma recarga): erro, e a medida tenta de novo
  const cdp = (method, params = {}) => new Promise((r, falha) => {
    const n = ++id, t = setTimeout(() => { pend.delete(n); falha(new Error(`sem resposta: ${method}`)) }, 60000)
    pend.set(n, (m) => { clearTimeout(t); r(m) }); ws.send(JSON.stringify({ id: n, method, params }))
  })
  const avaliar = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error ?? m.result.exceptionDetails.exception?.description))
    return m.result.result.value
  }
  await cdp("Page.enable"); await cdp("Runtime.enable")
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  const chaves = (pista, hora, nevoa) => `localStorage.clear(); localStorage.setItem("autodash_v4_pista", ${JSON.stringify(pista)});` +
    (hora ? ` localStorage.setItem("autodash_v4_hora", ${JSON.stringify(hora)});` : "") + (nevoa === "1" ? ` localStorage.setItem("autodash_v4_nevoa", "1");` : "")

  if (MODO === "lobby") {
    // o lobby com a pista ALVOS[0] (pista[:hora[:nevoa]]) escolhida
    const [pista, hora, nevoa] = (ALVOS[0] ?? "proto-1").split(":")
    await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
    await avaliar(chaves(pista, hora, nevoa))
    await cdp("Page.navigate", { url: `${BASE}/autodash/v4` }); await espera(4000)
    const img = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 85 })
    writeFileSync(join(AQUI, `CEN-${ETIQUETA}-lobby.jpg`), Buffer.from(img.result.data, "base64")); console.log(`CEN-${ETIQUETA}-lobby.jpg`)
  } else if (MODO === "prints") {
    await cdp("Page.navigate", { url: `${BASE}/@vite/client` }); await espera(1500)
    await avaliar(`(${naPagina})()`)
    for (const a of ALVOS) {
      const [pista, hora, nevoa] = a.split(":")
      await avaliar(chaves(pista, hora, nevoa))
      let primeiro = true
      for (const [nome, ref, antes, modo] of PONTOS[pista] ?? [["largada", 0, 60, 0]]) {
        const r = await avaliar(`window.__cen.foto(${JSON.stringify(pista)}, ${JSON.stringify(ref)}, ${antes}, ${modo}, ${primeiro})`)
        primeiro = false
        const arq = `CEN-${ETIQUETA}-${pista}${hora ? "-" + hora : ""}${nevoa === "1" ? "-nevoa" : ""}-${nome}.jpg`
        writeFileSync(join(AQUI, arq), Buffer.from(r.img, "base64")); console.log(arq, "chamadas", r.chamadas)
      }
    }
  } else {
    const res = []
    const medir = async (pista, hora, nevoa, cpu) => {
      await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
      // o dev server às vezes recarrega no meio (outras sessões salvando): tenta de novo
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
        await avaliar(chaves(pista, hora, nevoa))
        await cdp("Page.navigate", { url: `${BASE}/autodash/v4` })
        for (let k = 0; k < 150; k++) {
          await espera(200)
          try { if (await avaliar("!!globalThis.__v4?.cena")) break; await avaliar(`(() => { const b = [...document.querySelectorAll("button")].find((b) => /correr/i.test(b.textContent)); b?.click() })()`) } catch { /* navegando */ }
        }
        await espera(1500)
        if (await avaliar("!!globalThis.__v4?.cena").catch(() => false)) break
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
      return await avaliar(`new Promise((fim) => {
        const j = __v4, dts = []
        let ant = 0; __ch.length = 0
        const t0 = performance.now()
        const f = (t) => {
          if (ant) dts.push(t - ant); ant = t
          if (performance.now() - t0 < ${SEG * 1000}) return requestAnimationFrame(f)
          const s = [...dts].sort((a, b) => a - b), q = (p) => +s[Math.floor((s.length - 1) * p)].toFixed(1), seg = (performance.now() - t0) / 1000
          fim({ pista: j.pista.def.id, fps: +(dts.length / seg).toFixed(1), mediana_ms: q(0.5), p95_ms: q(0.95), pior_ms: q(1),
            custo_ms: +(j.custo.reduce((a, b) => a + b, 0) / Math.max(1, j.custo.length)).toFixed(2), escala: +j.cena.escala.toFixed(2),
            chamadas_media: Math.round(__ch.reduce((a, b) => a + b, 0) / __ch.length), chamadas_pico: Math.max(...__ch) })
        }
        requestAnimationFrame(f)
      })`)
    }
    for (const a of ALVOS) for (const cpu of [1, 4]) {
      const [pista, hora, nevoa] = a.split(":")
      let q = null
      // o dev server recarrega a página quando outra sessão salva um arquivo: mede de novo
      for (let t = 0; t < 4 && !q; t++) q = await medir(pista, hora, nevoa, cpu).catch((e) => { console.log("de novo:", String(e).slice(0, 80)); return null })
      if (!q) { console.log("falhou", a, cpu); continue }
      const r = { alvo: a, cpu, ...q }
      res.push(r); console.log(JSON.stringify(r))
      await avaliar("globalThis.__v4?.destruir?.()").catch(() => {})
    }
    const arq = join(AQUI, "CEN-medidas.json"), tudo = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : []
    tudo.push({ etiqueta: ETIQUETA, quando: new Date().toISOString(), res, erros })
    writeFileSync(arq, JSON.stringify(tudo, null, 1))
  }
  if (erros.length) console.log("ERROS:", erros)
} finally {
  ws?.close()
  proc.kill()
}
