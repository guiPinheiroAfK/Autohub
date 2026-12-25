// O piloto vivo (estudo 19, frente 5): os braços seguem o volante e trocam de pegada no grampo,
// a mão direita vai ao câmbio H, a cabeça olha a tangência. Sem pulo de pose, sem a mão
// atravessar o aro e sem chamada de desenho a mais.
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferAttribute, type Group, Mesh, Vector3 } from "three"
import { novoCarro } from "../carro"
import { GARAGEM } from "../carros"
import { montarCarro } from "../modelo"
import { NORMAL_DO_ARO, PILOTO_VIVO, type PilotoNoCarro, type PilotoVivo, animarPiloto, centroDoAro } from "../piloto3d"
import { visualDeFabrica } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const DT = 1 / 60
const montar = (id: string) => { const m = GARAGEM.find((x) => x.id === id)!; return { g: montarCarro(m.def, visualDeFabrica(id), "jogador"), c: novoCarro(m.def) } }
const contar = (g: Group) => { let n = 0, t = 0; g.traverse((o) => { if (o instanceof Mesh) { n++; t += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3 } }); return { n, t } }

/**
 * Uma volta de mentira: entra num grampo de 12 m para a esquerda, sai, grampo para a direita,
 * um zigue-zague rápido, e troca de marcha a cada 0,8 s. `ver` olha cada quadro.
 */
function dirigir(id: string, ver: (v: PilotoVivo, t: number) => void) {
  const { g, c } = montar(id), L = c.def.a + c.def.b, grampo = Math.atan(L / 12)
  for (let k = 0; k < 13 / DT; k++) {
    const t = k * DT
    const roda = t < 1 ? 0 : t < 1.6 ? grampo * (t - 1) / 0.6 : t < 3.2 ? grampo : t < 3.8 ? grampo * (3.8 - t) / 0.6 : t < 5 ? 0
      : t < 5.6 ? -grampo * (t - 5) / 0.6 : t < 7 ? -grampo : t < 7.6 ? -grampo * (7.6 - t) / 0.6 : t < 10 ? 0.06 * Math.sin((t - 7.6) * 9) : 0
    const curva = Math.tan(roda) / L
    c.ay = curva * 15 * 15; c.ax = Math.sin(t * 1.3) * 6
    c.cambio.marcha = 1 + (Math.floor(t / 0.8) % 4)
    const v = animarPiloto(g, c, roda, curva, DT, true, true)!
    ver(v, t)
  }
  return { g, c }
}

describe("o piloto vivo", () => {
  it("as mãos seguem o aro, trocam de pegada no grampo e nunca atravessam o volante", () => {
    let antes: Vector3[] | null = null, pior = 0, perto = Infinity, maior = 0, repegas = 0, longe = 0
    const C = new Vector3()
    dirigir("raijin", (v) => {
      centroDoAro(v.a, C)
      for (const h of [0, 1]) {
        const H = v.mao[h]
        // a luva fica sempre do lado do piloto do aro (a meia espessura dela é ~0,03 m)
        perto = Math.min(perto, H.clone().sub(C).dot(NORMAL_DO_ARO))
        // e o braço alcança (o cotovelo não estica além dos dois ossos)
        longe = Math.max(longe, v.ombro[h].distanceTo(v.cotovelo[h]) + v.cotovelo[h].distanceTo(H) - v.ombro[h].distanceTo(H) < -1e-6 ? 1 : 0)
        if (antes) pior = Math.max(pior, H.distanceTo(antes[h]) / DT, v.cotovelo[h].distanceTo(antes[2 + h]) / DT)
      }
      antes = [v.mao[0].clone(), v.mao[1].clone(), v.cotovelo[0].clone(), v.cotovelo[1].clone()]
      maior = Math.max(maior, Math.abs(v.volante)); repegas = v.repegas
    })
    expect(perto).toBeGreaterThan(0.02)
    expect(longe).toBe(0)
    // a mão mais rápida de gente dirigindo, ~2–4 m/s: nada de pulo de pose
    expect(pior).toBeLessThan(3.5)
    // grampo de 12 m num carro de rua (900°): o volante passa de 140° e fica abaixo de 200°
    expect((maior * 180) / Math.PI).toBeGreaterThan(140)
    expect((maior * 180) / Math.PI).toBeLessThan(200)
    expect(repegas).toBeGreaterThan(1)
  })

  it("no carro de rua a mão direita vai à alavanca na troca; no GT (borboleta) não sai do volante", () => {
    let naBola = Infinity, trocas = 0
    const bola = new Vector3()
    dirigir("raijin", (v) => {
      const L = PILOTO_VIVO.cambio.alavanca
      bola.set(v.a.x + L[0], v.a.y + L[1], v.a.z + L[2])
      naBola = Math.min(naBola, v.mao[1].distanceTo(bola)); trocas = v.trocas
    })
    expect(trocas).toBeGreaterThan(5)
    expect(naBola).toBeLessThan(0.07)
    let gt = 0
    dirigir("carcara", (v) => { gt = v.trocas })
    expect(gt).toBe(0)
    // a ida, o engate e a volta somam o tempo de quem troca no H: 0,3 (piloto) a 1 s (motorista)
    const K = PILOTO_VIVO.cambio, total = K.ida + K.engata + K.volta
    expect(total).toBeGreaterThanOrEqual(0.3); expect(total).toBeLessThanOrEqual(1)
    expect(PILOTO_VIVO.repega).toBeGreaterThanOrEqual(0.15); expect(PILOTO_VIVO.repega).toBeLessThanOrEqual(0.4)
  })

  it("a cabeça olha para dentro da curva antes dela e inclina, sem passar de 3 rad/s", () => {
    let pior = 0, gira = 0, inclina = 0, antes: number[] | null = null
    dirigir("raijin", (v, t) => {
      const x = [v.cabeca.gira, v.cabeca.inclina, v.cabeca.acena]
      if (antes) for (let k = 0; k < 3; k++) pior = Math.max(pior, Math.abs(x[k] - antes[k]) / DT)
      antes = x
      if (t > 2 && t < 3.2) { gira = Math.max(gira, v.cabeca.gira); inclina = Math.min(inclina, v.cabeca.inclina) }
    })
    expect(pior).toBeLessThanOrEqual(PILOTO_VIVO.cabeca.rapidez + 1e-6)
    expect(gira).toBeGreaterThan(0.3) // grampo à esquerda: olha para a esquerda (+)
    expect(inclina).toBeLessThan(-0.05) // e deita a cabeça para dentro (topo para −z)
  })

  it("mexe a malha sem chamada nem triângulo a mais; a luva vai onde a mão está", () => {
    const { g, c } = montar("raijin"), antes = contar(g)
    let v: PilotoVivo | null = null
    for (let k = 0; k < 60; k++) v = animarPiloto(g, c, 0.2, 0.05, DT, true, true)
    expect(contar(g)).toEqual(antes)
    const p = g.userData.piloto as PilotoNoCarro, P = p.malha.geometry.getAttribute("position") as BufferAttribute
    // o centro da luva esquerda na malha (a faixa dela é a 9ª peça do piloto)
    const f = v!.faixas[8], m = new Vector3()
    for (let i = f[0]; i < f[1]; i++) m.add(new Vector3().fromBufferAttribute(P, v!.ini + i))
    m.divideScalar(f[1] - f[0])
    expect(m.distanceTo(v!.mao[0])).toBeLessThan(0.01)
    // só a faixa do piloto sobe para a placa
    expect(P.updateRanges.length).toBe(1)
    expect(P.updateRanges[0].start).toBe(3 * v!.ini)
  })
})
