// Receita do desenho (visual.ts) e carro montado por ela (modelo.ts): o que fica salvo,
// a leitura tolerante, a física intocada e as chamadas de desenho por carro (estudo 04,
// passo 4: jogador ≤ 15 e 5 mil triângulos, rival ≤ 8 contando o nome que o render3d põe).
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferGeometry, Color, type Group, type InstancedMesh, Matrix4, type Mesh, type Object3D } from "three"
import { CARRO_TESTE } from "../carro"
import { acenderFreio, montarCarro, pintar, posarRodas } from "../modelo"
import {
  ACABAMENTOS, ADESIVOS, AROS, ASAS, CAPOS, KITS, CHAVE_PINTURA_ANTIGA, CHAVE_VISUAL, CORES, CORES_ARO, CUPE, ID_CARRO_PADRAO, PINTURAS, PRONTOS, VISUAL_PADRAO, type VisualCarro,
  FORMAS, EQUIPES, coresDe, equipeDe, formaDe, lerVisual, normalizarVisual, salvarVisual,
} from "../visual"
import { RIVAIS, VISUAIS_RIVAIS } from "../rivais"

// a sombra do carro pinta as manchas num canvas: no Node basta um canvas de mentira
beforeAll(() => {
  // o resto da API 2D (os adesivos pintam com ela) vira função que não faz nada
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

function armazem(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

/** Chamadas de desenho e triângulos do que está visível (como o renderer.info conta). */
/**
 * Uma forma desenhada pelo jogo (sem malha pronta), para o que só existe nelas. Desde o ZÊNITE
 * (17/12) todas as formas têm malha: o protótipo perde a dele só enquanto o teste roda.
 */
const PROTO = FORMAS.find((f) => f.id === "prototipo")!, SEM_MALHA = PROTO.id
function semMalha<T>(f: () => T): T {
  const m = PROTO.malha
  delete (PROTO as { malha?: string }).malha
  try { return f() } finally { (PROTO as { malha?: string }).malha = m }
}

function contar(raiz: Object3D) {
  let chamadas = 0, triangulos = 0
  const visivel = (o: Object3D | null): boolean => !o || (o.visible && visivel(o.parent))
  raiz.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || !visivel(o)) return
    const geo = m.geometry as BufferGeometry
    const n = geo.index ? geo.index.count : geo.getAttribute("position").count
    chamadas += Array.isArray(m.material) ? geo.groups.length : 1
    triangulos += (n / 3) * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1)
  })
  return { chamadas, triangulos }
}

describe("receita do visual", () => {
  it("o padrão é o cupê de hoje com a primeira pintura", () => {
    expect(VISUAL_PADRAO).toEqual({ forma: "cupe", pintura: 0, detalhe: -1, acabamento: "brilhante", aro: 0, corAro: 0, asa: 0, kit: 0, capo: 0, adesivo: 0, numero: 0, equipe: -1, painel: 0, parabrisa: 0, farol: 0, extras: 0, altura: 0, letraPneu: 0, vidro: 0 })
    expect(formaDe(VISUAL_PADRAO)).toBe(CUPE)
    expect(lerVisual(ID_CARRO_PADRAO, armazem())).toEqual(VISUAL_PADRAO)
  })

  it("salva na chave nova, por carro, sem mexer nos outros carros", () => {
    const a = armazem()
    salvarVisual("carcara", { forma: "cupe", pintura: 3 }, a)
    salvarVisual("tormenta", { forma: "cupe", pintura: 5 }, a)
    expect(JSON.parse(a.m.get(CHAVE_VISUAL)!)).toEqual({ v: 1, carros: { carcara: { ...VISUAL_PADRAO, pintura: 3 }, tormenta: { ...VISUAL_PADRAO, pintura: 5 } } })
    expect(lerVisual("carcara", a).pintura).toBe(3)
    expect(lerVisual("tormenta", a).pintura).toBe(5)
    expect(a.m.has(CHAVE_PINTURA_ANTIGA)).toBe(false)
  })

  it("traz a pintura da chave antiga enquanto não houver a nova", () => {
    expect(lerVisual("carcara", armazem({ [CHAVE_PINTURA_ANTIGA]: "4" })).pintura).toBe(4)
    const a = armazem({ [CHAVE_PINTURA_ANTIGA]: "4" })
    salvarVisual("carcara", { forma: "cupe", pintura: 6 }, a)
    expect(lerVisual("carcara", a).pintura).toBe(6)
  })

  it("dado ausente, corrompido ou fora da faixa carrega o padrão sem erro", () => {
    for (const bruto of ["{", "null", "42", '{"v":1,"carros":7}', '{"v":1,"carros":{"carcara":{"forma":"nave","pintura":99}}}', '{"v":1,"carros":{"carcara":{"pintura":-1}}}', '{"v":1,"carros":{"carcara":{"pintura":1.5}}}'])
      expect(lerVisual("carcara", armazem({ [CHAVE_VISUAL]: bruto }))).toEqual(VISUAL_PADRAO)
    for (const antiga of ["x", "-2", "12", "2.5", ""]) expect(lerVisual("carcara", armazem({ [CHAVE_PINTURA_ANTIGA]: antiga }))).toEqual(VISUAL_PADRAO)
    expect(normalizarVisual({ forma: "cupe", pintura: PINTURAS.length - 1, sobra: 1 })).toEqual({ ...VISUAL_PADRAO, pintura: PINTURAS.length - 1 })
    // campos novos fora da faixa ou de tipo errado voltam ao padrão, cada um por si
    expect(normalizarVisual({ pintura: 2, detalhe: -2, acabamento: "cromado", aro: AROS.length, corAro: 1.5, asa: "gt" })).toEqual({ ...VISUAL_PADRAO, pintura: 2 })
    expect(normalizarVisual({ pintura: 2, detalhe: 11, acabamento: "fosco", aro: 3, corAro: 3, asa: 3 })).toEqual({ ...VISUAL_PADRAO, pintura: 2, detalhe: 11, acabamento: "fosco", aro: 3, corAro: 3, asa: 3 })
    // bodykit, capô, adesivo e número (06/12): receita salva antes deles carrega sem nenhum
    expect(normalizarVisual({ pintura: 2, kit: 4, capo: -1, adesivo: 1.5, numero: 100 })).toEqual({ ...VISUAL_PADRAO, pintura: 2 })
    expect(normalizarVisual({ kit: KITS.length - 1, capo: CAPOS.length - 1, adesivo: ADESIVOS.length - 1, numero: 99 })).toEqual({ ...VISUAL_PADRAO, kit: KITS.length - 1, capo: CAPOS.length - 1, adesivo: ADESIVOS.length - 1, numero: 99 })
    const quebrado = { getItem: () => { throw new Error("bloqueado") }, setItem: () => { throw new Error("cheio") } }
    expect(lerVisual("carcara", quebrado)).toEqual(VISUAL_PADRAO)
    expect(() => salvarVisual("carcara", VISUAL_PADRAO, quebrado)).not.toThrow()
  })
})

describe("carro montado pela receita", () => {
  it("a física não muda com o visual", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    for (let p = 0; p < PINTURAS.length; p++) montarCarro(CARRO_TESTE, { forma: "cupe", pintura: p })
    montarCarro(CARRO_TESTE, VISUAL_PADRAO, "rival"); montarCarro(CARRO_TESTE, VISUAL_PADRAO, "fantasma")
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes)
  })

  it("jogador: ≤ 15 chamadas e ≤ 5 mil triângulos, com a chama acesa ou não; mesmos triângulos de antes da junção", () => {
    const g = montarCarro(CARRO_TESTE, VISUAL_PADRAO, "jogador")
    const apagada = contar(g)
    expect(apagada.chamadas).toBe(6)
    expect(apagada.triangulos).toBe(3086) // em 26/12 a roda ganhou o lábio do aro, o cubo e o pneu em anel (banda e flanco, sem tampa por cima do aro; dono: "o preto tá sobrepondo as rodas"): +28 por roda, +112; em 24/12 (estudo 19) a roda ficou só com a face de fora desenhada (as da esquerda viradas meia volta): -96, para caber a estética nova; antes, 3.070: o assoalho por baixo (dono, 16/12: "os carros continuam ocos") pôs 26, e o piso de dentro saiu; a carroceria por seções (14/12) pôs 1.054: seções a cada 2% do comprimento, 13 pontos cada, e as pontas arredondadas; o carro de 30 malhas tinha 1.350 triângulos à vista; a sombra em duas camadas de 2 × 2 células (B3) tem 14 a mais; a faixa do capô (12, enterrada na lataria) virou adesivo em 06/12; a feição (vidros, faróis e lanternas redondos, boca) pôs 290 em 06/12, noite; o chanfro em 5 passos e o braço e o espelho dos retrovisores, 168 em 07/12; as caixas de roda (meio disco escuro e o vão até a saia), 88 em 07/12; o padrão (CARCARÁ) virou Mustang em 07/12: lábio na tampa em vez da asa nos postes, sem saia nem difusor, -56 triângulos e uma chamada a menos (sem peça de detalhe); em 14/12 o CARCARÁ ganhou a malha do Mustang low-poly (ynesolefru): 3.044 triângulos e uma chamada a menos (os retrovisores vêm na malha); em 21/12 o piloto sentado (piloto3d.ts) pôs as mesmas 168 que as faces escondidas dos aros e raios deixaram de ter
    for (const m of g.userData.chamas as Mesh[]) m.visible = true
    const acesa = contar(g)
    expect(acesa.chamadas).toBeLessThanOrEqual(15)
    expect(acesa.triangulos).toBeLessThanOrEqual(5000)
  })

  it("todas as combinações de acabamento, aro, cor do aro e asa: ≤ 15 chamadas, ≤ 5 mil triângulos, física intocada", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    // (estudo 19: 8 aros × 8 asas; o acabamento e a cor do aro não mudam a geometria, então andam junto)
    for (let aro = 0; aro < AROS.length; aro++) for (let asa = 0; asa < ASAS.length; asa++) {
      const ac = ACABAMENTOS[(aro + asa) % ACABAMENTOS.length], corAro = (aro * 3 + asa) % CORES_ARO.length
      const v: VisualCarro = { forma: "cupe", pintura: 4, detalhe: 9, acabamento: ac.id, aro, corAro, asa }
      const g = montarCarro(CARRO_TESTE, v, "jogador")
      for (const m of g.userData.chamas as Mesh[]) m.visible = true
      const n = contar(g)
      expect(n.chamadas).toBeLessThanOrEqual(15)
      expect(n.triangulos).toBeLessThanOrEqual(5000)
      expect(contar(montarCarro(CARRO_TESTE, v, "rival")).chamadas).toBeLessThanOrEqual(7)
    }
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes)
  }, 20_000) // centenas de montagens do CUPE, que desde 14/12 é por seções (~9 ms cada): com a suíte toda em paralelo passava de 5 s

  it("bodykit, capô, adesivo e número em todas as formas: ≤ 15 chamadas, ≤ 5 mil triângulos; rival ≤ 7; física intocada", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    // cada forma com todo kit × capô, e com todo adesivo (o kit e o capô variando junto): 192 carros
    const casos: VisualCarro[] = []
    for (const [fi, forma] of FORMAS.entries()) {
      for (let kit = 0; kit < KITS.length; kit++) for (let capo = 0; capo < CAPOS.length; capo++) casos.push({ ...VISUAL_PADRAO, forma: forma.id, kit, capo })
      for (let adesivo = 0; adesivo < ADESIVOS.length; adesivo++) casos.push({ ...VISUAL_PADRAO, forma: forma.id, kit: adesivo % KITS.length, capo: (adesivo + fi) % CAPOS.length, adesivo, numero: adesivo % 2 ? 0 : 23 })
    }
    for (const v of casos) {
      const adesivo = v.adesivo
      const g = montarCarro(CARRO_TESTE, v, "jogador")
      for (const m of g.userData.chamas as Mesh[]) m.visible = true
      const n = contar(g)
      expect(n.chamadas).toBeLessThanOrEqual(15)
      expect(n.triangulos).toBeLessThanOrEqual(5000)
      expect(contar(montarCarro(CARRO_TESTE, v, "rival")).chamadas).toBeLessThanOrEqual(7)
      // o adesivo de lado é uma malha só, e só quando há o que pintar
      const lateral = !["nenhum", "faixas", "capo"].includes(ADESIVOS[adesivo].id)
      expect(Boolean(g.userData.adesivo)).toBe(lateral || v.numero > 0)
    }
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes)
  }, 30000)

  it("adesivo de lado: vai na própria tinta (estudo 19), com a textura dele, sem malha a mais", () => {
    // até 24/12 era uma malha colada por fora da lataria; agora a textura do adesivo vai no shader da tinta (envelope.ts)
    for (const sem of [true, false]) {
      const v = { ...VISUAL_PADRAO, forma: sem ? SEM_MALHA : "cupe", adesivo: ADESIVOS.findIndex((a) => a.id === "chamas"), numero: 7 }
      const g = sem ? semMalha(() => montarCarro(CARRO_TESTE, v)) : montarCarro(CARRO_TESTE, v)
      expect((g.userData.adesivo as { id: string }).id).toBe("chamas")
      const u = (g.userData.pintura as { tinta: { userData: { pinta?: { uAd: { value: unknown }; uAdLiga: { value: number }; uAdL: { value: number }; uAdFaixa: { value: { x: number } } } } } }).tinta.userData.pinta!
      expect(u.uAd.value).toBeTruthy(); expect(u.uAdLiga.value).toBe(1); expect(u.uAdL.value).toBeGreaterThan(3)
      expect(u.uAdFaixa.value.x).toBe(sem ? -1e3 : 0.2) // na malha, só o lado de verdade (como o decalque)
      // sem o adesivo nem número, a tinta é a de sempre (sem o shader)
      const limpo = (sem ? semMalha(() => montarCarro(CARRO_TESTE, { ...v, adesivo: 0, numero: 0 })) : montarCarro(CARRO_TESTE, { ...v, adesivo: 0, numero: 0 }))
      expect((limpo.userData.pintura as { tinta: { userData: Record<string, unknown> } }).tinta.userData.pinta).toBeUndefined()
    }
  })

  it("os visuais prontos são receitas válidas e diferentes entre si", () => {
    expect(PRONTOS).toHaveLength(18) // estudo 19: + Noite na cidade e Tuner; estudo 22: + os quatro da abertura de Shibuya
    for (const p of PRONTOS) expect(normalizarVisual({ forma: "cupe", ...p.visual })).toEqual({ forma: "cupe", ...p.visual })
    expect(new Set(PRONTOS.map((p) => JSON.stringify(p.visual))).size).toBe(18)
    // os seis estilos por disciplina (estudo 14) vêm primeiro
    expect(PRONTOS.slice(0, 6).every((p) => p.disciplina && p.dica)).toBe(true)
  })

  it("acabamento e detalhe: metálico reflete a cor, fosco quase não brilha; V troca a cor e mantém o resto", () => {
    const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, pintura: 1, detalhe: 2, acabamento: "fosco" })
    const p = g.userData.pintura as { tinta: { color: Color; shininess: number; specular: Color }; detalhe: { color: Color } }
    expect(p.tinta.shininess).toBeLessThan(10); expect(p.detalhe.color.getHex()).toBe(PINTURAS[2].corpo)
    pintar(g, 5)
    expect(p.tinta.color.getHex()).toBe(PINTURAS[5].corpo); expect(p.tinta.shininess).toBeLessThan(10); expect(p.detalhe.color.getHex()).toBe(PINTURAS[2].corpo)
    const m = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, pintura: 1, acabamento: "metalico" }).userData.pintura as typeof p
    expect(m.tinta.shininess).toBeGreaterThan(100)
    expect(m.tinta.specular.b).toBeGreaterThan(m.tinta.specular.r) // o azul da pintura no reflexo
  })

  it("rival: ≤ 7 chamadas (+ o nome = 8); fantasma: 2", () => {
    expect(contar(montarCarro(CARRO_TESTE, { forma: "cupe", pintura: 2 }, "rival")).chamadas).toBeLessThanOrEqual(7)
    expect(contar(montarCarro(CARRO_TESTE, VISUAL_PADRAO, "fantasma")).chamadas).toBe(2)
  })

  it("câmera de dentro: some a carroceria, ficam os retrovisores", () => {
    // numa forma desenhada: a malha já traz os retrovisores dela
    const g = semMalha(() => montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, forma: SEM_MALHA }))
    const chassi = g.userData.chassi as Group, carroceria = g.userData.carroceria as Object3D[]
    const retro = chassi.children.filter((o) => o.userData.retrovisor)
    expect(retro).toHaveLength(1)
    expect(carroceria).not.toContain(retro[0])
    expect(carroceria).not.toContain((g.userData.chamas as Mesh[])[0])
    expect(carroceria.length).toBe(chassi.children.length - 2)
  })

  it("rodas: a malha instanciada segue o pivô (esterço) e a roda (giro)", () => {
    const g = montarCarro(CARRO_TESTE)
    posarRodas(g, 0.3, 1.7)
    const pivos = g.userData.pivos as Object3D[], rodas = g.userData.rodas as Object3D[], malha = g.userData.malhaRodas as InstancedMesh
    expect(pivos[0].rotation.y).toBe(0.3); expect(pivos[2].rotation.y).toBe(0)
    const m = new Matrix4(), esperado = new Matrix4()
    for (let i = 0; i < 4; i++) {
      malha.getMatrixAt(i, m)
      esperado.multiplyMatrices(pivos[i].matrix, rodas[i].matrix)
      m.elements.forEach((v, k) => expect(v).toBeCloseTo(esperado.elements[k], 6)) // a matriz da instância é float32
      expect(rodas[i].rotation.z).toBe(i % 2 ? 1.7 : -1.7) // a da esquerda vai virada (estudo 19: o desenho só na face de fora) e gira ao contrário
    }
    expect(g.userData.raioRoda).toBe(CUPE.roda.raio)
  })

  it("luz de freio acende e apaga só as lanternas; a pintura troca sem remontar", () => {
    const g = montarCarro(CARRO_TESTE)
    const l = g.userData.luz as { geo: BufferGeometry; ini: number; fim: number }
    const cor = l.geo.getAttribute("color"), c = new Color()
    const em = (i: number) => c.setRGB(cor.getX(i), cor.getY(i), cor.getZ(i)).getHex()
    expect(em(l.ini)).toBe(CORES.lanterna); expect(em(0)).toBe(CORES.farol)
    acenderFreio(g, true)
    expect(em(l.ini)).toBe(CORES.lanternaAcesa); expect(em(l.fim - 1)).toBe(CORES.lanternaAcesa); expect(em(l.ini - 1)).toBe(CORES.farol)
    acenderFreio(g, false)
    expect(em(l.fim - 1)).toBe(CORES.lanterna)
    pintar(g, 3)
    const p = g.userData.pintura as { tinta: { color: Color }; detalhe: { color: Color } }
    expect(p.tinta.color.getHex()).toBe(PINTURAS[3].corpo)
    expect(p.detalhe.color.getHex()).toBe(PINTURAS[3].detalhe)
  })
})

describe("faixas de corrida", () => {
  it("não passam por cima do para-brisa em nenhuma forma", async () => {
    const { cortesY, faixasDeCorrida } = await import("../adesivos")
    const L = 4.4
    for (const forma of FORMAS) {
      const [base, alto] = [forma.perfilCabine[0][0], forma.perfilCabine[1][0]]
      let noTeto = 0
      for (const g of faixasDeCorrida(forma, L, 0)) {
        const p = g.getAttribute("position")
        for (let i = 0; i < p.count; i++) {
          const xn = p.getX(i) / L
          const c = cortesY(forma.perfilCorpo, xn), b = cortesY(forma.perfilCabine, xn)
          const vidro = !!b && (!c || b[1] + forma.chanfroCabine > c[1] + forma.chanfro)
          expect(vidro && xn > alto + 0.005 && xn < base - 0.005, `${forma.id} em ${xn.toFixed(3)}`).toBe(false)
          if (xn <= alto && xn >= forma.perfilCabine[2][0]) noTeto++
        }
      }
      expect(noTeto, forma.id).toBeGreaterThan(0) // o teto continua com faixa
    }
  })
})

describe("pinturas de equipe (lote 4)", () => {
  it("cada equipe tem nome, três cores, desenho e dois patrocínios, sem repetir", () => {
    expect(EQUIPES.length).toBeGreaterThanOrEqual(6)
    expect(new Set(EQUIPES.map((q) => q.id)).size).toBe(EQUIPES.length)
    expect(new Set(EQUIPES.map((q) => q.corpo)).size).toBe(EQUIPES.length)
    for (const q of EQUIPES) {
      expect(q.patrocinios).toHaveLength(2)
      expect(new Set([q.corpo, q.detalhe, q.acento]).size, q.id).toBe(3)
    }
  })

  it("a equipe manda nas cores; sem equipe valem a pintura e o detalhe; índice estranho vira nenhuma", () => {
    const v = { ...VISUAL_PADRAO, pintura: 4, detalhe: 2, equipe: 3 }
    expect(equipeDe(v)?.id).toBe(EQUIPES[3].id)
    expect(coresDe(v)).toMatchObject({ corpo: EQUIPES[3].corpo, detalhe: EQUIPES[3].detalhe })
    expect(coresDe({ ...v, equipe: -1 })).toMatchObject({ corpo: PINTURAS[4].corpo, detalhe: PINTURAS[2].corpo })
    expect(normalizarVisual({ ...v, equipe: EQUIPES.length }).equipe).toBe(-1)
    expect(normalizarVisual({ ...v, equipe: 1.5 }).equipe).toBe(-1)
    expect(normalizarVisual(v).equipe).toBe(3)
  })

  it("montado: a lateral da equipe é uma malha só, sem as faixas de cima, e o V tira a equipe", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    for (let k = 0; k < EQUIPES.length; k++) {
      const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, adesivo: ADESIVOS.findIndex((a) => a.id === "faixas"), equipe: k, numero: 12 })
      expect((g.userData.adesivo as { id: string }).id).toBe("equipe")
      expect(contar(g).chamadas).toBeLessThanOrEqual(15)
      expect(contar(montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, equipe: k }, "rival")).chamadas).toBeLessThanOrEqual(7)
      pintar(g, 2)
      expect((g.userData.visual as VisualCarro).equipe).toBe(-1)
      expect((g.userData.adesivo as { visivel: boolean }).visivel).toBe(false)
      expect((g.userData.pintura as { tinta: { userData: { pinta: { uAdLiga: { value: number } } } } }).tinta.userData.pinta.uAdLiga.value).toBe(0) // a lateral some da tinta
    }
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes)
  })

  it("os rivais correm em dupla por equipe", () => {
    expect(VISUAIS_RIVAIS).toHaveLength(RIVAIS.length)
    const porEquipe = new Map<number, number>()
    for (const r of VISUAIS_RIVAIS) porEquipe.set(r.equipe, (porEquipe.get(r.equipe) ?? 0) + 1)
    for (const [k, n] of porEquipe) { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(EQUIPES.length); expect(n).toBeLessThanOrEqual(2) }
  })
})
