// AutoDash V4 — box, pneus e tempo da prova do Jogo (sairam do jogo.ts, 22/12): o engenheiro,
// as regras da sala, os pneus dos rivais e dos bots, a chuva que chega e quem vai ao box.
import { type Carro, escalaDoCombustivel, litrosPara } from "./carro"
import { dica, trechosDe } from "./engenheiro"
import { RIVAIS, VISUAIS_RIVAIS } from "./rivais"
import { type ParadaRival, naJanela, paradaFinal, pilotoDoBox, pneuQueAPistaPede, querBox } from "./boxRival"
import type { CarroNoBox, FaseNoBox } from "./equipe3d"
import { type PlanoDaParada } from "./oficina"
import { PIT, entre, vagaDe } from "./pit"
import { distanciaCorrida } from "./disputa"
import { novoBox } from "./mundo"
import { INTERIORES, PASSO } from "./pista"
import { type Telemetria } from "./telemetria"
import { EU } from "./corrida"
import { TEMPO_FISICA, climaDe, molhado, novoTempo } from "./clima"
import { type Composto, COMPOSTOS, compostoDoTempo, novoPneu } from "./pneus"
import { destruido, gravidade, novoDano } from "./dano"
import { lerCombustivel, lerPneuLargada } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"
import { BOX_AVISO, EQUIPE_SAI, limiarDaChuva } from "./jogo"

/** O pneu que o engenheiro põe para o tempo e o tamanho da corrida (pneus.ts). */
export function pneuDoEngenheiro(jg: Jogo): Composto {
  return compostoDoTempo(jg.clima.tempo, jg.voltasComPneu() || 5)
}

/**
 * Voltas da corrida em que há pneus e dano: a corrida solo com voltas e a sala ao vivo de
 * voltas (não a arrancada). 0 nos outros modos.
 */
export function voltasComPneu(jg: Jogo): number {
  if (jg.corrida) return jg.corrida.voltas
  // voltas livres (0): pneu e dano valem como numa prova longa
  return jg.online && !jg.arrancada ? jg.online.sessao.voltas || 10 : 0
}

/** Pneus e dano valem? Na corrida solo com voltas sempre; na sala, se o dono ligou (desligados por padrão). */
export function regras(jg: Jogo): { pneus: boolean; dano: boolean; combustivel: boolean } {
  if (!jg.voltasComPneu() || jg.online?.rodovia) return { pneus: false, dano: false, combustivel: false }
  const sala = jg.online?.sessao.cfg
  // o combustível (carro.ts COMBUSTIVEL): opção do lobby na corrida solo com voltas (na sala, não)
  return sala ? { pneus: sala.pneus, dano: sala.dano, combustivel: false } : { pneus: true, dano: true, combustivel: !!jg.corrida?.voltas && !jg.desafio && (jg.opcoes.prova?.combustivel ?? lerCombustivel()) }
}

/** Litros até onde a equipe enche o tanque: o que falta da prova do jogador, com a sobra (carro.ts `litrosPara`). */
export function tanqueDaProva(jg: Jogo): number {
  const c = jg.corrida
  if (!c?.voltas) return 0
  const L = jg.pista.comprimento
  return litrosPara(c.voltas - Math.max(0, distanciaCorrida(jg.mundo, L)) / L)
}

/**
 * Pneus só na corrida com voltas (pneus.ts): o jogador larga com o do lobby (ou o do
 * engenheiro) e a troca no box sugere o do engenheiro. Fora da corrida o carro anda sem
 * eles, como sempre (os recordes seguem comparáveis).
 */
export function calcarPneus(jg: Jogo) {
  const c = jg.mundo.carro
  const { pneus, dano, combustivel } = jg.regras(), escolha = jg.opcoes.prova ? "auto" : lerPneuLargada(), eng = jg.pneuDoEngenheiro()
  if (pneus) c.pneu = novoPneu(escolha === "auto" ? eng : escolha, jg.pista.comprimento); else delete c.pneu
  // o dano das batidas (dano.ts): o box conserta junto com a troca. Na arrancada solo também
  // (dono, 09/12), sem box: lá o carro destruído acaba a prova. No Trânsito e no Drift é opção
  // do lobby (dono, 12/12), desligada de início e com recorde separado
  const danoSolo = jg.arrancada || ((jg.temTransito || jg.temDrift) && !jg.tutorial && jg.danoOpcional)
  if (dano || (danoSolo && !jg.online && !jg.desafio)) c.dano = novoDano(); else delete c.dano
  if (combustivel) { c.combustivel = litrosPara(jg.corrida!.voltas); c.escalaCombustivel = escalaDoCombustivel(jg.pista.comprimento) } else { delete c.combustivel; delete c.escalaCombustivel }
  jg.destruidoEm = null; jg.guinchoEm.clear()
  jg.mundo.box = novoBox(eng)
  if (combustivel) jg.mundo.box.tanque = litrosPara(jg.corrida!.voltas)
}

/**
 * O pneu de cada rival: o do engenheiro, e no seco um passo mais macio para quem ataca e
 * um mais duro para quem poupa (jeito, disputa.ts). Numa corrida longa a escolha pesa.
 */
/** O jeito do rival `k` (0..1) na janela da troca de pneu (boxRival.ts `querBox`): cada um o seu. */
const quandoDoRival = (k: number) => (k * 0.618) % 1

export function pneuDoRival(jg: Jogo, nome: string): Composto {
  const eng = jg.pneuDoEngenheiro()
  if (molhado(jg.clima.tempo)) return eng
  const j = RIVAIS.find((q) => q.nome === nome)?.jeito
  const secos: Composto[] = ["macio", "medio", "duro"], k = secos.indexOf(eng)
  if (!j || k < 0) return eng
  return secos[Math.max(0, Math.min(2, k + (j.agressao > 0.75 ? -1 : j.agressao < 0.4 ? 1 : 0)))]
}

/**
 * Põe a chuva ou a neve na pista (a física lê de lá). O desafio de amigo e o tutorial são
 * sempre no seco: a volta do amigo foi no seco, e o tutorial ensina o carro, não o tempo.
 */
export function prepararTempo(jg: Jogo) {
  const sala = jg.online?.sessao.cfg
  const c = sala ? climaDe(sala.estacao, sala.tempo) : climaDe()
  const p = jg.opcoes.prova?.clima
  jg.clima = p ? climaDe(p.estacao, p.tempo) : jg.opcoes.desafio || jg.opcoes.tutorial || jg.opcoes.escola ? { estacao: c.estacao, tempo: "seco" } : c
  // dentro de casa não chove (estudo 19): a chuva salva no lobby vale só nas pistas de fora
  if (INTERIORES.has(jg.pista.def.ambiente ?? "dia")) jg.clima = { estacao: jg.clima.estacao, tempo: "seco" }
  // o "Vai chover" na sala: o dono decide a chuva e manda a todos (quadroOnline)
  jg.pista.tempo = novoTempo(jg.pista, jg.clima.tempo, jg.clima.muda, jg.semente ?? 1)
  jg.radioChuva = { veio: false, molhou: false, secou: false }; jg.choveu = false
}

/**
 * Quanto da prova já foi (0 largada, 1 bandeirada) para a chuva do "Vai chover": na corrida,
 * pelo carro da frente, e só depois da largada (a classificação e a grade ficam no seco);
 * fora dela, pelo relógio (`TEMPO_FISICA.muda.semVoltas`).
 */
export function progressoDaProva(jg: Jogo): number {
  const c = jg.corrida, w = jg.mundo, on = jg.online
  if (on) {
    // na sala, depois que as luzes apagam: pelo carro da frente, ou pelo relógio sem voltas
    if (on.apagaEm === null || on.arrancada) return 0
    if (!on.sessao.voltas || on.rodovia) return (on.sessao.agoraSala() - on.apagaEm) / 1000 / TEMPO_FISICA.muda.semVoltas
    return Math.max(0, jg.lider().m / (on.sessao.voltas * jg.pista.comprimento))
  }
  if (!c || !c.voltas) return w.t / TEMPO_FISICA.muda.semVoltas
  if (c.fase !== "corrida" && c.fase !== "fim") return 0
  const L = jg.pista.comprimento
  let m = distanciaCorrida(w, L)
  for (const r of jg.rivais) m = Math.max(m, distanciaCorrida(r, L))
  return Math.max(0, m / (c.voltas * L))
}

/**
 * O rádio do "Vai chover" (uma vez cada): a chuva começou; a pista molhou e o pneu é de
 * seco (o box sugere o de chuva e oferece a parada); a pista secou com o de chuva.
 */
export function radioDoTempo(jg: Jogo) {
  const tp = jg.pista.tempo, w = jg.mundo, pneu = w.carro.pneu, r = jg.radioChuva
  if (!tp?.roteiro) return
  if (tp.molhada > 0.3) jg.choveu = true
  const fala = (titulo: string, linha: string) => jg.radio(titulo, linha)
  if (!r.veio && tp.forca > 0.05) {
    r.veio = true
    fala("Rádio: começou a chover", pneu ? "A pista vai molhar em menos de uma volta. Pneu de chuva no box (tecla 4)" : "A pista vai molhar aos poucos: freie mais cedo")
  }
  if (!pneu || !jg.pista.pit) return
  if (!r.molhou && tp.molhada >= 0.45 && pneu.composto !== "chuva") {
    r.molhou = true; r.secou = false
    w.box.trocar = "chuva"
    fala("Rádio: pista molhada", "Box, box! O pneu de chuva já rende mais (tecla 5 aceita)")
    if (!jg.boxChamado) jg.ofertaBox = { ate: w.t + BOX_AVISO }
  }
  if (r.veio && !r.secou && tp.molhada <= 0.18 && tp.forca < 0.05 && pneu.composto === "chuva") {
    r.secou = true; r.molhou = false
    w.box.trocar = compostoDoTempo("seco", jg.voltasComPneu() || 5)
    fala("Rádio: a pista secou", `O pneu de chuva vai se desmanchar: ${COMPOSTOS[w.box.trocar].nome.toLowerCase()} no box (tecla 5 aceita)`)
    if (!jg.boxChamado) jg.ofertaBox = { ate: w.t + BOX_AVISO }
  }
}

/** Liga ou apaga o aviso de box conforme o carro piorou (uma vez por quadro). */
export function avisoDeBox(jg: Jogo) {
  const w = jg.mundo, d = w.carro.dano
  // parou no box (consertou): começa de novo
  if (w.box.trocas !== jg.trocasVistas) { jg.trocasVistas = w.box.trocas; jg.boxChamado = false; jg.nivelOferecido = 0 }
  jg.radioDoTempo()
  if (!jg.pista.pit || w.box.naPit) { jg.ofertaBox = null; return }
  if (jg.ofertaBox && w.t >= jg.ofertaBox.ate) jg.ofertaBox = null
  if (!d) return
  const g = gravidade(d)
  if (!jg.boxChamado && !destruido(d) && g >= 0.3 && g >= jg.nivelOferecido + 0.15) {
    jg.ofertaBox = { ate: w.t + BOX_AVISO }; jg.nivelOferecido = g
  }
}

/**
 * Os rivais decidem ir ao box (lote 4, boxRival.ts), a cada meio segundo: pelo pneu ou pelo
 * dano, na corrida, longe da entrada (decidir já em cima dela jogaria o carro de lado).
 */
export function rivaisAoBox(jg: Jogo, dt: number) {
  const c = jg.corrida, pit = jg.pista.pit
  if (!c || (c.fase !== "corrida" && c.fase !== "fim") || !pit || (jg.olhouBox += dt) < 0.5) return
  jg.olhouBox = 0
  const L = jg.pista.comprimento, equipes = jg.rivais.map((r) => VISUAIS_RIVAIS[RIVAIS.findIndex((q) => q.nome === r.nome)]?.equipe ?? 0)
  jg.rivais.forEach((r, k) => {
    if (r.box || r.guinchado) return
    const longe = !naJanela(jg.pista, pit, r.proj.s) && !entre(r.proj.s, pit.entra, pit.sai)
    // a garagem da equipe dele; o segundo carro da equipe usa a vaga de trás
    const vaga = vagaDe(pit, equipes[k], equipes.indexOf(equipes[k]) < k)
    // recebeu a bandeirada: volta de desaceleração até a garagem, e fica (boxRival.ts)
    if (c.chegada.has(r.nome)) { if (longe) r.box = paradaFinal(jg.pista, pit, r.mente.piloto, vaga); return }
    if (c.fase !== "corrida") return
    const tp = jg.pista.tempo
    // "Vai chover": cada rival tem o seu ponto de ir buscar o pneu de chuva (não param todos juntos)
    const pede = tp?.roteiro && r.carro.pneu ? pneuQueAPistaPede(r.carro.pneu.composto, tp.molhada, limiarDaChuva(k), jg.pneuDoRival(r.nome)) : null
    const motivo = longe ? querBox(r.carro, Math.floor(distanciaCorrida(r, L) / L) + c.base, c.voltas + c.base, r.paradas ?? 0, pede, quandoDoRival(k)) : null
    if (!motivo) return
    const b: ParadaRival = { vaga, fase: "vai", troca: 0, motivo, piloto: null!, ...(motivo === "tempo" && pede ? { composto: pede } : {}) }
    b.piloto = pilotoDoBox(jg.pista, pit, r.mente.piloto, vaga, () => b.fase)
    r.box = b
  })
}

/**
 * Os bots do dono na prova da sala vão ao box como os rivais da corrida solo (rivaisAoBox):
 * pneu gasto, carro amassado ou, no "Vai chover", o pneu que a pista pede. Cada um para na
 * garagem da vaga dele na sala. As voltas são as que a sala conta.
 */
export function botsDaSalaAoBox(jg: Jogo, dt: number) {
  const on = jg.online, pit = jg.pista.pit
  if (!on || !pit || on.apagaEm === null || on.sessao.agoraSala() < on.apagaEm || (jg.olhouBox += dt) < 0.5) return
  jg.olhouBox = 0
  const voltas = jg.voltasComPneu(), tp = jg.pista.tempo
  let k = -1
  for (const [id, r] of jg.botsOnline) {
    k++
    const b = on.bots.get(id)
    if (!b || r.box || r.guinchado || b.chegou) continue
    if (naJanela(jg.pista, pit, r.proj.s) || entre(r.proj.s, pit.entra, pit.sai)) continue
    const pede = tp?.roteiro && r.carro.pneu ? pneuQueAPistaPede(r.carro.pneu.composto, tp.molhada, limiarDaChuva(k), jg.pneuDoRival(r.nome)) : null
    const motivo = querBox(r.carro, Math.max(0, b.linhas - 1), voltas, r.paradas ?? 0, pede, quandoDoRival(k))
    if (!motivo) continue
    const vaga = jg.vagaNaSala(pit, id)
    const parada: ParadaRival = { vaga, fase: "vai", troca: 0, motivo, piloto: null!, ...(motivo === "tempo" && pede ? { composto: pede } : {}) }
    parada.piloto = pilotoDoBox(jg.pista, pit, r.mente.piloto, vaga, () => parada.fase)
    r.box = parada
  }
}

/**
 * O engenheiro compara a volta que fechou com a melhor de antes e deixa uma frase no
 * HUD. Só voltas válidas e só com uma melhor para comparar; roda uma vez por volta.
 */
export function falarEngenheiro(jg: Jogo, ref: Telemetria["melhor"]) {
  const ult = jg.telemetria.ultima
  jg.dicaEng = null
  if (!ult || !ult.valida || !ref) return
  const d = dica(ult, ref, trechosDe(jg.pista.curvas, PASSO), jg.dicasRecentes)
  if (!d) return
  jg.dicasRecentes = [...jg.dicasRecentes, d.chave].slice(-2)
  jg.dicaEng = { frase: d.frase, ganhou: d.ganhou, t: jg.mundo.t }
  console.info(`[V4] engenheiro: ${d.frase}`)
}

/**
 * Os carros que interessam às equipes do box (equipe3d.ts): o do jogador e os dos rivais
 * chegando, trocando, saindo ou parados no fim da prova.
 */
export function carrosNoBox(jg: Jogo): CarroNoBox[] {
  const out = jg.noBoxLista, pit = jg.pista.pit, w = jg.mundo
  out.length = 0
  if (!pit || jg.arrancada || jg.transito) return out
  // o vencedor: o menor tempo de chegada
  let venceu = "", melhor = Infinity
  for (const [nome, t] of jg.corrida?.chegada ?? []) if (t < melhor) { melhor = t; venceu = nome }
  const por = (quem: number, c: Carro, vaga: number, fase: FaseNoBox | null, nome: string, plano: PlanoDaParada | null = null, falta = 0, composto = c.pneu?.composto) => {
    if (fase) out.push({ quem, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase, venceu: nome === venceu, plano: fase === "troca" ? plano : null, feito: plano ? plano.total - falta : 0, composto,
      // o homem da mangueira (equipe3d.ts): só quem gasta combustível, na boca do tanque deste carro
      abastece: quem < 0 && c.combustivel !== undefined && w.box.tanque !== undefined, carro: c.def.id, largura: c.def.largura })
  }
  const fase = (b: ParadaRival, s: number): FaseNoBox | null =>
    b.fase === "troca" ? (b.fica ? "fica" : "troca") : b.fase === "sai" ? "sai" : b.vaga - s < EQUIPE_SAI && b.vaga - s > -PIT.folgaBox ? "vem" : null
  const s = w.proj.s, c = w.carro, b = w.box
  if (jg.boxFinal) por(-1, c, jg.boxFinal.vaga, fase(jg.boxFinal, s), EU)
  else if (c.pneu || c.dano) {
    // as duas vagas da garagem do jogador: a mais perto de onde ele está
    const vaga = Math.abs(s - (pit.box - PIT.vaga)) < Math.abs(s - (pit.box + PIT.vaga)) ? pit.box - PIT.vaga : pit.box + PIT.vaga
    const f: FaseNoBox | null = b.troca > 0 ? "troca" : b.trocou ? (b.naPit ? "sai" : null) : b.naPit && vaga - s > -PIT.folgaBox ? "vem" : null
    por(-1, c, vaga, f, EU, b.plano, b.troca, b.trocar)
  }
  if (!jg.online) jg.rivais.forEach((r, k) => { if (r.box && !r.guinchado) por(k, r.carro, r.box.vaga, fase(r.box, r.proj.s), r.nome, r.box.plano ?? null, r.box.troca) })
  return out
}

/** Os bots do dono que receberam a bandeirada vão para a garagem da vaga deles e ficam (como os rivais da corrida solo). */
export function botsAoBox(jg: Jogo) {
  const pit = jg.pista.pit, on = jg.online
  if (!pit || !on) return
  for (const [id, r] of jg.botsOnline) {
    if (r.box || !on.bots.get(id)?.chegou || naJanela(jg.pista, pit, r.proj.s) || entre(r.proj.s, pit.entra, pit.sai)) continue
    r.box = paradaFinal(jg.pista, pit, r.mente.piloto, jg.vagaNaSala(pit, id))
  }
}
