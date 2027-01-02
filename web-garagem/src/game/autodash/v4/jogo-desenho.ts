// AutoDash V4 — o quadro do Jogo (saiu do jogo.ts, 22/12): desenhar a cena e o HUD, os sons dos
// rivais e da corrida e os sinais na tela.
import { temBurnout } from "./controle"
import { ALERTA, SEM_SINAIS, type Sinais, bitsDosSinais, pisca, sinaisDosBits } from "./sinais"
import { desenharSinais } from "./hud-sinais"
import { proximoBloqueio } from "./bloqueios"
import { proximoRadar } from "./policia"
import { type Carro, velocidade } from "./carro"
import { noCarro } from "./volante"
import { desenharHud } from "./hud"
import { PINTURAS } from "./modelo"
import { DE_FORA } from "./som-de-fora"
import { DISPUTA, spotter } from "./disputa"
import { RESGATE, poseDoFantasma, tempoDaVolta } from "./mundo"
import { type MotorV4 } from "./som"
import { CARROS } from "./carros"
import { desenharTransito } from "./hud-transito"
import { desenharDrift } from "./hud-drift"
import { desenharTutorial } from "./hud-tutorial"
import { desenharEscola } from "./hud-escola"
import { desenharAula } from "./hud-aula"
import { dicaAtual } from "./aula-abertura"
import { hudCompacto } from "./hud-zoom"
import { aparelhoDe, nomeDoComando } from "./jogo-aula"
import { desenharArrancada } from "./hud-arrancada"
import { CORRIDA, penalidade, infracoes, posicaoDoJogador, voltaAtual } from "./corrida"
import { desenharBandeira, desenharCorrida } from "./hud-corrida"
import { naPistaSC } from "./safetycar"
import { corDoTrecho } from "./bandeiras"
import { naContramao } from "./trafego"
import { desenharPneus } from "./hud-pneus"
import { desenharEstado } from "./hud-estado"
import { desenharBancada } from "./bancada"
import { desenharDemonstracao } from "./demonstracao"
import { desenharLegendas } from "./acessivel"
import { CHAVE_VIU_TECLAS, gravar as salvar } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"
import { GUINCHO, media } from "./jogo"
import { deltaPara, melhorDoRelogio } from "./fantasma-alvo"
import { descontarPago, desenharRelogio } from "./fantasma-alvo-hud"
import { metas } from "./medalhas"

/** A última linha do placar final dos modos que repetem: na carreira, Enter volta para ela. */
const rodapeDeNovo = (jg: Jogo, texto: string) => jg.rodape(jg.opcoes.prova?.daCarreira ? "Enter volta para a carreira" : texto)

/**
 * Na corrida, a cada 0,25 s: o som de ganhar ou perder posição (só se a nova durar esse
 * tempo, e no máximo um a cada 1,5 s: emparelhado, a ordem troca e destroca) e o sino ao
 * entrar na última volta.
 */
export function sonsDaCorrida(jg: Jogo, t: number) {
  const o = jg.ouvido, c = jg.corrida!
  if (t - o.t < 0.25) return
  o.t = t
  const todos = jg.naCorrida(), L = jg.pista.comprimento
  const pos = posicaoDoJogador(todos), volta = voltaAtual(c, todos[0].m, L)
  if (o.pos && pos !== o.pos && t - o.ultimoSom > 1.5 && c.inicio !== null && t - c.inicio > 3) { jg.som?.evento(pos < o.pos ? "ganhou" : "perdeu"); jg.legenda(pos < o.pos ? "ganhou" : "perdeu"); o.ultimoSom = t }
  if (o.volta && volta !== o.volta && volta === c.voltas && c.voltas > 1) { jg.som?.evento("ultima"); jg.legenda("ultima") }
  o.pos = pos; o.volta = volta
}

/** Os carros que o desenho mistura entre passos (os da sala têm a interpolação deles). */
export function carrosDesenhados(jg: Jogo): Carro[] {
  const l = jg.desenhaveis
  l.length = 0
  l.push(jg.mundo.carro)
  if (!jg.online) {
    if (jg.rivalArrancada) l.push(jg.rivalArrancada.carro)
    for (const r of jg.rivais) l.push(r.carro)
  }
  return l
}

/** O rival mais perto, à frente e atrás na pista (metros ao longo da volta). */
export function vizinhos(jg: Jogo) {
  const w = jg.mundo, L = jg.pista.comprimento
  let frente: { nome: string; m: number } | null = null, tras: { nome: string; m: number } | null = null
  for (const r of jg.rivais) {
    const ds = (r.proj.s - w.proj.s + L) % L
    if (ds < L / 2) { if (!frente || ds < frente.m) frente = { nome: r.nome, m: ds } }
    else if (!tras || L - ds < tras.m) tras = { nome: r.nome, m: L - ds }
  }
  return { frente, tras }
}

/** Os sinais do quadro: a seta que desliga sozinha, o som da buzina e do relé, e as luzes dos outros. */
export function quadroSinais(jg: Jogo, dt: number) {
  const s = jg.sinais, agora = performance.now() / 1000, aceso = pisca(agora)
  if (!jg.pausado) s.passo(jg.mundo.carro.delta, dt)
  jg.som?.buzinar(s.buzina)
  const piscando = s.alerta || s.seta !== 0
  if (piscando && aceso !== jg.releAceso) jg.som?.rele(aceso)
  jg.releAceso = piscando && aceso
  const c = jg.cena.sinais, on = jg.online
  c.jogador = s; c.aceso = aceso
  if (on) {
    on.sinais = bitsDosSinais(s)
    c.rivais = on.outros().map((j): Sinais => {
      const r = on.sessao.remotos.get(j.id), b = r?.ultimo?.sinais ?? 0
      if (!b) return SEM_SINAIS
      const dele = sinaisDosBits(b)
      if (dele.buzina && agora >= (jg.proxBuzina.get(j.id) ?? 0)) { jg.proxBuzina.set(j.id, agora + 0.34); jg.buzinar(r!.carro) }
      return dele
    })
  } else c.rivais = jg.rivais.map((r) => (r.mente.bravo > DISPUTA.bravo - 1.2 ? ALERTA : null)) // tocado pelo jogador: pisca o alerta
  jg.transito?.carros.forEach((k, n) => {
    if (!k.buzinou) return
    k.buzinou = false
    if (on?.sessao.host) on.buzinas.add(n)
    jg.buzinar(k.carro, k.tipo === "carro" ? 1 : 0.62)
  })
}

/**
 * Quem o motor do rival toca (só um, o AudioBus do motor antigo): o mais perto, com folga. No
 * pelotão de 11 (dono, 30/12: "senti o som bugando e travando") dois rivais de motores diferentes
 * à mesma distância trocavam de dono 6 vezes em menos de 1 s, e cada troca refaz o motor no
 * worklet (outro modelo físico, outro banco gravado). Agora o que está soando só perde a vez para
 * um bem mais perto (`troca` da distância) ou, depois de `segura` s, para qualquer um mais perto.
 */
export const OUVIR_RIVAL = { troca: 0.7, segura: 1.5 }

/** Fica com o atual? d2: distâncias ao quadrado; `desde`: há quantos s o atual soa. */
export function seguraORival(dAtual2: number, dNovo2: number, desde: number): boolean {
  if (dNovo2 >= dAtual2) return true
  return desde < OUVIR_RIVAL.segura && dNovo2 > dAtual2 * OUVIR_RIVAL.troca ** 2
}

export function somDoRival(jg: Jogo) {
  const c = jg.ouvidoCamera
  // quem pode soar: os rivais da pista, o rival da arrancada e os amigos da sala ao vivo (o
  // giro, a marcha e o pé deles vêm no pacote de estado)
  // acha o mais perto primeiro e só dele monta a fonte (sem uma lista de objetos por quadro)
  type Fonte = { carro: Carro; gas: number; rpm: number; marcha: number; trocando: boolean; cortou: boolean; motor?: MotorV4 }
  let melhor: Fonte | null = null, d2 = Infinity, atual: Fonte | null = null, dAtual2 = Infinity
  const ouvido = jg.rivalOuvido
  const ver = (k: Carro, fonte: () => Fonte) => {
    const d = (k.x - c.x) ** 2 + (k.y - c.y) ** 2
    if (k === ouvido) { atual = fonte(); dAtual2 = d }
    if (d < d2) { d2 = d; melhor = k === ouvido ? atual : fonte() }
  }
  const doCambio = (k: Carro, gas: number): Fonte => ({ carro: k, gas, rpm: k.cambio.rpm, marcha: k.cambio.marcha, trocando: k.cambio.trocando > 0, cortou: k.cambio.cortou })
  for (const r of jg.rivais) ver(r.carro, () => ({ ...doCambio(r.carro, r.gas ?? 1), motor: CARROS.find((x) => x.id === r.idCarro)?.motor ?? jg.carro.motor }))
  const ra = jg.rivalArrancada
  if (ra) ver(ra.carro, () => doCambio(ra.carro, ra.gas))
  if (jg.online) for (const j of jg.online.outros()) {
    const r = jg.online.sessao.remotos.get(j.id), p = r?.ultimo
    if (r && p) ver(r.carro, () => ({ carro: r.carro, gas: p.gas, rpm: p.rpm, marcha: Math.max(1, p.marcha), trocando: false, cortou: false }))
  }
  // o que já soa fica, com folga (OUVIR_RIVAL)
  const agora = performance.now() / 1000
  if (atual && melhor !== atual && seguraORival(dAtual2, d2, agora - jg.rivalOuvidoDesde)) { melhor = atual; d2 = dAtual2 }
  const escolhido = melhor as Fonte | null
  if (escolhido?.carro !== ouvido) { jg.rivalOuvido = escolhido?.carro ?? null; jg.rivalOuvidoDesde = agora }
  melhor = escolhido
  // de longe já se ouve chegando (antes calava a 120 m); distância, Doppler e lado são da câmera
  if (!melhor || d2 > DE_FORA.alcance ** 2) return null
  const e = jg.ouvidoCamera.de(melhor.carro)
  return { rpm: melhor.rpm, dist: e.dist, aproxima: e.aproxima, lado: e.lado, gas: melhor.gas, marcha: melhor.marcha, trocando: melhor.trocando, cortou: melhor.cortou, motor: melhor.motor ?? jg.carro.motor }
}

/**
 * O menor intervalo (ms) entre duas pinturas do HUD: até ~100 fps pinta todo quadro; a 120 fps um
 * sim, um não (60 por segundo) e a 144 fps 72 por segundo.
 */
export const HUD_MS = 9

export function desenharQuadro(jg: Jogo, dt: number): number {
  const t0 = performance.now()
  const w = jg.mundo, tv = tempoDaVolta(w)
  // no desafio, o fantasma na pista é o do amigo
  // no trânsito o fantasma não aparece: a prova é de pontos, não de volta
  // no contra o relógio da carreira, o do tempo-alvo (fantasma-alvo.ts) no lugar do seu recorde
  const alvo = jg.relogio?.fantasma ?? null
  const pose = !jg.fantasmaLigado || jg.transito || jg.temDrift || jg.relogio?.fim ? null : jg.desafio ? jg.desafio.pose(w) : alvo ? (tv !== null ? poseDoFantasma(alvo, tv) : null) : w.fantasma && tv !== null ? poseDoFantasma(w.fantasma, tv) : null
  jg.cena.luzesLargada(jg.largada && !jg.largada.apagou ? jg.largada.acesas : 0)
  const b = jg.bandeirasCorrida, L = jg.pista.comprimento
  jg.cena.paineisDeBandeira(jg.bandeirasValem && (b.amarelas.size || b.verdes.length) ? (s) => corDoTrecho(b, L, s) : () => null)
  const a = jg.arrancada, arvore = jg.estadoDaArvore()
  if (a && arvore) {
    const [esq, dir] = jg.porFaixa(a)
    jg.cena.arvoreArrancada(arvore)
    jg.cena.placarArrancada(0, esq.t402, esq.v402)
    jg.cena.placarArrancada(1, dir.t402, dir.v402)
  }
  const on = jg.online?.carros()
  if (on) jg.cena.desenharRivais(on.carros, dt, on.is)
  else if (jg.rivalArrancada) jg.cena.desenharRivais([jg.rivalArrancada.carro], dt, [jg.rivalArrancada.proj.i])
  else jg.cena.desenharRivais(jg.rivais.map((r) => r.carro), dt, jg.rivais.map((r) => r.proj.i))
  if (jg.sc) jg.cena.safetyCar(naPistaSC(jg.sc) ? jg.sc.carro : null, jg.sc.proj.i, jg.sc.fase === "pista")
  jg.cena.jogadorEmS = w.proj.s
  if (jg.transito) jg.cena.desenharTrafego(jg.transito.carros, dt, jg.transito.bloqueios, jg.policia)
  jg.cena.desenharBox(jg.carrosNoBox(), !!jg.corrida && jg.corrida.chegada.size > 0, dt)
  // a coluna de cronometragem (detalhes3d.ts): as posições, duas vezes por segundo
  if (t0 - jg.placarEm > 500) { jg.placarEm = t0; jg.cena.placar(!on && jg.rivais.length && !jg.arrancada ? jg.posicoes() : null) }
  // volante de verdade (volante.ts): o do carro gira o mesmo que o da mão
  const real = jg.pad?.real && !jg.demo && !jg.autopiloto ? jg.pad.real : null
  jg.cena.volanteNaMao = real ? noCarro(real.giro, real.graus, w.carro.def).volante : null
  if (jg.espectador) jg.passoEspectador(dt)
  if (jg.semDesenho) return performance.now() - t0 // o medidor de FPS (medidor-fps.ts): só o jogo
  jg.cena.desenhar(w.carro, jg.freando, pose, dt, w.proj.i)
  const hc = jg.hud.canvas
  if (jg.espectador) { jg.hudEspectador(hc); return performance.now() - t0 }
  if (jg.ajudaAuto && velocidade(w.carro) > 15) { jg.ajudaAuto = false; jg.mostrarAjuda = false }
  if (jg.teclasAuto && velocidade(w.carro) > 15) { jg.teclasAuto = false; jg.mostrarTeclas = false; salvar(CHAVE_VIU_TECLAS, "1") }
  // o HUD a no máximo ~110 pinturas por segundo (29/12): acima disso (monitor de 144 Hz) o número
  // da velocidade muda mais rápido do que se lê, e o canvas 2D repintado custava ~1 ms por quadro.
  // No quadro pulado o canvas fica com a pintura anterior.
  if (t0 - jg.hudEm < HUD_MS || jg.semHud) return performance.now() - t0
  jg.hudEm = t0
  // a posição e a volta da corrida: no HUD enxuto do toque elas vão para a faixa do alto (hud.ts)
  const compacto = hudCompacto(jg.toquePx)
  const placar = compacto && jg.corrida?.fase === "corrida" ? (() => {
    const c = jg.corrida!, todos = jg.naCorrida(), volta = voltaAtual(c, todos[0].m, jg.pista.comprimento)
    return { posicao: posicaoDoJogador(todos), total: todos.length, volta: `${volta + c.base}/${c.voltas + c.base}`, ultima: volta === c.voltas, penal: penalidade(c, w.cortes) }
  })() : null
  const aula = jg.aulaJogo?.aula
  // sugere o [R] quando o carro está parado fora do traçado
  desenharHud(jg.hud, hc.width, hc.height, w, {
    toque: jg.toquePx, zoom: jg.zoomHud, placar, cartaoNoMeio: (!!aula && aula.parte === "aula" && !!dicaAtual(aula)) || !!jg.escola || !!jg.tutorial || !!jg.drift,
    rebobinou: jg.voltaRebobinada !== null && jg.voltaRebobinada === w.voltaIni,
    semErro: jg.tutorial !== null,
    penalidade: w.soPenalidade ? CORRIDA.penalidade : null,
    advertencia: w.soPenalidade && !!jg.corrida && infracoes(jg.corrida, w.cortes) <= CORRIDA.advertencias,
    semVolta: jg.tutorial !== null || jg.arrancada !== null || jg.transito !== null || (!!jg.aulaJogo && !jg.corrida),
    ajudas: jg.ajudas, fantasmaLigado: jg.fantasmaLigado && !jg.desafio && !jg.transito && !jg.temDrift && !alvo, pausado: jg.pausado,
    ajuda: jg.mostrarAjuda || jg.paradoT > RESGATE.parado,
    fps: jg.mostrarFps || jg.opcoesAparelho.fps ? 1000 / media(jg.quadros) : null, msPorQuadro: media(jg.custo),
    desenho: jg.mostrarFps || jg.opcoesAparelho.fps ? { chamadas: jg.cena.renderer.info.render.calls, triangulos: jg.cena.renderer.info.render.triangles, buracos: jg.som?.buracos() ?? null } : undefined,
    rotulos: jg.rotulos,
    teclas: jg.mostrarTeclas ? {
      apertadas: jg.teclas, cmd: jg.cmd,
      acao: jg.acao && performance.now() - jg.acao.t < 800 ? jg.acao.nome : null,
    } : null,
    telemetria: jg.mostrarTelemetria ? jg.telemetria : null,
    setores: jg.setores,
    controle: jg.leitorPad.ativo && jg.pad !== null,
    rivais: jg.online
      ? jg.online.outros().flatMap((j) => { const c = jg.online!.bots.get(j.id)?.carro ?? jg.online!.sessao.remotos.get(j.id)?.carro; return c && !jg.online!.escondido(j.id) ? [{ x: c.x, y: c.y, cor: PINTURAS[j.visual.pintura % PINTURAS.length].corpo }] : [] })
      : jg.rivais.map((r) => ({ x: r.carro.x, y: r.carro.y, cor: PINTURAS[r.pintura].corpo })),
    vizinhos: jg.rivais.length ? jg.vizinhos() : null,
    spotter: jg.rivais.length ? spotter(w.carro, jg.rivais.map((r) => r.carro)) : null,
    drs: jg.placaDoDRS(), nitroPedido: jg.nitroTecla || jg.nitroPad, calma: jg.cena.calma,
    posicoes: on || !jg.rivais.length ? null : jg.posicoes(),
    etiquetas: jg.etiquetas(),
    fimVolta: jg.fimVolta && w.t - jg.fimVolta.t < 3.5 && !jg.placar?.fim && !jg.drift?.fim && !jg.relogio?.fim ? jg.fimVolta : null,
    engenheiro: jg.dicaEng && w.t - jg.dicaEng.t < 6 ? jg.dicaEng : null,
    aviso: jg.avisoNaTela,
    largada: jg.largada,
    acerto: `${jg.carro.nome} · ${jg.acerto.nome} · N/U`,
    carro: jg.carro.id,
  }, jg.freando, pose)
  jg.desafio?.desenhar(jg.hud, hc.width, hc.height, w, jg.fantasmaLigado)
  if (jg.corrida) {
    const c = jg.corrida, L = jg.pista.comprimento, todos = jg.naCorrida()
    const eu = todos[0]
    desenharCorrida(jg.hud, hc.width, hc.height, {
      corrida: c, zoom: jg.zoomHud, compacto, t: w.t, comAviso: !!jg.avisoNaTela, foraDaLinha: w.voltaIni === null,
      volta: voltaAtual(c, eu.m, L), posicao: posicaoDoJogador(todos), total: todos.length,
      penal: penalidade(c, w.cortes), bandeira: jg.bandeiraNaTela(), resultado: c.fase === "fim" ? jg.resultadoDaCorrida() : null,
      rodape: jg.rodape(jg.aulaJogo ? "Enter vai para o lobby · Esc pausa" : jg.etapaValeu ? (jg.opcoes.prova?.daCarreira ? "Enter volta para a carreira" : "Enter segue para a tabela") : jg.opcoes.prova ? "Enter tenta de novo · Esc lobby" : "Enter corre de novo (com classificação) · Esc lobby"),
    })
    if (w.carro.pneu || w.carro.dano) {
      jg.avisoDeBox()
      const pit = jg.pista.pit, L = jg.pista.comprimento
      desenharPneus(jg.hud, hc.width, hc.height, {
        zoom: jg.zoomHud, compacto, pneu: w.carro.pneu, box: w.box, temPit: !!pit, tecla: "4", dano: w.carro.dano,
        ofertaBox: !!jg.ofertaBox, ateEntrada: jg.boxChamado && pit ? ((pit.entra - w.proj.s) % L + L) % L : null,
        guincho: jg.destruidoEm === null ? null : Math.max(0, GUINCHO - (w.t - jg.destruidoEm)),
        resgate: jg.destruidoEm === null ? null : jg.cena.guinchoNaTela(w.carro),
      })
      desenharEstado(jg.hud, hc.width, hc.height, w.carro, jg.zoomHud, compacto) // o carrinho: pneus, freio, suspensão, motor e lataria
    }
  }
  else if (jg.bandeirasValem || jg.scNaSalaComanda) { const b = jg.bandeiraNaTela(); if (b) desenharBandeira(jg.hud, hc.width, hc.height, b, w.t, jg.zoomHud, compacto) }
  if (jg.relogio) {
    const r = jg.relogio, m = melhorDoRelogio(r)
    desenharRelogio(jg.hud, hc.width, hc.height, {
      r, delta: r.fantasma && jg.fantasmaLigado ? deltaPara(r.fantasma, tv, w.proj.s) : null, medalha: r.fim ? metas(jg.pista.def.id, jg.carro.id, m).tem : null,
      rodape: jg.rodape("Enter volta para a carreira"), premio: descontarPago(jg.opcoes.prova?.premioRelogio, jg.relogioPago),
    })
  }
  if (jg.escola) desenharEscola(jg.hud, hc.width, hc.height, jg.escola, w.t, jg.cmdEscola, jg.rodape("Enter repete a lição · R volta ao começo · Esc lobby"))
  if (jg.aulaJogo?.aula.parte === "aula") {
    const ap = aparelhoDe(jg)
    desenharAula(jg.hud, hc.width, hc.height, { aula: jg.aulaJogo.aula, t: w.t, nome: (ac) => nomeDoComando(jg, ac, ap), teclado: ap === "teclado", zoom: jg.zoomHud, compacto })
  }
  if (jg.tutorial) desenharTutorial(jg.hud, hc.width, hc.height, jg.tutorial, w.t, jg.rodape("Enter repete o tutorial · Esc lobby"))
  if (jg.arrancada) desenharArrancada(jg.hud, hc.width, hc.height, { rodape: jg.online ? jg.rodape("Esc sai da sala") : rodapeDeNovo(jg, "Enter corre de novo · Esc lobby"), a: jg.arrancada, recorde: jg.recordeArrancada, novoRecorde: jg.novoRecordeArrancada, rival: jg.online?.outros()[0]?.nome ?? "RIVAL", online: !!jg.online, totalOutro: jg.totalDoOutro(), sequencial: jg.mundo.carro.cambio.manual, re: jg.mundo.carro.cambio.re, calor: jg.arrancada.estagio ? jg.calorDoPneu : undefined, burnout: temBurnout(jg.mundo.carro.def) })
  if (jg.drift) desenharDrift(jg.hud, hc.width, hc.height, { rodape: rodapeDeNovo(jg, "Enter corre de novo · O troca o modo · Esc lobby"), drift: jg.drift, recorde: jg.recordeDrift, novo: jg.novoRecordeDrift, t: w.t, piloto: jg.demo !== null && !jg.tutorial, bot: jg.driftDoBot, dano: jg.danoDoCarro() })
  if (jg.placar) desenharTransito(jg.hud, hc.width, hc.height, { rodape: jg.rodape("Enter corre de novo · Esc lobby"), placar: jg.placar, recorde: jg.recordeTransito, novo: jg.novoRecordeTransito, t: w.t, contramao: naContramao(w, jg.via), via: jg.via, rodadas: jg.porRodada,
    dano: jg.danoDoCarro(), policia: jg.policia,
    bloqueio: jg.transito?.bloqueios ? proximoBloqueio(jg.transito.bloqueios, jg.pista.comprimento, w.proj.s) : null,
    radar: jg.policia ? proximoRadar(jg.pista.comprimento, w.proj.s) : null,
  })
  jg.online?.desenharHud(jg.hud, hc.width, hc.height, w)
  if (jg.bancada) desenharBancada(jg.hud, hc.height, jg.bancada, w.carro, w.t)
  if (jg.demonstracao) desenharDemonstracao(jg.hud, hc.height, jg.demonstracao, w.t, velocidade(w.carro), !!w.carro.drs)
  if (!jg.pausado && !jg.toquePx) desenharSinais(jg.hud, hc.width, hc.height, jg.sinais, performance.now() / 1000)
  if (jg.legendas.ligadas) desenharLegendas(jg.hud, hc.width, hc.height, jg.legendas.textos(performance.now() / 1000))
  return performance.now() - t0
}
