// Lote 4 (dono, 09/12): o rival para no box como o jogador. Decide pelo pneu ou pelo dano, entra
// na pit lane, para na vaga da garagem da equipe dele, troca e volta para a pista.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, HZ, velocidade } from "../carro"
import { BOX_RIVAL, type ParadaRival, paradaFinal, pilotoDoBox, querBox } from "../boxRival"
import { novoDano } from "../dano"
import { GARAGENS, PIT, entre, equipeVisivel, faixaPassagem, faixaTrabalho, muroDoLado, noBox, vagaDe } from "../pit"
import { EQUIPES } from "../visual"
import { Group, Vector3 } from "three"
import { GARAGEM_3D, porNaPorta } from "../garagens3d"
import { PISTAS, PISTA_TESTE, montarPista, projetar } from "../pista"
import { novoPneu, pneuGasto } from "../pneus"
import { RIVAIS, novosRivais, passoRivais } from "../rivais"

describe("box do rival: a decisão", () => {
  const carro = (desgaste: number) => ({ pneu: { ...novoPneu("medio"), desgaste }, dano: novoDano() }) as never
  it("pelo pneu: no meio da prova longa, quando o pneu vai chegar gasto ao fim; nunca na curta", () => {
    expect(querBox(carro(0.5), 4, 8, 0)).toBe("pneu") // 0,5 em 4 voltas: 1 no fim
    expect(querBox(carro(0.5), 4, 8, 1)).toBeNull() // já parou
    expect(querBox(carro(0.36), 3, 5, 0)).toBeNull() // corrida de 5 no médio: 0,6 no fim, sem parar
    expect(querBox(carro(0.15), 1, 3, 0)).toBeNull() // corrida curta
    expect(querBox(carro(0.3), 10, 11, 0)).toBeNull() // falta 1 volta
  })
  it("pelo dano: batido como o aviso do jogador, faltando ao menos uma volta", () => {
    const c = { pneu: novoPneu("medio"), dano: { ...novoDano(), frente: 1, direita: 0.9 } } as never
    expect(querBox(c, 2, 5, 0)).toBe("dano")
    expect(querBox(c, 5, 5, 0)).toBeNull()
  })
})

describe("garagens", () => {
  it("cabem no trecho do limitador em todas as pistas com pit lane, sem se encostar", () => {
    for (const d of PISTAS) {
      const pit = montarPista(d).pit
      if (!pit) continue
      expect(pit.garagens[0] - pit.largura / 2).toBeGreaterThan(pit.limita + 10)
      expect(pit.garagens[pit.garagens.length - 1] + pit.largura / 2).toBeLessThan(pit.libera - 10)
      expect(pit.largura).toBeGreaterThan(2 * PIT.vaga + 2)
    }
  })

  it("as vagas ficam no chão mesmo na subida (dono, 09/12: clipando na Serra; reta, até 37 cm)", () => {
    for (const d of [PISTA_TESTE, ...PISTAS]) {
      const p = montarPista(d), pit = p.pit
      if (!pit) continue
      for (const s of pit.garagens) {
        const g = new Group()
        porNaPorta(g, p, pit, s)
        g.updateMatrixWorld()
        for (const x of [-PIT.vaga - 3, PIT.vaga + 3]) {
          const w = g.localToWorld(new Vector3(x, 0, -GARAGEM_3D.faixa)), pr = projetar(p, w.x, -w.z)
          expect(Math.abs(w.y - p.z[pr.i])).toBeLessThan(0.06)
        }
      }
    }
  })

  it("com espaço entre uma equipe e outra: ≥ 28 m de garagem a garagem, e um vão entre elas (dono, 09/12)", () => {
    for (const d of [PISTA_TESTE, ...PISTAS]) {
      const pit = montarPista(d).pit
      if (!pit) continue
      const passo = pit.garagens[1] - pit.garagens[0]
      expect(passo).toBeGreaterThanOrEqual(28)
      expect(passo - pit.largura).toBeGreaterThan(5)
    }
  })

  it("a pit lane na frente delas tem ~10 m: o muro recua e a vaga fica longe da faixa de passagem", () => {
    for (const d of PISTAS) {
      const p = montarPista(d), pit = p.pit
      if (!pit) continue
      const g = pit.garagens
      for (const s of [g[0] - pit.largura / 2, g[3], g[g.length - 1] + pit.largura / 2]) expect(muroDoLado(p, s, pit.lado)).toBe(p.muro + PIT.recuo)
      // longe das garagens, o muro de sempre
      expect(muroDoLado(p, pit.entra, pit.lado)).toBe(p.muro)
      expect(muroDoLado(p, g[3], -pit.lado)).toBe(p.muro)
      expect(muroDoLado(p, g[3], pit.lado) - 0.4 - pit.dentro).toBeGreaterThan(9)
      // entre o carro na vaga e o da faixa de passagem sobram ~4 m (os carros têm ~2 m)
      expect(Math.abs(faixaTrabalho(p, pit) - faixaPassagem(pit)) - CARRO_TESTE.largura).toBeGreaterThan(3.5)
      // e o carro na vaga não encosta no muro do fundo
      expect(p.muro + PIT.recuo - Math.abs(faixaTrabalho(p, pit)) - CARRO_TESTE.largura / 2).toBeGreaterThan(0.8)
    }
  })
})

describe("box do jogador", () => {
  it("parar em cima de qualquer um dos dois contornos amarelos troca (dono, 09/12)", () => {
    const p = montarPista(PISTA_TESTE), pit = p.pit!, lado = faixaTrabalho(p, pit)
    const na = (s: number) => noBox(pit, { s, lado } as never)
    for (const v of [pit.box - PIT.vaga, pit.box + PIT.vaga]) { expect(na(v)).toBe(true); expect(na(v + 2)).toBe(true); expect(na(v - 2)).toBe(true) }
    expect(na(pit.box - PIT.vaga - 4)).toBe(false)
    expect(na(pit.box + 22)).toBe(false) // a garagem do vizinho
  })
})

describe("cores das garagens", () => {
  it("cada equipe tem a sua cor de vaga, e a do jogador nunca aparece duas vezes", () => {
    const detalhes = EQUIPES.map((e) => e.detalhe)
    expect(new Set(detalhes).size).toBe(detalhes.length)
    for (let eu = -1; eu < EQUIPES.length; eu++) {
      const rivais = GARAGENS.equipes.filter((e) => e >= 0).map((e) => equipeVisivel(e, eu))
      expect(new Set(rivais).size).toBe(rivais.length)
      if (eu >= 0) expect(rivais).not.toContain(eu)
    }
  })
})

describe("box do rival: a parada", () => {
  it("entra, para na vaga da equipe, troca o pneu e volta para a pista", () => {
    const p = montarPista(PISTA_TESTE), pit = p.pit!, L = p.comprimento
    const [r] = novosRivais(p, CARRO_TESTE, RIVAIS.slice(0, 1))
    r.carro.pneu = pneuGasto("medio", 0.5)
    r.carro.dano = novoDano()
    // decide longe da entrada, como no jogo (rivaisAoBox): anda até a metade da volta
    for (let k = 0; k < HZ * 120 && !(r.proj.s > L / 2 && r.proj.s < L - 2 * BOX_RIVAL.aproxima); k++) passoRivais([r], p, null, 1 / HZ)
    const vaga = vagaDe(pit, 0, true)
    const b: ParadaRival = { vaga, fase: "vai", troca: 0, motivo: "pneu", piloto: null! }
    b.piloto = pilotoDoBox(p, pit, r.mente.piloto, vaga, () => b.fase)
    r.box = b
    let parou: { s: number; lado: number } | null = null, maxNoLimitador = 0, passos = 0
    // até a parada acabar (no máximo 3 voltas)
    while (r.box && passos < HZ * 300) {
      passoRivais([r], p, null, 1 / HZ)
      passos++
      const s = r.proj.s
      if (r.box?.fase === "troca" && !parou) parou = { s, lado: r.proj.lado }
      if (entre(s, pit.limita + 5, pit.libera - 5) && r.box) maxNoLimitador = Math.max(maxNoLimitador, velocidade(r.carro) * 3.6)
    }
    expect(parou).not.toBeNull()
    expect(Math.abs(parou!.s - vaga)).toBeLessThan(BOX_RIVAL.chegou + 0.7)
    expect(Math.abs(parou!.lado - faixaTrabalho(p, pit))).toBeLessThan(0.8)
    expect(maxNoLimitador).toBeLessThan(PIT.limite + 3)
    expect(r.paradas).toBe(1)
    expect(r.carro.pneu!.desgaste).toBeLessThan(0.05)
    expect(r.muros).toBe(0)
    // e segue correndo: mais meia volta sem parar nem bater
    const s0 = r.proj.s
    for (let k = 0; k < HZ * 15; k++) passoRivais([r], p, null, 1 / HZ)
    expect(((r.proj.s - s0) % L + L) % L).toBeGreaterThan(300)
    expect(r.muros).toBe(0)
  })

  it("no fim da prova: volta de desaceleração, para na vaga da equipe e fica lá (dono, 09/12)", () => {
    for (const d of [PISTA_TESTE, ...PISTAS]) {
      const p = montarPista(d), pit = p.pit, L = p.comprimento
      if (!pit) continue
      const [r] = novosRivais(p, CARRO_TESTE, RIVAIS.slice(0, 1))
      for (let k = 0; k < HZ * 300 && !(r.proj.s > L / 2 && r.proj.s < L - 2 * BOX_RIVAL.aproxima); k++) passoRivais([r], p, null, 1 / HZ)
      const vaga = vagaDe(pit, 0, false)
      r.box = paradaFinal(p, pit, r.mente.piloto, vaga)
      let passos = 0
      while (r.box.fase !== "troca" && passos < HZ * 400) { passoRivais([r], p, null, 1 / HZ); passos++ }
      expect(r.box.fase).toBe("troca")
      // e fica: mais 20 s parado no mesmo lugar, sem sair nem engatar a ré
      const s0 = r.proj.s
      for (let k = 0; k < HZ * 20; k++) passoRivais([r], p, null, 1 / HZ)
      expect(r.box).toBeDefined()
      expect(Math.abs(r.proj.s - vaga)).toBeLessThan(BOX_RIVAL.chegou + 0.7)
      expect(Math.abs(r.proj.s - s0)).toBeLessThan(0.1)
      expect(r.resgates).toBe(0)
      expect(r.muros).toBe(0)
    }
  }, 60_000)
})
