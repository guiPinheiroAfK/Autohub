// B3 (sombra do carro em duas camadas): mede o quadro e tira prints da cena como ela está
// no código, pelo mesmo método do 05-medir-visual.mjs (Cena3D própria, quadros fixos,
// desenhar + readPixels, 3 rodadas, vale a menor mediana). Jogador + 3 rivais.
//
// Uso (na raiz do Autohub, com o dev server em :5174):
//   node docs/specs/autodash/estudos-v5/anexos/B3-medir.mjs <rotulo> [--so-medir|--so-fotos]
// Grava B3-<rotulo>-<cena>.jpg e acrescenta em B3-medidas.json, ao lado deste arquivo.
// Sem dependências (Node 22+: fetch e WebSocket nativos).
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files/Google/Chrome/Application/chrome.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const ROTULO = process.argv[2] ?? "sem-rotulo"
const PORTA = 9361

/** Roda dentro da página. */
async function naPagina() {
  const fonte = await (await fetch("/src/game/autodash/v4/render3d.ts")).text()
  const dep = (re) => fonte.match(re)[1]
  const { Cena3D } = await import("/src/game/autodash/v4/render3d.ts")
  const { PISTAS, montarPista, pontoLateral, projetar } = await import(dep(/from "(\/src\/game\/autodash\/v4\/pista\.ts[^"]*)"/))
  const { CARRO_TESTE, novoCarro } = await import(dep(/from "(\/src\/game\/autodash\/v4\/carro\.ts[^"]*)"/))

  let atual = null
  function montar(idPista, w, h, dpr = 1) {
    if (atual) { atual.cena.destruir(); atual.cena.renderer.forceContextLoss(); atual.canvas.remove() }
    const canvas = document.createElement("canvas")
    document.body.replaceChildren(canvas)
    const pista = montarPista(PISTAS.find((p) => p.id === idPista))
    const cena = new Cena3D(canvas, pista, CARRO_TESTE)
    cena.tamanho(w, h)
    cena.renderer.setPixelRatio(dpr)
    cena.linhaVisivel = true
    cena.montarRivais([{ nome: "Ana", pintura: 1 }, { nome: "Beto", pintura: 2 }, { nome: "Caio", pintura: 3 }])
    atual = { cena, canvas, pista }
    return atual
  }
  function carroEm(p, i, lado = 0, kmh = 110) {
    const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado)
    const c = novoCarro(CARRO_TESTE, q.x, q.y, p.rumo[j] + 0.08 * Math.sign(lado))
    c.vx = kmh / 3.6
    return { c, i: j }
  }
  /** Um quadro igual ao do jogo (sem HUD): jogador com 3 rivais à frente e de lado. */
  function quadro(i, modo = 0) {
    const { cena, pista } = atual
    cena.modoCamera = modo
    const eu = carroEm(pista, i, -1.5), a = carroEm(pista, i + 10, 2.5), b = carroEm(pista, i + 22, -2), c = carroEm(pista, i + 36, 1)
    cena.desenharRivais([a.c, b.c, c.c], 1, [a.i, b.i, c.i])
    cena.desenhar(eu.c, false, null, 1, eu.i)
  }
  function foto(idPista, i, modo) {
    montar(idPista, 1280, 720)
    quadro(i, modo); quadro(i, modo)
    return atual.canvas.toDataURL("image/jpeg", 0.88).split(",")[1]
  }
  const T = await import(dep(/from "(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/))
  /**
   * Variantes em memória para o A/B intercalado. "mancha": a sombra de antes da B3 (um
   * quadro deitado L·1,25 × W·1,5, parado no carro, sem conta por quadro). "sem": nenhuma.
   */
  function variante(nome) {
    for (const g of [atual.cena.carro, ...atual.cena.rivais]) {
      const m = g.userData.sombra
      if (!m || nome === "nova") continue
      delete g.userData.sombra
      if (nome === "sem") { m.visible = false; continue }
      const L = CARRO_TESTE.comprimento, W = CARRO_TESTE.largura
      m.geometry = new T.PlaneGeometry(L * 1.25, W * 1.5).rotateX(-Math.PI / 2).translate(0, 0.025, 0)
    }
  }
  const px = new Uint8Array(4)
  function medir(idPista, w, h, dpr, nome = "nova", quadros = 240) {
    montar(idPista, w, h, dpr)
    variante(nome)
    const r = atual.cena.renderer, gl = r.getContext(), ts = []
    r.info.autoReset = false
    let chamadas = 0, tris = 0
    for (let k = -30; k < quadros; k++) {
      r.info.reset()
      const t = performance.now()
      quadro(200 + (k + 30) * 7)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      if (k >= 0) { ts.push(performance.now() - t); chamadas += r.info.render.calls; tris += r.info.render.triangles }
    }
    ts.sort((a, b) => a - b)
    return { med: ts[ts.length >> 1], p95: ts[Math.floor(ts.length * 0.95)], chamadas: Math.round(chamadas / quadros), tris: Math.round(tris / quadros) }
  }
  /**
   * Volta inteira: carro assentado a cada 2 m, em 5 posições de lado e rumos tortos. Para
   * cada vértice da sombra, acha o chão de verdade logo abaixo: o triângulo mais alto entre
   * os desenhados na cena que estão de face para cima (asfalto, faixas, zebra, brita,
   * terreno), até 0,6 m acima do vértice. Folga = vértice − chão.
   */
  function conferir(idPista) {
    const { cena, pista: p } = montar(idPista, 320, 180), g = cena.carro, m = g.userData.sombra
    cena.scene.updateMatrixWorld(true)
    const fora = new Set([g, ...cena.rivais, cena.fantasma, cena.linhaMesh])
    const tris = [], CEL = 8, grade = new Map(), v = new m.position.constructor(), w = new m.position.constructor()
    cena.scene.children.forEach((o) => {
      if (fora.has(o) || !o.isMesh || o.isInstancedMesh || !o.visible) return
      const geo = o.geometry, pos = geo.getAttribute("position"), ix = geo.index
      if (!pos || pos.count < 3 || pos.count > 400000 || o.material.transparent) return
      const n = ix ? ix.count : pos.count, at = (k) => w.fromBufferAttribute(pos, ix ? ix.getX(k) : k).applyMatrix4(o.matrixWorld).toArray()
      for (let k = 0; k + 2 < n; k += 3) {
        const a = at(k), b = at(k + 1), c = at(k + 2)
        const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) // y da normal (sem normalizar)
        const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]))
        if (area < 1e-9) continue
        const t = tris.length; tris.push([a, b, c])
        const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / CEL), x1 = Math.floor(Math.max(a[0], b[0], c[0]) / CEL)
        const z0 = Math.floor(Math.min(a[2], b[2], c[2]) / CEL), z1 = Math.floor(Math.max(a[2], b[2], c[2]) / CEL)
        if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) { tris.pop(); continue } // o plano do horizonte: muito abaixo
        void ny
        for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const c2 = gx * 100003 + gz; (grade.get(c2) ?? grade.set(c2, []).get(c2)).push(t) }
      }
    })
    const chaoEm = (x, z, teto) => {
      let melhor = -Infinity
      for (const t of grade.get(Math.floor(x / CEL) * 100003 + Math.floor(z / CEL)) ?? []) {
        const [a, b, c] = tris[t]
        const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, l3 = 1 - l1 - l2
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue
        const y = l1 * a[1] + l2 * b[1] + l3 * c[1]
        if (y <= teto && y > melhor) melhor = y
      }
      return melhor
    }
    const a = m.geometry.getAttribute("position"), r = { triangulos: tris.length, pontos: 0, folgaMin: Infinity, folgaMax: -Infinity, onde: null, semChao: 0, rumos: 0, abaixo1cm: 0, piores: [] }
    for (let i = 0; i < p.n; i += 2) for (const lado of [-p.muro + 1.2, -p.meia, 0, p.meia, p.muro - 1.2]) {
      const q = pontoLateral(p, i, lado), psi = p.rumo[i] + Math.sin(i * 0.37 + lado) * 0.6
      cena.assentar(g, q.x, q.y, psi, projetar(p, q.x, q.y, i).i)
      g.updateMatrixWorld(true); r.rumos++
      for (let k = 0; k < a.count; k++) {
        v.fromBufferAttribute(a, k).applyMatrix4(m.matrixWorld)
        const chao = chaoEm(v.x, v.z, v.y + 0.6)
        if (chao === -Infinity) { r.semChao++; continue } // além do muro e do terreno de perto
        const folga = v.y - chao
        r.pontos++
        r.folgaMax = Math.max(r.folgaMax, folga)
        if (folga < 0.01) { r.abaixo1cm++; if (r.piores.length < 12) r.piores.push({ i, lado: +lado.toFixed(1), k, folga: +folga.toFixed(3) }) }
        if (folga < r.folgaMin) { r.folgaMin = folga; r.onde = { i, lado: +lado.toFixed(2), k, kv: p.kv[i], inclina: p.inclina[i] } }
      }
    }
    return r
  }
  function gpu() {
    const gl = document.createElement("canvas").getContext("webgl2"), e = gl.getExtension("WEBGL_debug_renderer_info")
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"
  }
  window.__b3 = { foto, medir, conferir, gpu }
  return "ok"
}

// ---------- fora da página: navegador + protocolo de depuração ----------
const perfil = mkdtempSync(join(tmpdir(), "b3-nav-"))
const proc = spawn(NAVEGADOR, ["--headless=new", `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, "--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--no-first-run", "--window-size=1280,720", "about:blank"], { stdio: "ignore" })
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  let alvo
  for (let k = 0; k < 50 && !alvo; k++) {
    await espera(200)
    try { alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).find((t) => t.type === "page") } catch { /* ainda subindo */ }
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const pendentes = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); pendentes.get(m.id)?.(m) }
  const cdp = (method, params = {}) => new Promise((r) => { pendentes.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  const avaliar = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error ?? m.result.exceptionDetails, null, 1))
    return m.result.result.value
  }
  await cdp("Page.navigate", { url: `${BASE}/@vite/client` }) // mesma origem, sem abrir o jogo
  await espera(1500)
  const instalar = () => avaliar(`(${naPagina})()`)
  await instalar()
  // outra sessão salvando código pode fazer o Vite recarregar a página: reinstala
  const chamar = async (f, ...a) => {
    if (!(await avaliar("!!window.__b3"))) { await espera(1500); await instalar() }
    return avaliar(`window.__b3.${f}(...${JSON.stringify(a)})`)
  }

  const gpu = await chamar("gpu")
  console.log("GPU:", gpu)
  const FOTOS = [
    ["serra-atras", "serra-longa", 260, 0],
    ["serra-capo", "serra-longa", 700, 1],
    ["serra-atras-subida", "serra-longa", 1500, 0],
    ["autodromo-atras", "proto-1", 60, 0],
    ["autodromo-capo", "proto-1", 300, 1],
  ]
  if (process.argv.includes("--conferir")) {
    for (const pista of ["serra-longa", "proto-1"]) console.log("conferir", pista, JSON.stringify(await chamar("conferir", pista)))
  } else if (!process.argv.includes("--so-medir")) {
    for (const [nome, pista, i, modo] of FOTOS) writeFileSync(join(AQUI, `B3-${ROTULO}-${nome}.jpg`), Buffer.from(await chamar("foto", pista, i, modo), "base64"))
    console.log("prints gravados em", AQUI)
  }
  if (!process.argv.includes("--so-fotos") && !process.argv.includes("--conferir")) {
    // --ab: a sombra nova contra a mancha de antes e sem sombra, intercaladas na mesma
    // página (5 rodadas, vale a menor mediana de cada); sem --ab, só o código como está
    const VARS = process.argv.includes("--ab") ? ["mancha", "nova", "sem"] : ["nova"], RODADAS = VARS.length > 1 ? 5 : 3
    const resultado = { rotulo: ROTULO, gpu, quando: new Date().toISOString(), medidas: [] }
    for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1.5]]) for (const pista of ["serra-longa", "proto-1"]) {
      const melhor = {}
      for (let rodada = 0; rodada < RODADAS; rodada++) for (const v of rodada % 2 ? [...VARS].reverse() : VARS) {
        const m = await chamar("medir", pista, w, h, dpr, v)
        if (!melhor[v] || m.med < melhor[v].med) melhor[v] = m
      }
      for (const v of VARS) {
        const m = melhor[v]
        resultado.medidas.push({ tela: `${w * dpr}x${h * dpr}`, pista, variante: v, ...m })
        console.log(`${ROTULO} ${w * dpr}x${h * dpr} ${pista.padEnd(12)} ${v.padEnd(7)} med ${m.med.toFixed(2)} ms  p95 ${m.p95.toFixed(2)}  chamadas ${m.chamadas}  tris ${m.tris}`)
      }
    }
    const arq = join(AQUI, "B3-medidas.json"), tudo = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : []
    tudo.push(resultado)
    writeFileSync(arq, JSON.stringify(tudo, null, 1))
  }
  ws.close()
} finally {
  proc.kill()
}
