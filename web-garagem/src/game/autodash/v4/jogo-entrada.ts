// AutoDash V4 — teclado, controle e toque do Jogo (saiu do jogo.ts, 22/12).
import { type AcaoSinal, ehSinal } from "./controles"
import { type Teclas } from "./controle"
import { NIVEIS, NOME_NIVEL } from "./ritmo"
import { NOME_SERVICO } from "./oficina"
import { CENAS_ANIMACAO } from "./vitrine-animacoes"
import { PISTA_PARQUE } from "./drift"
import { PISTA_RODOVIA } from "./trafego"
import { alternarBarraDoTour } from "./tour"
import { COMPOSTOS } from "./pneus"
import { CHAVE_RETROVISOR, gravar as salvar, gravarNivelRivais, lerFantasmaSalvo, gravarAjudas, comNivelTc, nivelTc, NIVEIS_TC, gravarTransito, gravarDrift } from "./salvos"
import type { JogoV4 as Jogo } from "./jogo"
import type { AcaoToque, EstadoToque } from "./jogo"
import { acoesDaAula, pular } from "./jogo-aula"
import { gravarAula } from "./aula-abertura"

export function tecla(jg: Jogo, e: KeyboardEvent) {
  // os números pela tecla física: com Shift (o freio de mão) o 3 chegava como "#" e o piloto de teste não ligava
  // (e o "?" é o "/" do nitro com o Shift do freio de mão apertado)
  const desce = e.type === "keydown", k0 = /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.key.toLowerCase(), k = k0 === "?" ? "/" : k0
  // o navegador só deixa tocar som depois de um gesto: o motor nasce na primeira tecla,
  // qualquer uma (antes só nas de ação, e quem só pilotava nunca ouvia nada)
  if (desce) jg.criarSom()
  // pausado, o jogo fica surdo: só Esc e P valem, e o resto (setas, espaço, Tab, Enter)
  // é do menu da página, sem preventDefault
  if (jg.sala) return // o replay tem os comandos dele (Replay.tsx)
  // F4, F6, F7, F8 e F9: as ferramentas de teste, só no modo desenvolvedor (Configurações)
  const dev = jg.opcoesAparelho.dev
  // F6: a barra do tour das novidades (tour.ts), com ou sem pausa
  if (dev && desce && !e.repeat && e.key === "F6") { e.preventDefault(); alternarBarraDoTour(); return }
  // F8: a vitrine das animações (vitrine-animacoes.ts); aberta, as teclas são dela
  if (dev && desce && !e.repeat && e.key === "F8" && !jg.pausado) { e.preventDefault(); jg.alternarVitrine(); return }
  // F9: a demonstração do bot (demonstracao.ts); de novo, encerra
  if (dev && desce && !e.repeat && e.key === "F9" && !jg.pausado) { e.preventDefault(); jg.alternarDemonstracao(); return }
  // F4: o medidor de FPS (medidor-fps.ts)
  if (dev && desce && !e.repeat && e.key === "F4" && !jg.pausado && !jg.vitrine) { e.preventDefault(); jg.alternarMedidor(); return }
  // F7: a bancada do pacote do carro (bancada.ts); aberta, os números são dela e o resto segue do jogo
  if (dev && desce && !e.repeat && e.key === "F7" && !jg.pausado && !jg.vitrine) { e.preventDefault(); jg.alternarBancada(); return }
  if (jg.bancada && !jg.pausado && /^\d$/.test(k)) { e.preventDefault(); if (desce && !e.repeat) jg.teclaDaBancada(k); if (jg.bancada && "1234560".includes(k)) return }
  if (jg.vitrine) {
    e.preventDefault()
    if (!desce || e.repeat) return
    const v = jg.vitrine
    if (k === "arrowright") v.trocar(v.cena + 1)
    else if (k === "arrowleft") v.trocar(v.cena - 1)
    else if (/^\d$/.test(k) && +k >= 1 && +k <= CENAS_ANIMACAO.length) v.trocar(+k - 1)
    else if (k === "escape") jg.alternarVitrine()
    return
  }
  if (jg.pausado) {
    if (desce && !e.repeat && (k === "escape" || k === "p")) { e.preventDefault(); jg.pausar(false) }
    return
  }
  // assistindo aos outros (espectador.ts): as teclas são da câmera; Esc, M e Enter seguem do jogo
  if (jg.espectador && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (k === "f" && desce) { if (!e.repeat) jg.pararDeAssistir(); e.preventDefault(); return }
    // segurar + e − aproxima aos poucos; trocar de piloto ou de câmera, uma vez por aperto
    if (e.repeat && !["+", "=", "-", "w", "s", "arrowup", "arrowdown"].includes(k)) { e.preventDefault(); return }
    if (jg.espectador.tecla(k, desce, jg.naPista())) { e.preventDefault(); return }
    if (!["escape", "p", "m", "enter"].includes(k)) return
  } else if (k === "f" && desce && !e.repeat && jg.podeAssistir) { e.preventDefault(); jg.assistir(); return }
  // as teclas de dirigir (controles personalizados) mandam sobre as outras funções
  // o 8 é o DRS dirigindo; com a prova acabada, volta a ser o replay (o replay existe desde a
  // largada: com `temReplay` o 8 abria o replay no meio da corrida)
  const acao = jg.teclaAcao[k] === "drs" && jg.acabou ? undefined : jg.teclaAcao[k]
  if (acao) {
    e.preventDefault()
    if (ehSinal(acao)) jg.sinalizar(acao, desce, "tecla", e.repeat)
    else if (acao === "nitro") jg.nitroTecla = desce
    else if (acao === "sobe" || acao === "reduz") {
      if (desce && !e.repeat) { jg.acao = { nome: (jg.rotulos[acao].split(" / ")[0] ?? "").toUpperCase(), t: performance.now() }; jg.trocarMarcha(acao === "sobe" ? 1 : -1) }
    } else jg.teclas[acao] = desce
    return
  }
  // na aula da abertura o Tab pula a parte (dono, 27/12: "só um botão pula: TAB"), como no filme
  if (k === "tab" && jg.aulaJogo) { e.preventDefault(); if (desce && !e.repeat) pular(jg); return }
  // Tab segurado: olha para trás (vê o carro de frente); solta, volta
  if (k === "tab") { jg.cena.olharTras = desce; e.preventDefault(); return }
  if (!desce || e.repeat) return
  const NOMES: Record<string, string> = { "3": "3", escape: "ESC", p: "P", backspace: "⌫", r: "R", enter: "ENTER", c: "C", g: "G", t: "T", b: "B", k: "K", "0": "0", "9": "9", "4": "4", "5": "5", "6": "6", "8": "8", m: "M", n: "N", v: "V", i: "I", l: "L", j: "J", o: "O", x: "X", q: "Q", e: "E", z: "Z", u: "U", y: "Y", "1": "1", "2": "2" }
  if (NOMES[k]) jg.acao = { nome: NOMES[k], t: performance.now() }
  if (jg.desafio && (k === "n" || k === "x" || k === "u")) { jg.aviso = { titulo: `Desafio do ${jg.desafio.d.nome}`, linha: "Pista e carro travados no desafio (Esc → lobby)", t: performance.now() }; return }
  if (jg.opcoes.prova && ["o", "x", "n", "u", "2", "y"].includes(k)) { jg.aviso = { titulo: jg.opcoes.prova.titulo, linha: "Pista, carro e modo travados nesta prova (Esc → lobby)", t: performance.now() }; return }
  if (jg.arrancada && ["o", "x", "n", "u", "2", "y"].includes(k)) { jg.aviso = { titulo: "Arrancada", linha: "Carro e pista travados na arrancada (Esc → lobby)", t: performance.now() }; return }
  if (jg.pista.def.id === PISTA_RODOVIA.id && ["o", "x", "2", "y"].includes(k)) { jg.aviso = { titulo: "Trânsito", linha: "Modo e pista travados na rodovia (Esc → lobby)", t: performance.now() }; return }
  if (jg.pista.def.id === PISTA_PARQUE.id && (k === "o" || k === "x")) { jg.aviso = { titulo: "Parque de Drift", linha: "Modo e pista travados no Parque (Esc → lobby)", t: performance.now() }; return }
  if (jg.aulaJogo && ["o", "x", "n", "u", "2", "y", "3"].includes(k)) { jg.aviso = { titulo: "Aula da abertura", linha: "Carro e pista travados na aula · Tab pula a aula · Esc pausa", t: performance.now() }; return }
  if (jg.escola && ["o", "x", "n", "u", "2", "y"].includes(k)) { jg.aviso = { titulo: "Escola de pilotagem", linha: "Modo travado na escola (Esc → lobby)", t: performance.now() }; return }
  if (jg.tutorial && ["o", "x", "n", "u", "2", "y"].includes(k)) { jg.aviso = { titulo: "Tutorial de drift", linha: "Carro e modo travados no tutorial (Esc → lobby)", t: performance.now() }; return }
  if (jg.online && ["enter", "o", "x", "n", "u", "2", "y"].includes(k)) { jg.aviso = { titulo: "Corrida ao vivo", linha: "Pista, carro e rivais travados na sala (Esc → sair)", t: performance.now() }; return }
  if (k === "escape" || k === "p") { e.preventDefault(); jg.pausar(true) }
  else if (k === "8") { if (jg.temReplay) jg.opcoes.aoReplay?.() }
  else if (k === "backspace") { e.preventDefault(); jg.rebobinar() }
  else if (k === "2") void jg.publicarDesafio()
  else if (k === "r") jg.resgate()
  else if (k === "3") jg.alternarPiloto()
  // sem o padrão: o Enter que abre a tabela não pode apertar o botão que nasce com o foco nela
  else if (k === "enter") { e.preventDefault(); jg.recomecarOuSeguir() }
  else if (k === "c") jg.trocarCamera()
  else if (k === "g") jg.fantasmaLigado = !jg.fantasmaLigado
  // T passa pelos três níveis do controle de tração (forte, leve, desligado); B e K ligam e
  // desligam o ABS e a direção. Tudo fica guardado (o lobby mostra o mesmo)
  else if (k === "t") { jg.ajudas = comNivelTc(jg.ajudas, NIVEIS_TC[(NIVEIS_TC.indexOf(nivelTc(jg.ajudas)) + 1) % NIVEIS_TC.length]); gravarAjudas(jg.ajudas) }
  else if (k === "b") { jg.ajudas.abs = !jg.ajudas.abs; gravarAjudas(jg.ajudas) }
  else if (k === "k") { jg.ajudas.contra = !jg.ajudas.contra; gravarAjudas(jg.ajudas) }
  else if (k === "0") { jg.mostrarAjuda = !jg.mostrarAjuda; jg.ajudaAuto = false }
  else if (k === "9") jg.mostrarFps = !jg.mostrarFps
  else if (k === "m") jg.alternarSom()
  else if (k === "n") jg.trocarCarro()
  else if (k === "v") jg.trocarPintura()
  else if (k === "j") jg.mostrarTelemetria = !jg.mostrarTelemetria
  else if (k === "o") {
    // pista livre → tranquilos → páreo → difíceis → drift → pista livre (o trânsito tem a
    // rodovia dele: entra pelo lobby)
    if (jg.modoDrift) { jg.modoDrift = false; jg.nivelRivais = null; jg.mundo.fantasma = lerFantasmaSalvo(jg.chave) }
    else {
      const i = jg.nivelRivais === null ? -1 : NIVEIS.indexOf(jg.nivelRivais)
      if (i + 1 < NIVEIS.length) jg.nivelRivais = NIVEIS[i + 1]
      else jg.modoDrift = true
    }
    jg.modoTransito = false
    gravarNivelRivais(jg.nivelRivais)
    gravarTransito(jg.modoTransito)
    gravarDrift(jg.modoDrift)
    jg.recomecar()
    jg.aviso = jg.modoDrift
        ? { titulo: "Drift", linha: "3 voltas · ande de lado (freio de mão + gás) · sem controle de tração · O troca o modo", t: performance.now() }
        : { titulo: jg.nivelRivais ? `Rivais ${NOME_NIVEL[jg.nivelRivais]}` : "Pista livre", linha: "O troca o nível (recomeça a volta)", t: performance.now() }
  }
  else if (k === "x") jg.trocarPista()
  else if (k === "u") jg.trocarAcerto()
  else if (k === "y") jg.baixarVoltas()
  else if (k === "z" && jg.sequencial) jg.usarSequencial(false)
  else if (k === "4") jg.trocarPneuDoBox()
  else if (k === "5") jg.aceitarBox()
  else if (k === "6") jg.trocarServicoDoBox()
  else if (k === "i") { jg.mostrarTeclas = !jg.mostrarTeclas; jg.teclasAuto = false }
  else if (k === "l") jg.cena.linhaVisivel = !jg.cena.linhaVisivel
  else if (k === "1") {
    jg.cena.retrovisorLigado = !jg.cena.retrovisorLigado
    salvar(CHAVE_RETROVISOR, jg.cena.retrovisorLigado ? "1" : "0")
  }
}

/** Os botões de sinal do toque (celular). */
export function sinalToque(jg: Jogo, a: AcaoSinal, desce: boolean) {
  if (desce) jg.criarSom()
  if (!jg.pausado || !desce) jg.sinalizar(a, desce, "toque")
}

/** Controle: comando analógico do quadro e os botões de ação (pausa, resgate...). */
export function lerPad(jg: Jogo) {
  const { cmd, acoes } = jg.leitorPad.ler()
  jg.pad = cmd
  // o botão do nitro (controles.ts): segurado no botão que o jogador escolheu
  jg.nitroPad = !jg.pausado && jg.leitorPad.segura("nitro")
  if (jg.leitorPad.ativo) jg.criarSom()
  for (const a of acoes) {
    if (jg.sala) continue
    if (a === "pausa") { jg.pausar(!jg.pausado); continue }
    if (jg.pausado) continue // pausado, só o Start vale
    else if (jg.espectador) {
      if (a === "sobe") jg.espectador.trocar(jg.naPista(), 1)
      else if (a === "reduz") jg.espectador.trocar(jg.naPista(), -1)
      else if (a === "camera") jg.espectador.proximaCamera()
      else if (a === "resgate") jg.pararDeAssistir()
      else if (a === "recomeca") jg.recomecarOuSeguir()
    }
    // na aula, o Back/Share pula a parte (o Tab do controle); no fim da corrida, segue para o lobby
    else if (a === "recomeca" && jg.aulaJogo && !jg.acabou) pular(jg)
    else if (a === "resgate" && jg.podeAssistir) jg.assistir()
    else if (a === "resgate") jg.resgate()
    else if (a === "camera") jg.trocarCamera()
    else if (a === "recomeca") jg.recomecarOuSeguir()
    else if (a === "alerta" || a === "setaEsq" || a === "setaDir") jg.sinalizar(a, true, "pad")
    else if (a === "sobe") jg.trocarMarcha(1)
    else if (a === "reduz") jg.trocarMarcha(-1)
  }
  for (const a of ["buzina", "farol"] as const) jg.sinais.segurar(a, "pad", !jg.pausado && jg.leitorPad.segura(a))
}

/**
 * Toque na tela (celular): os botões da TelaJogo seguram as mesmas "teclas" do teclado,
 * com as mesmas rampas. O primeiro toque também liga o som (o navegador pede um gesto).
 */
export function tocar(jg: Jogo, tecla: keyof Teclas, apertada: boolean) {
  if (apertada) jg.criarSom()
  // o nitro do toque segura o mesmo botão da tecla (jogo.ts lê `nitroTecla`); solto vale mesmo pausado
  if (tecla === "nitro") { jg.nitroTecla = apertada && !jg.pausado; return }
  if (jg.pausado) return
  jg.teclas[tecla] = apertada
}

/** Botões de ação do toque: o mesmo que as teclas (Esc, C, R, marchas, 4, 5, 3 e Enter). */
export function acaoToque(jg: Jogo, a: AcaoToque) {
  jg.criarSom()
  if (a === "pausa") { jg.pausar(!jg.pausado); return }
  if (jg.pausado) return
  if (a === "camera") jg.trocarCamera()
  else if (a === "resgate") jg.resgate()
  else if (a === "sobe" || a === "reduz") jg.trocarMarcha(a === "sobe" ? 1 : -1)
  else if (a === "pneu") jg.trocarPneuDoBox()
  else if (a === "servico") jg.trocarServicoDoBox()
  else if (a === "box") jg.aceitarBox()
  else if (a === "piloto") jg.alternarPiloto()
  else if (a === "assistir") jg.assistir()
  else jg.recomecarOuSeguir()
}

/** A etapa do campeonato já valeu: Enter leva à tabela; nas outras provas, corre de novo. */
export function etapaValeu(jg: Jogo) { return (!!jg.opcoes.prova?.campeonato || !!jg.aulaJogo) && jg.corrida?.fase === "fim" }

export function recomecarOuSeguir(jg: Jogo) {
  // a corrida da aula acabou: o lobby (a aula fica feita); antes disso o Enter não recomeça nada
  if (jg.aulaJogo && jg.etapaValeu) { gravarAula("feita"); jg.opcoes.aoSeguir?.(); return }
  if (jg.aulaJogo) return
  if (jg.etapaValeu) jg.opcoes.aoSeguir?.(); else jg.recomecar()
}

/** A tela virou (ou deixou de ser) de toque: sem a ajuda do teclado e o painel de teclas. */
export function usarToque(jg: Jogo, px: number) {
  if (px && !jg.toquePx) { jg.mostrarAjuda = false; jg.mostrarTeclas = false; jg.ajudaAuto = false }
  if (!px) jg.volanteDoToque(null)
  jg.toquePx = px
}

/** A última linha dos placares finais: no toque há botão no lugar das teclas. */
export function rodape(jg: Jogo, texto: string) { return jg.toquePx ? "" : texto }

export function volanteDoToque(jg: Jogo, v: number | null) {
  if (v === null) { jg.volanteToque = null; return }
  const a = (jg.volanteToque ??= { volante: 0, gas: 0, freio: 0, mao: false })
  a.volante = v
}

/** O estado do toque com o botão do nitro: a garrafa no carro e com gás (Toque.tsx mostra o botão). */
export type EstadoToqueComNitro = EstadoToque & { nitro?: boolean }

export function estadoToque(jg: Jogo): EstadoToqueComNitro {
  return {
    manual: jg.sequencial, embreagem: jg.comEmbreagem, alerta: jg.sinais.alerta, seta: jg.sinais.seta, arrancada: !!jg.arrancada,
    pneu: jg.mundo.carro.pneu && jg.pista.pit ? COMPOSTOS[jg.mundo.box.trocar].nome : null,
    servico: jg.pista.pit && (jg.mundo.carro.pneu || jg.mundo.carro.dano) ? NOME_SERVICO[jg.mundo.box.servico] : null,
    box: !!jg.ofertaBox && !jg.boxChamado, piloto: !!jg.tutorial || !!jg.drift,
    fim: jg.acabou && !jg.online, segue: jg.etapaValeu, assistir: jg.podeAssistir, assistindo: !!jg.espectador,
    hibrido: !!jg.mundo.carro.def.hibrido && (jg.mundo.carro.bateria ?? 0) > 0, drs: jg.drs.liberado || jg.drs.aberta,
    nitro: !!jg.mundo.carro.def.nitro && (jg.mundo.carro.nitro ?? 0) > 0 && !jg.acabou,
    aula: jg.aulaJogo ? acoesDaAula(jg) : undefined,
  }
}
