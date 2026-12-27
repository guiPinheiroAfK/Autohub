// A régua dos rivais que jogam duro (estudo 22, frente 1): a corrida do jogo com um jogador-robô no
// meio, contando o que o dono pediu para não virar demolição. Toques por volta (entre rivais e com o
// jogador), ultrapassagens por volta, carros que saem da pista por causa de outro e acidentes
// (batida forte, resgate, muro), em cada nível dos rivais. É a mesma corrida de bots.test.ts
// (`corridaComDono`), com o nível e a contagem a mais.
import { type Comando, HZ, deriva, velocidade } from "../carro"
import { CARROS } from "../carros"
import { EU, julgarContato, largar, novaCorrida, vigiarDirecao } from "../corrida"
import { type JeitoDosRivais, difS, distanciaCorrida, freandoDeTeste, irritou, tocou } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { foraDoAsfalto } from "../pit"
import { PASSO, type Pista, projetar } from "../pista"
import { fatorPara, temposDosRivais } from "../ritmo"
import { CONTATO, RIVAIS, casaDaGrade, casaDoJogador, colisoes, naGrade, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const def = CARROS[0].def
const dt = 1 / HZ

export interface Medida {
  voltas: number
  /** Contatos novos entre dois rivais e de um rival com o jogador (raspão incluído). */
  toquesRivais: number
  toquesJogador: number
  /** Toques e batidas (≥ CONTATO.raspao) e só batidas (> CONTATO.batida). */
  fortes: number
  batidas: number
  /** Toques com o jogador por trás (o rival atrás, ≥ raspão) e o maior com o jogador (m/s). */
  porTrasJogador: number
  maiorJogador: number
  /** Trocas de posição que duram 2 s (pares de carros), contando o jogador. */
  ultrapassagens: number
  /** Saiu do asfalto (o carro inteiro) até 1,5 s depois de um contato. */
  foraPorOutro: number
  resgates: number
  muros: number
  rodadas: number
  /** Os truques que aconteceram (disputa.ts, estudo 22). */
  empurroes: number
  mergulhos: number
  apertos: number
  checagens: number
  /** Penalidades da direção de prova (corrida.ts): por trás e jogando para fora, de rivais e do jogador. */
  punidosPorTras: number
  punidosFora: number
  punidosJogador: number
  /** Toques (≥ raspão) com um dos dois freando de teste. */
  naFreadaTeste: number
}

const tempos = new Map<string, number>()
/** O tempo de volta do jogador-robô sozinho (a 2ª volta, lançada): a referência do "páreo". */
export function tempoDoJogador(p: Pista): number {
  const t0 = tempos.get(p.def.id)
  if (t0 !== undefined) return t0
  const t = linhaGuardada(p), vj = perfilGuardado(t, def, 0.86), N = vj.length, L = p.comprimento
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => { let m = vj[i]; for (let j = 0; j <= 25; j += 2) m = Math.min(m, vj[(i + j) % N]); return m } }
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  let ult = w.proj.s, cruzou = -1, tempo = 0
  for (let q = 0; q < 400 * HZ; q++) {
    passoMundo(w, comandar({ carro: w.carro, proj: { ...w.proj, lado: w.proj.lado - 1.2 } }, pil))
    if (ult > L - 60 && w.proj.s < 60) { if (cruzou >= 0) { tempo = (q - cruzou) * dt; break } cruzou = q }
    ult = w.proj.s
  }
  tempos.set(p.def.id, tempo)
  return tempo
}

/**
 * Uma corrida de `voltas` voltas: o jogador-robô a 86% (freia 25 m antes, anda 1,2 m fora da linha e
 * segue quem vai na frente sem bater, como em bots.test.ts) e `n` rivais no `nivel`.
 */
export function medirCorrida(p: Pista, n: number, nivel: JeitoDosRivais | undefined, semente: number, voltas = 3): Medida {
  const t = linhaGuardada(p), vj = perfilGuardado(t, def, 0.86), N = vj.length, L = p.comprimento
  // páreo com o jogador (como o jogo, que usa o recorde dele)
  const ref = tempoDoJogador(p)
  const quais = temposDosRivais("pareo", ref, n).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(p.def.id, "carcara", T) ?? RIVAIS[k].fator }))
  const casa = casaDoJogador("sorteio", n + 1, semente)
  const rs = novosRivais(p, def, naGrade(quais, casa), semente, true, nivel)
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const g = casaDaGrade(casa), i0 = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i0]
  w.carro.x = p.x[i0] - Math.sin(h) * g.lado; w.carro.y = p.y[i0] + Math.cos(h) * g.lado; w.carro.psi = h
  w.proj = projetar(p, w.carro.x, w.carro.y, i0)
  let teto = Infinity
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => { let m = vj[i]; for (let j = 0; j <= 25; j += 2) m = Math.min(m, vj[(i + j) % N]); return Math.min(m, teto) } }
  const cmd = (ww: Mundo): Comando => {
    teto = Infinity
    for (const r of rs) {
      const ds = difS(r.proj.s - ww.proj.s, L)
      if (ds > 0 && ds < 80 && Math.abs(r.proj.lado - ww.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(r.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    return comandar({ carro: ww.carro, proj: { ...ww.proj, lado: ww.proj.lado - 1.2 } }, pil)
  }
  const med: Medida = { voltas: 0, toquesRivais: 0, toquesJogador: 0, fortes: 0, batidas: 0, porTrasJogador: 0, maiorJogador: 0, ultrapassagens: 0, foraPorOutro: 0, resgates: 0, muros: 0, rodadas: 0, empurroes: 0, mergulhos: 0, apertos: 0, checagens: 0, punidosPorTras: 0, punidosFora: 0, punidosJogador: 0, naFreadaTeste: 0 }
  const todos = [w, ...rs], M = todos.length
  const longe: number[] = []
  // o último contato de cada carro (s) e se ele estava fora do asfalto
  const contatoEm = new Float64Array(M).fill(-Infinity), fora = todos.map(() => false), rodando = todos.map(() => false)
  // a ordem de cada par e desde quando ela vale
  const ordem = new Int8Array(M * M), firme = new Int8Array(M * M), desde = new Float64Array(M * M)
  let tot = 0, sJ = w.proj.s
  // a direção de prova olhando a corrida inteira
  const corrida = novaCorrida(voltas); largar(corrida, 0, 0)
  const nomes = [EU, ...rs.map((r) => r.nome)], porNome = new Map(todos.map((o, k) => [nomes[k], k]))
  const foraDe = (nome: string) => fora[porNome.get(nome)!]
  for (let q = 0; q < 500 * HZ && tot < voltas * L; q++) {
    const tq = q * dt
    passoMundo(w, cmd(w))
    passoRivais(rs, p, w.ar, dt, [w])
    for (const c of colisoes([w.carro, ...rs.map((r) => r.carro)], longe, dt)) {
      if (!c.novo) continue
      const no = (k: number) => ({ nome: nomes[k], c: todos[k], testando: k > 0 && freandoDeTeste(rs[k - 1].mente) })
      const na = no(c.a), nb = no(c.b)
      if ((na.testando || nb.testando) && c.vn >= CONTATO.raspao) med.naFreadaTeste++
      julgarContato(corrida, tq, L, na, nb, c.vn)
      for (const k of [c.a, c.b]) { contatoEm[k] = tq; if (k > 0 && c.tipo !== "raspao") tocou(rs[k - 1].mente) }
      if (c.a === 0 && c.tipo !== "raspao") irritou(rs[c.b - 1].mente)
      if (c.tipo !== "raspao") med.fortes++
      if (c.tipo === "batida") {
        med.batidas++
      }
      if (c.a === 0) {
        med.toquesJogador++
        med.maiorJogador = Math.max(med.maiorJogador, c.vn)
        if (difS(rs[c.b - 1].proj.s - w.proj.s, L) < -3 && c.vn >= CONTATO.raspao) med.porTrasJogador++
      } else med.toquesRivais++
    }
    todos.forEach((o, k) => {
      const f = foraDoAsfalto(p, o.proj.s, o.proj.lado, o.carro.def.largura / 2)
      if (f && !fora[k] && tq - contatoEm[k] < 1.5) med.foraPorOutro++
      fora[k] = f
      const roda = Math.abs(deriva(o.carro)) > 1.2 && velocidade(o.carro) > 3
      if (roda && !rodando[k]) med.rodadas++
      rodando[k] = roda
    })
    vigiarDirecao(corrida, tq, foraDe)
    if (q % 12 === 0 && tq > 8) {
      for (let a = 0; a < M; a++) for (let b = a + 1; b < M; b++) {
        const k = a * M + b, o = distanciaCorrida(todos[a], L) > distanciaCorrida(todos[b], L) ? 1 : -1
        if (o !== ordem[k]) { ordem[k] = o; desde[k] = tq }
        if (tq - desde[k] >= 2 && firme[k] !== o) { if (firme[k] !== 0) med.ultrapassagens++; firme[k] = o }
      }
    }
    let d = w.proj.s - sJ; if (d < -L / 2) d += L; if (d > L / 2) d -= L; tot += d; sJ = w.proj.s
  }
  med.voltas = tot / L
  med.resgates = rs.reduce((a, r) => a + r.resgates, 0)
  med.muros = rs.reduce((a, r) => a + r.muros, 0)
  for (const x of corrida.infracoesDirecao ?? []) {
    if (x.motivo === "batida por trás") med.punidosPorTras++; else med.punidosFora++
    if (x.nome === EU) med.punidosJogador++
  }
  for (const r of rs) { med.empurroes += r.mente.empurroes; med.mergulhos += r.mente.mergulhos; med.apertos += r.mente.apertos; med.checagens += r.mente.checagens }
  return med
}

/** Soma as medidas de várias corridas. */
export function somar(ms: readonly Medida[]): Medida {
  const s = { ...ms[0] }
  for (const m of ms.slice(1)) for (const k of Object.keys(s) as (keyof Medida)[]) s[k] = k === "maiorJogador" ? Math.max(s[k], m[k]) : s[k] + m[k]
  return s
}

/** Uma linha da tabela: por volta (do jogador) e os totais. */
export function linha(nome: string, m: Medida): string {
  const v = m.voltas, f = (x: number) => (x / v).toFixed(2)
  return `${nome.padEnd(22)} voltas ${v.toFixed(0).padStart(3)} | toques/v riv ${f(m.toquesRivais)} jog ${f(m.toquesJogador)} | fortes ${m.fortes} batidas ${m.batidas} | ` +
    `ultrap/v ${f(m.ultrapassagens)} | fora por outro ${m.foraPorOutro} | resg ${m.resgates} muros ${m.muros} rodadas ${m.rodadas} | por trás jog ${m.porTrasJogador} maior jog ${m.maiorJogador.toFixed(1)} | empurra ${m.empurroes} mergulha ${m.mergulhos} espreme ${m.apertos} checa ${m.checagens} (toque nela ${m.naFreadaTeste}) | punidos trás ${m.punidosPorTras} fora ${m.punidosFora} (jog ${m.punidosJogador})`
}
