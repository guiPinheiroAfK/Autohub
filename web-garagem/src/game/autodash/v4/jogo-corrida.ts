// AutoDash V4 — a corrida do Jogo (saiu do jogo.ts, 22/12): os rivais e os bots da sala, a grade,
// a largada, as voltas, os destruídos, o fim e o pódio; e a aula da Escola.
import { type Carro, type Comando, HZ, litrosPara, velocidade } from "./carro"
import { novoControle } from "./controle"
import { novaLargada, passoLargada, presa } from "./largada"
import { MEDALHAS, ganhou } from "./medalhas"
import { type Nivel, fatorPara, temposDosRivais } from "./ritmo"
import { VISUAL_PADRAO, esteticaSorteada, formaDoCarro } from "./visual"
import { CONTATO, RIVAIS, VISUAIS_RIVAIS, casaDaGrade, casaDoJogador, colisoes, naGrade, novosRivais, passoRivais } from "./rivais"
import { lerJeitoDosRivais } from "./opcoes"
import { BOX_RIVAL, naJanela, paradaFinal, passoDoBox } from "./boxRival"
import { comandar } from "./piloto"
import { PIT, entre, equipeVisivel, faixaTrabalho, foraDoAsfalto } from "./pit"
import { type Corredor, hashSemente, distanciaCorrida, freandoDeTeste, irritou, tocou } from "./disputa"
import { aoLongo } from "./mundo"
import { PASSO, pontoLateral, projetar } from "./pista"
import { CARROS } from "./carros"
import { cruzarLinha, zerarVolta } from "./setores"
import { descartarVolta, fecharVolta } from "./telemetria"
import { JEITO_TREINO, aulaAtual, segurarTreino, posicionarAula } from "./escola"
import { ARRANCADA } from "./arrancada"
import { fecharVoltaDrift, quebrarDrift } from "./drift"
import { temposDaEtapa } from "./campeonato"
import { gradeSemClassificacao, CORRIDA, type Resultado, gradeMarcada, EU, EVENTO, abandonar, abrirClassificacao, casaNaGrade, tempoCorrida, fecharVoltaClass, largar, montarGrade, novaCorrida, resultado, type InfracaoDirecao, type NoContato, julgarContato, vigiarDirecao } from "./corrida"
import { naPistaSC, novoSafetyCar } from "./safetycar"
import { novasBandeiras } from "./bandeiras"
import { bater } from "./trafego"
import { lerPiloto } from "./traje"
import type { NoPodio } from "./podio"
import { defDoJogador } from "./online/sala"
import { molhado, novoTempo } from "./clima"
import { novoPneu, pneuGasto } from "./pneus"
import { DANO, bater as amassar, destruido, novoDano, zonaDa } from "./dano"
import { CHAVE_HISTORICO, CHAVE_VOLTAS, MAX_HISTORICO, MAX_VOLTAS, gravar as salvar, lerComClassificacao, lerPosicaoLargada, lerQuantosRivais, lerSafetyCar } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"
import { FIM_DE_PROVA, GUINCHO, JOGO_PODIO, arredondar } from "./jogo"
import { ROTEIRO } from "./guincho3d"
import { contarVolta } from "./fantasma-alvo"
import { cerimoniaAtiva } from "./fim-de-corrida"
import { tocarDoFim } from "./som-champanhe"
import { rivaisDaAula } from "./jogo-aula"

/**
 * Rivais do zero (O troca o nível; recomeçar também os põe de volta no lugar). Cada um é
 * pedido em tempo de volta contra o recorde do jogador neste carro e pista, ou o ouro se
 * ainda não houver recorde (ritmo.ts). Cada rival corre com um carro da classe do jogador
 * (o seguinte na lista, depois o outro...), na asa de fábrica e pedido na tabela do carro
 * dele: a classe é empatada (balanco.test), então o mesmo tempo vale para todos.
 */
export function criarRivais(jg: Jogo, daGrade = false) {
  // a aula da abertura (jogo-aula.ts) tem a corrida dela: os três do filme, já na penúltima volta
  if (jg.aulaJogo) { rivaisDaAula(jg, daGrade); return }
  const nivel = jg.online || jg.temTransito || jg.temDrift || jg.arrancada ? null : jg.nivelRivais, pista = jg.pista.def.id, carro = jg.carro.id
  // corrida (corrida.ts): primeiro a classificação, sozinho e sem semáforo; a grade vem depois
  if (!daGrade) jg.irParaGradeEm = null
  jg.ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
  jg.bandeirasCorrida = novasBandeiras(); jg.bandeiraT = 0; jg.pretaBrancaAte = -Infinity
  if (!daGrade) jg.corrida = nivel && (jg.voltasCorrida || jg.opcoes.evento) && !jg.desafio ? novaCorrida(jg.opcoes.evento ? EVENTO.voltas : jg.voltasCorrida) : null
  // o evento (EVENTO): sem classificação, direto para a grade, como se fosse a 4ª volta
  // a prova marcada com a grade pronta também vai direto (prova.ts)
  const prova = jg.opcoes.prova
  if (!daGrade && prova?.grade && jg.corrida) { jg.corrida.fase = "grade"; jg.irParaGradeEm = jg.mundo.t }
  if (!daGrade && jg.opcoes.evento && jg.corrida) { jg.corrida.base = EVENTO.base; jg.corrida.fase = "grade"; jg.irParaGradeEm = jg.mundo.t }
  // sem classificação (lobby; dono, 24/12): direto no grid, na casa de Largada. A carreira, o
  // campeonato e o desafio seguem com classificação
  if (!daGrade && jg.corrida && !prova && !jg.opcoes.evento && !lerComClassificacao()) { jg.corrida.semClass = true; jg.corrida.fase = "grade"; jg.irParaGradeEm = jg.mundo.t }
  jg.calcarPneus()
  if (jg.corrida?.fase === "classificacao") {
    jg.rivais = []; jg.longe = []; jg.toqueCarro = null; jg.largada = null
    jg.cena.montarRivais([])
    return
  }
  const ref0 = jg.mundo.melhor ?? MEDALHAS[pista]?.[carro]?.ouro ?? null
  const ref = ref0 !== null ? ref0 * (1 + (jg.opcoes.prova?.folgaRivais ?? 0)) : null
  const naTabela = ref !== null
  // rivais nomeados (a carreira: o duelo, a aposta): só eles, cada um no carro dele se for da classe
  const lista = prova?.quem ? RIVAIS.filter((r) => prova.quem!.includes(r.nome)) : RIVAIS
  const n = prova?.quem ? lista.length : prova?.quantos ?? lerQuantosRivais()
  const daClasse = CARROS.filter((c) => c.classe === jg.carro.classe), eu = daClasse.indexOf(jg.carro)
  const doRival = (k: number) => daClasse.find((c) => c.id === prova?.carrosRivais?.[lista[k]?.nome])
  const carroDo = (k: number) => doRival(k) ?? daClasse[(eu + 1 + k) % daClasse.length]
  // no campeonato a ordem dos rivais muda de etapa para etapa (campeonato.ts)
  const tempos = (nv: Nivel, r: number, q: number) => { const t = temposDosRivais(nv, r, q); return prova?.campeonato ? temposDaEtapa(t, prova.semente ?? 0) : t }
  const quais = nivel && naTabela
    ? tempos(nivel, ref, n).map((T, k) => {
      const c = carroDo(k)
      return { ...lista[k], idCarro: c.id, def: c.def, fator: fatorPara(pista, c.id, T) ?? lista[k].fator }
    })
    : lista.slice(0, n)
  const semente = prova?.semente ?? jg.semente ?? hashSemente(pista, carro, ++jg.corridas)
  // o safety car: na corrida solo com voltas e rivais, e na sala de corrida com voltas (o mesmo
  // carro, branco com a barra de luzes; na sala só o dono decide)
  jg.sc = (jg.corrida && nivel && lerSafetyCar()) || jg.scNaSala ? novoSafetyCar(CARROS.find((q) => q.id === "carcara")?.def ?? jg.def) : null
  jg.paradoDesde.clear(); jg.longeSC = []; jg.vigiaSalaT = -Infinity; jg.scRecebido = null; jg.filaNaSala = false
  jg.cena.safetyCar(null)
  // "Vai chover": cada corrida sorteia a sua chuva, e a pista volta seca para a largada
  if (jg.clima.muda) { jg.pista.tempo = novoTempo(jg.pista, jg.clima.tempo, true, semente); jg.radioChuva = { veio: false, molhou: false, secou: false }; jg.choveu = false }
  // grade parada (estudo 12): o jogador numa casa, os rivais nas outras, o mais lento na frente;
  // na corrida, pela classificação (o mais rápido na pole)
  let casa = casaDoJogador(lerPosicaoLargada(), quais.length + 1, semente), naCasa = naGrade(quais, casa)
  if (jg.corrida && nivel) {
    const marcados = naTabela ? tempos(nivel, ref, quais.length) : quais.map((_, k) => (jg.corrida!.melhorClass ?? CORRIDA.semVolta) * (1 + CORRIDA.espalha * (k - quais.length / 2)))
    const pedidos = quais.map((q, k) => ({ nome: q.nome, tempo: marcados[k] }))
    const grade = prova?.grade ? gradeMarcada(jg.corrida, prova.grade) : jg.corrida.semClass ? gradeSemClassificacao(jg.corrida, pedidos, casa, semente) : montarGrade(jg.corrida, pedidos, semente)
    casa = casaNaGrade(jg.corrida)
    naCasa = quais.map((q) => { const g = casaDaGrade(grade.findIndex((x) => x.nome === q.nome)); return { ...q, adiante: g.s, lado: g.lado } })
  }
  // o estilo dos rivais (estudo 22): a prova marcada diz o dela; a corrida avulsa, o do lobby
  jg.rivais = nivel ? novosRivais(jg.pista, jg.carro.def, naCasa, semente, true, prova ? prova.rivais : lerJeitoDosRivais()) : []
  const regras = jg.regras()
  if (regras.pneus) for (const r of jg.rivais) r.carro.pneu = novoPneu(jg.pneuDoRival(r.nome), jg.pista.comprimento)
  // o evento: todo mundo larga com o pneu de quem já andou 3 voltas forte (cada rival um pouco diferente)
  if (jg.opcoes.evento && jg.corrida?.base) {
    const eu = jg.mundo.carro
    if (eu.pneu) eu.pneu = pneuGasto(eu.pneu.composto, EVENTO.desgaste, eu.pneu.volta)
    if (eu.combustivel !== undefined) eu.combustivel = litrosPara(jg.corrida.voltas - jg.corrida.base)
    jg.rivais.forEach((r, k) => { if (r.carro.pneu) r.carro.pneu = pneuGasto(r.carro.pneu.composto, EVENTO.desgaste + EVENTO.varia * Math.sin(k * 2.4), r.carro.pneu.volta) })
  }
  // os rivais também amassam (dono, 09/12: "já bateram na minha bunda e ignoraram")
  if (regras.dano) for (const r of jg.rivais) r.carro.dano = novoDano()
  if (jg.rivais.length) jg.porNaGrade(casa)
  jg.longe = []; jg.toqueCarro = null
  // cada rival com a física e a forma do seu carro
  const montados = jg.rivais.map((r) => {
    const c = CARROS.find((x) => x.id === r.idCarro) ?? jg.carro
    const k = RIVAIS.findIndex((q) => q.nome === r.nome), estilo = VISUAIS_RIVAIS[k] ?? {}
    // a estética de cada rival (rodas, kit, neon, fumaça: estudo 19) sai da semente dele, sempre a mesma;
    // o estilo fixo do rival (asa, adesivo, equipe) vem por cima
    // a dupla da mesma equipe do jogador pinta com a reserva (pit.ts equipeVisivel), como a garagem dela
    const equipe = equipeVisivel(estilo.equipe ?? -1, jg.visual.equipe)
    return { nome: r.nome, pintura: r.pintura, def: c.def, visual: { ...VISUAL_PADRAO, ...esteticaSorteada(k + 2), ...estilo, equipe, forma: formaDoCarro(c.id), pintura: r.pintura, numero: r.numero } }
  })
  jg.carrosDosRivais = new Map(montados.map((m) => [m.nome, m]))
  jg.cena.montarRivais(montados)
}

/**
 * Os bots da sala (dono, 08/12: "podendo colocar mais bots"): rivais do computador no carro
 * da sala, cada um na casa dele da grade, pedidos no nível da sala contra o ouro do carro
 * na pista. Só o dono os simula; a sala os repassa como jogadores.
 */
export function criarBotsOnline(jg: Jogo) {
  const on = jg.online
  jg.botsOnline.clear(); on?.bots.clear()
  if (!on || !on.sessao.host || jg.arrancada) { if (on) jg.rivais = []; return }
  const s = on.sessao, bots = s.jogadores.filter((j) => j.bot)
  if (!bots.length) { jg.rivais = []; return }
  const pista = jg.pista.def.id, carro = s.cfg.carro
  const ref = MEDALHAS[pista]?.[carro]?.ouro ?? null
  const tempos = ref !== null ? temposDosRivais(s.cfg.nivel, ref, bots.length) : null
  const quais = bots.map((j, k) => {
    const base = RIVAIS.find((q) => q.nome === j.nome) ?? RIVAIS[k % RIVAIS.length], g = casaDaGrade(s.casa(j.id))
    const def = defDoJogador(j.idFisica) ?? jg.def
    // no sorteio cada bot tem o carro dele (estudo 22); na sala comum é o mesmo da sala
    const dele = j.carro || carro
    return { ...base, def, idCarro: dele, adiante: g.s, lado: g.lado, fator: (tempos && fatorPara(pista, dele, tempos[k])) ?? base.fator }
  })
  jg.rivais = novosRivais(jg.pista, jg.def, quais, hashSemente(pista, carro, s.largada?.sorte ?? 0), true, s.cfg.rivais)
  // as regras da sala valem para os bots também (eram só dos jogadores): o pneu gasta (e o
  // "Vai chover" os manda ao box buscar o de chuva) e as batidas amassam
  const regras = jg.regras()
  for (const r of jg.rivais) {
    if (regras.pneus) r.carro.pneu = novoPneu(jg.pneuDoRival(r.nome), jg.pista.comprimento)
    if (regras.dano) r.carro.dano = novoDano()
  }
  jg.rivais.forEach((r, k) => {
    const id = bots[k].id
    jg.botsOnline.set(id, r)
    on.bots.set(id, { carro: r.carro, proj: r.proj, gas: 0, linhas: 0, sAnt: r.proj.s, chegou: false })
  })
}

/**
 * A escola: o carro no começo da lição e, na lição do vácuo, o rival de treino `adiante` m à
 * frente na linha de corrida, no mesmo embalo, num ritmo mais calmo que o perfil (escola.ts).
 */
export function porNaAula(jg: Jogo) {
  const e = jg.escola!, w = jg.mundo
  posicionarAula(w, e)
  const a = aulaAtual(e), tr = a.treino
  if (!tr) { if (jg.rivais.length) { jg.rivais = []; jg.longe = []; jg.cena.montarRivais([]) } return }
  const base = RIVAIS[1]
  jg.rivais = novosRivais(jg.pista, jg.defOriginal, [{ ...base, def: jg.defOriginal, idCarro: jg.carro.id, adiante: w.proj.s + tr.adiante, fator: tr.fator, jeito: JEITO_TREINO }], 1)
  const r = jg.rivais[0]
  segurarTreino(r, a)
  r.carro.vx = velocidade(w.carro); r.carro.cambio.marcha = w.carro.cambio.marcha
  jg.longe = []; jg.toqueCarro = null
  const estilo = VISUAIS_RIVAIS[1] ?? {}
  jg.cena.montarRivais([{ nome: r.nome, pintura: r.pintura, def: jg.def, visual: { ...VISUAL_PADRAO, ...estilo, forma: formaDoCarro(jg.carro.id), pintura: r.pintura, numero: r.numero } }])
}

/** Põe o jogador parado na casa k da grade dos rivais (rivais.ts casaDaGrade). */
export function porNaGrade(jg: Jogo, k: number) {
  const p = jg.pista, w = jg.mundo, c = w.carro, g = casaDaGrade(k)
  const i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i]
  c.x = p.x[i] - Math.sin(h) * g.lado; c.y = p.y[i] + Math.cos(h) * g.lado; c.psi = h
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
  w.proj = projetar(p, c.x, c.y, i)
}

/**
 * A classificação acabou: mundo novo na grade (a ordem pela melhor volta), rivais nas casas
 * deles e o semáforo. O fantasma e os recordes ficam.
 */
export function irParaGrade(jg: Jogo) {
  descartarVolta(jg.telemetria)
  zerarVolta(jg.setores)
  jg.fimVolta = null; jg.dicaEng = null
  jg.mundo = jg.novo(jg.mundo.fantasma)
  jg.criarRivais(true)
  jg.ct = novoControle()
  jg.largada = novaLargada()
  jg.cena.limparMarcas()
  const c = jg.corrida!, casa = casaNaGrade(c)
  if (c.aula) jg.aviso = { titulo: `Corrida: ${c.base + 1}ª volta de ${c.voltas + c.base}`, linha: `Faltam duas voltas · larga em P${casa + 1}, colado no KITSUNE e no RAIJIN · espere o verde`, t: performance.now(), dura: 5000 }
  else if (c.base) jg.aviso = { titulo: `Evento: ${c.base + 1}ª volta de ${c.voltas + c.base}`, linha: `Pneus gastos para todos · larga em P${casa + 1} · o box está aberto`, t: performance.now() }
  else if (jg.opcoes.prova?.grade) jg.aviso = { titulo: `${jg.opcoes.prova.titulo} · larga em P${casa + 1} de ${c.grade.length}`, linha: jg.opcoes.prova.linha, t: performance.now() }
  else if (c.semClass) jg.aviso = { titulo: `Largada: P${casa + 1} de ${c.grade.length}`, linha: `Sem classificação · ${c.voltas} voltas, valendo`, t: performance.now() }
  else jg.aviso = { titulo: `Classificação: P${casa + 1} de ${c.grade.length}`, linha: c.melhorClass === null ? "Sem volta válida: larga em último" : `Sua melhor: ${tempoCorrida(c.melhorClass)} · ${c.voltas} voltas, valendo`, t: performance.now() }
}

/** As corridas cuja cerimônia já passou na tela (voltar de assistir os outros vai direto ao pódio). */
const CERIMONIAS_VISTAS = new WeakSet<object>()

/**
 * Pódio (lote 4): 3 s depois da bandeirada do jogador, os três primeiros (pelo resultado de
 * agora; quem não chegou entra pelo tempo estimado) sobem no pódio com os seus carros. Desde o
 * estudo 22 (frente 7) é a cerimônia inteira (fim-de-corrida.ts): a volta de desaceleração na TV,
 * a entrada no parque fechado, a festa e o pódio com o champanhe; qualquer tecla ou toque pula.
 */
export function subirAoPodio(jg: Jogo) {
  if (!jg.corrida) return
  const r = jg.resultadoDaCorrida()
  const top = r.slice(0, 3).map((x): NoPodio | undefined => x.eu ? { nome: "VOCÊ", def: jg.def, visual: jg.visual, piloto: lerPiloto() } : jg.carrosDosRivais.get(x.nome))
  const visto = CERIMONIAS_VISTAS.has(jg.corrida)
  CERIMONIAS_VISTAS.add(jg.corrida)
  jg.cena.mostrarPodio(top.filter((x): x is NoPodio => !!x), { pulavel: true, desde: visto ? "podio" : "chegada" })
}

/** Os sons da cerimônia (a rolha, o jato, a torcida), ouvidos da câmera dela. */
function sonsDoFim(jg: Jogo) {
  const fim = cerimoniaAtiva(), som = jg.som
  if (!fim || !fim.nSons) return
  if (!som) { fim.nSons = 0; return }
  const cam = jg.cena.camera.position
  fim.tirarSons((s) => tocarDoFim(som, s, cam.x, cam.z))
}

export function resultadoDaCorrida(jg: Jogo): Resultado[] {
  return jg.resultadoFinal ?? resultado(jg.corrida!, jg.mundo.t, jg.pista.comprimento, jg.naCorrida(), jg.mundo.cortes)
}

/** A corrida acabou para o jogador (bandeirada ou guincho): conta o feito e, no campeonato, a etapa. */
export function fecharCorrida(jg: Jogo): Resultado[] {
  const c = jg.corrida!, r = jg.resultadoDaCorrida(), eu = r.find((x) => x.eu)!, pos = r.indexOf(eu) + 1
  if (jg.opcoes.prova?.campeonato) {
    jg.resultadoFinal = r
    jg.opcoes.aoEtapa?.(r.map((x) => ({ nome: x.nome, fora: x.abandonou })))
  }
  jg.fez({ tipo: "corrida", pista: jg.pista.def.id, pos, de: r.length, largou: casaNaGrade(c) + 1, voltas: c.voltas, penal: eu.penal, molhado: molhado(jg.clima.tempo) || jg.choveu, abandonou: eu.abandonou })
  return r
}

/** O jogador recebeu a bandeirada: o som da melhor volta se ganhou, e a linha do registro. */
export function bandeirada(jg: Jogo) {
  // a cerimônia (fim-de-corrida.ts) mostra a volta de desaceleração e a entrada na pit lane na TV;
  // o carro de verdade segue sozinho para a garagem por trás (dono, 08/12: a saída da pista ao
  // acabar a partida). Antes, com pit lane e pneus, o pódio esperava ele chegar ao box (até 45 s)
  if (jg.rivais.length && !jg.online) jg.podioEm = jg.mundo.t + JOGO_PODIO.espera
  const c = jg.corrida!, r = jg.fecharCorrida()
  const pos = r.findIndex((x) => x.eu) + 1, eu = r[pos - 1]
  jg.som?.evento("chegada"); jg.legenda("chegada")
  if (pos === 1) jg.som?.evento("vitoria")
  console.info(`[V4] corrida ${jg.pista.def.id} ${c.voltas} voltas: P${pos} de ${r.length} · ${tempoCorrida(eu.tempo)}${eu.penal ? ` (+${eu.penal} s de corte)` : ""} · largou em P${casaNaGrade(c) + 1}`)
}

/**
 * Volta de desaceleração: o carro anda sozinho, devagar e no seu lado da pista, enquanto alguém
 * ainda corre (rivais na corrida, a sala ao vivo); sem ninguém, freia até parar. O painel do
 * resultado fica na tela (Enter corre de novo).
 */
export function desacelerar(jg: Jogo): Comando {
  sonsDoFim(jg)
  const w = jg.mundo, c = w.carro, p = jg.pista, i = w.proj.i, v = velocidade(c)
  c.cambio.manual = false; c.cambio.re = false // o automático cuida das marchas (o recomeçar devolve o câmbio do jogador)
  // corrida com pit lane: a volta de desaceleração acaba na garagem, como a dos rivais (dono,
  // 09/12: "ninguém vai pro pit no final"). Até longe da entrada (que fica logo depois da
  // chegada), segue a linha no ritmo calmo; dali, o piloto do box leva até a vaga e para.
  const pit = p.pit
  if (pit && (jg.corrida || jg.online) && !jg.arrancada) {
    const vaga = jg.online ? jg.vagaNaSala(pit, jg.online.sessao.eu) : pit.box - PIT.vaga
    if (!jg.boxFinal && !naJanela(p, pit, w.proj.s) && !entre(w.proj.s, pit.entra, pit.sai)) jg.boxFinal = paradaFinal(p, pit, jg.linhaDoFim(), vaga)
    if (jg.boxFinal) return passoDoBox(jg.boxFinal, w, p, pit, 1 / HZ).cmd ?? comandar(w, jg.boxFinal.piloto)
    return comandar(w, jg.linhaDoFim(BOX_RIVAL.calma))
  }
  const corre = jg.corrida ? jg.corrida.chegada.size <= jg.rivais.length : jg.online ? !jg.online.sessao.resultado?.final : false
  // fora da linha de corrida: na faixa da arrancada, ou encostado à direita, longe da borda
  const lado = jg.arrancada ? jg.ladoArrancada * ARRANCADA.faixa : Math.max(-p.meia + 2.5, Math.min(p.meia - 2.5, -p.meia * 0.6))
  const erroRumo = Math.atan2(Math.sin(c.psi - p.rumo[i]), Math.cos(c.psi - p.rumo[i]))
  const volante = Math.max(-1, Math.min(1, -0.08 * (w.proj.lado - lado) - 2.5 * erroRumo + p.k[i] * (c.def.a + c.def.b) / c.def.esterco))
  const alvo = corre ? FIM_DE_PROVA.ritmo : 0
  const gas = v < alvo - 1 ? 0.35 : 0, freio = v > alvo + 1 ? FIM_DE_PROVA.freio : alvo === 0 ? 1 : 0
  return { volante, gas, freio, mao: false }
}

/**
 * Sala com reviver (dono, 10/12: "se o carro ficar todo destruído, guindaste pegar a gente, é só
 * a gente voltar na pit lane com dano zero e pneus novos"): o guincho levou e o carro aparece
 * parado na vaga da garagem (sem pit lane, na beira da pista onde quebrou). A volta aberta não
 * conta (a próxima abre na linha), e ninguém ganha metros: o box fica logo depois da chegada.
 */
export function reviver(jg: Jogo) {
  const w = jg.mundo, c = w.carro, p = jg.pista, pit = p.pit
  const s = pit ? pit.box - PIT.vaga : w.proj.s
  const i = ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n
  const q = pontoLateral(p, i, pit ? faixaTrabalho(p, pit) : Math.sign(w.proj.lado || 1) * (p.meia - 2))
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
  c.dano = novoDano(); c.capota = null
  if (c.pneu) c.pneu = novoPneu(c.pneu.composto, c.pneu.volta)
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = null; w.invalida = false
  w.box.trocou = true // já sai consertado: a equipe não segura o carro de novo
  jg.destruidoEm = null
  jg.aviso = { titulo: "De volta", linha: "Carro consertado e pneu novo na garagem", t: performance.now() }
}

/**
 * Carro destruído (dono, 09/12): o motor morre e ele espera o guincho, que chega em ~15 s
 * (GUINCHO). Na corrida o jogador abandona aí (o resultado mostra ABANDONOU); no trânsito a prova
 * acaba quando quebra. O resto segue o caminhão de verdade (dono, 24/12; guincho3d.ts ROTEIRO): o
 * rival sai da pista quando o carro dele está preso na plataforma (`levou`), e na classificação e
 * no treino o carro volta consertado quando o caminhão o deixa no posto (`noPosto`). Na sala com
 * reviver, como antes (GUINCHO). Sem combustível, igual.
 */
export function passoDestruidos(jg: Jogo) {
  const w = jg.mundo, c = w.carro, t = w.t
  // sem combustível e parado fora da pit lane, é como quebrado: o guincho tira da prova (carro.ts COMBUSTIVEL)
  const secou = c.combustivel !== undefined && c.combustivel <= 0 && !w.box.naPit && (jg.destruidoEm !== null || velocidade(c) < 1)
  if ((c.dano && destruido(c.dano)) || secou) {
    if (jg.destruidoEm === null) {
      jg.destruidoEm = t; jg.ofertaBox = null; jg.boxChamado = false
      jg.som?.evento("perdeu")
      if (jg.placar && !jg.placar.fim) { bater(jg.placar); jg.fimDoTransito() }
      if (jg.drift && !jg.drift.fim) { quebrarDrift(jg.drift, t); jg.fimDoDrift() }
    } else if (t - jg.destruidoEm >= GUINCHO && jg.online && !jg.arrancada && jg.online.sessao.cfg.reviver) {
      jg.reviver()
    } else if (jg.corrida?.fase === "classificacao") {
      // na classificação o guincho leva o carro para o posto e de lá para os boxes: larga com o
      // tempo que fez (ou em último)
      if (t - jg.destruidoEm >= ROTEIRO.noPosto) { jg.corrida.fase = "grade"; jg.irParaGradeEm = t }
    } else if (t - jg.destruidoEm >= ROTEIRO.noPosto && !jg.corrida && !jg.online && !jg.placar && !jg.drift && !jg.arrancada && !jg.escola && !jg.tutorial) {
      // treino (pista livre com dano): o caminhão deixou o carro no posto; ele volta consertado no box
      jg.reviver()
    } else if (t - jg.destruidoEm >= GUINCHO && jg.corrida && !jg.corrida.abandono.has(EU)) {
      const fase = jg.corrida.fase
      abandonar(jg.corrida, EU)
      if (fase !== "fim") { jg.fecharCorrida(); jg.fez({ tipo: "guincho" }) }
      if (fase !== "fim" && jg.corrida.fase === "fim" && jg.rivais.length && !jg.online) jg.podioEm = t + JOGO_PODIO.espera
    }
  }
  for (const r of jg.rivais) {
    if (r.guinchado || !r.carro.dano || !destruido(r.carro.dano)) continue
    const em = jg.guinchoEm.get(r.nome)
    if (em === undefined) { jg.guinchoEm.set(r.nome, t); continue }
    // na corrida ele abandona quando o guincho chega, como o jogador (a classificação não muda)
    if (t - em >= GUINCHO && jg.corrida && !jg.corrida.abandono.has(r.nome)) abandonar(jg.corrida, r.nome)
    if (t - em < ROTEIRO.levou) continue
    // o carro está preso na plataforma: longe da pista (na física) e parado
    r.guinchado = true
    r.carro.x += 1e5; r.carro.vx = 0; r.carro.vy = 0; r.carro.r = 0
    if (jg.corrida && !jg.corrida.abandono.has(r.nome)) abandonar(jg.corrida, r.nome)
  }
}

/** Rivais andam e batem: entre eles e com o jogador (a batida não invalida a volta). */
const OUTROS: Corredor[] = []
const CARROS_DO_PASSO: Carro[] = []

/** Os dois lados do contato para a direção de prova (rascunho: julgarContato só guarda os nomes). */
const NO_A = {} as NoContato, NO_B = {} as NoContato

function noContato(jg: Jogo, no: NoContato, k: number) {
  const r = k === 0 ? null : jg.rivais[k - 1]
  no.nome = r ? r.nome : EU; no.c = r ?? jg.mundo; no.testando = r ? freandoDeTeste(r.mente) : false
  return no
}

/** O carro inteiro de `nome` está fora do asfalto? (vigiarDirecao, via jg.foraDaPista) */
export function foraDaPista(jg: Jogo, nome: string): boolean {
  let o: Corredor = jg.mundo
  if (nome !== EU) for (const r of jg.rivais) if (r.nome === nome) { o = r; break }
  return foraDoAsfalto(jg.pista, o.proj.s, o.proj.lado, o.carro.def.largura / 2)
}

/** O aviso da punição: a do jogador, e a de um rival por algo contra ele (entre rivais, nada). */
function avisarPunicao(jg: Jogo, x: InfracaoDirecao) {
  const pena = `+${CORRIDA.penalidade} s`
  if (x.nome === EU) jg.radio(`${pena} · ${x.motivo}`, `Direção de prova: contra ${x.vitima}`)
  else if (x.vitima === EU) jg.radio(`${x.nome} ${pena}`, `Direção de prova: ${x.motivo}`)
}

export function passoRivaisDoJogo(jg: Jogo, dt: number) {
  const w = jg.mundo, rs = jg.rivais
  // sala ao vivo: os bots enxergam todo mundo, mas sem batida com a gente (como entre jogadores)
  if (jg.online) {
    if (jg.corredoresSala?.[0] !== w) jg.corredoresSala = [w, ...jg.online.remotosComoCorredores()]
    const sc = jg.sc && naPistaSC(jg.sc) && !jg.sc.naPit ? jg.sc : null
    passoRivais(rs, jg.pista, w.vento ? w.ar : null, dt, sc ? [...jg.corredoresSala, sc] : jg.corredoresSala)
    jg.botsDaSalaAoBox(dt)
    return
  }
  jg.passoDoSafetyCar(dt)
  const sc = jg.sc && naPistaSC(jg.sc) && !jg.sc.naPit ? jg.sc : null
  // listas de rascunho (240 Hz): passoRivais e colisoes só as leem
  const outros = OUTROS
  outros.length = 0; outros.push(w); if (sc) outros.push(sc)
  passoRivais(rs, jg.pista, w.vento ? w.ar : null, dt, outros)
  outros.length = 0
  jg.rivaisAoBox(dt)
  if (sc) jg.baterNoSC(sc, dt)
  jg.toqueCarro = null
  if (!rs.length) return
  // a direção de prova (corrida.ts, estudo 22) só na corrida solo: na sala ninguém julga (lá não há
  // batida entre jogadores, e a penalidade do host não viaja no protocolo)
  const corrida = jg.corrida, jaPunidos = corrida?.infracoesDirecao?.length ?? 0
  // um evento por contato (ou um toque forte no meio dele), como no muro; o rival tocado
  // fica cauteloso um instante (disputa.ts)
  const carros = CARROS_DO_PASSO
  carros.length = 0; carros.push(w.carro); for (const r of rs) carros.push(r.carro)
  const toques = colisoes(carros, jg.longe, dt)
  carros.length = 0
  for (const t of toques) {
    const forte = t.novo || t.vn > CONTATO.raspao
    if (corrida && t.novo) julgarContato(corrida, jg.mundo.t, jg.pista.comprimento, noContato(jg, NO_A, t.a), noContato(jg, NO_B, t.b), t.vn)
    for (const k of [t.a, t.b]) {
      if (k === 0) {
        if (forte) w.impacto = Math.max(w.impacto, t.vn)
        // amassa o jogador (a normal aponta do outro carro, b, para ele, a = 0)
        if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
        if (!jg.toqueCarro || t.raspa > jg.toqueCarro.raspa) jg.toqueCarro = t
      } else {
        const r = rs[k - 1]
        if (forte) r.impacto = Math.max(r.impacto, t.vn)
        // amassa o rival (a normal aponta de b para a: para ele, do jeito que ele está no par)
        if (r.carro.dano && t.vn > DANO.minimo) { const s = k === t.a ? 1 : -1; amassar(r.carro.dano, zonaDa(s * t.nx, s * t.ny, r.carro.psi), t.vn, aoLongo(r.carro, t.x, t.y)) }
        if (t.novo && t.tipo !== "raspao") {
          tocou(r.mente)
          // tocado pelo jogador: buzina, pisca o alerta e fica bravo por uns segundos
          if (t.a === 0 || t.b === 0) { irritou(r.mente); jg.buzinar(r.carro) }
        }
      }
    }
  }
  if (!corrida) return
  vigiarDirecao(corrida, jg.mundo.t, jg.foraDaPista)
  const punidos = corrida.infracoesDirecao
  if (punidos) for (let k = jaPunidos; k < punidos.length; k++) avisarPunicao(jg, punidos[k])
}

/** Semáforo: avança, toca os sons e diz se o carro ainda fica preso. */
export function passoLargadaDoJogo(jg: Jogo, dt: number, gas: number): boolean {
  const l = jg.largada
  if (!l) return false
  for (const e of passoLargada(l, dt, gas)) {
    if (e.tipo === "luz") jg.som?.semaforo("luz")
    else if (e.tipo === "apagou") {
      jg.som?.semaforo("vai")
      if (jg.corrida?.fase === "grade") largar(jg.corrida, jg.mundo.t, jg.mundo.cortes)
    }
    else {
      if (e.perfeita) jg.som?.semaforo("perfeita")
      console.info(`[V4] largada: reação ${e.reacao.toFixed(3)} s${e.perfeita ? " (perfeita)" : ""}`)
    }
  }
  // o letreiro some 2,5 s depois da reação (ou 8 s depois de apagar, se ninguém acelerou)
  const desde = l.apagouEm === null ? 0 : l.t - l.apagouEm
  if ((l.reacao !== null && desde - l.reacao > 2.5) || desde > 8) jg.largada = null
  return presa(l)
}

/**
 * A ordem da corrida (estudo 12): pelos metros percorridos desde a largada, com a distância
 * de cada um para o jogador (> 0 à frente).
 */
export function posicoes(jg: Jogo) {
  const L = jg.pista.comprimento, eu = distanciaCorrida(jg.mundo, L)
  const l = [{ texto: "VOCÊ", m: 0, eu: true }, ...jg.rivais.map((r) => ({ texto: r.numero ? `${r.numero} ${r.nome}` : r.nome, m: distanciaCorrida(r, L) - eu, eu: false }))]
  return l.sort((a, b) => b.m - a.m)
}

/** O nome em cima de cada carro: número e nome dos rivais, o nome de cada amigo na sala ao vivo. */
export function etiquetas(jg: Jogo) {
  if (jg.arrancada && !jg.online) return []
  const nomes = jg.online ? jg.online.outros().map((j) => j.nome) : jg.rivais.map((r) => (r.numero ? `${r.numero} ${r.nome}` : r.nome))
  return jg.cena.etiquetasRivais().flatMap((p, k) => (p && nomes[k] ? [{ ...p, texto: nomes[k] }] : []))
}

/**
 * Passou pela linha: fecha a volta da telemetria (a primeira, saindo do grid, só
 * começa a gravar) e deixa uma linha no console, o registro da sessão.
 */
export function cruzouLinha(jg: Jogo, fechou: boolean, melhorAntes: number | null) {
  const w = jg.mundo
  if (jg.tutorial || jg.arrancada || jg.transito) return // no Pátio, na reta de arrancada e na rodovia as voltas não contam (nem histórico, nem telemetria)
  const sv = cruzarLinha(jg.setores, w.voltaIni!, fechou ? w.ultima : null, w.ultimaValida)
  if (jg.corrida) abrirClassificacao(jg.corrida, w.t)
  if (!fechou || w.ultima === null) { descartarVolta(jg.telemetria); return }
  jg.desafio?.fechouVolta(w)
  const daClass = jg.corrida?.fase === "classificacao" && fecharVoltaClass(jg.corrida, w.ultima, w.ultimaValida, w.t)
  if (jg.drift && !jg.drift.fim) {
    fecharVoltaDrift(jg.drift, w.ultima, w.t)
    if (jg.drift.fim) jg.fimDoDrift()
  }
  // as medalhas são do carro de fábrica: com a preparação da garagem (preparacao.ts) a volta não dá medalha
  const deFabrica = jg.def.id === jg.defOriginal.id
  const medalha = w.ultimaValida && !jg.transito && !jg.temDrift && deFabrica ? ganhou(jg.pista.def.id, jg.carro.id, melhorAntes, w.ultima) : null
  if (w.ultimaValida && !jg.temDrift) jg.fez({ tipo: "volta", pista: jg.pista.def.id, carro: jg.carro.id, tempo: w.ultima, medalha: deFabrica ? ganhou(jg.pista.def.id, jg.carro.id, null, w.ultima) : null, molhado: molhado(jg.clima.tempo) })
  jg.fimVolta = { tempo: w.ultima, valida: w.ultimaValida, melhor: sv.melhor, medalha, t: w.t }
  jg.som?.aviso(medalha || sv.melhor ? "melhor" : sv.setor?.cor === "roxo" ? "roxo" : "volta")
  if (medalha || sv.melhor) jg.legenda("melhor")
  const refEng = jg.telemetria.melhor // a melhor antes desta volta: a régua do engenheiro
  const recorde = fecharVolta(jg.telemetria, w.ultima, w.ultimaValida)
  jg.falarEngenheiro(refEng)
  if (recorde && !jg.temDrift) { salvar(jg.chaveTel, JSON.stringify(jg.telemetria.melhor)) }
  const desde = w.t - w.ultima
  const erros = w.eventos.filter((e) => e.t >= desde).map((e) => e.erro)
  jg.voltasSessao.push({
    pista: jg.pista.def.id, acerto: jg.idAcerto, quando: new Date().toISOString(), sequencial: jg.sequencial, ajudas: { ...jg.ajudas },
    erros: w.eventos.filter((e) => e.t >= desde).map((e) => ({ s: Math.round(e.s), erro: e.erro })), volta: jg.telemetria.ultima,
  })
  if (jg.voltasSessao.length > MAX_VOLTAS) jg.voltasSessao.splice(0, jg.voltasSessao.length - MAX_VOLTAS)
  salvar(CHAVE_VOLTAS, JSON.stringify(jg.voltasSessao, arredondar))
  const ult = jg.telemetria.ultima
  jg.historico.push({
    quando: new Date().toISOString(), sessao: jg.sessao, ordem: ++jg.ordem, pista: jg.pista.def.id, acerto: jg.idAcerto,
    tempo: Math.round(w.ultima * 1000) / 1000, valida: w.ultimaValida, grama: (ult?.chao ?? []).filter((x) => x >= 2).length * 5,
    avisos: erros.length, sequencial: jg.sequencial, camera: jg.cena.modoCamera,
  })
  if (jg.historico.length > MAX_HISTORICO) jg.historico.splice(0, jg.historico.length - MAX_HISTORICO)
  salvar(CHAVE_HISTORICO, JSON.stringify(jg.historico))
  console.info(`[V4] ${jg.pista.def.id} ${jg.idAcerto} volta ${w.ultima.toFixed(3)} s${w.ultimaValida ? "" : " (inválida)"}${recorde ? " · melhor" : ""}${erros.length ? ` · ${erros.join(", ")}` : ""}`)
  // a 2ª volta de classificação fechou: o tempo fica na tela um instante e o carro vai para a grade
  if (daClass) jg.irParaGradeEm = w.t + 2.5
  // o contra o relógio da carreira: a última volta pedida fecha a prova (estudo 20, frente B)
  if (jg.relogio && contarVolta(jg.relogio, w.ultima, w.ultimaValida)) jg.fimDoRelogio()
}
