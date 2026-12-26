// O fim de corrida de cinema (estudo 22, frente 7; fim-de-corrida.ts, champanhe3d.ts): o roteiro
// avança e termina em todas as pistas, com e sem pit lane; os carros não se atropelam e param no
// asfalto; pular funciona; o jato não cria nada por quadro; e o pódio cabe nas chamadas.
import v8 from "node:v8"
import vm from "node:vm"
import { type Group, InstancedMesh, Mesh, type Object3D, PerspectiveCamera, Points, Vector3 } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { CARRO_TESTE } from "../carro"
import { CHAMPANHE } from "../champanhe3d"
import { Cerimonia, ETAPAS_FIM, FIM, type EtapaFim, type SomDoFim, layoutDoFim, posDoCarro } from "../fim-de-corrida"
import { foraDoAsfalto } from "../pit"
import { PISTAS, type Pista, montarPista, projetar } from "../pista"
import { montarPiloto } from "../podio"
import { EQUIPES, VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 100 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const pistas = new Map<string, Pista>()
const pistaDe = (id: string) => { let p = pistas.get(id); if (!p) { p = montarPista(PISTAS.find((q) => q.id === id)!); pistas.set(id, p) } return p }
const top = [
  { nome: "ROCHA", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 0 } },
  { nome: "VOCÊ", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, pintura: 1 } },
  { nome: "VIDAL", def: CARRO_TESTE, visual: { ...VISUAL_PADRAO, equipe: 2 } },
]
const DT = 1 / 60

/** Chamadas de desenho do que está visível (pais visíveis também). */
function chamadas(raiz: Object3D) {
  let n = 0
  const ver = (o: Object3D) => {
    if (!o.visible) return
    if ((o instanceof Mesh || o instanceof Points) && !(o instanceof InstancedMesh && o.count === 0)) n++
    for (const c of o.children) ver(c)
  }
  ver(raiz)
  return n
}

/** Bytes alocados por chamada de `f` (o menor de 7 rodadas, com o coletor rodado antes), como otimizacao19.test. */
function bytesPor(f: (k: number) => void, n = 120) {
  v8.setFlagsFromString("--expose_gc")
  const gc = vm.runInNewContext("gc") as () => void
  // aquecido como num jogo de verdade (minutos a 60 quadros): antes disso o V8 ainda não otimizou
  // as contas e cada número intermediário vira um objeto
  for (let k = 0; k < 4000; k++) f(k % 200)
  let melhor = Infinity
  for (let r = 0; r < 7; r++) {
    gc()
    const h0 = process.memoryUsage().heapUsed
    for (let k = 0; k < n; k++) f(200 + r * n + k)
    melhor = Math.min(melhor, (process.memoryUsage().heapUsed - h0) / n)
  }
  return melhor
}

describe("o palco do fim de corrida, em todas as pistas", () => {
  for (const def of PISTAS) {
    it(`${def.id}: os três chegam, não se tocam, ficam no asfalto e param na vaga`, () => {
      const p = pistaDe(def.id), L = layoutDoFim(p)
      expect(L.comPit).toBe(!!p.pit)
      const q = [0, 1, 2].map(() => ({ s: 0, lado: 0, v: 0 }))
      for (let t = 0; t <= FIM.etapas.festa + 0.01; t += 0.05) {
        for (let k = 0; k < 3; k++) {
          posDoCarro(L, k, t, q[k])
          expect(foraDoAsfalto(p, ((q[k].s % p.comprimento) + p.comprimento) % p.comprimento, q[k].lado, 0.9), `${def.id} carro ${k} em t=${t.toFixed(2)} (s ${q[k].s.toFixed(1)}, lado ${q[k].lado.toFixed(1)})`).toBe(false)
          // ninguém passa da placa de outro: as placas ficam fora do caminho
          for (const pl of L.placas) expect(Math.abs(q[k].s - pl.s) > 2.4 || Math.abs(q[k].lado - pl.lado) > 1.2).toBe(true)
        }
        // um atrás do outro (na mesma faixa) ou lado a lado: nunca um dentro do outro
        for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
          const ok = Math.abs(q[a].s - q[b].s) >= 5.2 || Math.abs(q[a].lado - q[b].lado) >= 2.2
          expect(ok, `${def.id} ${a}×${b} em t=${t.toFixed(2)}: Δs ${(q[a].s - q[b].s).toFixed(1)} Δlado ${(q[a].lado - q[b].lado).toFixed(1)}`).toBe(true)
        }
      }
      // parados nas vagas, na ordem (o 1º na frente na pit lane; lado a lado na rua)
      for (let k = 0; k < 3; k++) { posDoCarro(L, k, FIM.etapas.festa, q[k]); expect(q[k].v).toBe(0); expect(q[k].s).toBeCloseTo(L.vagas[k].s); expect(q[k].lado).toBeCloseTo(L.vagas[k].lado) }
      if (p.pit) { expect(L.vagas[0].s).toBeGreaterThan(L.vagas[1].s); expect(L.vagas[1].s).toBeGreaterThan(L.vagas[2].s) }
      // a velocidade da volta de desaceleração: de ~100 km/h para baixo, nada de corrida
      posDoCarro(L, 0, 0, q[0]); expect(q[0].v * 3.6).toBeLessThan(125); expect(q[0].v * 3.6).toBeGreaterThan(60)
      // o pódio no asfalto, entre os muros
      expect(Math.abs(L.podio.lado) + 3.5).toBeLessThan(p.meia + 1)
    })
  }
})

describe("a cerimônia (fim-de-corrida.ts)", () => {
  const rodar = (c: Cerimonia, ate: number, cada?: (t: number) => void) => { for (let t = 0; t <= ate; t += DT) { c.quadro(t); cada?.(t) } }

  for (const id of PISTAS.map((q) => q.id)) {
    it(`${id}: passa por todas as etapas, em ordem, e termina no fim; a câmera nunca sai dos muros`, () => {
      const p = pistaDe(id), c = new Cerimonia(top, { pista: p })
      const vistas: EtapaFim[] = [], sons: SomDoFim["tipo"][] = []
      let respingos = 0, maxVivas = 0
      rodar(c, FIM.etapas.fim + 4, () => {
        if (vistas[vistas.length - 1] !== c.etapa) vistas.push(c.etapa)
        expect(Number.isFinite(c.de.x + c.de.y + c.de.z + c.para.x + c.fov)).toBe(true)
        // a câmera dentro dos muros (no chão da pista: x, −z do Three)
        const pr = projetar(p, c.de.x, -c.de.z)
        expect(Math.abs(pr.lado), `${id} câmera em ${c.t.toFixed(2)} s (${c.etapa}): lado ${pr.lado.toFixed(1)}`).toBeLessThanOrEqual(p.muro)
        c.tirarSons((s) => sons.push(s.tipo))
        respingos = Math.max(respingos, c.champanhe.respingos(c.t)); maxVivas = Math.max(maxVivas, c.champanhe.vivas(c.t))
      })
      expect(vistas).toEqual(ETAPAS_FIM)
      expect(c.etapa).toBe("fim")
      // o champanhe saiu das três garrafas, caiu e virou espuma
      expect(c.champanhe.lancadas).toBeGreaterThan(150)
      expect(maxVivas).toBeGreaterThan(40)
      expect(maxVivas).toBeLessThanOrEqual(CHAMPANHE.gotas)
      expect(respingos).toBeGreaterThan(10)
      // três rolhas, três jatos e a torcida duas vezes (o vencedor no teto e o troféu)
      expect(sons.filter((s) => s === "estouro")).toHaveLength(3)
      expect(sons.filter((s) => s === "jato")).toHaveLength(3)
      expect(sons.filter((s) => s === "plateia")).toHaveLength(2)
      c.destruir()
    })
  }

  for (const id of PISTAS.map((q) => q.id)) {
    it(`${id}: cada corte enquadra quem importa (o vencedor no quadro; no pódio os três)`, () => {
      const p = pistaDe(id), c = new Cerimonia(top, { pista: p }), cam = new PerspectiveCamera(50, 16 / 9, 0.3, 2500)
      const por = c as unknown as { noCarro: Vector3[]; pilotos: { g: Group }[] }, v = new Vector3()
      const naTela = (q: Vector3, folga = 1) => {
        cam.position.copy(c.de); cam.up.set(0, 1, 0); cam.lookAt(c.para); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
        v.copy(q).project(cam)
        return Math.abs(v.x) <= folga && Math.abs(v.y) <= folga && v.z < 1
      }
      const fora: string[] = []
      for (let t = 0; t <= FIM.etapas.fim + 3; t += 0.25) {
        c.quadro(t)
        const e = c.etapa
        if (e === "chegada" || e === "parque") { if (!naTela(por.noCarro[0])) fora.push(`${t} ${e} vencedor`) }
        if (e === "parque" && t > FIM.para[2] + 0.2) for (let k = 0; k < 3; k++) if (!naTela(por.noCarro[k])) fora.push(`${t} parque carro ${k}`)
        if (e === "festa") { const w = por.pilotos[0].g; if (w.visible && !naTela(v.copy(w.position).setY(w.position.y + 1.2))) fora.push(`${t} festa vencedor`) }
        if (e === "podio" || e === "fim") for (let k = 0; k < 3; k++) {
          const g = por.pilotos[k].g
          // no close do vencedor (o chacoalhar) só ele precisa caber
          if (k && t >= FIM.etapas.podio + 5 && t < FIM.chacoalha[0][1]) continue
          if (!naTela(v.copy(g.position).setY(g.position.y + 1.6))) fora.push(`${t} ${e} piloto ${k}`)
        }
      }
      expect(fora).toEqual([])
      c.destruir()
    })
  }

  it("com um rival só (dois no pódio), monta e termina", () => {
    const c = new Cerimonia(top.slice(0, 2), { pista: pistaDe("proto-1") })
    rodar(c, FIM.etapas.fim + 1)
    expect(c.etapa).toBe("fim")
    c.destruir()
  })

  it("pular: de antes do pódio vai para o pódio, do pódio para o fim; voltar de assistir começa no pódio", () => {
    const c = new Cerimonia(top, { pista: pistaDe("proto-1") })
    c.quadro(2); expect(c.etapa).toBe("chegada")
    c.pular(); c.quadro(2 + DT); expect(c.etapa).toBe("podio")
    expect(c.t).toBeCloseTo(FIM.etapas.podio, 1)
    c.pular(); c.quadro(2 + 2 * DT); expect(c.etapa).toBe("fim")
    c.pular(); c.quadro(2 + 3 * DT); expect(c.etapa).toBe("fim") // no fim não tem para onde ir
    // num salto não toca nada (a rolha que passou fica para trás)
    let n = 0; c.tirarSons(() => n++); expect(n).toBe(0)
    const d = new Cerimonia(top, { pista: pistaDe("centro"), desde: "podio" })
    expect(d.etapa).toBe("podio")
    c.destruir(); d.destruir()
  })

  it("a vitrine repete: depois do fim volta ao começo, com o champanhe de volta na garrafa", () => {
    const c = new Cerimonia(top, { pista: pistaDe("proto-1"), desde: "podio", repete: true })
    const inicio = FIM.etapas.podio, volta = FIM.etapas.fim + FIM.repete - inicio
    rodar(c, volta - 0.5)
    expect(c.etapa).toBe("fim")
    expect(c.champanhe.lancadas).toBeGreaterThan(0)
    c.quadro(volta + 0.2)
    expect(c.etapa).toBe("podio")
    expect(c.champanhe.lancadas).toBe(0)
    expect(c.champanhe.vivas(c.t)).toBe(0)
    c.destruir()
  })

  it("o jato não cria nada por quadro (nem o resto do pódio); medido em bytes por quadro", () => {
    const c = new Cerimonia(top, { pista: pistaDe("proto-1") })
    // no meio do jato dos três (o quadro inteiro: carros, pessoas, troféus, câmera e as gotas)
    const pop = FIM.chacoalha[0][1], jato = bytesPor((k) => c.quadro(pop - FIM.etapas.chegada + 0.3 + (k % 120) * DT))
    // a chegada (os carros andando, a câmera da TV)
    const chegada = bytesPor((k) => c.quadro(1 + (k % 200) * DT))
    // a festa (pilotos saindo, a equipe correndo)
    const festa = bytesPor((k) => c.quadro(FIM.etapas.festa + 1 + (k % 200) * DT))
    // só o lançamento das gotas (o que roda a cada quadro do jato), sem o resto do quadro
    const boca = c.champanhe.obj.position.clone().set(0, 2.6, 0), dir = boca.clone().set(0.6, 0.4, 0.7).normalize()
    const soJato = bytesPor((k) => c.champanhe.jato(0, boca, dir, 1, 40 + k * DT, DT))
    console.info(`[fim-de-corrida] bytes por quadro: chegada ${chegada.toFixed(0)}, festa ${festa.toFixed(0)}, jato ${jato.toFixed(0)} (o lançamento das gotas sozinho: ${soJato.toFixed(0)})`)
    expect(soJato).toBeLessThan(400)
    // (o que sobra é número em caixa do V8 e o posarRodas do modelo.ts, ~170 B por carro: nenhuma
    // geometria, material, vetor ou lista)
    expect(jato).toBeLessThan(2000)
    expect(chegada).toBeLessThan(2000)
    expect(festa).toBeLessThan(2000)
    // e as gotas usam sempre os mesmos buffers
    const a = c.champanhe.gotas.geometry.getAttribute("aTV").array
    c.quadro(pop + 0.5); c.quadro(pop + 0.6)
    expect(c.champanhe.gotas.geometry.getAttribute("aTV").array).toBe(a)
    c.destruir()
  })

  it("chamadas de desenho: o pódio com tudo na tela cabe em 80 (no Leve, menos), as gotas num pool de 150 a 520", () => {
    const c = new Cerimonia(top, { pista: pistaDe("proto-1") }), l = new Cerimonia(top, { pista: pistaDe("proto-1"), leve: true })
    const t = FIM.chacoalha[0][1] + 1
    c.quadro(t); l.quadro(t)
    const cheio = chamadas(c.raiz), leve = chamadas(l.raiz)
    console.info(`[fim-de-corrida] chamadas no pódio: ${cheio} (Leve ${leve}); antes do pódio: ${(() => { c.quadro(5); return chamadas(c.raiz) })()}`)
    expect(cheio).toBeLessThanOrEqual(80)
    expect(leve).toBeLessThan(cheio)
    expect(c.champanhe.tamanhoDoPool).toBeGreaterThanOrEqual(150); expect(c.champanhe.tamanhoDoPool).toBeLessThanOrEqual(520)
    expect(l.champanhe.tamanhoDoPool).toBeLessThan(c.champanhe.tamanhoDoPool)
    c.destruir(); l.destruir()
  })

  it("no pódio: o vencedor no degrau do meio, o troféu na mão erguida e a garrafa na outra", () => {
    const c = new Cerimonia(top, { pista: pistaDe("centro") })
    c.quadro(FIM.trofeus[0] + FIM.voa + 0.5)
    c.raiz.updateMatrixWorld(true)
    const ouro = c.raiz.children.find((o) => o instanceof Mesh && !o.matrixAutoUpdate) as Mesh
    expect(ouro).toBeTruthy()
    const y = ouro.matrix.elements[13], chao = c.podio.position.y
    // a mão erguida do vencedor: ~1,2 m do degrau + ~2 m de braço para cima
    expect(y - chao).toBeGreaterThan(2.6)
    c.destruir()
  })
})

describe("o piloto com pernas (para andar)", () => {
  it("as pernas num grupo cada, presas no quadril; de pé o desenho é o mesmo", () => {
    const a = montarPiloto(EQUIPES[0].corpo, EQUIPES[0].detalhe, "parado", { pele: 0xd9a47c })
    const b = montarPiloto(EQUIPES[0].corpo, EQUIPES[0].detalhe, "parado", { pele: 0xd9a47c, pernas: true })
    expect((b.userData.pernas as Group[]).length).toBe(2)
    expect(a.userData.pernas).toBeUndefined()
    const malhas = (g: Object3D) => { let n = 0; g.traverse((o) => { if ((o as Mesh).isMesh) n++ }); return n }
    expect(malhas(b)).toBe(malhas(a) + 2)
    expect(malhas(b)).toBeLessThanOrEqual(5)
  })
})
