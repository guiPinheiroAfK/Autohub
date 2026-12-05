// AutoDash V4 — o protótipo jogável: laço em passo fixo, teclado, fantasma salvo e desenho.
import { ACERTOS, ACERTO_PADRAO, type Acerto } from "./acertos"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Comando, HZ, deriva, fracaoDoLimite, velocidade } from "./carro"
import { AJUDAS_PADRAO, type Ajudas, type Teclas, lerRoda, lerTeclas, novaRodaMarcha, novoControle } from "./controle"
import { type Analogico, LeitorPad } from "./gamepad"
import { dica, trechosDe } from "./engenheiro"
import { ESCALA, decidirEscala, novaEscala } from "./escala"
import { desenharHud } from "./hud"
import { type Largada, novaLargada, passoLargada, presa } from "./largada"
import { MEDALHAS, type Medalha, ganhou } from "./medalhas"
import { NIVEIS, NOME_NIVEL, type Nivel, fatorPara, temposDosRivais } from "./ritmo"
import { PINTURAS } from "./modelo"
import { lerVisual, salvarVisual } from "./visual"
import { CONTATO, RIVAIS, type Rival, type Toque, colisoes, novosRivais, passoRivais } from "./rivais"
import { hashSemente, spotter, tocou } from "./disputa"
import { type Fantasma, type Mundo, RESGATE, novoMundo, passoMundo, piso, poseDoFantasma, resgatar, tempoDaVolta } from "./mundo"
import { PASSO, PISTAS, montarPista } from "./pista"
import { Cena3D } from "./render3d"
import { SomMotor, descreverMotor } from "./som"
import { CARROS, CARRO_PADRAO, type CarroV4 } from "./carros"
import { type Setores, cruzarLinha, novosSetores, passoSetores, zerarVolta } from "./setores"
import { type Telemetria, descartarVolta, fecharVolta, gravar, lerVolta, novaTelemetria } from "./telemetria"
import { VENTO_PADRAO } from "./vento"

// chaves novas: nada dos recordes e fantasmas da física antiga vale aqui. O número
// da física sobe quando ela muda (2: marchas e ajustes do playtest de 04/12;
// 3: asa e mais aderência, rodada 5; 4: vento; 5: pneu e asa de GT3, "falta ângulo";
// 6: relevo da Serra, rampa e peso na crista e no vale, e a chicane nova;
// 7: muro pelos quatro cantos, com impulso e atrito, sem prender quem raspa).
const FISICA = 7
const chaveFantasma = (pista: string, carro: string) => `autodash_v4_fantasma:f${FISICA}:${pista}:${carro}`
const chaveTelemetria = (pista: string, carro: string) => `autodash_v4_telemetria:f${FISICA}:${pista}:${carro}`

function lerFantasmaSalvo(k: string): Fantasma | null {
  try {
    const f = JSON.parse(localStorage.getItem(k) ?? "null") as Fantasma | null
    return f && f.tempo > 0 && Array.isArray(f.x) && f.x.length > 10 && f.x.length === f.s?.length ? f : null
  } catch { return null }
}

// carro escolhido (carros.ts): física e som juntos. A chave antiga do motor (só o som,
// autodash_v4_motor) não vale mais: o som agora vem do carro.
const CHAVE_CARRO = "autodash_v4_carro"
function lerCarro(): CarroV4 {
  try { const id = localStorage.getItem(CHAVE_CARRO); return CARROS.find((c) => c.id === id) ?? CARRO_PADRAO } catch { return CARRO_PADRAO }
}
/** A física do carro: o CARCARÁ usa o acerto do laboratório (U); os outros, a própria. */
const defDe = (carro: CarroV4, acerto: Acerto) => (carro === CARRO_PADRAO ? acerto.def : carro.def)

const CHAVE_PISTA = "autodash_v4_pista"
function lerPista() {
  try { const salvo = localStorage.getItem(CHAVE_PISTA), id = salvo === "serra" ? "serra-longa" : salvo; return PISTAS.find((p) => p.id === id) ?? PISTAS[0] } catch { return PISTAS[0] }
}

const CHAVE_CAMBIO = "autodash_v4_cambio"
function lerSequencial(): boolean {
  try { return localStorage.getItem(CHAVE_CAMBIO) === "sequencial" } catch { return false }
}

// chave nova (05/12): o padrão virou o Motor atrás + aderência, escolhido nas voltas
// do dono; quem tinha outro salvo começa nele e troca com U
const CHAVE_ACERTO = "autodash_v4_acerto2"
function lerAcerto(): Acerto {
  try { const id = localStorage.getItem(CHAVE_ACERTO); return ACERTOS.find((a) => a.id === id) ?? ACERTO_PADRAO } catch { return ACERTO_PADRAO }
}

/**
 * Voltas guardadas no navegador a cada volta fechada (playtest de 05/12: o dono fez
 * todas as voltas e quase perdeu tudo sem apertar Y). Ficam as últimas `MAX_VOLTAS`;
 * Y baixa todas. Números arredondados para caber no armazenamento.
 */
const CHAVE_VOLTAS = "autodash_v4_voltas"
const MAX_VOLTAS = 40
type RegistroVolta = { pista: string; acerto: string; quando: string; sequencial: boolean; ajudas: Ajudas; erros: { s: number; erro: string }[]; volta: Telemetria["ultima"] }
function lerVoltasGuardadas(): RegistroVolta[] {
  try { const l = JSON.parse(localStorage.getItem(CHAVE_VOLTAS) ?? "[]"); return Array.isArray(l) ? l : [] } catch { return [] }
}
const arredondar = (_k: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)

/** Câmera escolhida (C): o dono prefere a do capô, então ela fica salva. */
const CHAVE_CAMERA = "autodash_v4_camera"
const CHAVE_RETROVISOR = "autodash_v4_retrovisor"
function lerCamera(): number {
  try { const n = Number(localStorage.getItem(CHAVE_CAMERA)); return n >= 1 && n <= 3 ? n : 0 } catch { return 0 }
}

/**
 * Histórico geral (pedido do dono, 05/12): um resumo de toda volta fechada, de todas as
 * visitas, para ver a curva de aprendizado e não confundir "o acerto é melhor" com "eu
 * já treinei nele". Pequeno (~150 bytes por volta); guarda até `MAX_HISTORICO`.
 */
const CHAVE_HISTORICO = "autodash_v4_historico"
const MAX_HISTORICO = 3000
export interface ResumoVolta {
  quando: string; sessao: string; ordem: number // ordem: nª volta desta visita
  pista: string; acerto: string; tempo: number; valida: boolean
  grama: number; avisos: number; sequencial: boolean; camera: number
}
function lerHistorico(): ResumoVolta[] {
  try { const l = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) ?? "[]"); return Array.isArray(l) ? l : [] } catch { return [] }
}

const CHAVE_RIVAIS = "autodash_v4_rivais"
/** Nível dos rivais (ritmo.ts), ou null sem rivais. "1" era o liga antigo: vira tranquilos. */
function lerNivelRivais(): Nivel | null {
  try {
    const v = localStorage.getItem(CHAVE_RIVAIS)
    return v === "0" ? null : NIVEIS.includes(v as Nivel) ? (v as Nivel) : "tranquilos"
  } catch { return "tranquilos" }
}

/** Só para medir no dev server: semente fixa dos rivais (sem ela, cada corrida tem a sua). */
const CHAVE_SEMENTE = "autodash_v4_semente"
function lerSemente(): number | null {
  try { const v = localStorage.getItem(CHAVE_SEMENTE); return v === null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v) } catch { return null }
}

const MAX_PASSOS = HZ / 4 // no máximo 0,25 s de física por quadro (aba voltando do fundo)

export class JogoV4 {
  private pista = montarPista(lerPista())
  private acerto = lerAcerto()
  private carro = lerCarro()
  private def = defDe(this.carro, this.acerto)
  private mundo: Mundo
  private cena: Cena3D
  private hud: CanvasRenderingContext2D
  private ct = novoControle()
  private teclas: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
  private ajudas: Ajudas = { ...AJUDAS_PADRAO }
  private fantasmaLigado = true
  private pausado = false
  private mostrarAjuda = true
  private mostrarFps = false
  private raf = 0
  private ultimoT = 0
  private sobra = 0
  private paradoT = 0
  private quadros: number[] = []
  private custo: number[] = []
  // escala automática (escala.ts): uma janela de intervalos entre quadros e de `custo`;
  // vale para a visita toda (troca de pista e de acerto não volta a 1)
  private janelaIntervalo: number[] = []
  private janelaCusto: number[] = []
  private escala = novaEscala()
  private retroAuto = true // o automático ainda pode desligar o retrovisor (uma vez só)
  private freando = false
  private gas = 0
  private cmd: Comando | null = null           // último comando mandado ao carro (painel de teclas)
  private acao: { nome: string; t: number } | null = null // última tecla de ação, pisca no painel
  private mostrarTeclas = true
  private som: SomMotor | null = null
  /** Receita do desenho do carro atual (visual.ts), salva por carro; a pintura (V) mora nela. */
  private get visual() { return lerVisual(this.carro.id) }
  private aviso: { titulo: string; linha: string; t: number } | null = null
  private chave: string
  private chaveTel: string
  /** Telemetria da volta atual, da última e da melhor (J mostra o gráfico). */
  telemetria: Telemetria
  private mostrarTelemetria = false
  private setores: Setores
  /** Só para medir no dev server: um piloto que substitui o teclado (null = teclado). */
  autopiloto: ((w: Mundo) => Comando) | null = null
  private fimVolta: { tempo: number; valida: boolean; melhor: boolean; medalha: Medalha | null; t: number } | null = null
  /** Frase do engenheiro sobre a última volta (fica 6 s) e as chaves das últimas dicas. */
  private dicaEng: { frase: string; ganhou: boolean; t: number } | null = null
  private dicasRecentes: string[] = []
  /** Semáforo da largada (null depois que já mostrou a reação). */
  largada: Largada | null = novaLargada()
  private leitorPad = new LeitorPad()
  private nivelRivais = lerNivelRivais()
  private sequencial = lerSequencial()
  rivais: Rival[] = []
  /**
   * Semente da corrida dos rivais (disputa.ts): a mesma semente dá a mesma corrida. Cada
   * corrida (recomeçar, O, N, X) sorteia a sua pelo número da corrida; `semente` fixa uma
   * (dev server: chave autodash_v4_semente).
   */
  semente: number | null = lerSemente()
  private corridas = 0
  /** Por par de carros, há quanto tempo não se tocam (colisoes, um evento por contato). */
  private longe: number[] = []
  /** O contato do jogador com um rival neste passo (faísca e raspagem quando não há muro). */
  private toqueCarro: Toque | null = null
  private roda = novaRodaMarcha()
  /** Voltas fechadas (desta visita e das anteriores, guardadas no navegador); Y baixa um arquivo para estudar. */
  private voltasSessao: RegistroVolta[] = lerVoltasGuardadas()
  private historico: ResumoVolta[] = lerHistorico()
  private readonly sessao = new Date().toISOString()
  private ordem = 0
  private pad: Analogico | null = null
  private readonly onKey: (e: KeyboardEvent) => void
  private readonly onResize: () => void
  private readonly onRoda: (e: WheelEvent) => void
  private readonly gl: HTMLCanvasElement
  private readonly caixa: HTMLElement

  // campos explícitos: `erasableSyntaxOnly` proíbe propriedades no construtor
  constructor(gl: HTMLCanvasElement, hud: HTMLCanvasElement, caixa: HTMLElement) {
    this.gl = gl
    this.caixa = caixa
    this.chave = chaveFantasma(this.pista.def.id, this.def.id)
    this.chaveTel = chaveTelemetria(this.pista.def.id, this.def.id)
    this.telemetria = this.lerTelemetria()
    this.setores = novosSetores(this.pista.comprimento)
    this.mundo = this.novo(lerFantasmaSalvo(this.chave))
    this.cena = new Cena3D(gl, this.pista, this.def, this.visual)
    this.cena.modoCamera = lerCamera()
    try { this.cena.retrovisorLigado = localStorage.getItem(CHAVE_RETROVISOR) !== "0" } catch { /* liga */ }
    this.criarRivais()
    this.hud = hud.getContext("2d")!
    this.onKey = (e) => this.tecla(e)
    this.onResize = () => this.ajustar()
    this.onRoda = (e) => {
      e.preventDefault() // a página não rola enquanto se joga
      const d = lerRoda(this.roda, e.deltaY, e.deltaMode, performance.now() / 1000)
      if (d) { this.trocarMarcha(d); this.acao = { nome: d > 0 ? "RODA ↑" : "RODA ↓", t: performance.now() } }
    }
    addEventListener("keydown", this.onKey)
    addEventListener("keyup", this.onKey)
    addEventListener("resize", this.onResize)
    this.caixa.addEventListener("wheel", this.onRoda, { passive: false })
    this.ajustar()
    this.raf = requestAnimationFrame((t) => this.quadro(t))
  }

  private ajustar() {
    const r = this.caixa.getBoundingClientRect()
    const w = Math.max(320, Math.round(r.width)), h = Math.max(180, Math.round(r.height))
    this.cena.tamanho(w, h)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const hc = this.hud.canvas
    hc.width = Math.round(w * dpr); hc.height = Math.round(h * dpr)
  }

  private tecla(e: KeyboardEvent) {
    const desce = e.type === "keydown", k = e.key.toLowerCase()
    // o navegador só deixa tocar som depois de um gesto: o motor nasce na primeira tecla,
    // qualquer uma (antes só nas de ação, e quem só pilotava nunca ouvia nada)
    if (desce && !this.som) { try { this.som = new SomMotor(this.carro.motor) } catch { /* sem Web Audio: segue mudo */ } }
    const mapa: Record<string, keyof Teclas> = { a: "esq", arrowleft: "esq", d: "dir", arrowright: "dir", w: "gas", arrowup: "gas", s: "freio", arrowdown: "freio", shift: "mao", " ": "mao" }
    if (mapa[k]) { this.teclas[mapa[k]] = desce; e.preventDefault(); return }
    // Tab segurado: olha para trás (vê o carro de frente); solta, volta
    if (k === "tab") { this.cena.olharTras = desce; e.preventDefault(); return }
    if (!desce || e.repeat) return
    const NOMES: Record<string, string> = { escape: "ESC", p: "P", r: "R", enter: "ENTER", c: "C", g: "G", t: "T", b: "B", k: "K", h: "H", f: "F", m: "M", n: "N", v: "V", i: "I", l: "L", j: "J", o: "O", x: "X", q: "Q", e: "E", z: "Z", u: "U", y: "Y", "1": "1" }
    if (NOMES[k]) this.acao = { nome: NOMES[k], t: performance.now() }
    if (k === "escape" || k === "p") this.pausado = !this.pausado
    else if (k === "r") { resgatar(this.mundo); this.paradoT = 0 }
    else if (k === "enter") this.recomecar()
    else if (k === "c") this.trocarCamera()
    else if (k === "g") this.fantasmaLigado = !this.fantasmaLigado
    else if (k === "t") this.ajudas.tc = !this.ajudas.tc
    else if (k === "b") this.ajudas.abs = !this.ajudas.abs
    else if (k === "k") this.ajudas.contra = !this.ajudas.contra
    else if (k === "h") this.mostrarAjuda = !this.mostrarAjuda
    else if (k === "f") this.mostrarFps = !this.mostrarFps
    else if (k === "m") this.som?.alternar()
    else if (k === "n") this.trocarCarro()
    else if (k === "v") this.trocarPintura()
    else if (k === "j") this.mostrarTelemetria = !this.mostrarTelemetria
    else if (k === "o") {
      // pista livre → tranquilos → páreo → difíceis → pista livre
      const i = this.nivelRivais === null ? -1 : NIVEIS.indexOf(this.nivelRivais)
      this.nivelRivais = i + 1 < NIVEIS.length ? NIVEIS[i + 1] : null
      try { localStorage.setItem(CHAVE_RIVAIS, this.nivelRivais ?? "0") } catch { /* só nesta visita */ }
      this.recomecar()
      this.aviso = { titulo: this.nivelRivais ? `Rivais ${NOME_NIVEL[this.nivelRivais]}` : "Pista livre", linha: "O troca o nível (recomeça a volta)", t: performance.now() }
    }
    else if (k === "x") this.trocarPista()
    else if (k === "u") this.trocarAcerto()
    else if (k === "y") this.baixarVoltas()
    else if (k === "e") this.trocarMarcha(1)
    else if (k === "q") this.trocarMarcha(-1)
    else if (k === "z" && this.sequencial) this.usarSequencial(false)
    else if (k === "i") this.mostrarTeclas = !this.mostrarTeclas
    else if (k === "l") this.cena.linhaVisivel = !this.cena.linhaVisivel
    else if (k === "1") {
      this.cena.retrovisorLigado = !this.cena.retrovisorLigado
      try { localStorage.setItem(CHAVE_RETROVISOR, this.cena.retrovisorLigado ? "1" : "0") } catch { /* só nesta visita */ }
    }
  }

  /** Controle: comando analógico do quadro e os botões de ação (pausa, resgate...). */
  private lerPad() {
    const { cmd, acoes } = this.leitorPad.ler()
    this.pad = cmd
    if (this.leitorPad.ativo && !this.som) { try { this.som = new SomMotor(this.carro.motor) } catch { /* sem Web Audio */ } }
    for (const a of acoes) {
      if (a === "pausa") this.pausado = !this.pausado
      else if (a === "resgate") { resgatar(this.mundo); this.paradoT = 0 }
      else if (a === "camera") this.trocarCamera()
      else if (a === "recomeca") this.recomecar()
      else if (a === "sobe") this.trocarMarcha(1)
      else if (a === "reduz") this.trocarMarcha(-1)
    }
  }

  /**
   * N: próximo carro (carros.ts): troca a física e o som juntos. Cada carro tem recordes e
   * fantasma próprios; recomeça do grid. Fica salvo para a próxima visita. Cada carro tem
   * as suas medalhas em cada pista (medalhas.ts).
   */
  private trocarCarro() {
    this.carro = CARROS[(CARROS.indexOf(this.carro) + 1) % CARROS.length]
    this.def = defDe(this.carro, this.acerto)
    try { localStorage.setItem(CHAVE_CARRO, this.carro.id) } catch { /* vale só nesta visita */ }
    this.som?.trocarMotor(this.carro.motor)
    this.remontar()
    const d = descreverMotor(this.carro.motor)
    this.aviso = { titulo: `Carro: ${this.carro.nome}`, linha: `${this.carro.resumo} · N troca`, t: performance.now() }
    console.info(`[V4] carro ${this.carro.nome} (${this.def.id}) · motor ${d.nome}${d.credito ? ` (${d.credito})` : ""}`)
  }

  /** Nome do que está na pista para os registros: o acerto, no CARCARÁ; o carro, nos outros. */
  private get idAcerto() { return this.carro === CARRO_PADRAO ? this.acerto.id : this.carro.id }

  /** V: próxima pintura. Fica salva para a próxima visita. */
  private trocarPintura() {
    const v = this.visual
    v.pintura = (v.pintura + 1) % PINTURAS.length
    salvarVisual(this.carro.id, v)
    this.cena.pintura(v.pintura)
    this.aviso = { titulo: `Pintura: ${PINTURAS[v.pintura].nome}`, linha: "V troca", t: performance.now() }
  }

  private lerTelemetria(): Telemetria {
    let salva = null
    try { salva = lerVolta(localStorage.getItem(this.chaveTel)) } catch { /* sem armazenamento */ }
    return novaTelemetria(salva)
  }

  /**
   * X: próxima pista. Cada pista tem o seu fantasma, telemetria e medalhas; a cena 3D é
   * montada de novo (o cenário depende do traçado). Fica salva para a próxima visita.
   */
  private trocarPista() {
    const i = PISTAS.findIndex((p) => p.id === this.pista.def.id)
    const def = PISTAS[(i + 1) % PISTAS.length]
    try { localStorage.setItem(CHAVE_PISTA, def.id) } catch { /* vale só nesta visita */ }
    this.pista = montarPista(def)
    this.remontar()
    this.aviso = { titulo: def.nome, linha: `${(this.pista.comprimento / 1000).toFixed(2).replace(".", ",")} km · X troca de pista`, t: performance.now() }
  }

  /** C: próxima câmera (atrás, capô, longe, dentro). Fica salva para a próxima visita. */
  private trocarCamera() {
    this.cena.modoCamera = (this.cena.modoCamera + 1) % 4
    this.aviso = { titulo: `Câmera: ${["atrás", "capô", "longe", "dentro do carro"][this.cena.modoCamera]}`, linha: "C troca · Tab segurado olha para trás · 1 retrovisor", t: performance.now() }
    try { localStorage.setItem(CHAVE_CAMERA, String(this.cena.modoCamera)) } catch { /* só nesta visita */ }
  }

  /** Monta tudo de novo para a pista e o acerto atuais (cena, mundo, recordes, largada). */
  private remontar() {
    this.chave = chaveFantasma(this.pista.def.id, this.def.id)
    this.chaveTel = chaveTelemetria(this.pista.def.id, this.def.id)
    this.telemetria = this.lerTelemetria()
    this.setores = novosSetores(this.pista.comprimento)
    this.dicaEng = null; this.dicasRecentes = []
    const { modoCamera, linhaVisivel, retrovisorLigado } = this.cena
    this.cena.destruir()
    this.cena = new Cena3D(this.gl, this.pista, this.def, this.visual)
    this.cena.modoCamera = modoCamera; this.cena.linhaVisivel = linhaVisivel; this.cena.retrovisorLigado = retrovisorLigado
    this.cena.escala = this.escala.escala
    this.janelaIntervalo.length = this.janelaCusto.length = 0 // montar a cena pesa: não conta
    this.ajustar()
    this.mundo = this.novo(lerFantasmaSalvo(this.chave))
    this.fimVolta = null
    this.ct = novoControle()
    this.largada = novaLargada()
    this.criarRivais()
  }

  /**
   * U: próximo acerto do laboratório (ESTUDO-CURVA-V4.md). Cada um tem recordes e
   * fantasma próprios; recomeça do grid. Fica salvo para a próxima visita.
   */
  private trocarAcerto() {
    if (this.carro !== CARRO_PADRAO) { this.aviso = { titulo: "Acertos são do CARCARÁ", linha: "N troca de carro", t: performance.now() }; return }
    this.acerto = ACERTOS[(ACERTOS.indexOf(this.acerto) + 1) % ACERTOS.length]
    this.def = this.acerto.def
    try { localStorage.setItem(CHAVE_ACERTO, this.acerto.id) } catch { /* só nesta visita */ }
    this.remontar()
    this.aviso = { titulo: `Acerto: ${this.acerto.nome}`, linha: `${this.acerto.resumo} · U troca`, t: performance.now() }
  }

  /** Onde as rodas estão agora, para a telemetria: 0 asfalto, 1 zebra, 2 grama, 3 brita. */
  private chao(): number {
    const p = piso(this.mundo)
    return p.brita > 0 ? 3 : p.grama > 0 ? 2 : p.zebra > 0 ? 1 : 0
  }

  /** Y: baixa um arquivo com as voltas desta visita (o que a mão e o pneu fizeram), para estudar. */
  private baixarVoltas() {
    if (!this.voltasSessao.length) { this.aviso = { titulo: "Nenhuma volta ainda", linha: "Feche uma volta e aperte Y de novo", t: performance.now() }; return }
    const dados = { jogo: "autodash-v4", passoMetros: 5, salvoEm: new Date().toISOString(), voltas: this.voltasSessao, historico: this.historico }
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados, arredondar)], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url; a.download = `autodash-voltas-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    this.aviso = { titulo: `${this.voltasSessao.length} volta(s) salvas`, linha: "Arquivo na pasta Downloads (as voltas seguem guardadas aqui)", t: performance.now() }
  }

  /** E/Q (ou RB/LB): pede uma marcha; o primeiro pedido liga o sequencial. */
  private trocarMarcha(d: 1 | -1) {
    if (!this.sequencial) this.usarSequencial(true)
    this.mundo.carro.cambio.pedido = d
  }

  /** Sequencial (o jogador troca) ou automático. Fica salvo para a próxima visita. */
  private usarSequencial(sim: boolean) {
    this.sequencial = sim
    this.mundo.carro.cambio.manual = sim
    try { localStorage.setItem(CHAVE_CAMBIO, sim ? "sequencial" : "automatico") } catch { /* só nesta visita */ }
    this.aviso = sim
      ? { titulo: "Câmbio sequencial", linha: "E sobe · Q reduz (RB/LB no controle) · Z volta ao automático", t: performance.now() }
      : { titulo: "Câmbio automático", linha: "E ou Q liga o sequencial de novo", t: performance.now() }
  }

  /** Mundo novo com o vento do jogo (os testes de critério correm sem vento). */
  private novo(fantasma: Fantasma | null): Mundo {
    const w = novoMundo(this.pista, this.def, fantasma)
    w.vento = VENTO_PADRAO
    w.carro.cambio.manual = this.sequencial
    return w
  }

  /**
   * Rivais do zero (O troca o nível; recomeçar também os põe de volta no lugar). Cada um é
   * pedido em tempo de volta contra o recorde do jogador neste carro e pista, ou o ouro se
   * ainda não houver recorde (ritmo.ts). Sem tabela (acerto do laboratório), o fator fixo.
   */
  private criarRivais() {
    const nivel = this.nivelRivais, pista = this.pista.def.id, carro = this.carro.id
    const ref = this.mundo.melhor ?? MEDALHAS[pista]?.[carro]?.ouro ?? null
    const naTabela = this.def === this.carro.def && ref !== null
    const quais = nivel && naTabela
      ? temposDosRivais(nivel, ref, RIVAIS.length).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(pista, carro, T) ?? RIVAIS[k].fator }))
      : RIVAIS
    const semente = this.semente ?? hashSemente(pista, carro, ++this.corridas)
    this.rivais = nivel ? novosRivais(this.pista, this.def, quais, semente) : []
    this.longe = []; this.toqueCarro = null
    this.cena.montarRivais(this.rivais.map((r) => ({ nome: r.nome, pintura: r.pintura })))
  }

  private recomecar() {
    this.criarRivais()
    descartarVolta(this.telemetria)
    zerarVolta(this.setores)
    this.fimVolta = null
    this.dicaEng = null
    this.mundo = this.novo(this.mundo.fantasma)
    this.ct = novoControle()
    this.largada = novaLargada()
    this.cena.limparMarcas()
  }

  /** Avança a física `n` passos (usado pelo laço e pelas medidas). */
  passos(n: number) {
    const dt = 1 / HZ
    for (let i = 0; i < n; i++) {
      let cmd = this.autopiloto ? this.autopiloto(this.mundo) : lerTeclas(this.ct, this.teclas, this.mundo.carro, this.ajudas, dt, this.pad)
      const segura = this.passoLargada(dt, cmd.gas)
      if (segura) { cmd = { ...cmd, freio: 1 }; this.mundo.carro.cambio.re = false } // preso no freio até as luzes apagarem (o gás só ronca); a ré não engata no grid
      this.freando = cmd.freio > 0.05
      this.gas = cmd.gas
      this.cmd = cmd
      const w = this.mundo, antes = w.voltaIni, sAntes = w.proj.s, melhorAntes = w.melhor
      passoMundo(w, cmd)
      if (this.rivais.length && !segura) this.passoRivais(dt)
      if (w.voltaIni !== antes) this.cruzouLinha(antes !== null, melhorAntes)
      else if (passoSetores(this.setores, sAntes, w.proj.s, w.t, w.invalida)?.cor === "roxo") this.som?.aviso("roxo")
      if (w.voltaIni !== null) {
        const c = w.carro
        // logo depois da linha a projeção ainda pode cair no fim da volta (como no fantasma):
        // sem isto o primeiro passo gravava o metro ~1800 e a volta inteira era ignorada
        const tv = w.t - w.voltaIni, sv = w.proj.s > this.pista.comprimento / 2 && tv < 3 ? 0 : w.proj.s
        gravar(this.telemetria, { s: sv, kmh: velocidade(c) * 3.6, gas: cmd.gas, freio: cmd.freio, marcha: c.cambio.marcha, derivaGraus: Math.abs(deriva(c)) * 180 / Math.PI, volante: cmd.volante, roda: fracaoDoLimite(c), usoF: c.usoF, usoR: c.usoR, t: tv, lado: w.proj.lado, chao: this.chao() })
      }
      if (this.mundo.recorde && this.mundo.fantasma) {
        try { localStorage.setItem(this.chave, JSON.stringify(this.mundo.fantasma)) } catch { /* sem armazenamento: vale só nesta visita */ }
      }
    }
  }

  /** Rivais andam e batem: entre eles e com o jogador (a batida não invalida a volta). */
  private passoRivais(dt: number) {
    const w = this.mundo, rs = this.rivais
    passoRivais(rs, this.pista, w.vento ? w.ar : null, dt, [w])
    this.toqueCarro = null
    if (!rs.length) return
    // um evento por contato (ou um toque forte no meio dele), como no muro; o rival tocado
    // fica cauteloso um instante (disputa.ts)
    for (const t of colisoes([w.carro, ...rs.map((r) => r.carro)], this.longe, dt)) {
      const forte = t.novo || t.vn > CONTATO.raspao
      for (const k of [t.a, t.b]) {
        if (k === 0) {
          if (forte) w.impacto = Math.max(w.impacto, t.vn)
          if (!this.toqueCarro || t.raspa > this.toqueCarro.raspa) this.toqueCarro = t
        } else {
          const r = rs[k - 1]
          if (forte) r.impacto = Math.max(r.impacto, t.vn)
          if (t.novo && t.tipo !== "raspao") tocou(r.mente)
        }
      }
    }
  }

  /** Semáforo: avança, toca os sons e diz se o carro ainda fica preso. */
  private passoLargada(dt: number, gas: number): boolean {
    const l = this.largada
    if (!l) return false
    for (const e of passoLargada(l, dt, gas)) {
      if (e.tipo === "luz") this.som?.semaforo("luz")
      else if (e.tipo === "apagou") this.som?.semaforo("vai")
      else {
        if (e.perfeita) this.som?.semaforo("perfeita")
        console.info(`[V4] largada: reação ${e.reacao.toFixed(3)} s${e.perfeita ? " (perfeita)" : ""}`)
      }
    }
    // o letreiro some 2,5 s depois da reação (ou 8 s depois de apagar, se ninguém acelerou)
    const desde = l.apagouEm === null ? 0 : l.t - l.apagouEm
    if ((l.reacao !== null && desde - l.reacao > 2.5) || desde > 8) this.largada = null
    return presa(l)
  }

  /** O rival mais perto, à frente e atrás na pista (metros ao longo da volta). */
  private vizinhos() {
    const w = this.mundo, L = this.pista.comprimento
    let frente: { nome: string; m: number } | null = null, tras: { nome: string; m: number } | null = null
    for (const r of this.rivais) {
      const ds = (r.proj.s - w.proj.s + L) % L
      if (ds < L / 2) { if (!frente || ds < frente.m) frente = { nome: r.nome, m: ds } }
      else if (!tras || L - ds < tras.m) tras = { nome: r.nome, m: L - ds }
    }
    return { frente, tras }
  }

  /** O ronco do rival mais perto: distância, quanto se aproxima e de que lado está. */
  private somDoRival() {
    const c = this.mundo.carro
    let melhor: Rival | null = null, d2 = Infinity
    for (const r of this.rivais) { const d = (r.carro.x - c.x) ** 2 + (r.carro.y - c.y) ** 2; if (d < d2) { d2 = d; melhor = r } }
    if (!melhor || d2 > 120 * 120) return null
    const r = melhor.carro, d = Math.sqrt(d2) || 1
    const ux = (r.x - c.x) / d, uy = (r.y - c.y) / d
    const vel = (k: typeof c) => ({ x: k.vx * Math.cos(k.psi) - k.vy * Math.sin(k.psi), y: k.vx * Math.sin(k.psi) + k.vy * Math.cos(k.psi) })
    const vr = vel(r), vc = vel(c)
    const aproxima = -((vr.x - vc.x) * ux + (vr.y - vc.y) * uy)
    // lado: de que lado do meu carro (direita > 0)
    const lado = -(-Math.sin(c.psi) * ux + Math.cos(c.psi) * uy)
    return { rpm: r.cambio.rpm, dist: d, aproxima, lado }
  }

  /**
   * Passou pela linha: fecha a volta da telemetria (a primeira, saindo do grid, só
   * começa a gravar) e deixa uma linha no console, o registro da sessão.
   */
  private cruzouLinha(fechou: boolean, melhorAntes: number | null) {
    const w = this.mundo
    const sv = cruzarLinha(this.setores, w.voltaIni!, fechou ? w.ultima : null, w.ultimaValida)
    if (!fechou || w.ultima === null) { descartarVolta(this.telemetria); return }
    const medalha = w.ultimaValida ? ganhou(this.pista.def.id, this.carro.id, melhorAntes, w.ultima) : null
    this.fimVolta = { tempo: w.ultima, valida: w.ultimaValida, melhor: sv.melhor, medalha, t: w.t }
    this.som?.aviso(medalha || sv.melhor ? "melhor" : sv.setor?.cor === "roxo" ? "roxo" : "volta")
    const refEng = this.telemetria.melhor // a melhor antes desta volta: a régua do engenheiro
    const recorde = fecharVolta(this.telemetria, w.ultima, w.ultimaValida)
    this.falarEngenheiro(refEng)
    if (recorde) { try { localStorage.setItem(this.chaveTel, JSON.stringify(this.telemetria.melhor)) } catch { /* só nesta visita */ } }
    const desde = w.t - w.ultima
    const erros = w.eventos.filter((e) => e.t >= desde).map((e) => e.erro)
    this.voltasSessao.push({
      pista: this.pista.def.id, acerto: this.idAcerto, quando: new Date().toISOString(), sequencial: this.sequencial, ajudas: { ...this.ajudas },
      erros: w.eventos.filter((e) => e.t >= desde).map((e) => ({ s: Math.round(e.s), erro: e.erro })), volta: this.telemetria.ultima,
    })
    if (this.voltasSessao.length > MAX_VOLTAS) this.voltasSessao.splice(0, this.voltasSessao.length - MAX_VOLTAS)
    try { localStorage.setItem(CHAVE_VOLTAS, JSON.stringify(this.voltasSessao, arredondar)) } catch { /* cheio: fica só nesta visita */ }
    const ult = this.telemetria.ultima
    this.historico.push({
      quando: new Date().toISOString(), sessao: this.sessao, ordem: ++this.ordem, pista: this.pista.def.id, acerto: this.idAcerto,
      tempo: Math.round(w.ultima * 1000) / 1000, valida: w.ultimaValida, grama: (ult?.chao ?? []).filter((x) => x >= 2).length * 5,
      avisos: erros.length, sequencial: this.sequencial, camera: this.cena.modoCamera,
    })
    if (this.historico.length > MAX_HISTORICO) this.historico.splice(0, this.historico.length - MAX_HISTORICO)
    try { localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(this.historico)) } catch { /* cheio: fica só nesta visita */ }
    console.info(`[V4] ${this.pista.def.id} ${this.idAcerto} volta ${w.ultima.toFixed(3)} s${w.ultimaValida ? "" : " (inválida)"}${recorde ? " · melhor" : ""}${erros.length ? ` · ${erros.join(", ")}` : ""}`)
  }

  /**
   * O engenheiro compara a volta que fechou com a melhor de antes e deixa uma frase no
   * HUD. Só voltas válidas e só com uma melhor para comparar; roda uma vez por volta.
   */
  private falarEngenheiro(ref: Telemetria["melhor"]) {
    const ult = this.telemetria.ultima
    this.dicaEng = null
    if (!ult || !ult.valida || !ref) return
    const d = dica(ult, ref, trechosDe(this.pista.curvas, PASSO), this.dicasRecentes)
    if (!d) return
    this.dicasRecentes = [...this.dicasRecentes, d.chave].slice(-2)
    this.dicaEng = { frase: d.frase, ganhou: d.ganhou, t: this.mundo.t }
    console.info(`[V4] engenheiro: ${d.frase}`)
  }

  /** Desenha o quadro atual (3D + HUD). Devolve os ms gastos. */
  desenhar(dt: number): number {
    const t0 = performance.now()
    const w = this.mundo, tv = tempoDaVolta(w)
    const pose = this.fantasmaLigado && w.fantasma && tv !== null ? poseDoFantasma(w.fantasma, tv) : null
    this.cena.luzesLargada(this.largada && !this.largada.apagou ? this.largada.acesas : 0)
    this.cena.desenharRivais(this.rivais.map((r) => r.carro), dt, this.rivais.map((r) => r.proj.i))
    this.cena.desenhar(w.carro, this.freando, pose, dt, w.proj.i)
    const hc = this.hud.canvas
    // sugere o [R] quando o carro está parado fora do traçado
    desenharHud(this.hud, hc.width, hc.height, w, {
      ajudas: this.ajudas, fantasmaLigado: this.fantasmaLigado, pausado: this.pausado,
      ajuda: this.mostrarAjuda || this.paradoT > RESGATE.parado,
      fps: this.mostrarFps ? 1000 / media(this.quadros) : null, msPorQuadro: media(this.custo),
      teclas: this.mostrarTeclas ? {
        apertadas: this.teclas, cmd: this.cmd,
        acao: this.acao && performance.now() - this.acao.t < 800 ? this.acao.nome : null,
      } : null,
      telemetria: this.mostrarTelemetria ? this.telemetria : null,
      setores: this.setores,
      controle: this.leitorPad.ativo && this.pad !== null,
      rivais: this.rivais.map((r) => ({ x: r.carro.x, y: r.carro.y, cor: PINTURAS[r.pintura].corpo })),
      vizinhos: this.rivais.length ? this.vizinhos() : null,
      spotter: this.rivais.length ? spotter(w.carro, this.rivais.map((r) => r.carro)) : null,
      fimVolta: this.fimVolta && w.t - this.fimVolta.t < 3.5 ? this.fimVolta : null,
      engenheiro: this.dicaEng && w.t - this.dicaEng.t < 6 ? this.dicaEng : null,
      aviso: this.aviso && performance.now() - this.aviso.t < 2500 ? this.aviso : null,
      largada: this.largada,
      acerto: this.carro === CARRO_PADRAO ? `${this.carro.nome} · ${this.acerto.nome} · N/U` : `${this.carro.nome} · N`,
      carro: this.carro.id,
    }, this.freando, pose)
    return performance.now() - t0
  }

  private quadro(t: number) {
    if (this.raf === -1) return
    const intervalo = this.ultimoT ? t - this.ultimoT : 0
    const dt = this.ultimoT ? Math.min(0.25, intervalo / 1000) : 1 / 60
    this.ultimoT = t
    this.lerPad()
    if (!this.pausado) {
      this.sobra += dt * HZ
      const n = Math.min(MAX_PASSOS, Math.floor(this.sobra))
      this.sobra -= n
      if (this.sobra > MAX_PASSOS) this.sobra = 0
      this.passos(n)
      const v = velocidade(this.mundo.carro)
      this.paradoT = v * 3.6 < RESGATE.kmh && Math.abs(this.mundo.proj.lado) > this.pista.meia ? this.paradoT + dt : 0
    }
    const w = this.mundo, chao = piso(w)
    const c = w.carro, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const ar = Math.hypot(c.vx * cp - c.vy * sp - w.ar.x, c.vx * sp + c.vy * cp - w.ar.y)
    this.som?.atualizar(c, { gas: this.pausado ? 0 : this.gas, zebra: chao.zebra, grama: chao.grama, brita: chao.brita, impacto: w.impacto, raspa: w.raspa, ar })
    this.som?.rival(this.somDoRival())
    for (const r of this.rivais) r.impacto = 0
    // faísca e raspagem: o muro manda; sem muro, o contato com um rival (C3)
    const toque = w.contatoMuro ?? this.toqueCarro, raspa = w.contatoMuro ? w.raspa : this.toqueCarro?.raspa ?? 0
    this.cena.sentir(chao.zebra, chao.grama + chao.brita, w.impacto, w.ar, chao.brita, raspa, toque)
    this.leitorPad.vibrar(this.pausado ? 0 : forcaDaBatida(w.impacto), this.pausado ? 0 : toque ? forcaDaRaspa(raspa) : 0)
    w.impacto = 0
    const ms = this.desenhar(dt)
    guardar(this.quadros, dt * 1000); guardar(this.custo, ms)
    if (intervalo > 0) { this.janelaIntervalo.push(intervalo); this.janelaCusto.push(ms) }
    if (this.janelaIntervalo.length >= ESCALA.janela) this.ajustarEscala()
    this.raf = requestAnimationFrame((tt) => this.quadro(tt))
  }

  /**
   * Escala automática, uma vez por janela: presa na GPU baixa a resolução (até 0,6);
   * presa na CPU desliga o retrovisor e avisa (a tecla 1 liga de novo e o automático
   * não desliga mais nesta visita). A decisão é de escala.ts.
   */
  private ajustarEscala() {
    const d = decidirEscala(this.escala, {
      intervalo: mediana(this.janelaIntervalo), custo: media(this.janelaCusto),
      retrovisor: this.cena.retrovisorLigado, podeDesligarRetro: this.retroAuto,
    })
    this.janelaIntervalo.length = this.janelaCusto.length = 0
    if (d.escala !== this.cena.escala) { this.cena.escala = d.escala; this.ajustar() }
    if (d.desligarRetro) {
      this.cena.retrovisorLigado = false
      this.retroAuto = false
      this.aviso = { titulo: "Retrovisor desligado", linha: "O quadro está pesado · 1 liga de novo", t: performance.now() }
    }
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.raf = -1
    removeEventListener("keydown", this.onKey)
    removeEventListener("keyup", this.onKey)
    removeEventListener("resize", this.onResize)
    this.caixa.removeEventListener("wheel", this.onRoda)
    this.cena.destruir()
    this.som?.fechar()
  }

  /** Só para medir no console do dev server. */
  get estado() { return { mundo: this.mundo, cena: this.cena, gl: this.gl } }
}

function guardar(l: number[], v: number) { l.push(v); if (l.length > 60) l.shift() }
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0 }
