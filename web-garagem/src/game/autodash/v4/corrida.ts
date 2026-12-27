// AutoDash V4 — corrida de verdade, no jeito do kart (dono, 07/12: "um modo com quantidade de
// voltas definidas e 2 voltas de reconhecimento + posição no grid, tipo kart"). Antes da
// largada, 1 min 45 s sozinho na pista valem a classificação (dono, 09/12: no lugar das duas
// voltas, para ninguém preparar a primeira inteira para a segunda); a melhor volta válida põe o
// jogador na grade entre os rivais (o mais rápido na pole). Depois, semáforo e N voltas. Quem
// corta caminho na corrida leva segundos no tempo final em vez de perder a volta.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { type Corredor, difS, hashSemente } from "./disputa"

export const CORRIDA = {
  /**
   * s de classificação, contados de quando o jogador cruza a linha a primeira vez (o fim da
   * volta de saída). A volta aberta quando o tempo acaba ainda vale: ela fecha a sessão.
   */
  tempoClass: 105,
  /** s somados ao tempo final por corte de caminho (ou ultrapassagem sob amarela) na corrida. */
  penalidade: 3,
  /**
   * Cortes e passadas do limite que só rendem advertência, a bandeira preta e branca (dono,
   * 18/12, as bandeiras): a primeira avisa, as outras somam `penalidade`.
   */
  advertencias: 1,
  /** Espalhamento do tempo de classificação de cada rival em torno do tempo pedido (fração). */
  espalha: 0.004,
  /** Tempo de classificação (s) dos rivais fora da tabela quando o jogador não fechou volta válida. */
  semVolta: 120,
}

/** 0 é a sessão livre de sempre (sem fim); o resto, corrida com essas voltas. */
export type VoltasCorrida = 0 | 3 | 5 | 8
export const VOLTAS_CORRIDA: readonly VoltasCorrida[] = [0, 3, 5, 8]

/** Classificação (sozinho), grade (parado esperando o verde), corrida e fim (passou a bandeirada). */
export type Fase = "classificacao" | "grade" | "corrida" | "fim"

export interface Inscrito { nome: string; eu: boolean; tempo: number | null }

export interface Corrida {
  voltas: number
  fase: Fase
  /** Sem classificação (lobby): direto no grid, na casa escolhida (gradeSemClassificacao). */
  semClass?: boolean
  /** Voltas de classificação fechadas e a melhor válida (null sem nenhuma válida). */
  voltasClass: number
  melhorClass: number | null
  /** Relógio do mundo em que o tempo de classificação acaba (null na volta de saída). */
  classAte: number | null
  /** A grade, da pole para trás, com o tempo de classificação de cada um. */
  grade: Inscrito[]
  /** Relógio do mundo no verde (null antes de apagar as luzes). */
  inicio: number | null
  /** Cortes de caminho do jogador desde o verde. */
  cortes: number
  /**
   * Os cortes do mundo quando o jogador recebeu a bandeirada: a penalidade congela ali, um corte
   * na volta de desaceleração não muda o resultado (levantamento de 18/12). null antes.
   */
  cortesNaChegada: number | null
  /** Ultrapassagens do jogador sob bandeira amarela (bandeiras.ts): cada uma soma `penalidade`. */
  amarelas: number
  /** Tempo de corrida (s, sem a penalidade) de quem já recebeu a bandeirada. */
  chegada: Map<string, number>
  /** Quem saiu de guincho (carro destruído, dano.ts): fica atrás de todos, sem tempo. */
  abandono: Set<string>
  /**
   * Voltas que a prova finge já ter corrido (o evento da 4ª volta, EVENTO): só o painel e a
   * conta do box somam; `voltas` são as que faltam correr de verdade.
   */
  base: number
  /** A corrida da aula da abertura (jogo-aula.ts): começa na penúltima volta, sem o pneu gasto do evento. */
  aula?: boolean
  /**
   * A direção de prova (estudo 22): s de penalidade de cada um (rival ou EU) por passar do limite na
   * disputa, as infrações na ordem em que vieram (para o aviso) e os contatos ainda sob suspeita.
   */
  punicoes?: Map<string, number>
  infracoesDirecao?: InfracaoDirecao[]
  suspeitas?: Suspeita[]
}

/** O evento de teste (dono, 09/12: "começarmos direto na 4ª volta com pneus desgastados"). */
export const EVENTO = {
  /** Voltas de mentira já corridas e as de verdade que faltam (a prova mostra 4/8). */
  base: 3, voltas: 5,
  /** Gasto do pneu de cada um na largada (pneus.ts: o penhasco é 0,75), com variação entre os rivais. */
  desgaste: 0.5, varia: 0.12,
}

export const EU = "VOCÊ"

export const novaCorrida = (voltas: number): Corrida => ({ voltas, fase: "classificacao", voltasClass: 0, melhorClass: null, classAte: null, grade: [], inicio: null, cortes: 0, cortesNaChegada: null, amarelas: 0, chegada: new Map(), abandono: new Set(), base: 0, punicoes: new Map(), infracoesDirecao: [], suspeitas: [] })

/** Cruzou a linha a primeira vez: acabou a volta de saída e o relógio da classificação corre. */
export function abrirClassificacao(c: Corrida, agora: number) {
  if (c.fase === "classificacao" && c.classAte === null) c.classAte = agora + CORRIDA.tempoClass
}

/** s que restam de classificação (null na volta de saída; 0 quando só falta fechar a volta). */
export const restaClass = (c: Corrida, agora: number) => (c.classAte === null ? null : Math.max(0, c.classAte - agora))

/** Uma volta de classificação fechou em `agora`. Devolve true quando a classificação acabou. */
export function fecharVoltaClass(c: Corrida, tempo: number, valida: boolean, agora: number): boolean {
  if (c.fase !== "classificacao") return false
  c.voltasClass++
  if (valida && (c.melhorClass === null || tempo < c.melhorClass)) c.melhorClass = tempo
  if (c.classAte === null || agora < c.classAte) return false
  c.fase = "grade"
  return true
}

/**
 * A grade pela classificação: cada rival com o tempo pedido a ele (ritmo.ts) espalhado um
 * pouco pela semente, o jogador com a melhor volta válida dele (sem volta válida, larga em
 * último). Do mais rápido (pole) ao mais lento; empate fica com quem marcou antes, o rival.
 */
export function montarGrade(c: Corrida, rivais: readonly { nome: string; tempo: number }[], semente: number): Inscrito[] {
  const lista: Inscrito[] = rivais.map((r) => {
    const u = (hashSemente(semente, r.nome, "class") % 1000) / 1000 - 0.5
    return { nome: r.nome, eu: false, tempo: r.tempo * (1 + 2 * CORRIDA.espalha * u) }
  })
  lista.push({ nome: EU, eu: true, tempo: c.melhorClass })
  lista.sort((a, b) => (a.tempo ?? Infinity) - (b.tempo ?? Infinity) || Number(a.eu) - Number(b.eu))
  c.grade = lista
  return lista
}

/**
 * A grade sem classificação (dono, 24/12: "às vezes eu queria começar sem classificação"): os
 * rivais pelo ritmo pedido (o mais rápido na pole, espalhado como em `montarGrade`) e o jogador
 * na casa que escolheu (`casa`, 0 = pole; rivais.ts casaDoJogador).
 */
export function gradeSemClassificacao(c: Corrida, rivais: readonly { nome: string; tempo: number }[], casa: number, semente: number): Inscrito[] {
  const lista: Inscrito[] = rivais.map((r) => {
    const u = (hashSemente(semente, r.nome, "class") % 1000) / 1000 - 0.5
    return { nome: r.nome, eu: false, tempo: r.tempo * (1 + 2 * CORRIDA.espalha * u) }
  })
  lista.sort((a, b) => (a.tempo ?? Infinity) - (b.tempo ?? Infinity))
  lista.splice(Math.max(0, Math.min(lista.length, casa)), 0, { nome: EU, eu: true, tempo: null })
  c.grade = lista
  return lista
}

/** A grade pronta de uma prova marcada (prova.ts), sem classificação: os nomes da pole para trás. */
export function gradeMarcada(c: Corrida, nomes: readonly string[]): Inscrito[] {
  c.grade = nomes.map((nome) => ({ nome, eu: nome === EU, tempo: null }))
  return c.grade
}

/** A casa do jogador na grade (0 = pole). */
export const casaNaGrade = (c: Corrida) => Math.max(0, c.grade.findIndex((g) => g.eu))

/** O verde: a corrida começa a contar daqui, e os cortes também. */
export function largar(c: Corrida, t: number, cortesAgora: number) {
  c.fase = "corrida"; c.inicio = t; c.cortes = -cortesAgora
}

/**
 * Um passo da corrida: `quem` são os metros que cada um já andou desde a largada (a linha é
 * 0, a chegada é voltas·L). Marca a bandeirada de quem passou; a do jogador encerra a prova.
 */
export function passoCorrida(c: Corrida, t: number, L: number, quem: readonly { nome: string; m: number }[], cortesAgora = 0) {
  if (c.inicio === null || (c.fase !== "corrida" && c.fase !== "fim")) return
  for (const q of quem) if (!c.chegada.has(q.nome) && !c.abandono.has(q.nome) && q.m >= c.voltas * L) {
    c.chegada.set(q.nome, t - c.inicio)
    if (q.nome === EU) { c.fase = "fim"; c.cortesNaChegada = cortesAgora }
  }
}

/** Posição do jogador (1 = na frente): conta quem tem mais metros, sem copiar nem ordenar a lista. */
export function posicaoDoJogador(quem: readonly { nome: string; m: number }[]) {
  const eu = quem.find((q) => q.nome === EU)
  if (!eu) return 0
  let p = 1
  for (const q of quem) if (q !== eu && q.m > eu.m) p++
  return p
}

/** A volta em que o jogador está (1..voltas), pelos metros desde a largada. */
export const voltaAtual = (c: Corrida, m: number, L: number) => Math.min(c.voltas, Math.max(1, Math.floor(m / L) + 1))

/** Cortes e passadas do limite desde o verde (congelados na bandeirada). */
export const infracoes = (c: Corrida, cortesAgora: number) => Math.max(0, c.cortes + (c.cortesNaChegada ?? cortesAgora))
/**
 * A primeira infração é a preta e branca (só aviso); as outras e cada ultrapassagem sob amarela somam
 * segundos. Mais o que a direção de prova deu ao jogador (estudo 22).
 */
export const penalidade = (c: Corrida, cortesAgora: number) =>
  (Math.max(0, infracoes(c, cortesAgora) - CORRIDA.advertencias) + c.amarelas) * CORRIDA.penalidade + (c.punicoes?.get(EU) ?? 0)

export interface Resultado { nome: string; eu: boolean; tempo: number; penal: number; estimado: boolean; abandonou: boolean }

/** Saiu de guincho: a prova acabou para ele (se for o jogador, a corrida acaba). */
export function abandonar(c: Corrida, nome: string) {
  if (c.chegada.has(nome)) return
  c.abandono.add(nome)
  if (nome === EU && (c.fase === "corrida" || c.fase === "grade")) c.fase = "fim"
}

// ---------- a direção de prova (estudo 22) ----------
//
// Os rivais agora jogam duro (disputa.ts), e o dono pôs o limite: "eles não podem ficar nessas de se
// bater na sacanagem, ou simplesmente te empurrarem pra fora da grama". O que passa disso leva a
// penalidade de sempre (`CORRIDA.penalidade`, a mesma do corte e do safety car), para bot e jogador:
// - batida forte por trás (acima de `DIRECAO.batida`): a culpa é de quem vem atrás, a não ser que o
//   da frente estivesse freando de teste (aí é dele);
// - jogar o outro para fora: depois de um contato de lado, quem veio para cima do outro leva a culpa
//   se o outro sair do asfalto em até `DIRECAO.fora` s.
// Toque leve de corrida (raspão, encostar no vácuo, roda com roda sem tirar ninguém) não é punido.

export const DIRECAO = {
  /** m/s: batida por trás acima disto é punida (CONTATO.batida de rivais.ts). */
  batida: 6,
  /** m de lado entre os centros abaixo disto: o contato é por trás... */
  porTras: 1.3,
  /** ... ou um à frente do outro em mais que esta fração do comprimento (de quina, por trás). */
  sobrepoe: 0.75,
  /** s depois de um contato de lado em que sair do asfalto conta como "jogado para fora". */
  fora: 1.5,
  /** m/s de lado a mais contra o outro para ser quem veio para cima (abaixo disso, ninguém). */
  veio: 0.3,
  /** s de cada infração. */
  segundos: CORRIDA.penalidade,
}

export type MotivoDirecao = "batida por trás" | "jogou para fora"
export interface InfracaoDirecao { nome: string; vitima: string; motivo: MotivoDirecao; t: number }
export interface Suspeita { autor: string; vitima: string; ate: number }

/** Quem está no contato: o nome (EU para o jogador), o carro e se estava freando de teste. */
export interface NoContato { nome: string; c: Corredor; testando?: boolean }

/** Velocidade de lado do carro (m/s, > 0 para a esquerda da pista). */
function vLado(o: Corredor) {
  const c = o.carro, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return -gx * Math.sin(o.proj.rumo) + gy * Math.cos(o.proj.rumo)
}

/** Só na corrida valendo, e para quem ainda não recebeu a bandeirada. */
const julga = (c: Corrida, nome: string) => c.inicio !== null && c.fase === "corrida" && !c.chegada.has(nome) && !c.abandono.has(nome)

/** Soma a penalidade de `nome`. Devolve a infração (o jogo avisa). */
export function punir(c: Corrida, nome: string, vitima: string, motivo: MotivoDirecao, t: number): InfracaoDirecao {
  c.punicoes ??= new Map()
  c.infracoesDirecao ??= []
  c.punicoes.set(nome, (c.punicoes.get(nome) ?? 0) + DIRECAO.segundos)
  const inf = { nome, vitima, motivo, t }
  c.infracoesDirecao.push(inf)
  return inf
}

/**
 * Um contato novo entre `a` e `b` (rivais.ts `colisoes`, só os `novo`), a `vn` m/s. A batida forte por
 * trás é punida na hora; o contato de lado fica sob suspeita (`vigiarDirecao`). Devolve a infração
 * da hora, se houve.
 */
export function julgarContato(c: Corrida, t: number, L: number, a: NoContato, b: NoContato, vn: number): InfracaoDirecao | null {
  if (!julga(c, a.nome) || !julga(c, b.nome)) return null
  const ds = difS(b.c.proj.s - a.c.proj.s, L), dl = Math.abs(b.c.proj.lado - a.c.proj.lado)
  const comp = (a.c.carro.def.comprimento + b.c.carro.def.comprimento) / 2
  if (dl < DIRECAO.porTras || Math.abs(ds) > DIRECAO.sobrepoe * comp) {
    if (vn <= DIRECAO.batida) return null
    // `tras` bateu em `frente`; freando de teste, a culpa é de quem freou
    const [tras, frente] = ds > 0 ? [a, b] : [b, a]
    return frente.testando ? punir(c, frente.nome, tras.nome, "batida por trás", t) : punir(c, tras.nome, frente.nome, "batida por trás", t)
  }
  // de lado: quem veio para cima do outro (a velocidade de lado de cada um, na direção do outro)
  const s = Math.sign(b.c.proj.lado - a.c.proj.lado), va = s * vLado(a.c), vb = -s * vLado(b.c)
  if (Math.abs(va - vb) < DIRECAO.veio) return null
  const [autor, vitima] = va > vb ? [a, b] : [b, a]
  c.suspeitas ??= []
  // uma suspeita por par: a nova substitui a velha
  const k = c.suspeitas.findIndex((x) => x.autor === autor.nome && x.vitima === vitima.nome)
  if (k >= 0) c.suspeitas[k].ate = t + DIRECAO.fora
  else c.suspeitas.push({ autor: autor.nome, vitima: vitima.nome, ate: t + DIRECAO.fora })
  return null
}

/**
 * A cada passo: quem saiu do asfalto logo depois de um contato de lado faz o autor levar a
 * penalidade. `fora(nome)` diz se o carro inteiro está fora do asfalto (pit.ts foraDoAsfalto). Sem
 * suspeita nenhuma não chama nada (o caso de quase todo passo).
 */
export function vigiarDirecao(c: Corrida, t: number, fora: (nome: string) => boolean): InfracaoDirecao | null {
  const l = c.suspeitas
  if (!l?.length) return null
  let deu: InfracaoDirecao | null = null
  for (let k = l.length - 1; k >= 0; k--) {
    const x = l[k]
    if (t > x.ate || !julga(c, x.autor)) { l.splice(k, 1); continue }
    if (!fora(x.vitima)) continue
    l.splice(k, 1)
    deu = punir(c, x.autor, x.vitima, "jogou para fora", t)
  }
  return deu
}

/**
 * A classificação final: o tempo de cada um mais a penalidade (o corte é só do jogador; a direção
 * de prova pune os dois).
 * Quem ainda não chegou entra com o tempo estimado pelo que falta e a velocidade de agora.
 */
export function resultado(c: Corrida, t: number, L: number, quem: readonly { nome: string; m: number; v: number }[], cortesAgora: number): Resultado[] {
  const ini = c.inicio ?? t, fim = c.voltas * L
  const lista = quem.map((q): Resultado => {
    const eu = q.nome === EU, penal = eu ? penalidade(c, cortesAgora) : (c.punicoes?.get(q.nome) ?? 0), chegou = c.chegada.get(q.nome)
    const tempo = chegou ?? (t - ini) + Math.max(0, fim - q.m) / Math.max(15, q.v)
    const abandonou = c.abandono.has(q.nome)
    return { nome: q.nome, eu, tempo: abandonou ? Infinity : tempo + penal, penal, estimado: chegou === undefined, abandonou }
  })
  // quem abandonou fica atrás de todos, na ordem de quanto andou
  const m = new Map(quem.map((q) => [q.nome, q.m]))
  return lista.sort((a, b) => a.tempo - b.tempo || (m.get(b.nome) ?? 0) - (m.get(a.nome) ?? 0))
}

/** Tempo de corrida como o HUD escreve: 4:12,35 ou 43,98. */
export function tempoCorrida(s: number): string {
  const m = Math.floor(s / 60), r = s - m * 60, seg = r.toFixed(2).replace(".", ",")
  return m ? `${m}:${r < 10 ? "0" : ""}${seg}` : seg
}
