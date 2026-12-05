// Anexo da frente 5: prints e medições de sombra/tom/pós sobre o renderizador da V4,
// SEM mudar código do jogo. Abre o Edge sem janela, importa os módulos que o Vite já
// serve (dev em :5174), monta uma `Cena3D` própria e altera só a cena em memória.
//
// Uso (na raiz do Autohub):  node docs/specs/autodash/estudos-v5/anexos/05-medir-visual.mjs
// Sem dependências (Node 22+: fetch e WebSocket nativos).
import { spawn } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.AUTODASH_URL ?? "http://localhost:5174"
const NAVEGADOR = process.env.NAVEGADOR ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
const AQUI = dirname(fileURLToPath(import.meta.url))
const PORTA = 9347

/** Roda dentro da página. */
async function naPagina(BASE) {
  const fonte = await (await fetch("/src/game/autodash/v4/render3d.ts")).text()
  const deps = (re) => fonte.match(re)[1]
  const T = await import(deps(/from "(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/))
  const { Cena3D } = await import("/src/game/autodash/v4/render3d.ts")
  const { PISTAS, montarPista, pontoLateral } = await import(deps(/from "(\/src\/game\/autodash\/v4\/pista\.ts[^"]*)"/))
  const { CARRO_TESTE, novoCarro } = await import(deps(/from "(\/src\/game\/autodash\/v4\/carro\.ts[^"]*)"/))

  let atual = null
  function montar(idPista, w, h, dpr = 1) {
    if (atual) { atual.cena.destruir(); atual.cena.renderer.forceContextLoss(); atual.canvas.remove() }
    const canvas = document.createElement("canvas")
    document.body.replaceChildren(canvas)
    const pista = montarPista(PISTAS.find((p) => p.id === idPista))
    const cena = new Cena3D(canvas, pista, CARRO_TESTE, 0)
    cena.tamanho(w, h)
    cena.renderer.setPixelRatio(dpr)
    cena.linhaVisivel = true
    cena.montarRivais([{ nome: "Ana", pintura: 1 }, { nome: "Beto", pintura: 2 }])
    atual = { cena, canvas, pista, sombra: null }
    return atual
  }
  function carroEm(p, i, lado = 0, kmh = 110) {
    const j = ((i % p.n) + p.n) % p.n, q = pontoLateral(p, j, lado)
    const c = novoCarro(CARRO_TESTE, q.x, q.y, p.rumo[j])
    c.vx = kmh / 3.6
    return { c, i: j }
  }
  /** Um quadro igual ao do jogo (sem HUD). */
  function quadro(i, modo = 0, kmh = 110) {
    const { cena, pista } = atual
    cena.modoCamera = modo
    const eu = carroEm(pista, i, -1.5, kmh), a = carroEm(pista, i + 11, 2.5), b = carroEm(pista, i + 24, -2)
    cena.desenharRivais([a.c, b.c], 1, [a.i, b.i])
    atual.antes?.(eu)
    cena.desenhar(eu.c, false, null, 1, eu.i)
  }
  function recompilar() {
    atual.cena.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true })
  }
  const sol = () => atual.cena.scene.children.find((o) => o.isDirectionalLight)

  const VARIANTES = {
    atual() {},
    /** Shadow map de uma "cascata": caixa de ±meio m que acompanha o carro. */
    mapa({ lado = 2048, meio = 40 } = {}) {
      const { cena } = atual, r = cena.renderer, s = sol()
      r.shadowMap.enabled = true
      r.shadowMap.type = T.PCFShadowMap
      const dir = s.position.clone().normalize()
      s.castShadow = true
      s.shadow.mapSize.set(lado, lado)
      Object.assign(s.shadow.camera, { left: -meio, right: meio, top: meio, bottom: -meio, near: 1, far: 300 })
      s.shadow.camera.updateProjectionMatrix()
      s.shadow.bias = -0.0004
      s.shadow.normalBias = 0.04
      cena.scene.add(s.target)
      const ceu = cena.ceu
      cena.scene.traverse((o) => {
        if (!o.isMesh || o === ceu) return
        const m = [o.material].flat()[0]
        if (m.isMeshLambertMaterial || m.isMeshPhongMaterial) { o.receiveShadow = true; o.castShadow = true }
      })
      // o chão plano de 6 km só recebe
      cena.scene.traverse((o) => { if (o.isMesh && o.geometry.parameters?.width === 6000) o.castShadow = false })
      atual.antes = ({ c, i }) => {
        const z = atual.pista.z[i]
        s.target.position.set(c.x + Math.cos(c.psi) * meio * 0.5, z, -(c.y + Math.sin(c.psi) * meio * 0.5))
        s.position.copy(s.target.position).addScaledVector(dir, 150)
        s.target.updateMatrixWorld()
      }
      recompilar()
    },
    /** Falsa melhorada: sombra de árvore no chão (instanciada) e sombra do carro puxada pelo sol. */
    falsa() {
      const { cena, pista } = atual, s = sol()
      const dir = s.position.clone().normalize()
      const rumoSombra = Math.atan2(dir.z, -dir.x) // no chão, para longe do sol
      const cotg = Math.min(2.2, Math.hypot(dir.x, dir.z) / dir.y)
      const mancha = (forca, quadrada = false) => {
        const cv = document.createElement("canvas"); cv.width = cv.height = 64
        const x = cv.getContext("2d")
        if (quadrada) { x.filter = "blur(6px)"; x.fillStyle = `rgba(0,0,0,${forca})`; x.beginPath(); x.roundRect(10, 10, 44, 44, 12); x.fill() }
        else {
          const g = x.createRadialGradient(32, 32, 6, 32, 32, 32)
          g.addColorStop(0, `rgba(0,0,0,${forca})`); g.addColorStop(0.7, `rgba(0,0,0,${forca * 0.6})`); g.addColorStop(1, "rgba(0,0,0,0)")
          x.fillStyle = g; x.fillRect(0, 0, 64, 64)
        }
        return new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
      }
      // árvores
      const tronco = cena.scene.children.find((o) => o.isInstancedMesh && o.geometry.parameters?.radiusTop === 0.25)
      const N = tronco.count, plano = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
      const inst = new T.InstancedMesh(plano, mancha(0.45), N)
      const o = new T.Object3D(), m = new T.Matrix4(), pos = new T.Vector3(), q = new T.Quaternion(), esc = new T.Vector3()
      for (let k = 0; k < N; k++) {
        tronco.getMatrixAt(k, m); m.decompose(pos, q, esc)
        const e = esc.x, alcance = 4 * e * cotg
        o.position.set(pos.x + Math.cos(rumoSombra) * alcance * 0.5, pos.y - 1.1 * e + 0.38, pos.z - Math.sin(rumoSombra) * alcance * 0.5)
        o.rotation.set(0, rumoSombra, 0)
        o.scale.set(4.4 * e + alcance, 1, 4.4 * e)
        o.updateMatrix(); inst.setMatrixAt(k, o.matrix)
      }
      inst.renderOrder = -0.5
      cena.scene.add(inst)
      // carros: troca a mancha única por contato (curto e escuro) + projetada (puxada pelo sol)
      for (const g of [cena.carro, ...cena.rivais]) {
        const velha = g.children.find((c) => c.isMesh && c.geometry.type === "PlaneGeometry" && c.material.map)
        if (!velha) continue
        velha.visible = false
        const L = CARRO_TESTE.comprimento, W = CARRO_TESTE.largura
        const contato = new T.Mesh(new T.PlaneGeometry(L * 1.12, W * 1.18).rotateX(-Math.PI / 2), mancha(0.75, true))
        contato.position.y = 0.05
        const projetada = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mancha(0.4, true))
        projetada.position.y = 0.045
        g.add(contato, projetada)
        projetada.onBeforeRender = () => {}
        g.userData.projetada = projetada
      }
      const antes = atual.antes
      atual.antes = (eu) => {
        antes?.(eu)
        const L = CARRO_TESTE.comprimento, W = CARRO_TESTE.largura, alt = 0.9 * cotg
        for (const g of [cena.carro, ...cena.rivais]) {
          const pr = g.userData.projetada
          if (!pr) continue
          const rel = rumoSombra - g.rotation.y // direção da sombra no referencial do carro
          pr.position.x = Math.cos(rel) * alt * 0.7
          pr.position.z = -Math.sin(rel) * alt * 0.7
          pr.scale.set(L * 1.15 + Math.abs(Math.cos(rel)) * alt, 1, W * 1.2 + Math.abs(Math.sin(rel)) * alt)
        }
      }
    },
    tom({ tipo = "Neutral", exposicao = 1 } = {}) {
      const r = atual.cena.renderer
      r.toneMapping = T[tipo + "ToneMapping"]
      r.toneMappingExposure = exposicao
      recompilar()
    },
  }

  const aplicar = (lista) => { for (const [nome, op] of lista) VARIANTES[nome](op) }

  function foto(idPista, i, modo, lista) {
    montar(idPista, 1280, 720)
    aplicar(lista)
    quadro(i, modo); quadro(i, modo)
    return atual.canvas.toDataURL("image/png").split(",")[1]
  }

  const px = new Uint8Array(4)
  /** Mediana e p95 do quadro (desenhar + esperar a GPU com readPixels). */
  function medir(idPista, lista, w, h, dpr, quadros = 240) {
    montar(idPista, w, h, dpr)
    aplicar(lista)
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

  /** Custo de passes de tela cheia (base para estimar pós-processamento). */
  function medirPasse(w, h, amostras, n = 200) {
    const canvas = document.createElement("canvas"); document.body.replaceChildren(canvas)
    const r = new T.WebGLRenderer({ canvas }); r.setPixelRatio(1); r.setSize(w, h, false)
    const alvo = new T.WebGLRenderTarget(w, h)
    const mat = new T.ShaderMaterial({
      uniforms: { t: { value: alvo.texture } },
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `uniform sampler2D t; varying vec2 v; void main(){ vec4 c = vec4(0.0); for (int i = 0; i < ${amostras}; i++) c += texture2D(t, v + vec2(float(i) * 0.0012, 0.0)); gl_FragColor = c / float(${amostras}); }`,
    })
    const cena = new T.Scene(); cena.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), gl = r.getContext(), ts = []
    for (let k = 0; k < n; k++) {
      const t0 = performance.now()
      r.render(cena, cam)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      ts.push(performance.now() - t0)
    }
    r.dispose(); r.forceContextLoss()
    ts.sort((a, b) => a - b)
    return ts[n >> 1]
  }

  const gpu = () => {
    const gl = document.createElement("canvas").getContext("webgl2"), e = gl.getExtension("WEBGL_debug_renderer_info")
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"
  }
  window.__v = { foto, medir, medirPasse, gpu }
  return "ok"
}

// ---------- fora da página: navegador + protocolo de depuração ----------
const perfil = mkdtempSync(join(tmpdir(), "05-edge-"))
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
  const instalar = () => avaliar(`(${naPagina})(${JSON.stringify(BASE)})`)
  await instalar()
  // outra sessão salvando código pode fazer o Vite recarregar a página: reinstala
  const chamar = async (f, ...a) => {
    if (!(await avaliar("!!window.__v"))) { await espera(1500); await instalar() }
    return avaliar(`window.__v.${f}(...${JSON.stringify(a)})`)
  }

  const gpu = await chamar("gpu")
  console.log("GPU:", gpu)

  const MAPA = ["mapa", { lado: 2048, meio: 40 }]
  const VERSOES = {
    atual: [["atual"]],
    falsa: [["falsa"]],
    mapa: [MAPA],
    "falsa-tom": [["falsa"], ["tom", { tipo: "Neutral" }]],
  }
  const FOTOS = [
    ["serra-atras", "serra", 260, 0],
    ["serra-capo", "serra", 700, 1],
    ["teste-atras", "proto-1", 60, 0],
  ]
  if (!process.argv.includes("--so-medir")) {
    for (const [nome, pista, i, modo] of FOTOS) for (const [v, lista] of Object.entries(VERSOES)) {
      writeFileSync(join(AQUI, `05-${nome}-${v}.png`), Buffer.from(await chamar("foto", pista, i, modo, lista), "base64"))
    }
    for (const tipo of ["ACESFilmic", "AgX", "Neutral"]) {
      writeFileSync(join(AQUI, `05-serra-tom-${tipo}.png`), Buffer.from(await chamar("foto", "serra", 260, 0, [["tom", { tipo }]]), "base64"))
    }
    console.log("prints gravados em", AQUI)
  }

  const MEDIR = {
    atual: [["atual"]],
    "falsa melhorada": [["falsa"]],
    "falsa + tom Neutral": [["falsa"], ["tom", { tipo: "Neutral" }]],
    "mapa 1024 ±30": [["mapa", { lado: 1024, meio: 30 }]],
    "mapa 2048 ±40": [MAPA],
    "mapa 4096 ±80": [["mapa", { lado: 4096, meio: 80 }]],
  }
  const resultados = { gpu, quando: new Date().toISOString(), medidas: [], passes: [] }
  for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1.5]]) {
    for (const pista of ["serra", "proto-1"]) {
      // duas rodadas intercaladas: fica a de menor mediana (outras sessões usam a máquina)
      const melhor = {}
      for (let rodada = 0; rodada < 3; rodada++) for (const [v, lista] of Object.entries(MEDIR)) {
        const m = await chamar("medir", pista, lista, w, h, dpr)
        if (!melhor[v] || m.med < melhor[v].med) melhor[v] = m
      }
      for (const [v, m] of Object.entries(melhor)) {
        resultados.medidas.push({ tela: `${w * dpr}x${h * dpr}`, pista, v, ...m })
        console.log(`${w * dpr}x${h * dpr} ${pista.padEnd(8)} ${v.padEnd(22)} med ${m.med.toFixed(2)} ms  p95 ${m.p95.toFixed(2)}  chamadas ${m.chamadas}  tris ${m.tris}`)
      }
    }
  }
  for (const [w, h] of [[1280, 720], [1920, 1080], [2880, 1620]]) for (const n of [1, 8, 16]) {
    const ms = await chamar("medirPasse", w, h, n)
    resultados.passes.push({ tela: `${w}x${h}`, amostras: n, ms })
    console.log(`passe de tela cheia ${w}x${h} ${n} amostra(s): ${ms.toFixed(2)} ms`)
  }
  writeFileSync(join(AQUI, "05-medidas.json"), JSON.stringify(resultados, null, 1))
  ws.close()
} finally {
  proc.kill()
}
