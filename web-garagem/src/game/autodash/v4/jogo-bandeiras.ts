// AutoDash V4 — as bandeiras e o safety car do Jogo (sairam do jogo.ts, 22/12): quando valem,
// quem está na pista, o safety car solo e o da sala ao vivo, e o que vai para a tela e o rádio.
import { velocidade } from "./carro"
import { CONTATO, type Rival, colisoes } from "./rivais"
import { linhaGuardada, perfilGuardado } from "./linha"
import { entre } from "./pit"
import { distanciaCorrida } from "./disputa"
import { aoLongo } from "./mundo"
import { CORRIDA, EU } from "./corrida"
import { type BandeiraNaTela } from "./hud-corrida"
import { type FaseSafetyCar, type SafetyCar, SAFETY_CAR, chamarSafetyCar, comandaACorrida, naPistaSC, passoSafetyCar, seguirSafetyCar } from "./safetycar"
import { type NaPista, amarelaPara, bandeiraDoJogador, novasBandeiras, passoBandeiras } from "./bandeiras"
import { defNoTempo } from "./clima"
import { DANO, bater as amassar, destruido, zonaDa } from "./dano"
import type { Corredor as CorredorDaDisputa } from "./disputa"
import type { JogoV4 as Jogo } from "./jogo"
import { GUINCHO, SALA_LARGOU } from "./jogo"

/**
 * As bandeiras valem agora? Na corrida com voltas, durante a corrida; nas voltas livres, com
 * rivais na pista (dono, 19/12: "não vi nada das bandeiras" — o lobby vem em "Livre", e lá
 * elas não existiam). Fora de autódromo (rodovia, arrancada, drift, tutorial) e ao vivo, não.
 */
export function bandeirasValem(jg: Jogo): boolean {
  const c = jg.corrida
  if (c) return c.fase === "corrida"
  return jg.rivais.length > 0 && !jg.transito && !jg.arrancada && !jg.temDrift && !jg.tutorial && !jg.escola && !jg.online && !jg.acabou
}

/** Quem está na corrida, onde e a que velocidade (fora: guinchado ou no box). */
export function naPistaDasBandeiras(jg: Jogo): { eu: NaPista; outros: NaPista[] } {
  const L = jg.pista.comprimento, w = jg.mundo, on = jg.online
  // na sala (só com o safety car): pelas linhas cruzadas; os bots do dono primeiro, na ordem de
  // `jg.rivais` (passoBandeirasCorrida lê a amarela deles pelo índice)
  if (on) return {
    eu: { nome: EU, s: w.proj.s, m: jg.minhaDistanciaNaSala(), v: velocidade(w.carro), foraDaPista: w.box.naPit || on.terminou },
    outros: [
      ...jg.botsNaProva().map((b) => ({ nome: b.nome, s: b.s, m: b.m, v: b.v, foraDaPista: b.fora })),
      ...on.outrosNaProva().map((o) => ({ nome: o.nome, s: o.s, m: o.m, v: o.v, foraDaPista: o.terminou })),
      ...(jg.sc && naPistaSC(jg.sc) ? [{ nome: "SAFETY CAR", s: jg.sc.s, m: jg.sc.m, v: Math.max(jg.sc.v, 9), foraDaPista: jg.sc.naPit, semIncidente: true }] : []),
    ],
  }
  return {
    eu: { nome: EU, s: w.proj.s, m: distanciaCorrida(w, L), v: velocidade(w.carro), foraDaPista: w.box.naPit },
    outros: [
      ...jg.rivais.map((r) => ({ nome: r.nome, s: r.proj.s, m: distanciaCorrida(r, L), v: velocidade(r.carro), foraDaPista: !!r.guinchado || !!r.box })),
      // o safety car também não se passa (e ele nunca é incidente)
      ...(jg.sc && naPistaSC(jg.sc) ? [{ nome: "SAFETY CAR", s: jg.sc.s, m: jg.sc.m, v: Math.max(jg.sc.v, 9), foraDaPista: jg.sc.naPit, semIncidente: true }] : []),
    ],
  }
}

/** O perfil de corrida em que o safety car se baseia (o do carro dele, no tempo de agora). */
export function perfilDoSC(jg: Jogo, sc: SafetyCar) {
  return perfilGuardado(linhaGuardada(jg.pista), defNoTempo(sc.carro.def, jg.pista.tempo?.planejada ?? 1), 1)
}

/** Onde está o líder da corrida (m da volta e m desde a largada), entre quem ainda corre. */
export function lider(jg: Jogo): { s: number; m: number; v: number } {
  const L = jg.pista.comprimento, w = jg.mundo
  if (jg.online) {
    let melhor = { s: w.proj.s, m: jg.minhaDistanciaNaSala(), v: velocidade(w.carro) }
    for (const o of [...jg.botsNaProva(), ...jg.online.outrosNaProva()]) if (o.m > melhor.m) melhor = { s: o.s, m: o.m, v: o.v }
    return melhor
  }
  // o DRS pergunta duas vezes por passo (240 Hz): acha quem lidera e monta um objeto só, no fim
  let mMelhor = distanciaCorrida(w, L), quem: (typeof jg.rivais)[number] | null = null
  for (const r of jg.rivais) {
    if (r.guinchado) continue
    const m = distanciaCorrida(r, L)
    if (m > mMelhor) { mMelhor = m; quem = r }
  }
  return quem ? { s: quem.proj.s, m: mMelhor, v: velocidade(quem.carro) } : { s: w.proj.s, m: mMelhor, v: velocidade(w.carro) }
}

/**
 * Dez vezes por segundo, com as bandeiras: chama o safety car se um rival está parado (ou
 * destruído) na pista há `SAFETY_CAR.parado` s, e diz a ele quando a pista ficou limpa.
 */
export function vigiarSafetyCar(jg: Jogo, t: number) {
  const sc = jg.sc, c = jg.corrida, b = jg.bandeirasCorrida
  if (jg.online) return // na sala, passoSCdaSala vigia
  if (!sc || !c) return
  for (const r of jg.rivais) {
    // destruído conta mesmo marcado para o box (ele não chega lá: espera o guincho), e quem vai ao
    // box também, se parou na pista, fora da pit lane
    const pit = jg.pista.pit
    const parado = !r.guinchado && ((!!r.carro.dano && destruido(r.carro.dano)) || (!r.box && b.amarelas.has(r.nome))
      || (!!r.box && velocidade(r.carro) < 3 && !(pit && entre(r.proj.s, pit.entra, pit.sai))))
    if (!parado) jg.paradoDesde.delete(r.nome)
    else if (!jg.paradoDesde.has(r.nome)) jg.paradoDesde.set(r.nome, t)
  }
  if (comandaACorrida(sc)) { sc.limpa = jg.paradoDesde.size === 0; return }
  const L = jg.pista.comprimento, lider = jg.lider()
  const faltam = c.voltas - Math.floor(lider.m / L)
  const parou = [...jg.paradoDesde.entries()].find(([, desde]) => t - desde >= SAFETY_CAR.parado)
  if (!parou || sc.vezes >= SAFETY_CAR.maximo || faltam < SAFETY_CAR.faltam) return
  chamarSafetyCar(sc, jg.pista, linhaGuardada(jg.pista), lider.s, lider.m, lider.v)
  jg.som?.semaforo("luz")
  jg.radio("Safety car na pista", `${parou[0]} parou: amarela na pista toda. Fila atrás dele, sem ultrapassar`)
}

/**
 * Com o safety car: a fila. Cada rival recebe o carro logo à frente dele na ordem da corrida
 * (disputa.ts `fila`), o safety car para o primeiro; quem está parado, no box ou guinchado não
 * entra na fila. Sem ele, ninguém tem fila.
 */
export function montarFila(jg: Jogo, geral: boolean) {
  if (!geral) { for (const r of jg.rivais) r.mente.fila = null; return }
  const L = jg.pista.comprimento, w = jg.mundo, sc = jg.sc!, on = jg.online
  const ordem: { quem: CorredorDaDisputa; m: number; rival?: Rival }[] = []
  if (naPistaSC(sc) && !sc.naPit) ordem.push({ quem: sc, m: sc.m })
  if (on) {
    // na sala (no dono): as distâncias pelas linhas cruzadas, e os amigos como os bots os enxergam
    jg.filaNaSala = true
    if (!w.box.naPit && !on.terminou) ordem.push({ quem: w, m: jg.minhaDistanciaNaSala() })
    for (const b of jg.botsNaProva()) if (!b.fora && b.v >= 5) ordem.push({ quem: b.rival, m: b.m, rival: b.rival })
    for (const o of on.outrosNaProva()) {
      const quem = jg.corredoresSala?.find((c) => c.carro === o.carro)
      if (quem && !o.terminou) ordem.push({ quem, m: o.m })
    }
  } else {
    if (!w.box.naPit) ordem.push({ quem: w, m: distanciaCorrida(w, L) })
    for (const r of jg.rivais) if (!r.guinchado && !r.box && velocidade(r.carro) >= 5) ordem.push({ quem: r, m: distanciaCorrida(r, L), rival: r })
  }
  ordem.sort((a, b) => b.m - a.m)
  for (const r of jg.rivais) r.mente.fila = null
  ordem.forEach((o, k) => { if (o.rival && k > 0) o.rival.mente.fila = ordem[k - 1].quem })
}

/** A sala é de corrida com voltas: tem safety car (só o dono decide; os outros seguem). */
export function scNaSala(jg: Jogo) { const on = jg.online; return !!on && !on.arrancada && !on.rodovia && on.sessao.voltas > 0 && on.sessao.cfg.safety }

/** Na sala, o safety car manda na corrida agora (amarela geral para todos). */
export function scNaSalaComanda(jg: Jogo) { return !!jg.online && !!jg.sc && comandaACorrida(jg.sc) && jg.online.apagaEm !== null }

/** Convidado da sala com o dono ainda nela: a chuva e o safety car vêm dele. */
export function seguindoODono(jg: Jogo) { const s = jg.online?.sessao; return !!s && !s.host && !s.hostSaiu }

/** m desde a largada na sala, pelas linhas cruzadas (online/corrida.ts `outrosNaProva`). */
export function minhaDistanciaNaSala(jg: Jogo) { return ((jg.online?.linhas ?? 0) - 1) * jg.pista.comprimento + jg.mundo.proj.s }

/** Os bots do dono na prova: m pelas linhas que a sala conta, e se já saíram dela. */
export function botsNaProva(jg: Jogo) {
  const on = jg.online, L = jg.pista.comprimento, lista: { rival: Rival; nome: string; s: number; m: number; v: number; fora: boolean; terminou: boolean; destruido: boolean }[] = []
  if (!on) return lista
  for (const [id, r] of jg.botsOnline) {
    const b = on.bots.get(id)
    if (!b) continue
    lista.push({ rival: r, nome: r.nome, s: r.proj.s, m: (b.linhas - 1) * L + r.proj.s, v: velocidade(r.carro), fora: !!r.guinchado || !!r.box || b.chegou, terminou: b.chegou, destruido: !!r.carro.dano && destruido(r.carro.dano) })
  }
  return lista
}

/**
 * O safety car na sala, só no dono (dez vezes por segundo, com as bandeiras): quem está parado
 * ou destruído na pista há `SAFETY_CAR.parado` s o chama. Um amigo parado conta só até o
 * guincho chegar (`GUINCHO`): sem reviver, o carro dele fica ali, e a pista não ficaria limpa nunca.
 */
export function vigiarSCdaSala(jg: Jogo, t: number) {
  const sc = jg.sc, on = jg.online, w = jg.mundo
  if (!sc || !on || !on.sessao.host || on.apagaEm === null) return
  // `apagaEm` vem já no semáforo (as luzes ainda acesas): o grid parado não é carro parado, e
  // quem sai devagar da largada tem `SALA_LARGOU` s antes de contar
  if (on.sessao.agoraSala() - on.apagaEm < SALA_LARGOU * 1000) { jg.paradoDesde.clear(); return }
  const pit = jg.pista.pit, L = jg.pista.comprimento
  const naPitLane = (s: number) => !!pit && entre(s, pit.entra, pit.sai)
  const quem = [
    { nome: on.sessao.euJogador?.nome ?? "O dono", s: w.proj.s, v: velocidade(w.carro), terminou: on.terminou, destruido: !!w.carro.dano && destruido(w.carro.dano), fora: w.box.naPit, bot: false },
    ...jg.botsNaProva().map((b) => ({ ...b, bot: true })),
    ...on.outrosNaProva().map((o) => ({ ...o, fora: false, bot: false })),
  ]
  const vivos = new Set<string>()
  for (const q of quem) {
    if (q.fora || q.terminou || !(q.destruido || (q.v < 3 && !naPitLane(q.s)))) continue
    vivos.add(q.nome)
    if (!jg.paradoDesde.has(q.nome)) jg.paradoDesde.set(q.nome, t)
  }
  for (const nome of [...jg.paradoDesde.keys()]) if (!vivos.has(nome)) jg.paradoDesde.delete(nome)
  const bots = new Set(quem.filter((q) => q.bot).map((q) => q.nome))
  const atrapalha = [...jg.paradoDesde.entries()].filter(([nome, desde]) => bots.has(nome) || t - desde < GUINCHO)
  const lider = jg.lider()
  // a prova acabou para o líder: o safety car não tem mais o que fazer
  if (comandaACorrida(sc) && lider.m >= on.sessao.voltas * L) { const antes = sc.fase; sc.fase = "fora"; sc.naPit = false; jg.falaDoSC(antes, sc.fase); return }
  if (comandaACorrida(sc)) { sc.limpa = atrapalha.length === 0; return }
  const faltam = on.sessao.voltas - Math.floor(lider.m / L)
  const parou = atrapalha.find(([, desde]) => t - desde >= SAFETY_CAR.parado)
  if (!parou || sc.vezes >= SAFETY_CAR.maximo || faltam < SAFETY_CAR.faltam) return
  chamarSafetyCar(sc, jg.pista, linhaGuardada(jg.pista), lider.s, lider.m, lider.v)
  jg.falaDoSC("fora", sc.fase, parou[0])
}

/**
 * O safety car na sala, a cada passo (240 Hz). O dono o move (como na corrida solo); o convidado
 * o segue pelo que o dono manda. Em todo lugar o carro de cada um bate nele.
 */
export function passoSCdaSala(jg: Jogo, dt: number) {
  const sc = jg.sc!, on = jg.online!, p = jg.pista, t = jg.mundo.t
  // o dono vigia dez vezes por segundo quem parou (com ou sem o safety car na pista; ela avisa)
  if (on.sessao.host && t - jg.vigiaSalaT >= 0.1) { jg.vigiaSalaT = t; jg.vigiarSCdaSala(t) }
  const antes = sc.fase
  if (jg.seguindoODono) {
    const r = jg.scRecebido
    jg.scRecebido = null
    seguirSafetyCar(sc, p, linhaGuardada(p), p.pit ?? null, r?.sc ?? null, r?.atraso ?? 0, dt)
  } else if (on.apagaEm !== null && sc.fase !== "fora") {
    passoSafetyCar(sc, p, linhaGuardada(p), jg.perfilDoSC(sc), p.pit ?? null, jg.lider(), dt)
  }
  jg.falaDoSC(antes, sc.fase)
  if (naPistaSC(sc) && !sc.naPit) jg.baterNoSC(sc, dt)
}

/** O rádio e o som quando o safety car muda de fase (na sala; o solo avisa onde decide). */
export function falaDoSC(jg: Jogo, antes: FaseSafetyCar, agora: FaseSafetyCar, quem?: string) {
  if (antes === agora) return
  if (antes === "fora" && agora === "pista") {
    // a amarela conta daqui: a ordem de antes (com verde) não vira ultrapassagem
    jg.bandeirasCorrida = novasBandeiras(); jg.bandeiraT = 0
    jg.som?.semaforo("luz")
    jg.radio("Safety car na pista", `${quem ? `${quem} parou` : "Carro parado na pista"}: amarela na pista toda. Fila atrás dele, sem ultrapassar`)
  } else if (agora === "entrando") jg.radio("Safety car entra nesta volta", "Luzes apagadas: a corrida volta quando o líder cruzar a linha")
  else if (agora === "fora" && (antes === "relargada" || antes === "entrando")) { jg.som?.semaforo("vai"); jg.radio("Verde!", "Corrida liberada: pode ultrapassar") }
}

/** O jogador bate no safety car como num rival (ele não amassa: é só o empurrão e o dano do jogador). */
export function baterNoSC(jg: Jogo, sc: SafetyCar, dt: number) {
  const w = jg.mundo
  for (const t of colisoes([w.carro, sc.carro], jg.longeSC, dt)) {
    if (t.novo || t.vn > CONTATO.raspao) w.impacto = Math.max(w.impacto, t.vn)
    if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
  }
}

/** Um passo do safety car na corrida (240 Hz): anda, entra no box e solta a relargada. */
export function passoDoSafetyCar(jg: Jogo, dt: number) {
  const sc = jg.sc, c = jg.corrida
  if (!sc || !c || sc.fase === "fora") return
  if (c.fase !== "corrida") { sc.fase = "fora"; jg.cena.safetyCar(null); return }
  const ev = passoSafetyCar(sc, jg.pista, linhaGuardada(jg.pista), jg.perfilDoSC(sc), jg.pista.pit ?? null, jg.lider(), dt)
  if (ev === "entra") jg.radio("Safety car entra nesta volta", "Luzes apagadas: a corrida volta quando o líder cruzar a linha")
  else if (ev === "verde") { jg.som?.semaforo("vai"); jg.radio("Verde!", "Corrida liberada: pode ultrapassar") }
}

/**
 * Dez vezes por segundo: abre e fecha as amarelas e conta a ultrapassagem sob amarela, que soma
 * a mesma penalidade do corte (dono, 18/12: "faz as bandeiras").
 */
export function passoBandeirasCorrida(jg: Jogo, t: number) {
  if (t - jg.bandeiraT < 0.1) return
  const dt = jg.bandeiraT ? t - jg.bandeiraT : 0.1, b = jg.bandeirasCorrida, c = jg.corrida
  jg.bandeiraT = t
  const { eu, outros } = jg.naPistaDasBandeiras(), antes = b.ultrapassagens
  const geral = !!jg.sc && comandaACorrida(jg.sc)
  passoBandeiras(b, t, dt, jg.pista.comprimento, eu, outros, geral)
  // os rivais também respeitam a amarela (disputa.ts `amarela`); com o safety car, a pista toda
  jg.rivais.forEach((r, k) => { r.mente.amarela = geral || amarelaPara(b, jg.pista.comprimento, outros[k]) })
  jg.montarFila(geral)
  jg.vigiarSafetyCar(t)
  if (b.ultrapassagens > antes) {
    if (c) c.amarelas = b.ultrapassagens
    if (jg.online) jg.online.penalidade = b.ultrapassagens * CORRIDA.penalidade
    jg.som?.evento("corte"); jg.legenda("corte")
    // nas voltas livres não há tempo de prova para somar: só o aviso
    jg.aviso = { titulo: geral ? "Safety car" : "Bandeira amarela", linha: c || jg.online ? `Ultrapassou sob amarela: +${CORRIDA.penalidade} s de penalidade` : `Ultrapassou sob amarela (na corrida, +${CORRIDA.penalidade} s)`, t: performance.now() }
  }
}

/** A bandeira que o jogador vê agora no HUD (a preta e branca por 4 s depois da advertência). */
export function bandeiraNaTela(jg: Jogo): BandeiraNaTela | null {
  if (jg.sc && comandaACorrida(jg.sc) && (jg.bandeirasValem || jg.online)) {
    if (jg.corrida && jg.mundo.t < jg.pretaBrancaAte) return "pretaBranca"
    return jg.sc.fase === "relargada" ? "relargada" : "safety"
  }
  if (!jg.bandeirasValem) return null
  if (jg.corrida && jg.mundo.t < jg.pretaBrancaAte) return "pretaBranca"
  const { eu, outros } = jg.naPistaDasBandeiras()
  return bandeiraDoJogador(jg.bandeirasCorrida, jg.pista.comprimento, eu, outros)
}
