// O guincho de verdade (dono, 24/12: "quero que o guincho seja um carro de verdade, realmente
// tenha um lugar para levar a gente ... o guincho tem que seguir a vida real"): o caminhão anda
// com a física dos carros pela faixa de serviço, entra pelo portão, encosta de ré, carrega o
// carro na plataforma e o leva ao posto, que existe em toda pista e fica num lugar que presta.
import { type InstancedMesh, type Mesh, type Object3D, type Points, Scene } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { ambienteDe } from "../ambiente"
import { ASFALTO, CARRO_TESTE, type CarroDef, HZ, novoCarro, passoCarro } from "../carro"
import { montarCenario } from "../cenario"
import { ATRASO_DO_PORTAO, CAMINHAO, DEF_CAMINHAO, PLATAFORMA, ROTEIRO, Socorro, caudaNoChaoX, chaoDaRampa, daPlataforma, plataformaEm, planejar, vagaNoGalpao, montarAjudantes, montarCaminhao, posarCaminhao, soltarCaminhao } from "../guincho3d"
import { GUINCHO } from "../jogo"
import { type Pista, PISTAS, montarPista, pontoLateral, projetar } from "../pista"
import { type Rede, SOCORRO, noPosto, redeDeSocorro } from "../posto-guincho3d"
import { textoDoGuincho } from "../hud-guincho"
import { hzDoDiesel, volumeDoGuincho } from "../som-guincho"

// o cenário pinta placas num canvas: no Node basta um de mentira (como horizonte.test)
beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const redes = new Map<string, { p: Pista; r: Rede }>()
/** A pista e a rede de socorro como na cena (o cenário de verdade diz onde não dá para pôr nada). */
function redeDe(id: string) {
  let x = redes.get(id)
  if (!x) {
    const d = PISTAS.find((q) => q.id === id)!, p = montarPista(d)
    const cen = montarCenario(new Scene(), p, () => 0, ambienteDe(p), 0x4f7a38)
    x = { p, r: redeDeSocorro(p, cen.evitar) }
    redes.set(id, x)
  }
  return x
}

/** O carro quebrado parado na amostra `i`, a `lado` m do meio, virado `vira` rad da pista. */
function quebra(p: Pista, i: number, lado: number, vira = 0) {
  const w = pontoLateral(p, i, lado), pr = projetar(p, w.x, w.y, i)
  return { x: w.x, y: w.y, psi: p.rumo[i] + vira, i: pr.i, s: pr.s, lado: pr.lado }
}

/** Roda o resgate inteiro a 60 Hz e anota o que interessa. */
function rodar(p: Pista, r: Rede, q: ReturnType<typeof quebra>, def: CarroDef = CARRO_TESTE) {
  const pl = planejar(p, r, q, def), s = new Socorro(p, r, pl, def)
  let pior = 0, encostou = Infinity, foraDoPortao = 0, maxV = 0, carregou: number | null = null, camera = Infinity
  const fases: string[] = []
  for (let t = 0; t <= ROTEIRO.noPosto + 8; t += 1 / 60) {
    s.passo(t)
    if (fases[fases.length - 1] !== s.fase) fases.push(s.fase)
    if (s.fase === "carrega" && carregou === null) carregou = t
    const c = s.caminhao
    maxV = Math.max(maxV, Math.hypot(c.vx, c.vy))
    if (s.fase !== "posto" && s.fase !== "dentro" && s.fase !== "fim") camera = Math.min(camera, Math.hypot(c.x - pl.camera.x, c.y - pl.camera.y) - CAMINHAO.tras)
    if (s.fase === "posto" || s.fase === "dentro" || s.fase === "fim") continue
    // cruzou o muro? só no vão de um portão do plano
    const pr = projetar(p, c.x, c.y, s.proj.i)
    if (Math.abs(pr.lado) > p.muro - CAMINHAO.meiaLargura && Math.abs(pr.lado) < p.muro + CAMINHAO.meiaLargura) {
      const perto = [pl.entra, pl.sai].filter((k) => k >= 0).some((k) => { const g = r.portoes[k], d = Math.abs(((pr.s - g.s + p.comprimento * 1.5) % p.comprimento) - p.comprimento / 2); return d < SOCORRO.vao / 2 + 0.5 && Math.sign(pr.lado) === g.lado })
      if (!perto) foraDoPortao = Math.max(foraDoPortao, Math.abs(Math.abs(pr.lado) - p.muro))
    }
    // a caixa do caminhão nunca entra no carro antes da carga
    if (!s.carro) {
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
      for (const [ax, aw] of [[CAMINHAO.frente, 1.25], [CAMINHAO.frente, -1.25], [-CAMINHAO.tras, 1.25], [-CAMINHAO.tras, -1.25], [0, 1.25], [0, -1.25], [CAMINHAO.frente, 0], [-CAMINHAO.tras, 0]]) {
        const px = c.x + cp * ax - sp * aw, py = c.y + sp * ax + cp * aw
        const dx = px - q.x, dy = py - q.y, l = dx * Math.cos(q.psi) + dy * Math.sin(q.psi), w = -dx * Math.sin(q.psi) + dy * Math.cos(q.psi)
        encostou = Math.min(encostou, Math.max(Math.abs(l) - def.comprimento / 2, Math.abs(w) - def.largura / 2))
      }
    }
    pior = Math.max(pior, Math.abs(s.caminhao.r))
  }
  return { pl, s, fases, encostou, foraDoPortao, maxV, carregou, pior, camera }
}

describe("guincho: o caminhão", () => {
  it("anda como caminhão: acelera devagar, não passa de ~85 km/h e dá ré", () => {
    const c = novoCarro(DEF_CAMINHAO, 0, 0, 0)
    for (let k = 0; k < HZ * 10; k++) passoCarro(c, { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
    expect(c.vx).toBeGreaterThan(8)
    expect(c.vx).toBeLessThan(20)
    for (let k = 0; k < HZ * 60; k++) passoCarro(c, { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }, ASFALTO)
    expect(c.vx).toBeLessThan(25)
    const r = novoCarro(DEF_CAMINHAO, 0, 0, 0)
    r.cambio.re = true
    for (let k = 0; k < HZ * 3; k++) passoCarro(r, { volante: 0, angulo: 0, gas: 0.4, freio: 0, mao: false }, ASFALTO)
    expect(r.vx).toBeLessThan(-0.5)
  })

  it("a plataforma desce até o chão e o piso vira rampa contínua", () => {
    const f = plataformaEm(1), cauda = daPlataforma(f.d, f.th, PLATAFORMA.cauda, PLATAFORMA.piso)
    expect(Math.abs(cauda.h)).toBeLessThan(0.08)
    expect(caudaNoChaoX()).toBeLessThan(-CAMINHAO.tras - 2)
    const em = plataformaEm(0), alto = daPlataforma(em.d, em.th, PLATAFORMA.carga, PLATAFORMA.piso)
    expect(alto.h).toBeGreaterThan(1)
    // a rampa sobe sem degrau da cauda até a cabeceira
    let antes = chaoDaRampa(f.d, f.th, cauda.x - 1)
    for (let x = cauda.x - 1; x < 0; x += 0.1) { const h = chaoDaRampa(f.d, f.th, x); expect(h - antes).toBeLessThan(0.05); antes = h }
  })

  it("o relógio do jogo: GUINCHO é a chegada do roteiro", () => {
    expect(GUINCHO).toBe(ROTEIRO.chega)
    expect(ROTEIRO.levou).toBeGreaterThan(ROTEIRO.chega)
    expect(ROTEIRO.noPosto).toBeGreaterThan(ROTEIRO.levou)
  })
})

describe("guincho: o posto e a faixa", () => {
  for (const d of PISTAS) it(`${d.id}: tem posto fora do muro, longe da pista, e portões de serviço`, () => {
    const { p, r } = redeDe(d.id), q = r.posto
    expect(q, "sem posto").not.toBeNull()
    expect(r.portoes.length).toBeGreaterThan(1)
    // nada do posto chega a 3 m do muro (de nenhuma parte da pista)
    const G = SOCORRO.galpao
    for (let X = -G.largo / 2; X <= G.largo / 2; X += 2) for (let Z = SOCORRO.meiaFaixa + 0.5; Z <= G.patio + G.fundo; Z += 2) {
      const w = noPosto(q!, X, Z), pr = projetar(p, w.x, w.y)
      expect(Math.abs(pr.lado)).toBeGreaterThan(p.muro + 2.5)
    }
    // a vaga do caminhão cabe no galpão
    expect(vagaNoGalpao() - CAMINHAO.tras).toBeGreaterThan(G.patio - 2)
  })
})

describe("guincho: o resgate inteiro", () => {
  const casos: [string, number, number, number][] = []
  for (const d of PISTAS) for (const f of [0.3, 0.62]) for (const lado of [-0.7, 0.7]) casos.push([d.id, f, lado, 0])
  casos.push(["proto-1", 0.45, 0.2, 1.2], ["serra-longa", 0.7, -0.5, Math.PI])
  for (const [id, f, lado, vira] of casos) it(`${id} em ${Math.round(f * 100)}% a ${lado > 0 ? "esquerda" : "direita"}${vira ? ", virado" : ""}: chega, carrega, leva ao posto`, () => {
    const { p, r } = redeDe(id), i = Math.round(f * p.n)
    const res = rodar(p, r, quebra(p, i, lado * (p.def.largura / 2 - 1.5), vira))
    // chega no relógio do jogo (com folga de poucos segundos: ele anda pela física)
    expect(res.s.chegouEm, res.fases.join(">")).not.toBeNull()
    expect(Math.abs(res.s.chegouEm! - ROTEIRO.chega), "chegada").toBeLessThan(ATRASO_DO_PORTAO + 1.5)
    expect(res.carregou! , "carga").toBeLessThan(ROTEIRO.chega + ATRASO_DO_PORTAO + 9)
    expect(res.fases).toContain("saindo")
    if (r.posto) expect(res.fases.slice(-1)[0], res.fases.join(">")).toBe("fim")
    expect(res.foraDoPortao, "atravessou o muro").toBe(0)
    expect(res.encostou, "bateu no carro").toBeGreaterThan(0.2)
    expect(res.maxV).toBeLessThan(CAMINHAO.faixa + 2)
    // o carro foi para a plataforma
    expect(res.s.carro?.noPiso ?? true).toBe(true)
    // a câmera fica dentro do muro e longe do caminho
    // a câmera fica dentro do muro, ou (rua estreita) numa torre atrás dele acima da tela
    const cam = res.pl.camera, pc = projetar(p, cam.x, cam.y, i)
    if (Math.abs(pc.lado) > p.muro) expect(cam.z - p.z[pc.i]).toBeGreaterThan(6)
    else expect(Math.abs(pc.lado)).toBeLessThan(p.muro - 1.5)
    expect(res.camera, "câmera no caminho do caminhão").toBeGreaterThan(1.5)
  })

  it("consertado no meio do resgate, o caminhão vai embora vazio e sai de cena", () => {
    const { p, r } = redeDe("internacional"), i = Math.round(0.4 * p.n), q = quebra(p, i, 2)
    for (const quando of [8, 20, 26]) {
      const s = new Socorro(p, r, planejar(p, r, q, CARRO_TESTE), CARRO_TESTE)
      let t = 0
      for (; t < quando; t += 1 / 60) s.passo(t)
      s.soltar()
      expect(s.carro).toBeNull()
      for (; t < quando + 70 && s.fase !== "fim"; t += 1 / 60) s.passo(t)
      expect(s.fase).toBe("fim")
      expect(s.cintas).toBe(0)
    }
  })

  it("o carro sobe pela rampa rolando, sem atravessar o piso, e termina preso na plataforma", () => {
    const { p, r } = redeDe("serra-longa"), i = Math.round(0.5 * p.n), q = quebra(p, i, -2)
    const s = new Socorro(p, r, planejar(p, r, q, CARRO_TESTE), CARRO_TESTE)
    let rolou = 0, abaixo = 0
    for (let t = 0; t < 70 && s.fase !== "saindo"; t += 1 / 60) {
      s.passo(t)
      const k = s.carro
      if (!k) continue
      rolou = Math.max(rolou, k.rolou)
      if (!k.noPiso) { const f = plataformaEm(s.plataforma); abaixo = Math.min(abaixo, k.h - chaoDaRampa(f.d, f.th, k.x)) }
    }
    expect(rolou).toBeGreaterThan(4)
    expect(abaixo).toBeGreaterThan(-0.15)
    expect(s.carro!.noPiso).toBe(true)
    expect(s.cintas).toBe(4)
  })
})

describe("guincho: o desenho", () => {
  /** Chamadas de desenho e triângulos de um grupo (só o que está visível). */
  function custo(o: Object3D) {
    let chamadas = 0, tris = 0
    o.traverseVisible((m) => {
      const g = (m as Mesh).geometry
      if (!g || !(m as Mesh).isMesh) { if ((m as Points).isPoints) chamadas++; return }
      chamadas++
      const n = g.index ? g.index.count / 3 : g.getAttribute("position").count / 3
      tris += n * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1)
    })
    return { chamadas, tris }
  }
  it("o caminhão custa pouco: poucas chamadas de desenho e peças divididas entre os caminhões", () => {
    const a = montarCaminhao(false), b = montarCaminhao(true), aj = montarAjudantes()
    const ca = custo(a), cb = custo(b)
    expect(ca.chamadas).toBeLessThanOrEqual(6)
    expect(cb.chamadas).toBeLessThanOrEqual(8)
    expect(ca.tris).toBeLessThan(9000)
    expect(custo(aj.operador).tris + custo(aj.cabo).tris).toBeLessThan(1200)
    // a carroceria é a mesma geometria nos dois (só a malha das luzes é de cada um)
    const corpo = (g: Object3D) => ((g.userData.corpo as Object3D).children[0] as Mesh).geometry
    expect(corpo(a)).toBe(corpo(b))
    expect((a.userData.luzes as Mesh).geometry).not.toBe((b.userData.luzes as Mesh).geometry)
    // posar não cria nada novo
    const antes = (a.userData.luzes as Mesh).geometry
    posarCaminhao(a, { giro: 1, esterco: 0.3, rol: 0.02, arf: 0.01, plataforma: 0.6, motorista: false, tempo: 3.3, giroflex: true, pisca: 1, freio: true, re: true, farol: true })
    expect((a.userData.luzes as Mesh).geometry).toBe(antes)
    soltarCaminhao(a); soltarCaminhao(b)
  })
})

describe("guincho: HUD e som", () => {
  it("o HUD diz a caminho com o relógio, depois no guincho e no posto", () => {
    expect(textoDoGuincho(12)!.titulo).toBe("GUINCHO A CAMINHO · 0:12")
    expect(textoDoGuincho(0)).toBeNull()
    expect(textoDoGuincho(0, { fase: "levando", faltam: 0 })!.titulo).toBe("NO GUINCHO")
    expect(textoDoGuincho(0, { fase: "posto", faltam: 0 })!.titulo).toBe("NO POSTO")
  })
  it("o diesel sobe com o giro e o som cai com a distância", () => {
    expect(hzDoDiesel(2000)).toBeGreaterThan(hzDoDiesel(800))
    expect(volumeDoGuincho(2)).toBe(1)
    expect(volumeDoGuincho(60)).toBeLessThan(volumeDoGuincho(20))
    expect(volumeDoGuincho(400)).toBe(0)
  })
})
