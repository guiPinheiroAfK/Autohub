// AutoDash V4 — o mundo do protótipo: carro na pista, muro, grama, cronômetro,
// fantasma e o motivo de cada erro. Sem desenho: roda igual no teste e no jogo.
import { type Barreira, MURO, type ToqueMuro, impactoDoToque, segurarNoMuro } from "./bordas"
import { type Ar, type Carro, type CarroDef, type Chao, type Comando, ASFALTO, BRITA, GRAMA, HZ, type Superficie, chaoEm, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { BEIRADA, passouDaBeirada, semBorda } from "./beirada"
import { type Pista, type Projecao, projetar } from "./pista"
import { superficieNoTempo } from "./clima"
import { PIT, naPitLane, noBox, noLimitador } from "./pit"
import { type Composto, PNEU_GASTO, pneuDoBox } from "./pneus"
import { DANO, bater, pedrada, zonaDa } from "./dano"
import { CAPOTAR, type Capotagem, comecar, naSalsicha, passoCapotar, tropeco } from "./capotar"
import { DETALHES } from "./detalhes3d"
import { type PlanoDaParada, type Servico, concluirParada, litrosPostos, planoDaParada } from "./oficina"
import { type VentoDef, ventoEm } from "./vento"

export const FANTASMA_HZ = 20

export interface Fantasma { tempo: number; x: number[]; y: number[]; psi: number[]; s: number[] }

export type Erro =
  | "frente" // entrou rápido demais: a frente não virou
  | "travou" // freou forte em curva: a roda da frente travou
  | "traseira" // a traseira escapou
  | "rodou"
  | "muro"   // bateu: o canto chegou ao muro a mais de MURO.bateu m/s
  | "raspou" // encostou devagar
  | "cortou" // ganhou caminho por fora do asfalto (por dentro da curva)
  | "limite" // passou inteiro da zebra para a área de escape asfaltada
  | "capotou" // escorregou de lado e tropeçou na salsicha ou na brita (capotar.ts)
  | "caiu"   // passou da beirada sem borda e caiu (beirada.ts)

/** Na corrida com voltas o corte e o limite viram segundos: o texto diz quantos (`soPenalidade`). */
export const TEXTO_PENALIDADE: Partial<Record<Erro, (s: number) => string>> = {
  cortou: (s) => `CORTOU CAMINHO: +${s} s DE PENALIDADE`,
  limite: (s) => `PASSOU DO LIMITE DA PISTA: +${s} s DE PENALIDADE`,
}

/** A primeira infração da corrida: só advertência, a bandeira preta e branca (corrida.ts `advertencias`). */
export const TEXTO_ADVERTENCIA: Partial<Record<Erro, (s: number) => string>> = {
  cortou: (s) => `ADVERTÊNCIA: CORTOU CAMINHO · A PRÓXIMA SOMA +${s} s`,
  limite: (s) => `ADVERTÊNCIA: PASSOU DO LIMITE · A PRÓXIMA SOMA +${s} s`,
}

export const TEXTO_ERRO: Record<Erro, string> = {
  frente: "ENTROU RÁPIDO DEMAIS: A FRENTE NÃO VIROU",
  travou: "FREOU FORTE NA CURVA: A RODA DA FRENTE TRAVOU",
  traseira: "A TRASEIRA ESCAPOU",
  rodou: "RODOU",
  muro: "BATEU NO MURO",
  raspou: "RASPOU NO MURO",
  cortou: "CORTOU CAMINHO: A VOLTA NÃO VALE",
  limite: "PASSOU DO LIMITE DA PISTA: A VOLTA NÃO VALE",
  capotou: "CAPOTOU: ESCORREGOU DE LADO E TROPEÇOU",
  caiu: "CAIU DO AUTORAMA",
}

/**
 * Limite da pista com meio-termo (dono, 07/12: "pisei 75% na grama no último segundo e a volta
 * foi invalidada"). Sair do asfalto só invalida quando dá vantagem: enquanto o carro está fora,
 * soma-se quanto ele andou de verdade contra quanto teria andado na borda da pista para avançar
 * o mesmo trecho. Abrir por fora, escapar numa reta ou ser empurrado já custa tempo na grama;
 * cortar por dentro da curva ganha metros, e passar de `ganho` invalida a volta.
 */
export const LIMITE_PISTA = { ganho: 1.5 }

export interface Evento { t: number; erro: Erro; s: number }

export interface Mundo {
  pista: Pista
  carro: Carro
  t: number                // s de simulação
  proj: Projecao
  // cronômetro
  voltaIni: number | null  // t em que a volta atual começou (null antes de cruzar a linha)
  voltas: number[]         // tempos válidos
  invalida: boolean        // saiu dos limites nesta volta
  melhor: number | null
  ultima: number | null
  ultimaValida: boolean
  // fantasma
  gravando: Fantasma
  fantasma: Fantasma | null
  // leitura do erro
  naGrama: boolean
  /** Saída do asfalto em andamento: metros ganhos (> 0) sobre a borda da pista, se já valeu corte e há quanto tempo (s) voltou ao asfalto. */
  fora: { ganho: number; cortou: boolean; dentro: number } | null
  /** Cortes de caminho desde o começo (a corrida transforma cada um em segundos). */
  cortes: number
  /**
   * Na corrida com voltas (fase "corrida"), cortar ou passar do limite só soma penalidade e não
   * apaga a volta (dono, 18/12: "no modo de corrida só deve ter penalidade"). Quem liga é o jogo.
   */
  soPenalidade?: boolean
  eventos: Evento[]
  alarme: number           // s até poder anunciar outro erro
  /** Volta mais rápida mudou neste passo (para salvar o fantasma). */
  recorde: boolean
  /** Maior velocidade de batida no muro (m/s) desde que o som e a câmera leram (eles zeram). Um toque novo, não cada passo encostado. */
  impacto: number
  /** Velocidade de raspagem no muro neste passo (m/s, 0 longe dele): som e faíscas. */
  raspa: number
  /** No que o carro encostou por último (bordas.ts): o som e os destroços da pancada mudam. */
  barreira: Barreira
  /** Onde o carro encosta no muro neste passo (null longe dele): faíscas. */
  contatoMuro: { x: number; y: number; nx: number; ny: number } | null
  /** Toques no muro desde o começo (um por contato, não por passo). */
  toquesMuro: number
  /** rad de deriva em que o carro "rodou" (aviso RODOU); o modo Drift deixa ir mais longe. */
  rodouEm: number
  /** s desde o último passo encostado no muro. */
  semMuro: number
  /** As rodas estavam na salsicha no passo anterior (capotar.ts: o tropeço é ao pisar nela). */
  salsicha?: boolean
  /** Já estava na brita no passo anterior (o tropeço na terra é ao entrar nela). */
  naBrita?: boolean
  /** Vento (null = ar parado, como nos testes de critério). */
  vento: VentoDef | null
  /** Vento neste passo (m/s no plano da pista). */
  ar: Ar
  /** A pit lane (pit.ts): limitador, troca de pneu e o pneu escolhido para a troca. */
  box: Box
}

export interface Box {
  /** Dentro da pit lane (corpo além da borda dela, no trecho). */
  naPit: boolean
  /** Entre as linhas do limitador. */
  limitador: boolean
  /** s que faltam da troca (> 0 parado no box trocando). */
  troca: number
  /** O composto que entra na próxima troca (Z troca). */
  trocar: Composto
  /** Trocas feitas na corrida. */
  trocas: number
  /** Já trocou nesta passagem pelo box (só troca de novo depois de sair dele). */
  trocou: boolean
  /** Parado no box (a volta de desaceleração acaba aqui: jogo.ts, pódio). */
  parado: boolean
  /** O que a equipe faz na próxima parada (oficina.ts): arrumar tudo ou só os pneus (6 troca). */
  servico: Servico
  /** A parada em andamento ou a última (o que a equipe faz e quando), ou null. */
  plano: PlanoDaParada | null
  /** Litros até onde a equipe enche o tanque na parada (o que falta da prova; jogo-box.ts). Sem ele, não abastece. */
  tanque?: number
  /**
   * O abastecimento da parada em andamento (null sem litros): quantos litros havia quando o carro
   * parou e quantos já entraram. O tanque sobe aos poucos, na vazão da bomba (oficina.ts).
   */
  abastece?: { de: number; posto: number } | null
}

export const novoBox = (trocar: Composto = "medio"): Box => ({ naPit: false, limitador: false, troca: 0, trocar, trocas: 0, trocou: false, parado: false, servico: "tudo", plano: null })

const novoFantasma = (): Fantasma => ({ tempo: 0, x: [], y: [], psi: [], s: [] })

/**
 * O carro nasce parado `atras` metros antes da linha de chegada, alinhado com a
 * reta dos boxes (no prolongamento dela, não no arco da curva anterior: nascer
 * no rumo do arco apontava o carro uns 7° para fora da reta).
 */
export function novoMundo(pista: Pista, def: CarroDef, fantasma: Fantasma | null = null, atras = 40): Mundo {
  const r = pista.rumo[0]
  const carro = novoCarro(def, pista.x[0] - Math.cos(r) * atras, pista.y[0] - Math.sin(r) * atras, r)
  return {
    pista, carro, t: 0, proj: projetar(pista, carro.x, carro.y),
    voltaIni: null, voltas: [], invalida: false, melhor: fantasma?.tempo ?? null, ultima: null, ultimaValida: false,
    gravando: novoFantasma(), fantasma, naGrama: false, fora: null, cortes: 0, eventos: [], alarme: 0, recorde: false, impacto: 0, raspa: 0, barreira: "concreto", contatoMuro: null, toquesMuro: 0, semMuro: Infinity, vento: null, ar: { x: 0, y: 0 }, rodouEm: RODOU_EM, box: novoBox(),
  }
}

/**
 * A pit lane no passo: o limitador entre as linhas (corta o gás e freia acima de 80 km/h) e a
 * troca de pneu parado no box. Devolve o comando que vale neste passo.
 */
/** Comando de rascunho da pit lane (o passo é de 240 Hz: sem objeto novo a cada passo). */
const CMD_BOX: Comando = { volante: 0, gas: 0, freio: 0, mao: false }
const comandoDoBox = (cmd: Comando, gas: number, freio: number) => { Object.assign(CMD_BOX, cmd); CMD_BOX.gas = gas; CMD_BOX.freio = freio; return CMD_BOX }

function noBoxDosPneus(w: Mundo, cmd: Comando, dt: number): Comando {
  const pit = w.pista.pit!, b = w.box, c = w.carro
  b.limitador = noLimitador(pit, w.proj)
  const v = velocidade(c), lim = PIT.limite / 3.6
  const naVaga = noBox(pit, w.proj)
  if (!naVaga) b.trocou = false
  b.parado = naVaga && v < PIT.parado
  if (b.troca > 0) {
    // a equipe segura o carro no macaco até acabar
    b.troca -= dt
    c.vx = 0; c.vy = 0; c.r = 0
    // os litros sobem durante a parada (dono, 24/12: "o número subindo"), não de uma vez no fim;
    // a soma é a mesma, e no último passo entra o que faltava
    const ab = b.abastece
    if (ab && c.combustivel !== undefined) {
      const ja = litrosPostos(b.plano!, b.plano!.total - Math.max(0, b.troca))
      c.combustivel += ja - ab.posto; ab.posto = ja
    }
    if (b.troca <= 0) {
      b.troca = 0
      const pneus = b.plano!.passos.some((x) => x.o === "pneus")
      if (c.pneu && pneus) c.pneu = pneuDoBox(b.trocar, w.pista.comprimento)
      concluirParada(b.plano!, c.dano); b.trocas++; b.trocou = true
    }
    return comandoDoBox(cmd, 0, 1)
  }
  // a equipe troca o pneu e conserta 70% do dano recebido: quanto mais batido, mais demora,
  // até ~30 s (dano.ts; na sala sem pneus, só o conserto). "Só pneus" deixa a lataria (oficina.ts)
  const litros = c.combustivel !== undefined && b.tanque !== undefined ? Math.max(0, b.tanque - c.combustivel) : 0
  if ((c.pneu || c.dano || litros > 0) && b.parado && !b.trocou) {
    b.plano = planoDaParada(!!c.pneu, c.dano, b.servico, litros); b.troca = b.plano.total
    b.abastece = litros > 0 ? { de: c.combustivel!, posto: 0 } : null
    if (b.troca > 0) return comandoDoBox(cmd, 0, 1)
    b.trocou = true
  }
  if (!b.limitador) return cmd
  if (v > lim) return comandoDoBox(cmd, 0, Math.max(cmd.freio, Math.min(1, 0.4 + (v - lim) / 2)))
  // perto do limite o gás é cortado aos poucos (o limitador de verdade corta a injeção)
  return v > lim - 1.5 ? comandoDoBox(cmd, Math.min(cmd.gas, 0.25), cmd.freio) : cmd
}

/** rad de deriva (~69°) em que o carro rodou, fora do modo Drift. */
export const RODOU_EM = 1.2

/** Por que o carro saiu: lido do estado dos pneus no instante da saída. */
export function motivo(c: Carro, rodouEm = RODOU_EM): Erro {
  if (Math.abs(deriva(c)) > rodouEm) return "rodou"
  if (c.travouF) return "travou"
  if (Math.abs(deriva(c)) > 0.2 || (c.usoR >= 1 && c.usoR > c.usoF)) return "traseira"
  return "frente"
}

function anunciar(w: Mundo, erro: Erro, furar = false) {
  if (w.alarme > 0 && !furar) return
  w.eventos.push({ t: w.t, erro, s: w.proj.s })
  w.alarme = 1.5
}

/** Avança um passo de física (1/HZ s). */
export function passoMundo(w: Mundo, cmd: Comando) {
  const dt = 1 / HZ, p = w.pista, c = w.carro
  w.recorde = false
  // caindo da beirada (beirada.ts): o carro segue no ar com a velocidade que tinha e, no fim da
  // queda, volta para a pista na frente (resgatar), parado e com a volta perdida
  if (c.queda != null) {
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    c.x += (c.vx * cp - c.vy * sp) * dt; c.y += (c.vx * sp + c.vy * cp) * dt
    c.queda += dt; w.t += dt
    if (c.queda > BEIRADA.cai) resgatar(w)
    return
  }
  const sAntes = w.proj.s
  const lado = Math.abs(w.proj.lado)
  // grama: o carro inteiro fora do asfalto (a pit lane é asfalto)
  const b = w.box
  b.naPit = !!p.pit && naPitLane(p.pit, w.proj.s, w.proj.lado)
  const grama = lado > p.meia + c.def.largura / 2 && !b.naPit
  if (w.vento) ventoEm(w.vento, w.t, w.ar) // no mesmo objeto: quem lê w.ar vê o vento de agora
  if (c.capota) capotando(w, c.capota, dt)
  else passoCarro(c, p.pit ? noBoxDosPneus(w, cmd, dt) : cmd, superficie(p, w.proj, grama), dt, w.vento ? w.ar : null, chaoDaPista(p, w.proj, c))
  w.t += dt
  if (w.alarme > 0) w.alarme -= dt
  w.proj = projetar(p, c.x, c.y, w.proj.i, w.proj)
  if (!c.capota) tropecar(w, grama && superficie(p, w.proj, grama) === BRITA && !w.naBrita)
  w.naBrita = grama && superficie(p, w.proj, grama) === BRITA

  // limite da pista: fora do asfalto o motivo aparece na tela; só o atalho invalida a volta
  if (grama && !w.naGrama) { anunciar(w, motivo(c, w.rodouEm)); w.fora ??= { ganho: 0, cortou: false, dentro: 0 } }
  if (grama && w.fora) {
    w.fora.dentro = 0
    w.fora.ganho += ganhoForaDaPista(p, w.proj.i, w.proj.lado, avanco(p, sAntes, w.proj.s), velocidade(c) * dt, c.def.largura)
    if (!w.fora.cortou && w.fora.ganho > LIMITE_PISTA.ganho) {
      w.fora.cortou = true; w.cortes++
      if (w.voltaIni !== null && !w.soPenalidade) w.invalida = true
      anunciar(w, "cortou", true)
    }
  }
  // área de escape asfaltada (pista.ts ESCAPE): ali abrir não custa nada, então vale a regra da F1 de
  // hoje: o carro inteiro além da zebra (as quatro rodas fora) invalida a volta. Na grama e na
  // brita continua o meio-termo de cima (dono, 07/12): a terra já cobra o tempo de quem abre.
  if (grama && w.fora && !w.fora.cortou && naAreaDeEscape(p, w.proj) && lado > p.meia + ZEBRA.largura + c.def.largura / 2) {
    w.fora.cortou = true; w.cortes++
    if (w.voltaIni !== null && !w.soPenalidade) w.invalida = true
    anunciar(w, "limite", true)
  }
  // a saída só acaba com 1 s de asfalto: entrar e sair da borda em zigue-zague não zera o ganho
  if (!grama && w.fora && (w.fora.dentro += dt) > 1) w.fora = null
  w.naGrama = grama
  if (Math.abs(deriva(c)) > w.rodouEm && velocidade(c) > 5 && !c.cambio.re) anunciar(w, "rodou") // de ré, andar "de costas" é o certo

  // muro: um toque é um contato novo (longe do muro por MURO.solta antes); encostar invalida
  // no alto sem borda não há muro: passando da beirada o carro cai
  if (semBorda(p, w.proj) && passouDaBeirada(p, w.proj) && !c.capota) {
    c.queda = 0; c.r = 0
    if (w.voltaIni !== null) w.invalida = true
    anunciar(w, "caiu", true)
    return
  }
  const m = semBorda(p, w.proj) ? SEM_MURO : segurarNoMuro(p, c, w.proj, dt)
  if (m.proj) w.proj = m.proj
  // a batida amassa a zona que encostou (a normal do muro aponta do carro para ele)
  if (c.dano && m.encostou && m.vn > DANO.minimo) bater(c.dano, zonaDa(-m.nx, -m.ny, c.psi), m.vn, aoLongo(c, m.x, m.y))
  // pneu passado do penhasco andando na brita: a pedra fura (dano.ts)
  if (c.dano && c.pneu && c.pneu.desgaste > PNEU_GASTO.penhasco) pedrada(c.dano, piso(w).brita > 0.5, true, velocidade(c) > 8, w.proj.lado, dt)
  w.raspa = m.encostou ? m.raspa : 0
  w.contatoMuro = m.encostou ? { x: m.x, y: m.y, nx: m.nx, ny: m.ny } : null
  if (m.encostou) {
    // o impacto da sensação (som, câmera, peças) soma a raspada rápida à batida (bordas.ts impactoDoToque)
    const imp = impactoDoToque(m)
    w.barreira = m.barreira
    if (w.semMuro > MURO.solta) {
      w.toquesMuro++
      w.impacto = Math.max(w.impacto, imp)
      anunciar(w, m.vn > MURO.bateu ? "muro" : "raspou", true) // o muro fura a fila: passar pela grama e bater logo depois mostra o muro
    } else if (m.vn > MURO.bateu) w.impacto = Math.max(w.impacto, imp) // virou contra o muro no meio da raspada
    w.semMuro = 0
    if (w.voltaIni !== null) w.invalida = true
  } else w.semMuro += dt

  // linha de chegada: s volta do fim para o começo andando para a frente
  const cruzou = sAntes > p.comprimento - 60 && w.proj.s < 60
  if (cruzou) {
    // instante exato do cruzamento, pela fração do passo
    const falta = p.comprimento - sAntes, andou = falta + w.proj.s
    const tLinha = w.t - dt * (andou > 0 ? w.proj.s / andou : 0)
    if (w.voltaIni !== null) {
      const tempo = tLinha - w.voltaIni
      w.ultima = tempo
      w.ultimaValida = !w.invalida
      if (!w.invalida) {
        w.voltas.push(tempo)
        if (w.melhor === null || tempo < w.melhor) {
          w.melhor = tempo
          w.fantasma = { ...w.gravando, tempo }
          w.recorde = true
        }
      }
    }
    w.voltaIni = tLinha
    w.invalida = false
    if (w.fora) w.fora = { ganho: 0, cortou: false, dentro: w.fora.dentro } // o atalho de antes da linha fica na volta que fechou
    w.gravando = novoFantasma()
  }

  // grava o fantasma a FANTASMA_HZ
  if (w.voltaIni !== null) {
    const tv = w.t - w.voltaIni, g = w.gravando
    // logo depois da linha a projeção ainda pode cair no fim da volta: conta como 0
    const s = w.proj.s > p.comprimento / 2 && tv < 3 ? 0 : w.proj.s
    while (g.x.length <= tv * FANTASMA_HZ) { g.x.push(c.x); g.y.push(c.y); g.psi.push(c.psi); g.s.push(s) }
  }
}

/** Quanto s andou neste passo (m), atravessando a linha de chegada sem dar a volta inteira. */
export function avanco(p: Pista, antes: number, depois: number): number {
  let d = depois - antes
  if (d < -p.comprimento / 2) d += p.comprimento
  else if (d > p.comprimento / 2) d -= p.comprimento
  return d
}

/**
 * Metros ganhos num passo fora do asfalto: o caminho que a borda da pista (do lado em que o
 * carro está) faria para avançar `ds` na linha central, menos o que o carro andou (`andou`).
 * Por dentro da curva a borda é mais curta que o centro e o carro mais curto ainda: ganha.
 * Por fora, ou na reta, o carro anda mais que a borda: perde.
 */
export function ganhoForaDaPista(p: Pista, i: number, lado: number, ds: number, andou: number, largura: number): number {
  const borda = Math.sign(lado) * (p.meia + largura / 2)
  return ds * (1 - p.k[i] * borda) - andou
}

export const RESGATE = { parado: 1.5, kmh: 5 } // s quase parado longe da linha antes do jogo oferecer [R]

/**
 * O tropeço (capotar.ts): escorregando de lado, as rodas do lado que vai à frente batem na
 * salsicha ou cavam na brita (`entrou`: acabou de entrar nela). A grama cortada não: ela segura
 * menos que o asfalto e o carro escorrega por cima (o Parque de Drift vive disso). Forte o bastante,
 * o carro levanta as rodas e, se passar da quina, capota.
 */
function tropecar(w: Mundo, entrou: boolean) {
  const c = w.carro, vLado = -c.vy // > 0: o carro anda para a direita dele
  const salsicha = naSalsicha(w.pista, w.proj.i, w.proj.lado, c.def.largura / 2)
  const pisou = salsicha && !w.salsicha
  w.salsicha = salsicha
  if (Math.abs(vLado) < CAPOTAR.minimo || !(pisou || entrou)) return
  const t = tropeco(c, vLado, pisou ? DETALHES.salsicha.alto : 0, !pisou)
  // abaixo de um terço da energia de passar da quina o carro só balança na mola: nem levanta
  if (!t.passa && t.levanta < 1 / 3) return
  c.capota = comecar(c, t.w)
  if (t.passa) anunciar(w, "capotou", true)
}

/** O passo do carro capotando; parado de pé ele volta a andar, de lado ou de teto espera. */
function capotando(w: Mundo, k: Capotagem, dt: number) {
  const c = w.carro, antes = k.batidas
  passoCapotar(c, k, dt)
  // cada quina que bate amassa um lado (dano ligado): a lataria e o teto apanham
  if (c.dano && k.batidas > antes) bater(c.dano, k.batidas % 2 ? "direita" : "esquerda", 9 + 2 * Math.min(4, k.batidas))
  if (!k.parado) return
  if (k.rodas) c.capota = null
  else if (c.dano) c.dano.capotado = true
}

/** Longe do muro (no alto sem borda, beirada.ts). */
const SEM_MURO: ToqueMuro = { vn: 0, encostou: false, raspa: 0, barreira: "concreto", x: 0, y: 0, nx: 0, ny: 0, proj: null }

/** [R]: devolve o carro parado ao meio da pista, de frente. A volta não vale. */
export function resgatar(w: Mundo) {
  const p = w.pista, i = (w.proj.i + 8) % p.n, c = w.carro
  c.capota = null; c.queda = null
  c.x = p.x[i]; c.y = p.y[i]; c.psi = p.rumo[i]
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0
  c.cambio.re = false
  w.proj = projetar(p, c.x, c.y, i)
  if (w.voltaIni !== null) w.invalida = true
  w.naGrama = false
  w.fora = null
}

/** O chão de rascunho: passoCarro só o lê no passo, então todos os carros usam o mesmo (240 Hz). */
const CHAO: Chao = { rampaX: 0, rampaY: 0, carga: 1 }

/** Relevo sob o carro (null na pista plana: a física fica exatamente a de antes). Vale até a próxima chamada. */
export function chaoDaPista(p: Pista, proj: Projecao, c: Carro): Chao | null {
  if (p.plana) return null
  const i = proj.i, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp // velocidade no mundo
  return chaoEm(p.inclina[i], p.kv[i], p.rumo[i], gx * Math.cos(p.rumo[i]) + gy * Math.sin(p.rumo[i]), CHAO)
}

/** Onde fica o ponto (x, y) ao longo do carro: m à frente do centro (< 0 para trás). */
export const aoLongo = (c: Carro, x: number, y: number) => (x - c.x) * Math.cos(c.psi) + (y - c.y) * Math.sin(c.psi)

/**
 * Pista de rua ou coberta: em volta do asfalto há chão duro até o muro, não grama. O Porto e o
 * Centro (e Shibuya, estudo 22) têm calçada, o Quarto o plástico do autorama e o Subsolo o piso da garagem (estudo 19).
 */
const COM_CALCADA: ReadonlySet<string> = new Set(["porto", "cidade", "quarto", "subsolo", "toquio"])
export const temCalcada = (p: Pista) => COM_CALCADA.has(p.def.ambiente ?? "dia")

/** O carro está na área de escape asfaltada (pista.ts ESCAPE), por fora da curva? */
export const naAreaDeEscape = (p: Pista, proj: Projecao) => p.escape[proj.i] !== 0 && Math.sign(proj.lado) === p.escape[proj.i]

/** O chão sob o carro: asfalto, ou fora dele grama, brita (do lado da caixa) ou a área de escape. */
export function superficie(p: Pista, proj: Projecao, fora: boolean): Superficie {
  if (p.tempo) return superficieNoTempo(p.tempo, proj.i, proj.lado, fora && !naAreaDeEscape(p, proj), p.brita[proj.i])
  if (!fora || temCalcada(p)) return ASFALTO
  const b = p.brita[proj.i]
  if (naAreaDeEscape(p, proj)) return ASFALTO
  return b !== 0 && Math.sign(proj.lado) === b ? BRITA : GRAMA
}

/** Largura da zebra para fora do asfalto (m), só nas curvas, igual ao desenho. */
export const ZEBRA = { largura: 1.1, curvatura: 1 / 400 }

/**
 * Onde as rodas pisam (0..1 de cada lado do carro): zebra ou grama. Só o som e a
 * câmera usam; a física segue com asfalto ou grama inteira.
 */
export function piso(w: Mundo): { zebra: number; grama: number; brita: number } {
  const p = w.pista, l = Math.abs(w.proj.lado), m = w.carro.def.largura / 2
  const fora = l + m // roda de fora
  const naCurva = Math.abs(p.k[w.proj.i]) > ZEBRA.curvatura
  const zebra = naCurva && fora > p.meia && l - m < p.meia + ZEBRA.largura ? 1 : 0
  // a pit lane é asfalto (pit.ts): ali a roda de fora não está na grama
  const grama = w.box.naPit || (p.pit && naPitLane(p.pit, w.proj.s, w.proj.lado + Math.sign(w.proj.lado) * m)) ? 0
    : fora > p.meia + (naCurva ? ZEBRA.largura : 0) ? (l - m > p.meia ? 1 : 0.5) : 0
  // a calçada é dura: o degrau do meio-fio treme como a zebra, sem som nem poeira de grama
  if (temCalcada(p)) return { zebra: Math.max(zebra, grama), grama: 0, brita: 0 }
  // na área de escape o chão é asfalto: nem grama nem brita (sem poeira e sem o ronco da terra)
  if (naAreaDeEscape(p, w.proj)) return { zebra, grama: 0, brita: 0 }
  const b = p.brita[w.proj.i], noLado = b !== 0 && Math.sign(w.proj.lado) === b
  return { zebra, grama: noLado ? 0 : grama, brita: noLado ? grama : 0 }
}

/** Tempo da volta em andamento (null antes da primeira linha). */
export const tempoDaVolta = (w: Mundo) => (w.voltaIni === null ? null : w.t - w.voltaIni)

/** Posição do fantasma no instante `t` da volta, ou null fora dela. */
export function poseDoFantasma(f: Fantasma, t: number) {
  const k = t * FANTASMA_HZ, a = Math.floor(k)
  if (a < 0 || a >= f.x.length - 1) return null
  const u = k - a
  let dp = f.psi[a + 1] - f.psi[a]
  dp = Math.atan2(Math.sin(dp), Math.cos(dp))
  return { x: f.x[a] + (f.x[a + 1] - f.x[a]) * u, y: f.y[a] + (f.y[a + 1] - f.y[a]) * u, psi: f.psi[a] + dp * u }
}

/** Diferença para o fantasma no mesmo ponto da pista (s, > 0 = você está atrás). */
export function deltaFantasma(w: Mundo): number | null {
  const f = w.fantasma, tv = tempoDaVolta(w)
  if (!f || tv === null || tv < 1) return null
  const s = w.proj.s
  // primeira amostra do fantasma que passou do seu ponto
  let lo = 0, hi = f.s.length - 1
  if (hi < 1 || f.s[hi] < s) return null
  while (lo < hi) { const m = (lo + hi) >> 1; if (f.s[m] < s) lo = m + 1; else hi = m }
  return tv - lo / FANTASMA_HZ
}
