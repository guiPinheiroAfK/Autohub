// AutoDash V4 — a arrancada do Jogo (saiu do jogo.ts, 22/12): a reta, a árvore, a prova solo
// e a da sala, os recordes e os sons.
import { PINTURAS } from "./modelo"
import { VISUAL_PADRAO, formaDoCarro } from "./visual"
import { CONTATO, colisoes } from "./rivais"
import { projetar } from "./pista"
import type { EstadoArvore } from "./cenario-arrancada"
import { ARRANCADA, ESTAGIO, type EventoArrancada, preparado, turboDaLargada, RivalArrancada, lerRecordeArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, rabisco, recordeDe, total } from "./arrancada"
import { gravar as salvar, ler, chaveRecordeArrancada } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"

/**
 * Arrancada: a prova nova, o jogador na faixa da esquerda e o rival (o mesmo carro) na da
 * direita. Na sala ao vivo (`sorte` da sala), o rival é o outro jogador: o dono na esquerda, o
 * convidado na direita, e a árvore é a mesma para os dois.
 */
export function criarArrancada(jg: Jogo, sorte?: number, atraso = 0) {
  if (!jg.arrancada) return
  // sozinho, o jogador encosta no estágio (lote 5); na sala a árvore é a da sala, na linha
  jg.arrancada = sorte === undefined ? novaArrancada(undefined, undefined, undefined, !jg.online) : novaArrancada(sorte, 0.5, 0.5)
  // a árvore conta do relógio da sala: a aba que começou atrasada não fica atrás do outro
  jg.arrancada.t = Math.max(0, atraso)
  jg.novoRecordeArrancada = false
  jg.recordeArrancada = lerRecordeArrancada(ler(jg.chaveArrancada))
  const lado = jg.ladoArrancada
  jg.arrancada.jog.lado = lado; jg.arrancada.rival.lado = lado === 1 ? -1 : 1
  jg.mundo.proj = porNaFaixa(jg.pista, jg.mundo.carro, lado * ARRANCADA.faixa, jg.arrancada.estagio ? ESTAGIO.recua : 0)
  jg.mundo.carro.quente = 0; jg.calorDoPneu = 0 // pneu frio a cada prova
  jg.mundo.voltaIni = null
  if (jg.online) { jg.rivalArrancada = null; return } // o outro carro vem da sala
  jg.rivalArrancada = new RivalArrancada(jg.pista, preparado(jg.defOriginal), !!jg.arrancada.estagio) // o rival sem a preparação da garagem
  const pintura = (jg.visual.pintura + 1) % PINTURAS.length
  jg.cena.montarRivais([{ nome: jg.carro.nome, pintura, def: jg.def, visual: { ...VISUAL_PADRAO, forma: formaDoCarro(jg.carro.id), pintura } }])
}

export function chaveArrancada(jg: Jogo) { return chaveRecordeArrancada(jg.def.id) }

/** A faixa do jogador na arrancada: +1 a esquerda; na sala, o convidado fica na direita. */
export function ladoArrancada(jg: Jogo): 1 | -1 { return jg.online && jg.online.sessao.eu !== 0 ? -1 : 1 }

/** Arrancada na sala ao vivo: a prova mede o outro pelo carro que chega da sala; no fim, avisa a sala. */
export function passoArrancadaOnline(jg: Jogo, dt: number) {
  const a = jg.arrancada!, on = jg.online!, w = jg.mundo
  if (on.preso) return // a árvore só começa na hora da sala
  const outro = on.outros()[0], r = outro ? on.sessao.remotos.get(outro.id) : undefined
  let riv = { s: 0, v: 0, lado: -jg.ladoArrancada * ARRANCADA.faixa, deriva: 0, largura: w.carro.def.largura }
  if (r?.ultimo) {
    jg.projOutro = projetar(jg.pista, r.carro.x, r.carro.y, jg.projOutro?.i ?? -1, jg.projOutro ?? undefined)
    riv = medir(jg.projOutro, r.carro)
  }
  const ev = passoArrancada(a, dt, medir(w.proj, w.carro), riv, true)
  jg.sonsDaArrancada(ev)
  if (ev.some((e) => e.tipo === "fim")) {
    const t = total(a.jog)
    on.chegarArrancada(Number.isFinite(t) ? t : null)
    jg.gravarRecordeArrancada()
  }
  jg.vencedorDaSala()
}

/** O resultado da sala decide quem ganhou a arrancada ao vivo (cada um mediu a própria prova). */
export function vencedorDaSala(jg: Jogo) {
  const a = jg.arrancada!, res = jg.online!.sessao.resultado
  if (a.fase !== "fim" || !res?.final || a.vencedor !== null) return
  const [p, s] = res.ordem, eu = jg.online!.sessao.eu
  a.vencedor = !p || p.tempo === null ? "empate" : s && s.tempo === p.tempo ? "empate" : p.id === eu ? "jogador" : "rival"
  jg.contarArrancada()
}

/** O tempo que o outro jogador mandou à sala (null: ficou fora; undefined: ainda correndo). */
export function totalDoOutro(jg: Jogo): number | null | undefined {
  const on = jg.online, o = on?.outros()[0]
  if (!on || !o) return undefined
  const res = on.sessao.resultado, linha = res?.ordem.find((x) => x.id === o.id)
  // sem tempo no resultado parcial pode ser "ainda não chegou": só o final diz que ficou fora
  return linha?.tempo ?? (res?.final ? null : undefined)
}

export function gravarRecordeArrancada(jg: Jogo) {
  const rec = recordeDe(jg.arrancada!.jog)
  if (rec && (!jg.recordeArrancada || rec.et < jg.recordeArrancada.et)) {
    jg.recordeArrancada = rec; jg.novoRecordeArrancada = true
    salvar(jg.chaveArrancada, JSON.stringify(rec))
  }
}

/** Um passo da arrancada: o rival anda, a prova mede; no fim, o recorde. */
export function passoArrancadaJogo(jg: Jogo, dt: number) {
  if (jg.arrancada) {
    turboDaLargada(jg.arrancada, jg.mundo.carro, dt)
    const j = jg.arrancada.jog
    if (j.saiuEm !== null && j.t402 === null) rabisco(jg.mundo.carro, j, j.s, dt)
  }
  if (jg.online) { jg.passoArrancadaOnline(dt); return }
  const a = jg.arrancada, r = jg.rivalArrancada
  if (!a || !r) return
  r.passo(a, dt)
  const w = jg.mundo
  // invadiu a faixa: bate no rival como nos rivais de pista (antes o carro passava através dele)
  jg.toqueCarro = null
  for (const t of colisoes([w.carro, r.carro], jg.longe, dt)) {
    if (t.novo || t.vn > CONTATO.raspao) w.impacto = Math.max(w.impacto, t.vn)
    jg.toqueCarro = t
  }
  const ev = passoArrancada(a, dt, medir(w.proj, w.carro), r.medida)
  jg.sonsDaArrancada(ev)
  if (ev.some((e) => e.tipo === "fim")) { jg.gravarRecordeArrancada(); jg.contarArrancada() }
}

export function contarArrancada(jg: Jogo) {
  const a = jg.arrancada!, j = a.jog
  jg.fez({ tipo: "arrancada", ganhou: a.vencedor === "jogador", reacao: j.queimou ? null : j.reacao, et: j.t402, v: j.v402 })
}

/** O som do que aconteceu na arrancada: a árvore, a saída, a chegada, as punições e o paraquedas. */
export function sonsDaArrancada(jg: Jogo, ev: EventoArrancada[]) {
  for (const e of ev) {
    if (e.tipo === "amarela") jg.som?.semaforo("luz")
    else if (e.tipo === "verde") jg.som?.semaforo("vai")
    else if (e.tipo === "saiu" && e.quem === "jogador" && !e.queimou && e.reacao <= ARRANCADA.perfeita + 0.2) jg.som?.semaforo("perfeita")
    else if (!("quem" in e) || e.quem !== "jogador") continue
    else if (e.tipo === "chegou") { jg.som?.evento("chegada"); jg.legenda("chegada") }
    else if (e.tipo === "escorregou") jg.som?.evento("corte")
    else if (e.tipo === "falta") jg.som?.evento("perdeu")
    else if (e.tipo === "paraquedas") jg.som?.paraquedas()
  }
}

/** As luzes da árvore agora (o estágio acende com o carro parado na linha), ou null fora da arrancada. */
export function estadoDaArvore(jg: Jogo): EstadoArvore | null {
  const a = jg.arrancada
  if (!a) return null
  const [esq, dir] = jg.porFaixa(a)
  // o estágio de cada faixa (arrancada 4): encostando, pelas luzes de verdade; armada a árvore,
  // aceso até o carro sair. O rival encostando acende pela posição dele (o centro do carro)
  const e = a.estagio, armada = Number.isFinite(a.amarelaEm)
  const luzes = (c: typeof esq): [boolean, boolean] => {
    if (c.saiuEm !== null) return [false, false]
    if (!e || armada) return [true, true]
    if (c === a.jog) return [e.pre, e.stage]
    if (e.rivalPronto) return [true, true]
    return [c.s >= ESTAGIO.pre && c.s <= ESTAGIO.fundo, c.s >= ESTAGIO.stage && c.s <= ESTAGIO.fundo]
  }
  const le = luzes(esq), ld = luzes(dir)
  return {
    acesas: a.fase === "arvore" ? a.acesas : 0,
    pre: [le[0], ld[0]],
    estagio: [le[1], ld[1]],
    verde: [a.verde && !esq.queimou, a.verde && !dir.queimou],
    vermelha: [esq.queimou || esq.falta === "faixa", dir.queimou || dir.falta === "faixa"],
  }
}
