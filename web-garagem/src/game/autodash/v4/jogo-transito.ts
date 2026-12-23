// AutoDash V4 — trânsito e drift do Jogo (sairam do jogo.ts, 22/12): a rodovia com os carros,
// a sala no trânsito, a buzina, o fim de cada prova e os recordes.
import { FICHAS } from "./ficha"
import { firmar, passoBloqueios } from "./bloqueios"
import { encostou, estrelasDe, novaPolicia, passoPolicia } from "./policia"
import { type Carro, novoCarro } from "./carro"
import { CONTATO, colisoes, colisoesDoPrimeiro } from "./rivais"
import { hashSemente } from "./disputa"
import { aoLongo } from "./mundo"
import { PASSO, pontoLateral, projetar } from "./pista"
import { pilotoDeDrift } from "./drift-tutorial"
import { type Arrancada } from "./arrancada"
import { lerRecordeDrift, novoDrift, resumoDrift } from "./drift"
import { CONVERSA, PLACAR, TRANSITO, VIAS, bater, lerRecordeTransito, novoPlacar, novoTransito, passoPlacar, passoTransito, perderCombo, resumo, sortear, zerarRodada } from "./trafego"
import { type CorridaOnline, posicaoNoGrid } from "./online/corrida"
import { TRANSITO_SALA } from "./online/transito-sala"
import { DANO, bater as amassar, zonaDa } from "./dano"
import { ladoDoSom } from "./acessivel"
import { gravar as salvar, ler, lerPolicia, chaveRecordeTransito, chaveRecordeDrift } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"
import { arredondar } from "./jogo"

/** Placar do drift zerado e o recorde desta pista e carro (só no modo Drift). */
export function criarDrift(jg: Jogo) {
  jg.drift = null; jg.novoRecordeDrift = false
  if (!jg.tutorial && jg.demo) jg.demo = pilotoDeDrift() // recomeçou com o piloto dirigindo: ele segue, do zero
  jg.driftDoBot = jg.demo !== null && !jg.tutorial
  if (!jg.temDrift || jg.tutorial) return
  jg.drift = novoDrift()
  jg.recordeDrift = lerRecordeDrift(ler(chaveRecordeDrift(jg.pista.def.id, jg.def.id, jg.danoOpcional)))
}

/**
 * Trânsito do zero (trafego.ts): o jogador parado na faixa da direita da rodovia, o trânsito
 * à frente nas duas mãos, e o placar zerado. A semente segue a dos rivais: fixa com
 * autodash_v4_semente, senão uma por corrida.
 */
export function chaveRecTransito(jg: Jogo) { return chaveRecordeTransito(jg.pista.def.id, jg.def.id, jg.via, jg.danoOpcional) }

export function criarTransito(jg: Jogo) {
  jg.transito = null; jg.placar = null; jg.policia = null; jg.novoRecordeTransito = false
  if (jg.temTransito && jg.online) { jg.criarTransitoDaSala(jg.online); return }
  if (jg.temTransito) {
    const semente = jg.opcoes.prova?.semente ?? jg.semente ?? hashSemente("transito", jg.pista.def.id, ++jg.corridas)
    const w = jg.mundo, c = w.carro, p = jg.pista, i = Math.round(30 / PASSO), q = pontoLateral(p, i, TRANSITO.faixas[0])
    c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = 0; c.r = 0
    w.proj = projetar(p, c.x, c.y, i)
    jg.transito = novoTransito(jg.pista, semente, jg.mundo, 0, jg.via, true)
    jg.placar = novoPlacar()
    jg.policia = lerPolicia() ? novaPolicia() : null
    jg.recordeTransito = lerRecordeTransito(ler(jg.chaveRecTransito))
    jg.recordeGravado = jg.recordeTransito?.pontos ?? 0
    jg.longe = []
  }
  jg.cena.montarTrafego(jg.transito ? jg.transito.carros.length : 0, jg.policia !== null)
}

/**
 * Trânsito com amigos (40): o dono simula os veículos em volta de todos, o convidado recebe os
 * mesmos (online/transito-sala.ts). Sem obras, polícia nem recorde: esses moram em volta de um
 * jogador só, e a placa da sala é a melhor rodada de cada um.
 */
export function criarTransitoDaSala(jg: Jogo, on: CorridaOnline) {
  const p = jg.pista, g = posicaoNoGrid(p, 0), c = novoCarro(jg.def, g.x, g.y, g.psi)
  jg.transito = novoTransito(p, hashSemente("sala", on.sessao.cfg.carro), { carro: c, proj: projetar(p, g.x, g.y, g.i) }, 0, jg.via, false, TRANSITO_SALA.grupos)
  jg.placar = novoPlacar()
  jg.recordeTransito = null
  jg.longe = []
  if (!on.sessao.host) on.receberTransito(jg.transito)
  jg.cena.montarTrafego(jg.transito.carros.length)
}

/**
 * O trânsito anda e bate (com o jogador e entre si, pela mesma colisão dos rivais) e o
 * placar conta os pontos e os QUASE. Batida forte num veículo acaba a corrida; toque, muro ou
 * as quatro rodas fora zeram o combo; o raspão não (é o "passou raspando" que o modo quer).
 */
export function passoTransitoDoJogo(jg: Jogo, dt: number) {
  const w = jg.mundo, tr = jg.transito!, pl = jg.placar!, pol = jg.policia, b = tr.bloqueios, ar = w.vento ? w.ar : null
  const viaturas = pol?.viaturas ?? []
  const on = jg.online, recebe = on?.recebeTransito ?? false, amigos = on ? (jg.amigosNaPista ??= on.remotosComoCorredores()) : []
  if (recebe) on!.recebido!.passo(dt, on!.sessao.agoraSala())
  else if (amigos.length) passoTransito(tr, jg.pista, ar, dt, [{ carro: w.carro, proj: w.proj, sinais: jg.sinais }, ...amigos], null, 1 + amigos.length)
  else passoTransito(tr, jg.pista, ar, dt, pol?.cacando ? [w, ...viaturas.filter((v) => v.ativa)] : [w], jg.sinais)
  if (b) {
    const V = VIAS[jg.via]
    const caidos = passoBloqueios(b, jg.pista, w, V.mao, TRANSITO.faixas, () => sortear(tr), dt)
    if (caidos) { jg.fez({ tipo: "cones", n: caidos }); pl.cones += caidos; if (!pl.fim) perderCombo(pl); w.impacto = Math.max(w.impacto, 1.2) }
  }
  if (pol && !pl.fim) {
    const antes = estrelasDe(pol.calor), multas = pol.multas, r = passoPolicia(pol, tr, jg.pista, w, FICHAS[jg.carro.id]?.maxima ?? 260, ar, dt, w.t)
    pl.pontos += r.pontos
    if (pol.multas > multas) { jg.som?.radar(); jg.legenda("radar"); jg.fez({ tipo: "multa" }) }
    if (estrelasDe(pol.calor) > antes) jg.som?.evento("corte")
    if (r.pontos) { jg.som?.aviso("melhor"); jg.fez({ tipo: "fuga", estrelas: antes }) }
    if (r.preso) {
      jg.fez({ tipo: "preso" })
      if (jg.via === "expressa") { zerarRodada(pl, w.t, true); jg.gravarRecordeExpressa(true); jg.som?.evento("perdeu") }
      else { bater(pl, "preso"); jg.fimDoTransito() }
    }
  }
  jg.toqueCarro = null
  // a ordem é fixa (a colisão guarda o contato por índice): eu, o trânsito, as obras e a polícia
  const nT = tr.carros.length, nB = b?.solidos.length ?? 0
  // o convidado da sala só cuida das batidas dele: entre os veículos, quem cuida é o dono
  for (const t of (recebe ? colisoesDoPrimeiro : colisoes)([w.carro, ...tr.carros.map((c) => c.carro), ...(b?.solidos ?? []), ...viaturas.map((v) => v.carro)], jg.longe, dt)) {
    const forte = t.novo || t.vn > CONTATO.raspao
    // encostar numa viatura empurra e esquenta, mas só a pancada muito forte conta como batida
    const naViatura = t.a === 0 && t.b > nT + nB
    if (naViatura && t.novo && pol) encostou(pol, w.t)
    for (const k of [t.a, t.b]) {
      if (k === 0) {
        if (forte) w.impacto = Math.max(w.impacto, t.vn)
        // amassa o jogador (a normal aponta do outro carro, b, para ele, a = 0)
        if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
        if (!jg.toqueCarro || t.raspa > jg.toqueCarro.raspa) jg.toqueCarro = t
        // dono, 09/12: a batida amassa e a prova só acaba com o carro destruído (passoDestruidos);
        // sem dano (nunca no trânsito de hoje), a batida forte acabava ali (o 2D, modes/solo.ts)
        const batida = t.vn > PLACAR.batida * (naViatura ? 2 : 1)
        if (t.novo && batida && !pl.fim && jg.porRodada) { zerarRodada(pl, w.t); jg.gravarRecordeExpressa(true); jg.som?.evento("perdeu") }
        else if (t.novo && batida && !pl.fim && !w.carro.dano) { bater(pl); jg.fimDoTransito() }
        else if (t.novo && t.tipo !== "raspao" && !pl.fim) { perderCombo(pl); pl.toques++ }
      } else if (k > nT + nB) { const v = viaturas[k - 1 - nT - nB]; if (forte) v.impacto = Math.max(v.impacto, t.vn) } else if (k <= nT) {
        const o = tr.carros[k - 1]
        if (recebe) on!.recebido!.soltar(k - 1)
        if (forte) o.impacto = Math.max(o.impacto, t.vn)
        // bateu: liga o alerta; e quem levou do jogador reclama na buzina
        if (t.novo && t.tipo !== "raspao") { o.alertaT = CONVERSA.alerta; if (t.a === 0 && o.calado <= 0) { o.buzinou = true; o.calado = CONVERSA.calado } }
      }
    }
  }
  // os amigos também batem nos veículos (cada um sente a batida no jogo dele; aqui anda o veículo)
  if (!recebe) amigos.forEach((a, n) => {
    for (const t of colisoesDoPrimeiro([a.carro, ...tr.carros.map((c) => c.carro)], (jg.longeDosAmigos[n] ??= []), dt)) {
      const o = tr.carros[t.b - 1]
      if (t.novo && t.tipo !== "raspao") o.alertaT = CONVERSA.alerta
    }
  })
  if (b) firmar(b)
  if (w.impacto > CONTATO.raspao || Math.abs(w.proj.lado) > jg.pista.meia + w.carro.def.largura / 2) perderCombo(pl)
  const antes = pl.quase, estagio = pl.estagio
  passoPlacar(pl, tr, w, jg.pista, dt, w.t)
  // os pontos correm sem parar: conta o feito a cada 500 pontos e a cada combo novo
  const marco = Math.floor(pl.pontos / 500) * 1000 + pl.maiorCombo
  if (marco !== jg.marcoTransito) { jg.marcoTransito = marco; jg.fez({ tipo: "transito", pontos: pl.pontos, combo: pl.maiorCombo + 1, km: pl.m / 1000 }) }
  if (on) jg.placarNaSala(on, pl, tr)
  jg.gravarRecordeExpressa()
  if (pl.quase > antes) jg.som?.aviso("roxo")
  if (pl.estagio > estagio) jg.som?.aviso("melhor") // o trânsito ficou mais bravo
}

/** Buzina de outro carro, mais baixa de longe e do lado em que ele está (`grave` < 1: caminhão e ônibus). */
export function buzinar(jg: Jogo, outro: Carro, grave = 1) {
  const c = jg.mundo.carro, dx = outro.x - c.x, dy = outro.y - c.y, d = Math.hypot(dx, dy) || 1
  jg.som?.buzina(d, -(-Math.sin(c.psi) * dx + Math.cos(c.psi) * dy) / d, grave)
  if (d < 60) jg.legenda("buzina", ladoDoSom((-Math.sin(c.psi) * dx + Math.cos(c.psi) * dy) / d))
}

/** A 3ª volta do drift fechou: o placar congela e, se for o melhor, vira o recorde. */
export function fimDoDrift(jg: Jogo) {
  const d = jg.drift!, r = resumoDrift(d)
  if (!jg.driftDoBot) jg.fez({ tipo: "drift", pontos: r.pontos, maior: r.maior, giros: d.giros, perdidas: d.perdidas })
  jg.novoRecordeDrift = !jg.driftDoBot && r.pontos > 0 && (!jg.recordeDrift || r.pontos > jg.recordeDrift.pontos)
  if (jg.novoRecordeDrift) salvar(chaveRecordeDrift(jg.pista.def.id, jg.def.id, jg.danoOpcional), JSON.stringify(r, arredondar))
  jg.som?.aviso("melhor")
  console.info(`[V4] drift ${jg.pista.def.id} ${jg.idAcerto}: ${r.pontos} pontos · ${r.sequencias} sequências · maior ${r.maior}${jg.novoRecordeDrift ? " · recorde" : ""}`)
}

/**
 * Via expressa: a corrida não acaba, então o recorde é gravado quando a melhor rodada passa
 * dele (na batida e a cada passo de placar, só quando muda: no máximo uma gravação por 1.000 pontos).
 */
export function gravarRecordeExpressa(jg: Jogo, agora = false) {
  const pl = jg.placar
  if (!pl || jg.via !== "expressa" || jg.online) return
  const r = resumo(pl)
  // recordeGravado começa no recorde salvo: passar dele é recorde novo
  if (r.pontos <= jg.recordeGravado || (!agora && r.pontos < jg.recordeGravado + 1000)) return
  salvar(jg.chaveRecTransito, JSON.stringify(r, arredondar))
  jg.recordeGravado = r.pontos
  if (!jg.novoRecordeTransito && jg.recordeTransito) jg.som?.aviso("melhor")
  jg.novoRecordeTransito = true
}

/** Bateu: a corrida acaba, o placar congela e, se for o melhor, vira o recorde deste carro. */
export function fimDoTransito(jg: Jogo) {
  const r = resumo(jg.placar!)
  jg.novoRecordeTransito = r.pontos > 0 && (!jg.recordeTransito || r.pontos > jg.recordeTransito.pontos)
  if (jg.novoRecordeTransito) salvar(jg.chaveRecTransito, JSON.stringify(r, arredondar))
  jg.som?.evento(jg.novoRecordeTransito ? "vitoria" : "perdeu")
  console.info(`[V4] trânsito ${jg.pista.def.id} ${jg.idAcerto}: ${r.pontos} pontos · ${r.quase} QUASE · combo x${r.combo + 1} · ${r.km.toFixed(2)} km${jg.novoRecordeTransito ? " · recorde" : ""}`)
}

/** A árvore e os placares são por faixa (a esquerda primeiro): na sala o convidado corre na direita. */
export function porFaixa(a: Arrancada) { return a.jog.lado === 1 ? [a.jog, a.rival] : [a.rival, a.jog] }
