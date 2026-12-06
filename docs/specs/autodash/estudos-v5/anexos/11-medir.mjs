// Estudo 11 (pistas longas): custo de uma pista mais longa no jogo de verdade, sem mudar
// nenhum arquivo. A Serra é escalada (retas × f, raios × f; alturas iguais) e entra na
// lista PISTAS da página; a tecla X (trocarPista) monta a cena dela. Mede o tempo de montar
// a pista (montarPista + cena + terreno + linha + rivais), a memória depois de um GC, os
// vértices da cena, e o quadro real com o piloto automático, CPU 1× e 4× mais lenta.
// Método do D3-medir.mjs (modo quadros) e do A3-medir.mjs.
//
// Uso (na raiz do Autohub, dev server em :5174): node docs/specs/autodash/estudos-v5/anexos/11-medir.mjs [f...]
// Um id (ex.: planalto, serra-longa) mede a pista da lista, trocando da anterior com X.
// Sem f: 1 1.5 2 2.5 (f = 1 é uma cópia da Serra com outro id, montada do mesmo jeito). Grava em 11-medidas.json, ao lado deste arquivo. Node 22+, Chrome.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const FS = process.argv.slice(2).length ? process.argv.slice(2).map((a) => (isNaN(+a) ? a : +a)) : [1, 1.5, 2, 2.5]
const PORTA = 9381, SEG = 8
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

const perfil = mkdtempSync(join(tmpdir(), "e11-"))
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
  const res = []
  for (const f of FS) for (const cpu of [1, 4]) {
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
    await cdp("Page.navigate", { url: `${BASE}/favicon.svg` }); await espera(300)
    const ids = await (async () => { const t = await (await fetch(`${BASE}/src/game/autodash/v4/pista.ts`)).text(); return [...t.matchAll(/^\s+id: "([^"]+)"/gm)].map((m) => m[1]) })()
    const antes = typeof f === "string" ? ids[(ids.indexOf(f) - 1 + ids.length) % ids.length] : "serra-longa"
    await avaliar(`localStorage.clear(); localStorage.setItem("autodash_v4_pista", "${antes}")`)
    await cdp("Page.navigate", { url: `${BASE}/autodash/v4` })
    // o jogo abre no lobby (D1): o botão de correr fica com o foco
    for (let k = 0; k < 150; k++) {
      await espera(200)
      try { if (await avaliar("!!globalThis.__v4?.cena")) break; await avaliar(`(() => { const b = [...document.querySelectorAll("button")].find((b) => /correr/i.test(b.textContent)); b?.click() })()`) } catch { /* navegando */ }
    }
    await espera(1500)
    // a pista escalada entra na mesma lista que o jogo lê (o módulo com a query de versão do jogo)
    await cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
    const montagem = await avaliar(`(async () => {
      const fonte = await (await fetch("/src/game/autodash/v4/jogo.ts")).text()
      const url = fonte.match(/from "(\\/src\\/game\\/autodash\\/v4\\/pista\\.ts[^"]*)"/)[1]
      const { PISTAS, PISTA_SERRA } = await import(url)
      const f = ${JSON.stringify(f)}, id = typeof f === "string" ? f : "serra-x" + f, j = __v4
      // logo depois da pista atual: uma troca só (trocar várias vezes seguidas perde o WebGL no headless)
      if (typeof f === "number") PISTAS.splice(PISTAS.findIndex((p) => p.id === j.pista.def.id) + 1, 0, { ...PISTA_SERRA, id, nome: "Serra ×" + f, pecas: PISTA_SERRA.pecas.map((p) => p.tipo === "reta" ? { ...p, m: p.m * f } : { ...p, raio: p.raio * f }) })
      const t0 = performance.now(); j.trocarPista(); const ms = performance.now() - t0
      return { pista: j.pista.def.id, km: +(j.pista.comprimento / 1000).toFixed(2), montar_ms: Math.round(ms) }
    })()`)
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 })
    await cdp("HeapProfiler.collectGarbage")
    const mem = await avaliar(`(() => {
      const j = __v4, s = j.cena.scene, inf = j.cena.renderer.info.memory
      let vertices = 0, malhas = 0
      s.traverse((o) => { const g = o.geometry; if (g?.attributes?.position) { malhas++; vertices += g.attributes.position.count * (o.isInstancedMesh ? 1 : 1) } })
      return { heap_mb: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geometrias: inf.geometries, texturas: inf.textures, malhas, vertices }
    })()`)
    await avaliar(`(async () => {
      const j = __v4, P = await import("/src/game/autodash/v4/piloto.ts"), L = await import("/src/game/autodash/v4/linha.ts")
      const t = L.linhaDeCorrida(j.pista), v = L.perfil(t, j.def, { fator: 0.85 })
      j.autopiloto = (w) => P.comandar(w, { trajeto: t, alvo: (_, i) => v[i] })
      const o = j.desenhar.bind(j); window.__ch = []
      j.desenhar = (dt) => { const inf = j.cena.renderer.info; inf.autoReset = false; inf.reset(); const ms = o(dt); __ch.push(inf.render.calls); return ms }
    })()`)
    await cdp("Emulation.setCPUThrottlingRate", { rate: cpu })
    await espera(5000)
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
          jogo_andou_pct: Math.round(100 * (j.estado.mundo.t - sim0) / seg),
          chamadas_media: Math.round(__ch.reduce((a, b) => a + b, 0) / __ch.length), chamadas_pico: Math.max(...__ch) })
      }
      requestAnimationFrame(f)
    })`)
    const r = { f, cpu, ...montagem, ...mem, ...q }
    res.push(r); console.log(JSON.stringify(r))
    await avaliar("globalThis.__v4?.destruir?.()").catch(() => {})
  }
  const arq = join(AQUI, "11-medidas.json"), tudo = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : []
  tudo.push({ quando: new Date().toISOString(), res, erros })
  writeFileSync(arq, JSON.stringify(tudo, null, 1))
  if (erros.length) console.log("ERROS:", erros)
} finally {
  ws?.close()
  proc.kill()
}
