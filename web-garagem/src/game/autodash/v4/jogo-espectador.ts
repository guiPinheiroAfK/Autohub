// AutoDash V4 — assistir os outros e o replay (saiu do jogo.ts, 22/12): a câmera em quem ainda
// corre depois da bandeirada e a fita do replay.
import { SEM_SINAIS, type Sinais } from "./sinais"
import { velocidade } from "./carro"
import { desenharHudEspectador } from "./hud"
import { Espectador, type PilotoNaPista, porOrdem } from "./espectador"
import { PINTURAS } from "./modelo"
import { distanciaCorrida } from "./disputa"
import { SEM_MARCAS } from "./replay"
import { SalaDeReplay, guardarVeiculo } from "./sala-de-replay"
import { EU } from "./corrida"
import { desenharLegendas } from "./acessivel"
import type { JogoV4 as Jogo } from "./jogo"
import type { EstadoEspectador } from "./jogo"

/** Todos da corrida, na ordem da classificação (o jogador também); vazio onde não há a quem assistir. */
export function naPista(jg: Jogo): PilotoNaPista[] {
  if (jg.arrancada) return []
  if (jg.online) return jg.online.rodovia ? [] : jg.online.naPista(jg.mundo)
  const c = jg.corrida, L = jg.pista.comprimento
  if (!c) return []
  const de = new Map(jg.rivais.map((r) => [r.nome, r]))
  return jg.resultadoDaCorrida().flatMap((x): PilotoNaPista[] => {
    if (x.eu) return [{ id: EU, nome: EU, carro: jg.mundo.carro, i: jg.mundo.proj.i, m: 0, acabou: true, fora: x.abandonou, eu: true }]
    const r = de.get(x.nome)
    if (!r) return []
    const fora = !!r.guinchado
    return [{ id: r.nome, nome: r.numero ? `${r.numero} ${r.nome}` : r.nome, carro: r.carro, i: r.proj.i, m: distanciaCorrida(r, L), acabou: fora || c.chegada.has(r.nome) || c.abandono.has(r.nome), fora }]
  }).sort(porOrdem)
}

/** A prova acabou para o jogador e alguém ainda corre. */
export function podeAssistir(jg: Jogo) { return jg.acabou && !jg.espectador && !jg.pausado && jg.naPista().some((p) => !p.acabou) }

/** F, Y no controle ou o botão: a câmera sai do carro (que segue sozinho para a garagem) e vai atrás de quem corre. */
export function assistir(jg: Jogo) {
  if (!jg.podeAssistir) return
  jg.criarSom()
  jg.soltarTeclas()
  const primeiro = jg.naPista().find((p) => !p.acabou)!
  // já no pódio: ele sai da frente e volta quando a pessoa terminar de assistir
  if (jg.cena.noPodio) { jg.cena.esconderPodio(); jg.podioEm = jg.mundo.t }
  jg.espectador = new Espectador(jg.pista, (x, y, i) => jg.cena.alturaEm(x, y, i), primeiro.id)
}

/** De volta ao carro do jogador (ou ao pódio, se ele já chegou à garagem). */
export function pararDeAssistir(jg: Jogo) {
  if (!jg.espectador) return
  jg.espectador = null
  jg.cena.olharDe = null
  jg.cena.corte(jg.mundo.carro.psi)
}

/** A câmera deste quadro; sem mais ninguém correndo, volta para o carro do jogador. */
export function passoEspectador(jg: Jogo, dt: number) {
  const e = jg.espectador!, a = jg.pausado ? null : jg.leitorPad.analogicos()
  if (a) {
    const passo = dt * 400 // px por s de arrasto com o analógico no batente
    if (a.olhaX || a.olhaY) e.girar(-a.olhaX * passo, -a.olhaY * passo)
    const gatilhos = (jg.pad?.gas ?? 0) - (jg.pad?.freio ?? 0)
    if (e.camera === "voo") e.toque = { frente: -a.y, lado: a.x, sobe: gatilhos, turbo: false }
    else if (gatilhos) e.aproximar(Math.exp(-gatilhos * dt * 1.5))
  }
  const o = e.quadro(jg.naPista(), jg.pausado && !jg.online ? 0 : dt)
  if (o) jg.cena.olharDe = o
  else { jg.pararDeAssistir(); jg.aviso = { titulo: "Todos chegaram", linha: "A corrida acabou para todo mundo", t: performance.now() } }
}

export function hudEspectador(jg: Jogo, hc: HTMLCanvasElement) {
  const l = jg.naPista(), alvo = l.find((p) => p.id === jg.espectador!.alvo)
  const cores = jg.online ? jg.online.outros().map((j) => ({ id: String(j.id), pintura: j.visual.pintura })) : jg.rivais.map((r) => ({ id: r.nome, pintura: r.pintura }))
  desenharHudEspectador(jg.hud, hc.width, hc.height, jg.pista, {
    alvo: alvo?.carro ?? null, etiquetas: jg.etiquetas(), desce: 36,
    rivais: l.filter((p) => !p.eu && !p.fora && p !== alvo).map((p) => ({ x: p.carro.x, y: p.carro.y, cor: PINTURAS[cores.find((c) => c.id === p.id)?.pintura ?? 0].corpo })),
  })
  if (jg.legendas.ligadas) desenharLegendas(jg.hud, hc.width, hc.height, jg.legendas.textos(performance.now() / 1000))
}

/** Para a página: null sem nada a oferecer. */
export function estadoEspectador(jg: Jogo): EstadoEspectador | null {
  const e = jg.espectador
  if (!e) return jg.podeAssistir ? { aberto: false, camera: "atras", orbita: { volta: 0, sobe: 0, dist: 0, fov: 0, alto: 0 }, alvo: null, lista: [] } : null
  const l = jg.naPista(), k = l.findIndex((p) => p.id === e.alvo), p = l[k], L = jg.pista.comprimento
  const voltas = jg.online ? jg.online.sessao.voltas : jg.corrida?.voltas ?? 0
  return {
    aberto: true, camera: e.camera, orbita: { ...e.orbita },
    alvo: p ? { nome: p.nome, pos: k + 1, kmh: Math.round(velocidade(p.carro) * 3.6), chegou: p.acabou, volta: voltas && !p.acabou ? `${Math.min(voltas, Math.max(1, Math.floor(p.m / L) + 1)) + (jg.corrida?.base ?? 0)}/${voltas + (jg.corrida?.base ?? 0)}` : null } : null,
    lista: l.map((q) => ({ id: q.id, nome: q.nome, acabou: q.acabou, fora: !!q.fora, eu: !!q.eu, alvo: q.id === e.alvo })),
  }
}

/** Guarda este quadro na fita (30 por segundo): o jogador, os rivais, o trânsito e as viaturas. */
export function gravarNaFita(jg: Jogo, chao: { zebra: number; grama: number; brita: number }, raspa: number, contato: { x: number; y: number } | null) {
  const w = jg.mundo, on = jg.online?.carros() ?? null, sinais = jg.cena.sinais
  const outros = on ? on.carros : jg.rivalArrancada ? [jg.rivalArrancada.carro] : jg.rivais.map((r) => r.carro)
  const is = on ? on.is : jg.rivalArrancada ? [jg.rivalArrancada.proj.i] : jg.rivais.map((r) => r.proj.i)
  const transito = jg.transito?.carros ?? [], viaturas = jg.policia?.viaturas ?? []
  if (!jg.fita.quer(w.t, 1 + outros.length + transito.length + viaturas.length)) return
  jg.fita.comecar(w.t, { ...chao, impacto: jg.impactoDaFita, raspa, contato, ar: w.ar, luzes: jg.largada && !jg.largada.apagou ? jg.largada.acesas : 0, cacando: !!jg.policia?.cacando }, jg.estadoDaArvore())
  jg.impactoDaFita = 0
  jg.fita.por(w.carro, { ...SEM_MARCAS, ...jg.luzesDe(jg.sinais), i: w.proj.i, gas: jg.gas, freando: jg.freando })
  outros.forEach((c, k) => jg.fita.por(c, { ...SEM_MARCAS, ...jg.luzesDe(sinais.rivais[k] ?? SEM_SINAIS), i: is[k], freando: c.ax < -3 }))
  for (const v of transito) jg.fita.por(v.carro, { ...SEM_MARCAS, i: v.proj.i, ativo: v.ativo, freando: v.freando, farol: v.farolT > 0, alerta: v.alertaT > 0, extra: guardarVeiculo(v) })
  for (const v of viaturas) jg.fita.por(v.carro, { ...SEM_MARCAS, i: v.proj.i, ativo: v.ativa, freando: v.freando })
}

export function luzesDe(s: Sinais) { return { farol: s.farol, alerta: s.alerta, seta: s.seta } }

/** Dá para ver o replay agora? Ao vivo, só depois de terminar (a corrida não espera). */
export function temReplay(jg: Jogo) { return jg.fita.dura >= 1 && (!jg.online || jg.acabou) }

/** Abre o replay dos últimos segundos, com o jogo pausado por baixo. null se não há o que mostrar. */
export function abrirReplay(jg: Jogo): SalaDeReplay | null {
  const fita = jg.temReplay ? jg.fita.tirar() : null
  if (!fita) return null
  jg.pausar(true)
  const rivais = jg.online ? jg.online.outros().length : jg.rivalArrancada ? 1 : jg.rivais.length
  jg.sala = new SalaDeReplay(fita, jg.cena, jg.pista, { rivais, transito: jg.transito?.carros ?? [], policia: jg.policia }, jg.som)
  jg.som?.pausar(false) // o replay tem som, mesmo com a corrida parada por baixo
  return jg.sala
}

export function fecharReplay(jg: Jogo) {
  jg.sala?.fechar()
  jg.sala = null
  jg.ultimoT = 0
  jg.som?.pausar(jg.pausado && !jg.online)
}
