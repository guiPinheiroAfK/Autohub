// A chuva de verdade (estudo 22, frente 6; dono, 26/12: "quero aquela camada fina de agua quando
// chove", "chuva de vdd, não aquele png, e com limpador de vdd", "faróis que iluminam e passam pela
// chuva"). Sem WebGL nos testes: os shaders são montados como o Three monta (os pedaços entram
// onde devem, chaves e parênteses fecham, todo uniform usado é declarado e entregue) e o resto é
// conferido pelo que cada peça põe nos uniforms e nos buffers.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import {
  AdditiveBlending, AmbientLight, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage, Float32BufferAttribute, Fog, Group, HemisphereLight,
  InstancedBufferGeometry, Mesh, MeshLambertMaterial, MeshPhongMaterial, Object3D, PerspectiveCamera, Points, PointsMaterial, Scene, ShaderChunk,
  ShaderLib, ShaderMaterial, Vector2, Vector3,
} from "three"
import { CHUVA3D, Precipitacao, malhaDaChuva } from "../estacao3d"
import { LUZ_NA_CHUVA, LuzesNaChuva, TIPO_LUZ } from "../farois3d"
import { ChuvaNaPista, MOLHADO, MOLHADO_ONDE, luzesNaChuvaNa, luzesParadasDa, molharAsfalto, remendarShader, texAneis, texRuido } from "../molhado3d"
import { GOTAS, LIMPADOR, ParaBrisaMolhado, type Vidro } from "../parabrisa3d"
import { CARRO_TESTE } from "../carro"
import { CaudasDeAgua, SPRAY3D } from "../spray3d"
import { CENAS_ANIMACAO } from "../vitrine-animacoes"

/** O shader com os #include resolvidos, como o Three faz. */
function resolver(src: string): string {
  return src.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_m, n: string) => resolver((ShaderChunk as Record<string, string>)[n] ?? `#error falta ${n}`))
}

/** Chaves e parênteses fecham, sem #error, e os uniforms usados estão declarados. */
function conferir(src: string, nome: string) {
  expect(src, nome).not.toMatch(/#error/)
  let chave = 0, par = 0
  for (const ch of src) {
    if (ch === "{") chave++; else if (ch === "}") chave--; else if (ch === "(") par++; else if (ch === ")") par--
    expect(chave, nome).toBeGreaterThanOrEqual(0); expect(par, nome).toBeGreaterThanOrEqual(0)
  }
  expect([chave, par], nome).toEqual([0, 0])
  // o GLSL ES 1/3 não aceita `texture(` com sampler2D no WebGL1, e o Three troca texture2D sozinho no 2
  for (const u of src.matchAll(/\b(u[A-Z]\w*)\b/g)) expect(src, `${nome}: ${u[1]} declarado`).toMatch(new RegExp(`uniform\\s+\\w+\\s+${u[1]}\\b`))
}

/** Os uniforms do material batem com os do shader (nada declarado sem valor, nada entregue sem uso). */
function uniformsBatem(m: ShaderMaterial, nome: string) {
  const src = m.vertexShader + m.fragmentShader
  const decl = new Set([...src.matchAll(/uniform\s+\w+\s+(u\w+)/g)].map((x) => x[1]))
  for (const d of decl) expect(m.uniforms[d], `${nome}: ${d} tem valor`).toBeDefined()
  for (const k of Object.keys(m.uniforms)) expect(decl.has(k), `${nome}: ${k} é usado`).toBe(true)
  conferir(m.vertexShader, `${nome} (vértice)`); conferir(m.fragmentShader, `${nome} (fragmento)`)
  // toda varying lida no fragmento sai do vértice
  for (const v of m.fragmentShader.matchAll(/varying\s+\w+\s+(\w+)/g)) expect(m.vertexShader, `${nome}: ${v[1]}`).toMatch(new RegExp(`varying\\s+\\w+\\s+${v[1]}\\b`))
}

const vidro: Vidro = { base: new Vector3(1.2, 0.8, 0), topo: new Vector3(0.7, 1.27, 0), largura: 1.3 }

describe("a película de água no asfalto", () => {
  it("o remendo entra nos pontos do Phong e do Lambert do Three e o shader fecha", () => {
    for (const [lib, nome] of [[ShaderLib.phong, "phong"], [ShaderLib.lambert, "lambert"]] as const) {
      for (const o of Object.values(MOLHADO_ONDE)) expect((lib.vertexShader + lib.fragmentShader).includes(o), `${nome}: ${o}`).toBe(true)
      const sh = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} as Record<string, { value: unknown }> }
      const { uniforms } = molharAsfalto(new MeshLambertMaterial(), true, { zenite: 0x223355, horizonte: 0x8899aa }, false)
      remendarShader(sh, uniforms)
      expect(sh.vertexShader).toContain("vMundoM = (modelMatrix * vec4(transformed, 1.0)).xyz;")
      const f = sh.fragmentShader
      // a ordem: cor da textura → água; normal → anéis; reflexo antes de sair a cor
      expect(f.indexOf(MOLHADO_ONDE.cor)).toBeLessThan(f.indexOf("molhPoca = smoothstep"))
      expect(f.indexOf(MOLHADO_ONDE.normal)).toBeLessThan(f.indexOf("normal = normalize(normal + (viewMatrix"))
      expect(f.indexOf("outgoingLight = outgoingLight * (1.0 - espelho")).toBeLessThan(f.indexOf(MOLHADO_ONDE.saida))
      conferir(resolver(sh.vertexShader), `${nome} vértice`)
      conferir(resolver(f).replace(/uniform\s+\w+\s+\w+\s*\[[^\]]*\];/g, ""), `${nome} fragmento`)
      for (const k of ["uMolhado", "uChuva", "uEscurece", "uT", "uCeuAlto", "uCeuBaixo", "uRuido", "uAneis"]) expect(sh.uniforms[k], k).toBeDefined()
    }
  })

  it("no seco o shader pula tudo (uMolhado 0) e só o material seco escurece com a água", () => {
    const seco = molharAsfalto(new MeshLambertMaterial(), true, { zenite: 0, horizonte: 0 }, false)
    const chuva = molharAsfalto(new MeshPhongMaterial(), false, { zenite: 0, horizonte: 0 }, false)
    expect(seco.uniforms.uMolhado.value).toBe(0)
    expect(seco.uniforms.uEscurece.value).toBe(MOLHADO.escurece)
    expect(chuva.uniforms.uEscurece.value).toBe(0) // o da chuva já nasce escuro (render3d)
  })

  it("no Leve não tem anéis (define) e o programa tem outra chave", () => {
    const a = new MeshLambertMaterial(), b = new MeshLambertMaterial()
    molharAsfalto(a, true, { zenite: 0, horizonte: 0 }, true); molharAsfalto(b, true, { zenite: 0, horizonte: 0 }, false)
    expect(a.defines).toHaveProperty("MOLHADO_LEVE")
    expect(b.defines?.MOLHADO_LEVE).toBeUndefined()
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey())
  })

  it("as texturas do ruído e dos anéis repetem nas bordas e têm gotas de verdade", () => {
    const r = texRuido(), a = texAneis(), n = 128
    const R = r.image.data as Uint8Array, A = a.image.data as Uint8Array
    // repete: a primeira e a última coluna quase iguais (o ruído de valor é contínuo ao dar a volta)
    let dif = 0
    for (let y = 0; y < n; y++) dif = Math.max(dif, Math.abs(R[(y * n) * 4] - R[(y * n + n - 1) * 4]))
    expect(dif).toBeLessThan(40)
    let gotas = 0
    for (let k = 0; k < n * n; k++) if (A[k * 4] > 240) gotas++
    expect(gotas).toBeGreaterThan(20) // centros de gota
    expect(MOLHADO.sempreMolhadas.shibuya).toBeGreaterThan(0)
    expect(luzesNaChuvaNa("shibuya", false)).toBe(true)
    expect(luzesNaChuvaNa("internacional", false)).toBe(false)
  })
})

describe("a chuva que cai", () => {
  it("é uma malha de riscos (uma chamada), com os shaders fechando", () => {
    const m = malhaDaChuva(100, true)
    uniformsBatem(m.material as ShaderMaterial, "chuva")
    expect((m.geometry as InstancedBufferGeometry).instanceCount).toBe(100)
    expect(m.geometry.index!.count).toBe(6)
  })

  it("quantas gotas: o normal e o Leve, pela força e pelo 'Vai chover'", () => {
    const s = new Scene(), cam = new Vector3(), ar = { x: 0, y: 0 }
    const n = new Precipitacao(s, "chuva", false, false), l = new Precipitacao(s, "chuva", false, true)
    expect(s.children.length).toBe(2)
    const vivos = (p: Precipitacao) => (p.obj.geometry as InstancedBufferGeometry).instanceCount
    n.atualizar(1 / 60, cam, ar, 1); l.atualizar(1 / 60, cam, ar, 1)
    expect(vivos(n)).toBe(CHUVA3D.n); expect(vivos(l)).toBe(CHUVA3D.leve)
    n.atualizar(1 / 60, cam, ar, 0); expect(vivos(n)).toBe(Math.round(CHUVA3D.n * 0.3))
    n.atualizar(1 / 60, cam, ar, 1, 0); expect(vivos(n)).toBe(0)
    // no Leve: 2400 triângulos no máximo, as 2400 linhas de antes
    expect(CHUVA3D.leve * 2).toBeLessThanOrEqual(2400)
  })

  it("o risco deita com a velocidade da câmera e de dentro a chuva começa depois do vidro", () => {
    const s = new Scene(), p = new Precipitacao(s, "chuva"), cam = new Vector3(), u = (p.obj.material as ShaderMaterial).uniforms
    for (let k = 0; k < 120; k++) { cam.x += 50 / 60; p.atualizar(1 / 60, cam, { x: 0, y: 0 }, 1) }
    const rel = u.uVelRel.value as Vector3
    expect(rel.x).toBeCloseTo(-50, 0) // a 180 km/h a gota vem de frente
    expect(rel.y).toBeLessThan(-15)
    // um pulo da câmera (troca, resgate) não vira um risco gigante
    cam.x += 3000; p.atualizar(1 / 60, cam, { x: 0, y: 0 }, 1)
    expect(Math.abs(rel.x)).toBeLessThan(60)
    expect(u.uPerto.value).toBe(CHUVA3D.perto)
    p.dentro = true; p.atualizar(1 / 60, cam, { x: 0, y: 0 }, 1)
    expect(u.uPerto.value).toBe(CHUVA3D.pertoDentro)
    // a queda acumulada dá a volta em 20 caixas (sem perder precisão com o tempo)
    for (let k = 0; k < 2000; k++) p.atualizar(0.1, cam, { x: 3, y: 1 }, 1)
    expect((u.uDesloc.value as Vector3).y).toBeLessThan(20 * 2 * CHUVA3D.caixa[1])
  })

  it("os faróis acendem a chuva: focos ligados e os que sobram apagados", () => {
    const s = new Scene(), p = new Precipitacao(s, "chuva"), u = (p.obj.material as ShaderMaterial).uniforms
    p.focar(0, 1, 2, 3, 1, 0, 0, 1, 0.9, 0.8)
    p.focar(1, 5, 5, 5, 0, 0, 1, 1, 1, 1)
    p.apagarFocos(1)
    expect((u.uFocoPos.value as Vector3[])[0].toArray()).toEqual([1, 2, 3])
    expect((u.uFocoCor.value as Vector3[])[0].x).toBe(1)
    expect((u.uFocoCor.value as Vector3[])[1].length()).toBe(0)
  })
})

describe("as luzes na chuva (uma chamada)", () => {
  const paradas = [0, 6, 0, 0, 1, 0.2, 0.6, 1, 10, 8, 0, 0, 0.2, 0.8, 1, 1]

  it("os shaders fecham e cada luz é um quadrado instanciado", () => {
    const L = new LuzesNaChuva(paradas, false)
    uniformsBatem(L.malha.material as ShaderMaterial, "luzes")
    expect(L.paradas).toBe(2)
    expect(L.malha.visible).toBe(true)
    expect((L.malha.material as ShaderMaterial).blending).toBe(AdditiveBlending)
  })

  it("um carro de noite: halo, risco e facho de cada farol, halo e risco de cada lanterna", () => {
    const L = new LuzesNaChuva([], false), g = new Group()
    L.comecar(); L.carro(g, CARRO_TESTE, true, true, 1); L.pronto()
    expect(L.quantas).toBe(2 * 3 + 2 * 2)
    const tipos = (L.malha.geometry.getAttribute("aDir").array as Float32Array).filter((_, k) => k % 4 === 3).slice(0, L.quantas)
    expect([...tipos].filter((t) => t === TIPO_LUZ.facho).length).toBe(2)
    // de dia na chuva: só as lanternas
    L.comecar(); L.carro(g, CARRO_TESTE, false, false, 0.55); L.pronto()
    expect(L.quantas).toBe(4)
    // nada: some (0 chamada)
    L.comecar(); L.pronto()
    expect(L.malha.visible).toBe(false)
  })

  it("o facho só nos carros mais perto (no Leve, só um) e sobe só o trecho dos carros", () => {
    const L = new LuzesNaChuva(paradas, true), g = new Group()
    L.pronto() // a primeira subida leva tudo
    L.comecar()
    for (let k = 0; k < 5; k++) L.carro(g, CARRO_TESTE, true, true, 1)
    L.pronto()
    const tipos = [...(L.malha.geometry.getAttribute("aDir").array as Float32Array)].filter((_, k) => k % 4 === 3).slice(0, L.quantas)
    expect(tipos.filter((t) => t === TIPO_LUZ.facho).length).toBe(2 * LUZ_NA_CHUVA.comFacho[1])
    const r = (L.malha.geometry.getAttribute("aPos") as unknown as { updateRanges: { start: number; count: number }[] }).updateRanges
    expect(r[0].start).toBe(2 * 4)
  })

  it("acha as luzes paradas da cena: os brilhos aditivos fixos, não os que andam", () => {
    const s = new Scene()
    const fixo = new BufferGeometry(); fixo.setAttribute("position", new Float32BufferAttribute([0, 6, 0, 3, 0.3, 0], 3)); fixo.setAttribute("color", new Float32BufferAttribute([1, 0, 1, 1, 1, 1], 3))
    s.add(new Points(fixo, new PointsMaterial({ vertexColors: true, blending: AdditiveBlending, opacity: 0.5, transparent: true })))
    const anda = new BufferGeometry(); anda.setAttribute("position", new Float32BufferAttribute([0, 6, 0], 3).setUsage(DynamicDrawUsage))
    s.add(new Points(anda, new PointsMaterial({ blending: AdditiveBlending })))
    const grupo = new Group(); grupo.add(new Points(fixo.clone(), new PointsMaterial({ blending: AdditiveBlending }))); s.add(grupo)
    s.add(new Points(fixo.clone(), new PointsMaterial({ color: 0xffffff }))) // as estrelas: sem aditivo
    s.userData.luzesDaRua = [9, 9, 9, 0, 1, 1, 1, 2]
    const l = luzesParadasDa(s, () => 0)
    // a dada pelo cenário e a do poste a 6 m (a de 30 cm do chão não risca)
    expect(l.length).toBe(16)
    expect(l.slice(8, 15)).toEqual([0, 6, 0, 0, 0.45, 0, 0.45])
  })
})

describe("a água que os carros levantam", () => {
  it("o shader fecha; duas nuvens por carro rápido no molhado, nenhuma devagar ou no seco", () => {
    const c = new CaudasDeAgua(false), g = new Group()
    uniformsBatem(c.malha.material as ShaderMaterial, "spray")
    c.comecar(); c.carro(g, CARRO_TESTE, 40, 1); c.pronto(0)
    expect(c.quantas).toBe(SPRAY3D.nuvens.length); expect(c.malha.visible).toBe(true)
    c.comecar(); c.carro(g, CARRO_TESTE, 5, 1); c.carro(g, CARRO_TESTE, 40, 0); c.pronto(0)
    expect(c.quantas).toBe(0); expect(c.malha.visible).toBe(false)
  })
  it("a velocidade do rival sai da posição do quadro antes (e um pulo não conta)", () => {
    const c = new CaudasDeAgua(false), g = new Group()
    expect(c.velocidade(g, 1 / 60)).toBe(0)
    g.position.x += 0.5; expect(c.velocidade(g, 1 / 60)).toBeCloseTo(30)
    g.position.x += 900; expect(c.velocidade(g, 1 / 60)).toBe(0)
  })
})

describe("o para-brisa", () => {
  it("os shaders do vidro e das palhetas fecham; as duas palhetas numa malha só", () => {
    const pb = new ParaBrisaMolhado(vidro, false)
    let malhas = 0
    const mats: ShaderMaterial[] = []
    pb.grupo.traverse((o) => { if (o instanceof Mesh) { malhas++; mats.push(o.material as ShaderMaterial) } })
    expect(malhas).toBe(2)
    expect(pb.chamadas).toBe(2)
    uniformsBatem(mats[0], "vidro"); uniformsBatem(mats[1], "palhetas")
    // nenhuma textura parada: as gotas são do shader
    expect(Object.values(mats[0].uniforms).some((u) => (u.value as { isCanvasTexture?: boolean } | null)?.isCanvasTexture)).toBe(false)
  })

  it("parado a água desce; rápido sobe; a curva a leva para o lado", () => {
    const pb = new ParaBrisaMolhado(vidro, false), u = (pb as unknown as { mat: ShaderMaterial }).mat.uniforms
    pb.atualizar(1 / 60, 1, false, 1, 0, 0)
    expect(u.uVelY.value).toBeLessThan(0)
    pb.atualizar(1 / 60, 1, false, 1, 50, 0)
    expect(u.uVelY.value).toBeCloseTo(GOTAS.escorre.sobe, 3)
    const d0 = u.uDeriva.value as number
    for (let k = 0; k < 30; k++) pb.atualizar(1 / 60, 1, false, 1, 50, 9)
    expect(u.uDeriva.value).not.toBe(d0)
    // a água que anda dá a volta em 256 células
    for (let k = 0; k < 4000; k++) pb.atualizar(0.1, 1, false, 1, 60, 0)
    expect(u.uFluxo.value).toBeLessThan(GOTAS.escorre.cel[1] * 256)
    expect(u.uFluxo.value).toBeGreaterThanOrEqual(0)
  })

  it("a palheta gira de verdade e diz para que lado vai (a água empurrada fica na frente dela)", () => {
    const pb = new ParaBrisaMolhado(vidro, false), u = (pb as unknown as { mat: ShaderMaterial }).mat.uniforms
    const up = (pb as unknown as { matPalhetas: ShaderMaterial }).matPalhetas.uniforms
    // a corrida começa com o vidro cheio e a palheta descansando LIMPADOR.espera s (polimento, 26/12)
    pb.atualizar(LIMPADOR.espera, 1); expect(u.uGira.value).toBe(0)
    pb.atualizar(0.1, 1); expect(u.uGira.value).toBe(1)
    expect(up.uAng.value).toBeGreaterThan(LIMPADOR.de)
    for (let k = 0; k < 6; k++) pb.atualizar(0.1, 1)
    expect(u.uGira.value).toBe(-1) // voltando
    expect(up.uAng.value).toBe(u.uAng.value)
  })

  it("a refração copia só o retângulo do vidro na tela, em degraus de 64 px; no Leve e fora da tela, fundo falso", () => {
    const copias: { w: number; h: number; x: number; y: number }[] = []
    let alvo: object | null = null
    const r = {
      getRenderTarget: () => alvo, getDrawingBufferSize: (v: Vector2) => v.set(1280, 720),
      copyFramebufferToTexture: (t: { image: { width: number; height: number } }, p: Vector2) => copias.push({ w: t.image.width, h: t.image.height, x: p.x, y: p.y }),
    }
    const cab = new Group(), pb = new ParaBrisaMolhado(vidro, false, false, true)
    cab.add(pb.grupo); pb.grupo.visible = true
    const cam = new PerspectiveCamera(70, 16 / 9, 0.08, 100)
    cam.position.set(-0.3, 1.13, 0); cam.lookAt(5, 1.0, 0); cam.updateMatrixWorld(); cab.updateMatrixWorld(true)
    for (let k = 0; k < 120; k++) pb.atualizar(1 / 30, 1)
    let vid: Mesh | null = null
    pb.grupo.traverse((o) => { if (o instanceof Mesh && !vid) vid = o })
    const chamar = () => (vid as unknown as Mesh).onBeforeRender(r as never, new Scene(), cam, new BufferGeometry(), (vid as unknown as Mesh).material as never, null as never)
    const u = (pb as unknown as { mat: ShaderMaterial }).mat.uniforms
    chamar()
    expect(copias.length).toBe(1)
    const c = copias[0]
    expect(c.w % 64 === 0 || c.w === 1280).toBe(true)
    expect(c.x + c.w).toBeLessThanOrEqual(1280); expect(c.y + c.h).toBeLessThanOrEqual(720)
    expect(c.w * c.h).toBeLessThanOrEqual(1280 * 720)
    expect(u.uUsaQuadro.value).toBe(1)
    alvo = {} // o retrovisor desenhando numa textura: não copia
    chamar()
    expect(copias.length).toBe(1); expect(u.uUsaQuadro.value).toBe(0)
    // Leve: nunca copia
    const leve = new ParaBrisaMolhado(vidro, false, false, false)
    let vl: Mesh | null = null
    leve.grupo.traverse((o) => { if (o instanceof Mesh && !vl) vl = o })
    alvo = null
    ;(vl as unknown as Mesh).onBeforeRender(r as never, new Scene(), cam, new BufferGeometry(), (vl as unknown as Mesh).material as never, null as never)
    expect(copias.length).toBe(1)
  })
})

describe("a chuva na pista e a vitrine", () => {
  // o facho do farol da noite de mentira pinta uma textura num canvas
  const g = globalThis as Record<string, unknown>
  const pincel: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : pincel), apply: () => pincel, set: () => true })
  beforeAll(() => { g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pincel }) } })
  afterAll(() => { delete g.document })
  const montar = (escuro: boolean) => {
    const s = new Scene(), sol = new DirectionalLight(0xffffff, 2), hemi = new HemisphereLight(0xffffff, 0x444444, 1), amb = new AmbientLight(0xffffff, 0.5)
    s.add(sol, hemi, amb); s.background = new Color(0x88aacc); s.fog = new Fog(0x88aacc, 10, 100)
    const carro = new Group(), cockpit = new Group(), ceu = new Object3D(), rival = new Group()
    rival.position.set(20, 0, 0)
    carro.add(cockpit); s.add(carro, ceu, rival)
    const asfalto = new MeshLambertMaterial()
    const c = new ChuvaNaPista({
      cena: s, asfalto, seco: true, amb: { zenite: 0x112233, horizonte: 0x445566, escuro }, pista: "internacional", molhavel: false, leve: false,
      chao: () => 0, carro, def: CARRO_TESTE, rivais: () => [rival], defRivais: () => [CARRO_TESTE], queda: () => null, parabrisa: () => null,
      cockpit, vidro, sol, ceu,
    })
    return { s, c, sol, hemi, carro, cockpit, ceu, asfalto }
  }
  const cam = new PerspectiveCamera()

  it("no seco nada muda: sem luzes, uMolhado 0", () => {
    const { c, s } = montar(false), antes = s.children.length
    c.quadro(1 / 60, cam, 0, 0, false, false, { x: 0, y: 0 }, 0, 0)
    expect(c.luzesNaChuva).toBeNull()
    expect(c.asfalto.uniforms.uMolhado.value).toBe(0)
    expect(s.children.length).toBe(antes)
  })

  it("a vitrine liga chuva, para-brisa, noite e faróis por cima da prova seca e devolve tudo ao sair", () => {
    const { c, s, sol, hemi, cockpit, ceu } = montar(false)
    c.forcar(true)
    expect(c.naVitrine).toBe(true); expect(c.noite).toBe(true)
    expect(ceu.visible).toBe(false)
    expect(hemi.intensity).toBeLessThan(1)
    expect((s.background as Color).getHex()).toBe(MOLHADO.vitrine.fundo)
    expect(cockpit.children.length).toBe(1) // o para-brisa da vitrine
    sol.intensity = 2
    c.quadro(1 / 60, cam, 0, 0, false, false, { x: 0, y: 0 }, 20, 0)
    expect(sol.intensity).toBeLessThan(1)
    expect(c.asfalto.uniforms.uMolhado.value).toBe(1)
    expect(c.luzesNaChuva!.quantas).toBeGreaterThanOrEqual(20) // jogador e rival, faróis e lanternas
    c.forcar(false)
    expect(c.naVitrine).toBe(false)
    expect(hemi.intensity).toBe(1); expect(ceu.visible).toBe(true)
    expect((s.background as Color).getHex()).toBe(0x88aacc)
    expect(cockpit.children.length).toBe(0)
  })

  it("a cena nova do F8 está na lista", () => {
    expect(CENAS_ANIMACAO.some((c) => c.id === "chuva" && c.nome === "Chuva de verdade")).toBe(true)
  })
})
