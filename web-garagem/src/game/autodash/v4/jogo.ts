// AutoDash V4 — o protótipo jogável: laço em passo fixo, teclado, fantasma salvo e desenho.
import { PoseDeDesenho } from "./pose-de-desenho"
import { registroControle } from "./registro-controle"
import { type AcaoControle, ACOES, type AcaoSinal, ehSinal, mapaTeclas, rotuloAcao } from "./controles"
import { FICHAS } from "./ficha"
import { ALERTA, type FonteSinal, SEM_SINAIS, type Sinais, SinaisJogador, bitsDosSinais, pisca, sinaisDosBits } from "./sinais"
import { desenharSinais } from "./hud-sinais"
import { acusticaDaRodovia } from "./marcos-rodovia"
import { firmar, passoBloqueios, proximoBloqueio } from "./bloqueios"
import { type Policia, encostou, estrelasDe, novaPolicia, passoPolicia, proximoRadar, sireneDe } from "./policia"
import { type Opcoes, aparelhoDeToque, graficosLeves, gravarOpcoes, lerOpcoes } from "./opcoes"
import { sombraNoHud, zoomDoHud } from "./hud-zoom"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Carro, type Comando, HZ, deriva, fracaoDoLimite, novoCarro, velocidade } from "./carro"
import { AJUDAS_PADRAO, type Ajudas, type Teclas, lerRoda, lerTeclas, novaRodaMarcha, novoControle } from "./controle"
import { type Analogico, LeitorPad } from "./gamepad"
import { noCarro } from "./volante"
import { dica, trechosDe } from "./engenheiro"
import { ESCALA, decidirEscala, novaEscala } from "./escala"
import { desenharHud, desenharHudEspectador } from "./hud"
import { type CameraEspectador, Espectador, type PilotoNaPista, porOrdem } from "./espectador"
import type { Orbita } from "./camera-replay"
import { type Largada, novaLargada, passoLargada, presa } from "./largada"
import { MEDALHAS, type Medalha, ganhou } from "./medalhas"
import { NIVEIS, NOME_NIVEL, type Nivel, fatorPara, temposDosRivais } from "./ritmo"
import { PINTURAS } from "./modelo"
import { VISUAL_PADRAO, formaDoCarro, lerVisual, salvarVisual } from "./visual"
import { CONTATO, RIVAIS, type Rival, VISUAIS_RIVAIS, type Toque, casaDaGrade, casaDoJogador, colisoes, colisoesDoPrimeiro, naGrade, novosRivais, passoRivais } from "./rivais"
import { BOX_RIVAL, type ParadaRival, naJanela, paradaFinal, passoDoBox, pilotoDoBox, pneuQueAPistaPede, querBox } from "./boxRival"
import { linhaGuardada, perfilGuardado } from "./linha"
import { type Piloto, comandar } from "./piloto"
import type { CarroNoBox, FaseNoBox } from "./equipe3d"
import { NOME_SERVICO, type PlanoDaParada, outroServico, planoDaParada } from "./oficina"
import { DE_FORA, OuvidoDaCamera } from "./som-de-fora"
import { CENAS_ANIMACAO, VitrineAnimacoes } from "./vitrine-animacoes"
import { GARAGENS, PIT, type Pit, entre, equipeVisivel, faixaTrabalho, vagaDe } from "./pit"
import { DISPUTA, difS, hashSemente, distanciaCorrida, irritou, spotter, tocou, vacuoAtras } from "./disputa"
import { faiscaDoAssoalho, novoDRS, passoDRS, pedrasDaBrita } from "./efeitos-carro"
import { type Fantasma, type Mundo, RESGATE, aoLongo, novoBox, novoMundo, passoMundo, piso, poseDoFantasma, resgatar, tempoDaVolta } from "./mundo"
import { PASSO, PISTAS, type Projecao, montarPista, pontoLateral, projetar } from "./pista"
import { Cena3D } from "./render3d"
import { REBOBINAR, Rebobinador } from "./rebobinar"
import { Gravador, SEM_MARCAS } from "./replay"
import { type Filtro, SalaDeReplay, guardarVeiculo } from "./sala-de-replay"
import type { EstadoArvore } from "./cenario-arrancada"
import { ouvidoDaCamera } from "./som-do-box"
import { type MotorV4, SomMotor, descreverMotor } from "./som"
import { CARROS, nomeDaClasse } from "./carros"
import { type Setores, cruzarLinha, novosSetores, passoSetores, zerarVolta } from "./setores"
import { type Telemetria, descartarVolta, fecharVolta, gravar, lerVolta, novaTelemetria } from "./telemetria"
import { VENTO_PADRAO } from "./vento"
import { desenharTransito } from "./hud-transito"
import { desenharDrift } from "./hud-drift"
import { type Tutorial, PISTA_PATIO, mostrarComoFaz, novoTutorial, passoTutorial, pilotoDeDrift, pilotoDeTeste, posicionar } from "./drift-tutorial"
import { desenharTutorial } from "./hud-tutorial"
import { type Escola, PISTA_ESCOLA, JEITO_TREINO, aulaAtual, novaEscola, segurarTreino, passoEscola, posicionarAula } from "./escola"
import { desenharEscola } from "./hud-escola"
import { ARRANCADA, type Arrancada, ESTAGIO, type EventoArrancada, PISTA_ARRANCADA, preparado, turboDaLargada, type RecordeArrancada, RivalArrancada, comandoDaArrancada, lerRecordeArrancada, medir, novaArrancada, passoArrancada, porNaFaixa, rabisco, recordeDe, total } from "./arrancada"
import { desenharArrancada } from "./hud-arrancada"
import { type Drift, PISTA_PARQUE, type RecordeDrift, defDrift, faltaDe, fecharVoltaDrift, lerRecordeDrift, novoDrift, passoDrift, quebrarDrift, resumoDrift } from "./drift"
import { temposDaEtapa } from "./campeonato"
import type { Feito, Prova } from "./prova"
import { CORRIDA, type Corrida, type Resultado, gradeMarcada, EU, EVENTO, abandonar, abrirClassificacao, casaNaGrade, tempoCorrida, fecharVoltaClass, largar, montarGrade, novaCorrida, passoCorrida, penalidade, infracoes, posicaoDoJogador, resultado, voltaAtual } from "./corrida"
import { type BandeiraNaTela, desenharBandeira, desenharCorrida } from "./hud-corrida"
import { type FaseSafetyCar, type SafetyCar, SAFETY_CAR, chamarSafetyCar, comandaACorrida, estadoDoSC, naPistaSC, novoSafetyCar, passoSafetyCar, seguirSafetyCar } from "./safetycar"
import { type NaPista, amarelaPara, bandeiraDoJogador, corDoTrecho, novasBandeiras, passoBandeiras } from "./bandeiras"
import { abreOAr,
  CONVERSA, PISTA_RODOVIA, PLACAR, type Placar, type RecordeTransito, TRANSITO, type Transito, VIAS, bater, lerRecordeTransito, cabe, naContramao, novoPlacar, vAoLongo, novoTransito, passoPlacar, passoTransito,
  perderCombo, resumo, sortear, zerarRodada,
} from "./trafego"
import { DesafioNoJogo } from "./online/desafio"
import { type Desafio, lerNome, publicar } from "./online/fantasma-amigo"
import { type CorridaOnline, irParaGrid, posicaoNoGrid } from "./online/corrida"
import type { PistaDaSala } from "./online/protocolo"
import { TRANSITO_SALA } from "./online/transito-sala"
import { lerPiloto } from "./traje"
import type { NoPodio } from "./podio"
import { defDoJogador } from "./online/sala"
import { type Clima, TEMPO_FISICA, atualizarTempo, climaDe, defNoTempo, molhado, novoTempo, passoDaChuva, porChuva } from "./clima"
import { type Composto, COMPOSTOS, compostoDoTempo, novoPneu, pneuGasto, proximoComposto } from "./pneus"
import { desenharPneus } from "./hud-pneus"
import { DANO, bater as amassar, destruido, gravidade, totalDano, novoDano, zonaDa } from "./dano"
import type { Corredor as CorredorDaDisputa } from "./disputa"
import { forcaDoCarro, forcaVolante } from "./forca-volante"
import { type Legenda, Legendas, contornoNoHud, desenharLegendas, ladoDoSom, usarPaleta } from "./acessivel"
import {
  CAMERAS, CHAVE_ACERTO, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_HISTORICO, CHAVE_MUDO, CHAVE_VIU_TECLAS, CHAVE_PISTA, CHAVE_RETROVISOR, CHAVE_VOLTAS,
  MAX_HISTORICO, MAX_VOLTAS, type RegistroVolta, type ResumoVolta, acertoDe, chaveFantasma, chaveTelemetria, defDe, gravar as salvar,
  gravarNivelRivais, ler, lerAcerto, lerCamera, lerCarro, lerFantasmaSalvo, lerHistorico, lerNivelRivais, lerPista, lerPosicaoLargada, lerQuantosRivais, lerSemente, lerVoltasCorrida,
  lerCarroDaArrancada, lerVolanteSalvo, lerSequencial, lerComEmbreagem, lerControlesSalvos, lerVia, lerDanoOpcional, lerPolicia, lerAjudas, gravarAjudas, comNivelTc, nivelTc, NIVEIS_TC, lerVoltasGuardadas, chaveRecordeTransito, gravarTransito, lerTransito, chaveRecordeDrift, chaveRecordeArrancada, gravarDrift, lerParque, lerDrift, lerTraseira,
  lerPneuLargada, type NivelTc, lerSafetyCar,
} from "./salvos"

export type { ResumoVolta }
const arredondar = (_k: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)

const MAX_PASSOS = HZ / 4 // no máximo 0,25 s de física por quadro (aba voltando do fundo)

/** O que a página fica sabendo do jogo. */
export interface OpcoesJogo {
  /** A pausa mudou (Esc, P ou Start). A página mostra ou esconde o menu. */
  aoPausar?: (pausado: boolean) => void
  /** Desafio de amigo (online/fantasma-amigo.ts): trava pista e carro e mostra o fantasma dele. */
  desafio?: Desafio
  /** Corrida ao vivo (online/corrida.ts): pista da sala, sem rivais do computador, sem pausa de verdade. */
  online?: CorridaOnline
  /** Tutorial de drift (drift-tutorial.ts): o Pátio, o acerto de drift e as lições que repetem. */
  tutorial?: boolean
  /** Escola de pilotagem (escola.ts): o Autódromo de Teste e as lições de corrida. */
  escola?: boolean
  /** Arrancada (arrancada.ts): 402 m na reta de arrancada, lado a lado com um rival. */
  arrancada?: boolean
  /** O evento de teste (corrida.ts, EVENTO): a corrida começa na 4ª volta, com o pneu gasto. */
  evento?: boolean
  /** Prova marcada de fora (prova.ts): etapa do campeonato ou desafio do dia. */
  prova?: Prova
  /** O jogador fez alguma coisa que conta para conquista ou meta (prova.ts). */
  aoFeito?: (f: Feito) => void
  /** A etapa do campeonato acabou: a ordem de chegada, uma vez só. */
  aoEtapa?: (ordem: { nome: string; fora: boolean }[]) => void
  /** Enter (ou o botão) depois da etapa: segue para a tabela. */
  aoSeguir?: () => void
  /** A tecla do replay: a página abre (`abrirReplay`) e põe os comandos dele na tela. */
  aoReplay?: () => void
}

/** O que o menu de pausa mostra: onde se está correndo e as chaves que ele liga e desliga. */
export interface EstadoPausa {
  pista: string; carro: string; acerto: string | null; rivais: string
  melhor: number | null; fantasma: boolean; linha: boolean; som: boolean
  /** Sala ao vivo: a corrida não para nem recomeça. */
  online: boolean
  /** Há o que ver no replay (e no modo foto). */
  replay: boolean
  /** Dá para voltar uns segundos: quantos usos restam (null: à vontade), ou false. */
  rebobinar: { resta: number | null } | false
  camera: number; tc: NivelTc; abs: boolean; contra: boolean; retrovisor: boolean
  /** Um volante de verdade ligado (volante.ts): a assistida não mexe na direção. */
  volante?: boolean
  opcoes: Opcoes
}

/** O que o menu de pausa muda sem sair da corrida. */
export type MudancaPausa = Partial<Pick<EstadoPausa, "camera" | "tc" | "abs" | "contra" | "retrovisor">> & { opcoes?: Partial<Opcoes> }

/** O que os botões de toque precisam saber (TelaJogo pergunta umas vezes por segundo). */
export interface EstadoToque {
  /** Câmbio na mão do jogador: aparecem os botões de marcha. */
  manual: boolean
  embreagem: boolean
  alerta: boolean
  seta: -1 | 0 | 1
  /** Na arrancada a buzina e o farol não fazem falta: os botões saem da frente. */
  arrancada: boolean
  /** O nome do pneu da próxima parada, quando há troca (tecla 4). */
  pneu: string | null
  /** O serviço da próxima parada (tecla 6), quando a pista tem box e há o que arrumar. */
  servico: string | null
  /** O aviso "ir ao box?" está na tela (tecla 5). */
  box: boolean
  /** O piloto de teste pode dirigir aqui (tecla 3): no tutorial e no Drift. */
  piloto: boolean
  /** A prova acabou: "correr de novo" (Enter), menos na sala ao vivo. */
  fim: boolean
  /** Alguém ainda corre e dá para assistir (F), e se já está assistindo: os comandos de dirigir saem da tela. */
  assistir: boolean; assistindo: boolean
  /** No campeonato, o botão do fim leva à tabela em vez de correr de novo. */
  segue: boolean
}

/** O que a tela de quem assiste mostra (a página pergunta umas vezes por segundo). */
export interface EstadoEspectador {
  /** Assistindo agora; false: só há o convite. */
  aberto: boolean
  camera: CameraEspectador; orbita: Orbita
  alvo: { nome: string; pos: number; kmh: number; volta: string | null; chegou: boolean } | null
  lista: { id: string; nome: string; acabou: boolean; fora: boolean; eu: boolean; alvo: boolean }[]
}
export type AcaoToque = "pausa" | "camera" | "resgate" | "sobe" | "reduz" | "pneu" | "servico" | "box" | "piloto" | "recomeca" | "assistir"

/** Volta de desaceleração (`desacelerar`): m/s enquanto os outros correm, e a dose de freio. */
const FIM_DE_PROVA = { ritmo: 18, freio: 0.3 }
/** s que o aviso "ir ao box?" fica na tela. */
const BOX_AVISO = 8

/** Pódio: s entre a bandeirada do jogador e os três primeiros nele; `voltaDeVolta`: s que ele espera o carro chegar ao box. */
const JOGO_PODIO = { espera: 3, voltaDeVolta: 45 }
/** s que o guincho leva para chegar ao carro destruído (dono, 09/12: "uns 15 s"). */
const GUINCHO = 15
/** "Vai chover": o quanto a pista molha (0,35 a 0,65) até o rival `k` ir buscar o pneu de chuva (cada um no seu). */
const limiarDaChuva = (k: number) => 0.35 + 0.3 * ((Math.sin(k * 12.9898 + 1) * 43758.5453) % 1 + 1) % 1
/** s depois das luzes apagarem na sala até um carro parado começar a contar para o safety car. */
const SALA_LARGOU = 5

const SEM_TECLA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
/** O piloto de teste dirige sempre com a direção de drift ligada (ele conta com ela). */
const AJUDAS_DEMO: Ajudas = { ...AJUDAS_PADRAO, tc: false, drift: true }

export class JogoV4 {
  private pista = montarPista(lerPista())
  private carro = lerCarro()
  private acerto = lerAcerto(this.carro)
  private def = defDe(this.carro, this.acerto)
  private mundo: Mundo
  private cena: Cena3D
  private hud: CanvasRenderingContext2D
  private ct = novoControle()
  private teclas: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false, embreagem: false }
  private ajudas: Ajudas = lerAjudas()
  private fantasmaLigado = true
  private pausado = false
  private mostrarAjuda = false // a primeira vez de cada modo tem as Dicas (TelaJogo); a tecla 0 abre a lista toda
  /** A ajuda some sozinha quando o carro anda de verdade pela primeira vez (H mostra de novo). */
  private ajudaAuto = true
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
  /** A asa móvel de mentira (efeitos-carro.ts): só o clack e o "DRS" no HUD. */
  private drs = novoDRS()
  private gas = 0
  private cmd: Comando | null = null           // último comando mandado ao carro (painel de teclas)
  private acao: { nome: string; t: number } | null = null // última tecla de ação, pisca no painel
  /** O painel das teclas de dirigir: só na primeira vez neste navegador (some quando o carro embala); I liga. */
  private mostrarTeclas = ler(CHAVE_VIU_TECLAS) !== "1"
  private teclasAuto = this.mostrarTeclas
  private som: SomMotor | null = null
  /** Receita do desenho do carro atual (visual.ts), salva por carro; a pintura (V) mora nela. */
  private get visual() { return lerVisual(this.carro.id) }
  private aviso: { titulo: string; linha: string; t: number; dura?: number } | null = null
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
  /** Buzina, farol, alerta e setas do jogador (sinais.ts): teclado, controle e toque mexem no mesmo. */
  readonly sinais = new SinaisJogador()
  private releAceso = false
  /** Controles personalizados (controles.ts), lidos ao abrir o jogo. */
  private controles = lerControlesSalvos()
  private teclaAcao: Record<string, AcaoControle> = mapaTeclas(this.controles)
  private rotulos = Object.fromEntries(ACOES.map((a) => [a, rotuloAcao(this.controles, a)])) as Record<AcaoControle, string>
  private nivelRivais = lerNivelRivais()
  /** Modo Trânsito (trafego.ts): 3 voltas no meio de carros de rua, pontos por QUASE. */
  private modoTransito = lerTransito()
  /** A via do Trânsito (salvos.ts): fixa na corrida (muda no lobby). */
  private via = lerVia()
  /** Dano no Trânsito e no Drift (opção do lobby, recorde separado). */
  private danoOpcional = lerDanoOpcional()
  /** A polícia do Trânsito (policia.ts), ou null com ela desligada. */
  policia: Policia | null = null
  /** Na via expressa o recorde é gravado ao longo da corrida: o último gravado. */
  private recordeGravado = 0
  transito: Transito | null = null
  private marcoTransito = 0
  placar: Placar | null = null
  private recordeTransito: RecordeTransito | null = null
  private novoRecordeTransito = false
  /** Modo Drift (drift.ts): 3 voltas sozinho, pontos por andar de lado, sem controle de tração. */
  private modoDrift = lerDrift() && !this.modoTransito
  drift: Drift | null = null
  private recordeDrift: RecordeDrift | null = null
  private novoRecordeDrift = false
  /** Tutorial de drift (drift-tutorial.ts): só quando a página abre o jogo nele. */
  tutorial: Tutorial | null = null
  /** Escola de pilotagem (escola.ts): só quando a página abre o jogo nela. */
  escola: Escola | null = null
  private cmdEscola: Comando | null = null
  /** Arrancada (arrancada.ts): a prova, o rival na outra faixa e o recorde do carro. */
  arrancada: Arrancada | null = null
  private rivalArrancada: RivalArrancada | null = null
  private recordeArrancada: RecordeArrancada | null = null
  private novoRecordeArrancada = false
  /** O piloto de teste dirigindo a lição (tecla 3): o analógico dele no lugar do teclado. */
  private demo: ((w: Mundo) => Analogico) | null = null
  /** No modo Drift o piloto de drift pegou o carro nesta prova: ela não vale recorde. */
  private driftDoBot = false
  /** As ajudas do jogador sem o controle de tração e com a direção de drift (o drift troca só essas). */
  private ajudasDrift: Ajudas = { ...AJUDAS_PADRAO, tc: false, drift: true }
  /** A traseira do acerto de drift (lobby). */
  private traseira = lerTraseira()
  private sequencial = lerSequencial()
  /** Manual com embreagem: as marchas só trocam com a embreagem apertada. */
  private comEmbreagem = lerComEmbreagem()
  /** O jogador escolheu o Manual com embreagem: o Z (automático) e a volta ao manual não esquecem. */
  private querEmbreagem = this.comEmbreagem
  /** Corrida com classificação e N voltas (corrida.ts); null na sessão livre. */
  corrida: Corrida | null = null
  /** Relógio do mundo em que o carro vai da classificação para a grade (null fora disso). */
  private irParaGradeEm: number | null = null
  private voltasCorrida = lerVoltasCorrida()
  rivais: Rival[] = []
  /** O carro e a receita de cada rival, pelo nome (para o pódio). */
  private carrosDosRivais = new Map<string, NoPodio>()
  /** Tempo do mundo em que o pódio aparece (3 s depois da bandeirada), ou null. */
  private podioEm: number | null = null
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
  private readonly opcoes: OpcoesJogo
  /** Fantasma do amigo (separado de `mundo.fantasma`, que é o seu recorde). */
  private desafio: DesafioNoJogo | null = null
  /** Corrida ao vivo (E2): os outros jogadores no lugar dos rivais. */
  private online: CorridaOnline | null = null
  private versaoOnline = -1
  /** Vaga da grade em que o carro foi posto (a vaga do convidado chega com a lista da sala). */
  private gradeDe = -1
  /** Arrancada ao vivo: onde está o carro do outro jogador (dica da projeção). */
  private projOutro: Projecao | null = null

  // campos explícitos: `erasableSyntaxOnly` proíbe propriedades no construtor
  constructor(gl: HTMLCanvasElement, hud: HTMLCanvasElement, caixa: HTMLElement, opcoes: OpcoesJogo = {}) {
    this.leitorPad.usar(this.controles.botoes)
    this.leitorPad.ajustar(this.opcoesAparelho)
    this.leitorPad.usarVolante(lerVolanteSalvo())
    void forcaVolante.retomar()
    this.gl = gl
    this.caixa = caixa
    this.opcoes = opcoes
    if (opcoes.desafio) {
      // o desafio escolhe pista e carro só nesta corrida (não grava como escolha do lobby)
      const d = opcoes.desafio
      this.desafio = new DesafioNoJogo(d)
      this.pista = montarPista(d.pista); this.carro = d.carro; this.acerto = d.acerto; this.def = defDe(d.carro, d.acerto)
    }
    if (opcoes.prova) this.marcar(opcoes.prova)
    if (opcoes.tutorial) {
      // o tutorial é no Pátio, no acerto de drift, sem rivais nem semáforo (não grava como escolha)
      this.pista = montarPista(PISTA_PATIO)
      this.modoDrift = true; this.modoTransito = false
      this.largada = null
      this.tutorial = novoTutorial()
    }
    if (opcoes.escola) {
      // a escola é no Autódromo de Teste, no carro escolhido, sem rivais, semáforo, trânsito nem drift
      this.pista = montarPista(PISTA_ESCOLA)
      this.modoDrift = false; this.modoTransito = false; this.nivelRivais = null
      this.largada = null
      this.escola = novaEscola(this.carro.id)
    }
    if (opcoes.arrancada || opcoes.online?.arrancada) {
      this.carro = lerCarroDaArrancada()
      this.acerto = lerAcerto(this.carro)
      this.def = defDe(this.carro, this.acerto)
    }
    if (opcoes.arrancada || opcoes.prova?.modo === "arrancada") {
      // a arrancada é na reta dela, sem semáforo de pista, rivais de volta, trânsito nem drift
      this.pista = montarPista(PISTA_ARRANCADA)
      this.modoDrift = false; this.modoTransito = false
      this.largada = null
      this.arrancada = novaArrancada()
    }
    if (this.modoTransito && !opcoes.desafio && !opcoes.tutorial && !opcoes.online && !this.arrancada) {
      // o trânsito é na rodovia dele, de mão dupla (trafego.ts), sem semáforo: a corrida não tem fim
      this.pista = montarPista(PISTA_RODOVIA)
      this.modoDrift = false
      this.largada = null
    }
    if (this.modoDrift && (opcoes.prova || lerParque()) && !opcoes.desafio && !opcoes.tutorial && !opcoes.online) {
      // o drift no Parque (drift.ts): pista larga só dele; O e X ficam travados lá (Esc → lobby)
      this.pista = montarPista(PISTA_PARQUE)
    }
    if (opcoes.online) {
      // a sala escolhe a pista; o carro é o de cada um; o semáforo é o da sala
      this.online = opcoes.online
      this.pista = opcoes.online.pista
      this.largada = null
      // sala de trânsito: o modo e a via são os da sala (o dono simula os veículos, os outros recebem)
      this.modoTransito = opcoes.online.rodovia
      if (this.modoTransito) { this.modoDrift = false; this.via = opcoes.online.sessao.cfg.via }
      // sala de arrancada: a prova é a da arrancada, a árvore começa na hora da sala (quadroOnline)
      if (opcoes.online.arrancada) { this.modoDrift = false; this.modoTransito = false; this.arrancada = novaArrancada() }
    }
    this.prepararTempo()
    this.chave = this.chaveDoFantasma()
    this.chaveTel = chaveTelemetria(this.pista.def.id, this.def.id)
    // nos logs do controle (registro-controle.ts): em que carro e pista as leituras vieram
    registroControle.evento("corrida", { pista: this.pista.def.id, carro: this.def.id, volante: lerVolanteSalvo() })
    this.telemetria = this.lerTelemetria()
    this.setores = novosSetores(this.pista.comprimento)
    this.mundo = this.novo(lerFantasmaSalvo(this.chave))
    if (this.tutorial) posicionar(this.mundo, this.tutorial)
    if (this.escola) this.porNaAula()
    this.leve = graficosLeves(this.opcoesAparelho, aparelhoDeToque())
    this.cena = new Cena3D(gl, this.pista, this.def, this.visual, this.clima, this.leve)
    this.cena.modoCamera = lerCamera()
    // nos gráficos leves o espelho começa desligado (a pausa e a tecla 1 ligam)
    this.cena.retrovisorLigado = !this.leve && ler(CHAVE_RETROVISOR) !== "0"
    this.criarRivais()
    this.criarTransito()
    this.criarDrift()
    this.criarArrancada()
    this.hud = hud.getContext("2d")!
    if (this.leve) sombraNoHud(this.hud, false)
    this.aplicarAcessivel()
    this.onKey = (e) => this.tecla(e)
    this.onResize = () => this.ajustar()
    this.onRoda = (e) => {
      e.preventDefault() // a página não rola enquanto se joga
      if (this.espectador) { this.espectador.aproximar(e.deltaY > 0 ? 1.1 : 1 / 1.1); return }
      const d = lerRoda(this.roda, e.deltaY, e.deltaMode, performance.now() / 1000)
      if (d) { this.trocarMarcha(d); this.acao = { nome: d > 0 ? "RODA ↑" : "RODA ↓", t: performance.now() } }
    }
    addEventListener("keydown", this.onKey)
    addEventListener("keyup", this.onKey)
    addEventListener("resize", this.onResize)
    addEventListener("blur", this.soltarTeclas)
    document.addEventListener("visibilitychange", this.aoEsconder)
    this.caixa.addEventListener("wheel", this.onRoda, { passive: false })
    this.caixa.addEventListener("pointerdown", this.onBotaoDireito)
    this.caixa.addEventListener("contextmenu", this.semMenu)
    this.ajustar()
    this.raf = requestAnimationFrame((t) => this.quadro(t))
    if (this.online) this.fundo = setInterval(() => { if (document.hidden && this.raf !== -1) this.quadroEscondido() }, 200)
  }

  /** A prova marcada manda no modo, na pista e no carro, sem gravar nada disso como escolha do lobby. */
  private marcar(p: Prova) {
    this.carro = CARROS.find((c) => c.id === p.carro) ?? this.carro
    this.acerto = acertoDe(this.carro, p.acerto ?? null)
    this.def = defDe(this.carro, this.acerto)
    const pista = PISTAS.find((x) => x.id === p.pista)
    if (pista) this.pista = montarPista(pista)
    this.modoTransito = p.modo === "transito"
    this.modoDrift = p.modo === "drift"
    this.nivelRivais = p.modo === "corrida" ? p.nivel ?? "pareo" : null
    this.voltasCorrida = p.voltas ?? 0
    this.via = p.via ?? this.via
    this.danoOpcional = false
    this.aviso = { titulo: p.titulo, linha: p.linha, t: performance.now() }
  }

  /** Conta um feito para a página (conquistas e metas). Com o piloto de teste dirigindo, não vale. */
  private fez(f: Feito) { if (!this.demo) this.opcoes.aoFeito?.(f) }

  /**
   * Sala ao vivo com a aba escondida (dono, 10/12: a amiga entrou, marcou pronto e "não estava na
   * mesma partida"): o navegador para o requestAnimationFrame da aba do fundo, o carro parava de
   * mandar estado e em 6 s sumia da sala para os outros. Este relógio de reserva segue a física e
   * a sala sem desenhar (o navegador o deixa a ~1 Hz no fundo: basta para não sumir).
   */
  private fundo: ReturnType<typeof setInterval> | null = null
  private quadroEscondido() {
    const t = performance.now(), dt = this.ultimoT ? Math.min(0.25, (t - this.ultimoT) / 1000) : 1 / 60
    this.ultimoT = t
    this.sobra += dt * HZ
    const n = Math.min(MAX_PASSOS, Math.floor(this.sobra))
    this.sobra -= n
    if (this.sobra > MAX_PASSOS) this.sobra = 0
    this.passos(n)
    if (this.online) this.quadroOnline(dt)
  }

  private ajustar() {
    const r = this.caixa.getBoundingClientRect()
    const w = Math.max(320, Math.round(r.width)), h = Math.max(180, Math.round(r.height))
    this.cena.tamanho(w, h)
    // o HUD é redesenhado inteiro a cada quadro: nos gráficos leves, 1,5 em vez de 2 (letra ainda nítida)
    const dpr = Math.min(window.devicePixelRatio || 1, this.leve ? 1.5 : 2)
    const hc = this.hud.canvas
    hc.width = Math.round(w * dpr); hc.height = Math.round(h * dpr)
  }

  // ---------- câmera livre (pacote 3): segurando o botão direito do mouse ----------
  private semMenu = (e: Event) => e.preventDefault()
  private onBotaoDireito = (e: PointerEvent) => {
    if (e.button !== 2 || e.pointerType !== "mouse" || this.pausado || this.espectador) return
    e.preventDefault()
    this.cena.orbitaLivre = true
    addEventListener("pointermove", this.onArrastoLivre)
    addEventListener("pointerup", this.onSoltaLivre)
  }
  private onArrastoLivre = (e: PointerEvent) => { if (this.cena.orbitaLivre) this.cena.girarLivre(e.movementX, e.movementY) }
  private onSoltaLivre = (e: PointerEvent) => { if (e.button === 2) this.soltarCameraLivre() }
  private soltarCameraLivre() {
    this.cena.orbitaLivre = false
    removeEventListener("pointermove", this.onArrastoLivre)
    removeEventListener("pointerup", this.onSoltaLivre)
  }

  private tecla(e: KeyboardEvent) {
    // os números pela tecla física: com Shift (o freio de mão) o 3 chegava como "#" e o piloto de teste não ligava
    const desce = e.type === "keydown", k = /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.key.toLowerCase()
    // o navegador só deixa tocar som depois de um gesto: o motor nasce na primeira tecla,
    // qualquer uma (antes só nas de ação, e quem só pilotava nunca ouvia nada)
    if (desce) this.criarSom()
    // pausado, o jogo fica surdo: só Esc e P valem, e o resto (setas, espaço, Tab, Enter)
    // é do menu da página, sem preventDefault
    if (this.sala) return // o replay tem os comandos dele (Replay.tsx)
    // F8: a vitrine das animações (vitrine-animacoes.ts); aberta, as teclas são dela
    if (desce && !e.repeat && e.key === "F8" && !this.pausado) { e.preventDefault(); this.alternarVitrine(); return }
    if (this.vitrine) {
      e.preventDefault()
      if (!desce || e.repeat) return
      const v = this.vitrine
      if (k === "arrowright") v.trocar(v.cena + 1)
      else if (k === "arrowleft") v.trocar(v.cena - 1)
      else if (/^\d$/.test(k) && +k >= 1 && +k <= CENAS_ANIMACAO.length) v.trocar(+k - 1)
      else if (k === "escape") this.alternarVitrine()
      return
    }
    if (this.pausado) {
      if (desce && !e.repeat && (k === "escape" || k === "p")) { e.preventDefault(); this.pausar(false) }
      return
    }
    // assistindo aos outros (espectador.ts): as teclas são da câmera; Esc, M e Enter seguem do jogo
    if (this.espectador && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (k === "f" && desce) { if (!e.repeat) this.pararDeAssistir(); e.preventDefault(); return }
      // segurar + e − aproxima aos poucos; trocar de piloto ou de câmera, uma vez por aperto
      if (e.repeat && !["+", "=", "-", "w", "s", "arrowup", "arrowdown"].includes(k)) { e.preventDefault(); return }
      if (this.espectador.tecla(k, desce, this.naPista())) { e.preventDefault(); return }
      if (!["escape", "p", "m", "enter"].includes(k)) return
    } else if (k === "f" && desce && !e.repeat && this.podeAssistir) { e.preventDefault(); this.assistir(); return }
    // as teclas de dirigir (controles personalizados) mandam sobre as outras funções
    const acao = this.teclaAcao[k]
    if (acao) {
      e.preventDefault()
      if (ehSinal(acao)) this.sinalizar(acao, desce, "tecla", e.repeat)
      else if (acao === "sobe" || acao === "reduz") {
        if (desce && !e.repeat) { this.acao = { nome: (this.rotulos[acao].split(" / ")[0] ?? "").toUpperCase(), t: performance.now() }; this.trocarMarcha(acao === "sobe" ? 1 : -1) }
      } else this.teclas[acao] = desce
      return
    }
    // Tab segurado: olha para trás (vê o carro de frente); solta, volta
    if (k === "tab") { this.cena.olharTras = desce; e.preventDefault(); return }
    if (!desce || e.repeat) return
    const NOMES: Record<string, string> = { "3": "3", escape: "ESC", p: "P", backspace: "⌫", r: "R", enter: "ENTER", c: "C", g: "G", t: "T", b: "B", k: "K", "0": "0", "9": "9", "4": "4", "5": "5", "6": "6", "8": "8", m: "M", n: "N", v: "V", i: "I", l: "L", j: "J", o: "O", x: "X", q: "Q", e: "E", z: "Z", u: "U", y: "Y", "1": "1", "2": "2" }
    if (NOMES[k]) this.acao = { nome: NOMES[k], t: performance.now() }
    if (this.desafio && (k === "n" || k === "x" || k === "u")) { this.aviso = { titulo: `Desafio do ${this.desafio.d.nome}`, linha: "Pista e carro travados no desafio (Esc → lobby)", t: performance.now() }; return }
    if (this.opcoes.prova && ["o", "x", "n", "u", "2", "y"].includes(k)) { this.aviso = { titulo: this.opcoes.prova.titulo, linha: "Pista, carro e modo travados nesta prova (Esc → lobby)", t: performance.now() }; return }
    if (this.arrancada && ["o", "x", "n", "u", "2", "y"].includes(k)) { this.aviso = { titulo: "Arrancada", linha: "Carro e pista travados na arrancada (Esc → lobby)", t: performance.now() }; return }
    if (this.pista.def.id === PISTA_RODOVIA.id && ["o", "x", "2", "y"].includes(k)) { this.aviso = { titulo: "Trânsito", linha: "Modo e pista travados na rodovia (Esc → lobby)", t: performance.now() }; return }
    if (this.pista.def.id === PISTA_PARQUE.id && (k === "o" || k === "x")) { this.aviso = { titulo: "Parque de Drift", linha: "Modo e pista travados no Parque (Esc → lobby)", t: performance.now() }; return }
    if (this.escola && ["o", "x", "n", "u", "2", "y"].includes(k)) { this.aviso = { titulo: "Escola de pilotagem", linha: "Modo travado na escola (Esc → lobby)", t: performance.now() }; return }
    if (this.tutorial && ["o", "x", "n", "u", "2", "y"].includes(k)) { this.aviso = { titulo: "Tutorial de drift", linha: "Carro e modo travados no tutorial (Esc → lobby)", t: performance.now() }; return }
    if (this.online && ["enter", "o", "x", "n", "u", "2", "y"].includes(k)) { this.aviso = { titulo: "Corrida ao vivo", linha: "Pista, carro e rivais travados na sala (Esc → sair)", t: performance.now() }; return }
    if (k === "escape" || k === "p") { e.preventDefault(); this.pausar(true) }
    else if (k === "8") { if (this.temReplay) this.opcoes.aoReplay?.() }
    else if (k === "backspace") { e.preventDefault(); this.rebobinar() }
    else if (k === "2") void this.publicarDesafio()
    else if (k === "r") this.resgate()
    else if (k === "3") this.alternarPiloto()
    // sem o padrão: o Enter que abre a tabela não pode apertar o botão que nasce com o foco nela
    else if (k === "enter") { e.preventDefault(); this.recomecarOuSeguir() }
    else if (k === "c") this.trocarCamera()
    else if (k === "g") this.fantasmaLigado = !this.fantasmaLigado
    // T passa pelos três níveis do controle de tração (forte, leve, desligado); B e K ligam e
    // desligam o ABS e a direção. Tudo fica guardado (o lobby mostra o mesmo)
    else if (k === "t") { this.ajudas = comNivelTc(this.ajudas, NIVEIS_TC[(NIVEIS_TC.indexOf(nivelTc(this.ajudas)) + 1) % NIVEIS_TC.length]); gravarAjudas(this.ajudas) }
    else if (k === "b") { this.ajudas.abs = !this.ajudas.abs; gravarAjudas(this.ajudas) }
    else if (k === "k") { this.ajudas.contra = !this.ajudas.contra; gravarAjudas(this.ajudas) }
    else if (k === "0") { this.mostrarAjuda = !this.mostrarAjuda; this.ajudaAuto = false }
    else if (k === "9") this.mostrarFps = !this.mostrarFps
    else if (k === "m") this.alternarSom()
    else if (k === "n") this.trocarCarro()
    else if (k === "v") this.trocarPintura()
    else if (k === "j") this.mostrarTelemetria = !this.mostrarTelemetria
    else if (k === "o") {
      // pista livre → tranquilos → páreo → difíceis → drift → pista livre (o trânsito tem a
      // rodovia dele: entra pelo lobby)
      if (this.modoDrift) { this.modoDrift = false; this.nivelRivais = null; this.mundo.fantasma = lerFantasmaSalvo(this.chave) }
      else {
        const i = this.nivelRivais === null ? -1 : NIVEIS.indexOf(this.nivelRivais)
        if (i + 1 < NIVEIS.length) this.nivelRivais = NIVEIS[i + 1]
        else this.modoDrift = true
      }
      this.modoTransito = false
      gravarNivelRivais(this.nivelRivais)
      gravarTransito(this.modoTransito)
      gravarDrift(this.modoDrift)
      this.recomecar()
      this.aviso = this.modoDrift
          ? { titulo: "Drift", linha: "3 voltas · ande de lado (freio de mão + gás) · sem controle de tração · O troca o modo", t: performance.now() }
          : { titulo: this.nivelRivais ? `Rivais ${NOME_NIVEL[this.nivelRivais]}` : "Pista livre", linha: "O troca o nível (recomeça a volta)", t: performance.now() }
    }
    else if (k === "x") this.trocarPista()
    else if (k === "u") this.trocarAcerto()
    else if (k === "y") this.baixarVoltas()
    else if (k === "z" && this.sequencial) this.usarSequencial(false)
    else if (k === "4") this.trocarPneuDoBox()
    else if (k === "5") this.aceitarBox()
    else if (k === "6") this.trocarServicoDoBox()
    else if (k === "i") { this.mostrarTeclas = !this.mostrarTeclas; this.teclasAuto = false }
    else if (k === "l") this.cena.linhaVisivel = !this.cena.linhaVisivel
    else if (k === "1") {
      this.cena.retrovisorLigado = !this.cena.retrovisorLigado
      salvar(CHAVE_RETROVISOR, this.cena.retrovisorLigado ? "1" : "0")
    }
  }

  /** 4: o pneu da próxima parada (vale a qualquer hora: dá para escolher antes de entrar). */
  private trocarPneuDoBox() {
    if (!this.mundo.carro.pneu) return
    const b = this.mundo.box
    b.trocar = proximoComposto(b.trocar)
    this.aviso = { titulo: `Box: ${COMPOSTOS[b.trocar].nome}`, linha: COMPOSTOS[b.trocar].dica, t: performance.now() }
  }
  /** 6: arrumar tudo ou só os pneus na próxima parada (oficina.ts); não muda a parada em andamento. */
  private trocarServicoDoBox() {
    const w = this.mundo, b = w.box, c = w.carro
    if (!this.pista.pit || (!c.pneu && !c.dano)) return
    b.servico = outroServico(b.servico)
    const s = Math.round(planoDaParada(!!c.pneu, c.dano, b.servico).total)
    this.aviso = { titulo: `Box: ${NOME_SERVICO[b.servico].toLowerCase()}`, linha: b.servico === "tudo" ? `pneus e 70% da lataria · ~${s} s como está` : `rodas e pneus novos, a lataria fica · ~${s} s`, t: performance.now() }
  }
  /** 5: aceitou o aviso, e o HUD leva até a entrada da pit lane. */
  private aceitarBox() { if (this.ofertaBox && !this.boxChamado) { this.boxChamado = true; this.ofertaBox = null } }
  /** 3: o piloto de teste mostra como se faz (tutorial e Drift). */
  private alternarPiloto() { if (this.tutorial) this.alternarDemo(); else if (this.drift) this.alternarBotDrift() }

  /** R, Y no controle e o botão do toque: de volta à pista; na arrancada recomeça e no tutorial repõe a lição. */
  private resgate() {
    if (this.arrancada) this.recomecar()
    else if (this.tutorial) { this.pararDemo(); posicionar(this.mundo, this.tutorial) }
    else if (this.escola) this.porNaAula()
    else if (this.online?.rodovia) this.reunir(this.online)
    else resgatar(this.mundo)
    this.paradoT = 0
  }

  /** Rebobinar (rebobinar.ts): as fotos do estado e até quando a retomada anda devagar (relógio real, ms). */
  private fotos = new Rebobinador()
  private lentoAte = 0
  /** O começo (s) da volta em que o jogador rebobinou por último: o HUD diz por que ela não vale. */
  private voltaRebobinada: number | null = null

  /** Só onde tudo o que anda é daqui e nada vale ponto: pista livre e corrida solo, sem prova marcada. */
  private get podeRebobinar() {
    return !this.online && !this.desafio && !this.opcoes.prova && !this.tutorial && !this.arrancada && !this.transito && !this.temDrift
      && !this.acabou && (!this.largada || this.largada.apagou) && this.irParaGradeEm === null
  }

  /** Quantas vezes ainda dá nesta corrida (null: sozinho na pista, à vontade). */
  private get usosRestantes() { return this.corrida ? Math.max(0, REBOBINAR.porCorrida - this.fotos.usos) : null }

  /** Backspace ou o menu de pausa: volta uns segundos no tempo. A volta em andamento deixa de valer. */
  rebobinar() {
    const w = this.mundo, resta = this.usosRestantes
    const nao = (linha: string) => { this.aviso = { titulo: "Não dá para rebobinar", linha, t: performance.now() } }
    if (!this.podeRebobinar) { nao("Só na pista livre e na corrida sozinho, com o carro andando"); return }
    if (resta === 0) { nao(`Já foram os ${REBOBINAR.porCorrida} desta corrida`); return }
    // a melhor volta (já gravada) não se perde ao voltar para antes da linha
    const { melhor, fantasma } = w, voltou = this.fotos.voltar(w.t)
    if (voltou === null) { nao("Ande mais um pouco primeiro"); return }
    w.melhor = melhor; w.fantasma = fantasma; w.recorde = false; w.impacto = 0
    if (w.voltaIni !== null) { w.invalida = true; this.voltaRebobinada = w.voltaIni }
    if (!w.carro.dano || !destruido(w.carro.dano)) this.destruidoEm = null
    if (this.fimVolta && this.fimVolta.t > w.t) this.fimVolta = null
    this.ofertaBox = null; this.boxChamado = false
    this.paradoT = 0
    this.ct = novoControle()
    descartarVolta(this.telemetria)
    this.cena.corte(w.carro.psi)
    this.lentoAte = performance.now() + REBOBINAR.retoma * 1000
    const s = Math.round(voltou), sobra = this.usosRestantes
    this.aviso = { titulo: `Voltou ${s} s`, linha: `A volta não vale recorde${sobra === null ? "" : sobra === 0 ? " · foi o último desta corrida" : ` · ${sobra === 1 ? "resta 1" : `restam ${sobra}`} nesta corrida`}`, t: performance.now() }
  }

  /** Um sinal apertado ou solto: buzina e farol valem enquanto seguram; setas e alerta ligam e desligam. */
  private sinalizar(a: AcaoSinal, desce: boolean, fonte: FonteSinal, repete = false) {
    const s = this.sinais
    if (a === "buzina" || a === "farol") s.segurar(a, fonte, desce)
    else if (!desce || repete) return
    else if (a === "alerta") s.alternarAlerta()
    else s.alternarSeta(a === "setaEsq" ? 1 : -1)
  }

  /** Os botões de sinal do toque (celular). */
  sinalToque(a: AcaoSinal, desce: boolean) {
    if (desce) this.criarSom()
    if (!this.pausado || !desce) this.sinalizar(a, desce, "toque")
  }

  /** Controle: comando analógico do quadro e os botões de ação (pausa, resgate...). */
  private lerPad() {
    const { cmd, acoes } = this.leitorPad.ler()
    this.pad = cmd
    if (this.leitorPad.ativo) this.criarSom()
    for (const a of acoes) {
      if (this.sala) continue
      if (a === "pausa") { this.pausar(!this.pausado); continue }
      if (this.pausado) continue // pausado, só o Start vale
      else if (this.espectador) {
        if (a === "sobe") this.espectador.trocar(this.naPista(), 1)
        else if (a === "reduz") this.espectador.trocar(this.naPista(), -1)
        else if (a === "camera") this.espectador.proximaCamera()
        else if (a === "resgate") this.pararDeAssistir()
        else if (a === "recomeca") this.recomecarOuSeguir()
      }
      else if (a === "resgate" && this.podeAssistir) this.assistir()
      else if (a === "resgate") this.resgate()
      else if (a === "camera") this.trocarCamera()
      else if (a === "recomeca") this.recomecarOuSeguir()
      else if (a === "alerta" || a === "setaEsq" || a === "setaDir") this.sinalizar(a, true, "pad")
      else if (a === "sobe") this.trocarMarcha(1)
      else if (a === "reduz") this.trocarMarcha(-1)
    }
    for (const a of ["buzina", "farol"] as const) this.sinais.segurar(a, "pad", !this.pausado && this.leitorPad.segura(a))
  }

  /** Trocou de aba ou de aplicativo (ou bloqueou o celular): pausa, menos na sala ao vivo. */
  private aoEsconder = () => {
    if (!document.hidden) return
    this.soltarTeclas()
    if (!this.online && !this.acabou) this.pausar(true)
  }

  /**
   * Solta as teclas presas. Também quando a janela perde o foco: com Alt+Tab o soltar da tecla
   * não chega aqui, e o gás (ou a embreagem, o freio de mão) ficava apertado na volta.
   */
  private soltarTeclas = () => {
    for (const k of Object.keys(this.teclas) as (keyof Teclas)[]) this.teclas[k] = false
    this.sinais.soltar()
    this.cena.olharTras = false
    this.espectador?.soltarTeclas()
  }

  /**
   * Pausa ou continua e avisa a página. Ao pausar, solta as teclas presas: quem segurava o
   * gás e apertou Esc não volta acelerando.
   */
  pausar(sim: boolean) {
    if (sim === this.pausado) return
    this.pausado = sim
    if (sim) this.soltarTeclas()
    else this.ultimoT = 0 // o tempo parado não vira física
    // ao vivo a corrida segue com o menu aberto, e o som também
    this.som?.pausar(sim && !this.online)
    this.opcoes.aoPausar?.(sim)
  }

  /**
   * Celular em pé (levantamento de 18/12): a pista vira uma faixa e os botões a cobrem. Pausa,
   * como ao trocar de aba (menos na sala ao vivo); quem volta a deitar continua pela pausa.
   */
  pausarEmPe() {
    if (!this.online && !this.acabou) this.pausar(true)
  }

  /** Menu de pausa: recomeça do grid e continua. */
  recomecarDoGrid() { this.recomecar(); this.pausar(false) }

  /**
   * Toque na tela (celular): os botões da TelaJogo seguram as mesmas "teclas" do teclado,
   * com as mesmas rampas. O primeiro toque também liga o som (o navegador pede um gesto).
   */
  tocar(tecla: keyof Teclas, apertada: boolean) {
    if (apertada) this.criarSom()
    if (this.pausado) return
    this.teclas[tecla] = apertada
  }

  /** Botões de ação do toque: o mesmo que as teclas (Esc, C, R, marchas, 4, 5, 3 e Enter). */
  acaoToque(a: AcaoToque) {
    this.criarSom()
    if (a === "pausa") { this.pausar(!this.pausado); return }
    if (this.pausado) return
    if (a === "camera") this.trocarCamera()
    else if (a === "resgate") this.resgate()
    else if (a === "sobe" || a === "reduz") this.trocarMarcha(a === "sobe" ? 1 : -1)
    else if (a === "pneu") this.trocarPneuDoBox()
    else if (a === "servico") this.trocarServicoDoBox()
    else if (a === "box") this.aceitarBox()
    else if (a === "piloto") this.alternarPiloto()
    else if (a === "assistir") this.assistir()
    else this.recomecarOuSeguir()
  }

  /** A etapa do campeonato já valeu: Enter leva à tabela; nas outras provas, corre de novo. */
  private get etapaValeu() { return !!this.opcoes.prova?.campeonato && this.corrida?.fase === "fim" }
  private recomecarOuSeguir() { if (this.etapaValeu) this.opcoes.aoSeguir?.(); else this.recomecar() }

  /** px dos botões do canto de baixo à direita (o HUD desvia deles), ou 0 sem toque. */
  private toquePx = 0
  /** A tela virou (ou deixou de ser) de toque: sem a ajuda do teclado e o painel de teclas. */
  usarToque(px: number) {
    if (px && !this.toquePx) { this.mostrarAjuda = false; this.mostrarTeclas = false; this.ajudaAuto = false }
    if (!px) this.volanteDoToque(null)
    this.toquePx = px
  }

  /** A última linha dos placares finais: no toque há botão no lugar das teclas. */
  private rodape(texto: string) { return this.toquePx ? "" : texto }
  /** Volante do toque (dedo arrastando ou celular inclinado): -1..1, > 0 à esquerda; null solta. */
  private volanteToque: Analogico | null = null
  volanteDoToque(v: number | null) {
    if (v === null) { this.volanteToque = null; return }
    const a = (this.volanteToque ??= { volante: 0, gas: 0, freio: 0, mao: false })
    a.volante = v
  }

  get estadoToque(): EstadoToque {
    return {
      manual: this.sequencial, embreagem: this.comEmbreagem, alerta: this.sinais.alerta, seta: this.sinais.seta, arrancada: !!this.arrancada,
      pneu: this.mundo.carro.pneu && this.pista.pit ? COMPOSTOS[this.mundo.box.trocar].nome : null,
      servico: this.pista.pit && (this.mundo.carro.pneu || this.mundo.carro.dano) ? NOME_SERVICO[this.mundo.box.servico] : null,
      box: !!this.ofertaBox && !this.boxChamado, piloto: !!this.tutorial || !!this.drift,
      fim: this.acabou && !this.online, segue: this.etapaValeu, assistir: this.podeAssistir, assistindo: !!this.espectador,
    }
  }

  /** O menu de pausa mudou alguma coisa: vale na hora e fica guardado. */
  mudarNaPausa(m: MudancaPausa): EstadoPausa {
    if (m.camera !== undefined) { this.cena.modoCamera = m.camera; salvar(CHAVE_CAMERA, String(m.camera)) }
    if (m.retrovisor !== undefined) { this.cena.retrovisorLigado = m.retrovisor; salvar(CHAVE_RETROVISOR, m.retrovisor ? "1" : "0") }
    if (m.tc !== undefined) this.ajudas = comNivelTc(this.ajudas, m.tc)
    if (m.abs !== undefined) this.ajudas.abs = m.abs
    if (m.contra !== undefined) this.ajudas.contra = m.contra
    if (m.tc !== undefined || m.abs !== undefined || m.contra !== undefined) gravarAjudas(this.ajudas)
    if (m.opcoes) {
      this.opcoesAparelho = { ...this.opcoesAparelho, ...m.opcoes }; gravarOpcoes(this.opcoesAparelho); this.som?.volumes(this.opcoesAparelho)
      this.leitorPad.ajustar(this.opcoesAparelho)
      // gráficos: o HUD e o espelho mudam na hora; a resolução e a torcida, na próxima pista montada
      const leve = graficosLeves(this.opcoesAparelho, aparelhoDeToque())
      if (leve !== this.leve) { this.leve = leve; sombraNoHud(this.hud, !leve); if (leve) this.cena.retrovisorLigado = false; this.ajustar() }
      this.aplicarAcessivel()
    }
    return this.estadoPausa
  }
  /** Volumes, toque e vibração (opcoes.ts). */
  private opcoesAparelho = lerOpcoes()
  /** Gráficos leves (opcoes.ts `graficosLeves`), decididos ao montar a cena. */
  private leve = false
  /** Quanto os blocos do HUD crescem: no celular deitado (hud-zoom.ts). */
  private get zoomHud() { return this.toquePx ? zoomDoHud(this.hud.canvas.clientHeight) : 1 }

  /** Celular: um tranco curto na batida (o controle tem o dele, gamepad.ts). */
  private tremeuEm = 0
  private tremerAparelho(batida: number) {
    const t = performance.now()
    if (!this.toquePx || !this.opcoesAparelho.vibrar || batida < 0.004 || t - this.tremeuEm < 180) return
    this.tremeuEm = t
    try { navigator.vibrate?.(Math.round(25 + 110 * Math.min(1, Math.sqrt(batida)))) } catch { /* sem vibração */ }
  }
  // ---------- acessibilidade (pacote 3, acessivel.ts) ----------
  private legendas = new Legendas()
  private aplicarAcessivel() {
    const o = this.opcoesAparelho
    this.cena.calma = o.calma
    contornoNoHud(this.hud, o.contraste)
    usarPaleta(o.daltonico)
    this.legendas.ligadas = o.legendas
  }
  /** O aviso escrito de um som (se as legendas estiverem ligadas). */
  private legenda(tipo: Legenda, lado = "") { this.legendas.dizer(tipo, performance.now() / 1000, lado) }

  /** O toque curto do cartão de conquista (a página mostra o cartão). */
  somDeConquista() { this.som?.aviso("melhor") }
  alternarFantasma() { this.fantasmaLigado = !this.fantasmaLigado }
  alternarLinha() { this.cena.linhaVisivel = !this.cena.linhaVisivel }
  /** Liga ou desliga o som (o clique no menu é o gesto que deixa o navegador tocar). */
  alternarSom() {
    if (!this.criarSom()) return
    this.som!.alternar()
    salvar(CHAVE_MUDO, this.som!.mudo ? "1" : "0")
  }
  /** O som nasce no primeiro gesto (o navegador só toca depois dele), mudo se o jogador deixou mudo. */
  private criarSom(): boolean {
    if (this.som) return true
    try { this.som = new SomMotor(this.carro.motor) } catch { return false /* sem Web Audio: segue mudo */ }
    this.som.volumes(this.opcoesAparelho)
    if (ler(CHAVE_MUDO) === "1") this.som.alternar()
    if (this.pausado && !this.online) this.som.pausar(true)
    return true
  }

  get estadoPausa(): EstadoPausa {
    return {
      pista: this.pista.def.nome, carro: this.carro.nome, acerto: this.acerto.nome,
      rivais: this.opcoes.prova ? this.opcoes.prova.titulo : this.online ? "corrida ao vivo (não pausa)" : this.transito ? (this.via === "expressa" ? "trânsito na expressa (sem fim)" : "trânsito na rodovia (até bater)") : this.tutorial ? "tutorial de drift (Pátio)" : this.escola ? "escola de pilotagem (Autódromo de Teste)" : this.arrancada ? "arrancada (402 m contra um rival)" : this.drift ? "drift (3 voltas, sem controle de tração)" : this.nivelRivais ? `rivais ${NOME_NIVEL[this.nivelRivais]}` : "contra o relógio",
      melhor: this.mundo.melhor, fantasma: this.fantasmaLigado, linha: this.cena.linhaVisivel, som: this.som ? !this.som.mudo : ler(CHAVE_MUDO) !== "1",
      online: !!this.online, replay: this.temReplay, rebobinar: this.podeRebobinar && this.fotos.pode(this.mundo.t) ? { resta: this.usosRestantes } : false, camera: this.cena.modoCamera, tc: nivelTc(this.ajudas), abs: this.ajudas.abs, contra: this.ajudas.contra, volante: this.leitorPad.tipo === "volante" || this.leitorPad.tipo === "volante-sem-calibrar",
      retrovisor: this.cena.retrovisorLigado, opcoes: this.opcoesAparelho,
    }
  }

  /**
   * N: próximo carro (carros.ts): troca a física e o som juntos. Cada carro tem recordes e
   * fantasma próprios; recomeça do grid. Fica salvo para a próxima visita. Cada carro tem
   * as suas medalhas em cada pista (medalhas.ts).
   */
  private trocarCarro() {
    this.carro = CARROS[(CARROS.indexOf(this.carro) + 1) % CARROS.length]
    this.acerto = acertoDe(this.carro, this.acerto.id) // a mesma asa no carro novo
    this.def = defDe(this.carro, this.acerto)
    salvar(CHAVE_CARRO, this.carro.id)
    this.som?.trocarMotor(this.carro.motor)
    this.remontar()
    const d = descreverMotor(this.carro.motor)
    this.aviso = { titulo: `Carro: ${this.carro.nome}`, linha: `${nomeDaClasse(this.carro)} · ${this.carro.resumo} · N troca`, t: performance.now() }
    console.info(`[V4] carro ${this.carro.nome} (${this.def.id}) · motor ${d.nome}${d.credito ? ` (${d.credito})` : ""}`)
  }

  /**
   * Nome do que está na pista para os registros (analisar-voltas.test): na asa de fábrica, o
   * id do carro (até 07/12 o CARCARÁ saía como o acerto do laboratório, "traseira-aderente");
   * nas outras asas, o id do carro com a asa (`tormenta-asa-alta`).
   */
  private get idAcerto() {
    if (this.acerto !== this.carro.acertos[0]) return `${this.carro.id}-asa-${this.acerto.id}`
    return this.carro.id
  }

  /** V: próxima pintura. Fica salva para a próxima visita. */
  private trocarPintura() {
    const v = this.visual
    v.pintura = (v.pintura + 1) % PINTURAS.length
    salvarVisual(this.carro.id, v)
    this.cena.pintura(v.pintura)
    this.aviso = { titulo: `Pintura: ${PINTURAS[v.pintura].nome}`, linha: "V troca", t: performance.now() }
  }

  /** O aviso de agora (some em 2,5 s). */
  private get avisoNaTela() { return this.aviso && performance.now() - this.aviso.t < (this.aviso.dura ?? 2500) ? this.aviso : null }

  private lerTelemetria(): Telemetria {
    let salva = null
    try { salva = lerVolta(ler(this.chaveTel)) } catch { /* telemetria estragada */ }
    return novaTelemetria(salva)
  }

  /**
   * X: próxima pista. Cada pista tem o seu fantasma, telemetria e medalhas; a cena 3D é
   * montada de novo (o cenário depende do traçado). Fica salva para a próxima visita.
   */
  private trocarPista() {
    const i = PISTAS.findIndex((p) => p.id === this.pista.def.id)
    const def = PISTAS[(i + 1) % PISTAS.length]
    salvar(CHAVE_PISTA, def.id)
    this.pista = montarPista(def)
    this.remontar()
    this.aviso = { titulo: def.nome, linha: `${(this.pista.comprimento / 1000).toFixed(2).replace(".", ",")} km · X troca de pista`, t: performance.now() }
  }

  /** C: próxima câmera (atrás, capô, longe, dentro). Fica salva para a próxima visita. */
  private trocarCamera() {
    this.cena.modoCamera = (this.cena.modoCamera + 1) % 4
    this.aviso = { titulo: `Câmera: ${CAMERAS[this.cena.modoCamera]}`, linha: "C troca · Tab segurado olha para trás · 1 retrovisor", t: performance.now() }
    salvar(CHAVE_CAMERA, String(this.cena.modoCamera))
  }

  /** Monta tudo de novo para a pista e o acerto atuais (cena, mundo, recordes, largada). */
  private remontar() {
    this.prepararTempo()
    this.chave = this.chaveDoFantasma()
    this.chaveTel = chaveTelemetria(this.pista.def.id, this.def.id)
    this.telemetria = this.lerTelemetria()
    this.setores = novosSetores(this.pista.comprimento)
    this.dicaEng = null; this.dicasRecentes = []
    const { modoCamera, linhaVisivel, retrovisorLigado } = this.cena
    this.cena.destruir()
    this.cena = new Cena3D(this.gl, this.pista, this.def, this.visual, this.clima, this.leve)
    this.cena.modoCamera = modoCamera; this.cena.linhaVisivel = linhaVisivel; this.cena.retrovisorLigado = retrovisorLigado
    this.cena.escala = this.escala.escala
    this.janelaIntervalo.length = this.janelaCusto.length = 0 // montar a cena pesa: não conta
    this.ajustar()
    this.mundo = this.novo(lerFantasmaSalvo(this.chave))
    this.fimVolta = null
    this.ct = novoControle()
    this.largada = novaLargada()
    this.criarRivais()
    this.criarTransito()
    this.criarDrift()
  }

  /**
   * U: próxima asa do carro (média, baixa, alta; carros.ts). Cada uma tem recordes e
   * fantasma próprios; recomeça do grid. Fica salvo para a próxima visita.
   */
  private trocarAcerto() {
    const as = this.carro.acertos
    this.acerto = as[(as.indexOf(this.acerto) + 1) % as.length]
    this.def = this.acerto.def
    salvar(CHAVE_ACERTO, this.acerto.id)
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

  /** Subir/reduzir (teclas e botões dos controles): pede uma marcha; o primeiro pedido liga o sequencial. */
  private trocarMarcha(d: 1 | -1) {
    if (!this.sequencial) this.usarSequencial(true)
    this.mundo.carro.cambio.pedido = d
  }

  /** Sequencial (o jogador troca) ou automático. Fica salvo para a próxima visita. */
  private usarSequencial(sim: boolean) {
    this.sequencial = sim
    this.comEmbreagem = sim && this.querEmbreagem
    this.mundo.carro.cambio.manual = sim
    this.mundo.carro.cambio.comEmbreagem = this.comEmbreagem
    salvar(CHAVE_CAMBIO, this.comEmbreagem ? "embreagem" : sim ? "sequencial" : "automatico")
    this.aviso = sim
      ? { titulo: this.comEmbreagem ? "Manual com embreagem" : "Câmbio sequencial", linha: `${this.rotulos.sobe} sobe · ${this.rotulos.reduz} reduz · Z volta ao automático`, t: performance.now() }
      : { titulo: "Câmbio automático", linha: `${this.rotulos.sobe} ou ${this.rotulos.reduz} liga o sequencial de novo`, t: performance.now() }
  }

  /** Mundo novo com o vento do jogo (os testes de critério correm sem vento). */
  private novo(fantasma: Fantasma | null): Mundo {
    // no Drift o carro anda com o acerto de drift por cima (volante de 52°, a traseira escolhida)
    // na arrancada o carro é o preparado (arrancada.ts: pneu de arrancada e motor mais forte)
    const w = this.temDrift ? novoMundo(this.pista, defDrift(this.def, this.traseira), null) : novoMundo(this.pista, this.arrancada ? preparado(this.def) : this.def, fantasma)
    if (this.temDrift) w.rodouEm = Infinity // no drift rodar é manobra: sem o aviso RODOU
    w.vento = VENTO_PADRAO
    w.carro.cambio.manual = this.sequencial
    w.carro.cambio.comEmbreagem = this.comEmbreagem
    return w
  }

  /**
   * Rivais do zero (O troca o nível; recomeçar também os põe de volta no lugar). Cada um é
   * pedido em tempo de volta contra o recorde do jogador neste carro e pista, ou o ouro se
   * ainda não houver recorde (ritmo.ts). Cada rival corre com um carro da classe do jogador
   * (o seguinte na lista, depois o outro...), na asa de fábrica e pedido na tabela do carro
   * dele: a classe é empatada (balanco.test), então o mesmo tempo vale para todos.
   */
  private criarRivais(daGrade = false) {
    const nivel = this.online || this.temTransito || this.temDrift || this.arrancada ? null : this.nivelRivais, pista = this.pista.def.id, carro = this.carro.id
    // corrida (corrida.ts): primeiro a classificação, sozinho e sem semáforo; a grade vem depois
    if (!daGrade) this.irParaGradeEm = null
    this.ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
    this.bandeirasCorrida = novasBandeiras(); this.bandeiraT = 0; this.pretaBrancaAte = -Infinity
    if (!daGrade) this.corrida = nivel && (this.voltasCorrida || this.opcoes.evento) && !this.desafio ? novaCorrida(this.opcoes.evento ? EVENTO.voltas : this.voltasCorrida) : null
    // o evento (EVENTO): sem classificação, direto para a grade, como se fosse a 4ª volta
    // a prova marcada com a grade pronta também vai direto (prova.ts)
    const prova = this.opcoes.prova
    if (!daGrade && prova?.grade && this.corrida) { this.corrida.fase = "grade"; this.irParaGradeEm = this.mundo.t }
    if (!daGrade && this.opcoes.evento && this.corrida) { this.corrida.base = EVENTO.base; this.corrida.fase = "grade"; this.irParaGradeEm = this.mundo.t }
    this.calcarPneus()
    if (this.corrida?.fase === "classificacao") {
      this.rivais = []; this.longe = []; this.toqueCarro = null; this.largada = null
      this.cena.montarRivais([])
      return
    }
    const ref = this.mundo.melhor ?? MEDALHAS[pista]?.[carro]?.ouro ?? null
    const naTabela = ref !== null
    const n = prova?.quantos ?? lerQuantosRivais()
    const daClasse = CARROS.filter((c) => c.classe === this.carro.classe), eu = daClasse.indexOf(this.carro)
    const carroDo = (k: number) => daClasse[(eu + 1 + k) % daClasse.length]
    // no campeonato a ordem dos rivais muda de etapa para etapa (campeonato.ts)
    const tempos = (nv: Nivel, r: number, q: number) => { const t = temposDosRivais(nv, r, q); return prova?.campeonato ? temposDaEtapa(t, prova.semente ?? 0) : t }
    const quais = nivel && naTabela
      ? tempos(nivel, ref, n).map((T, k) => {
        const c = carroDo(k)
        return { ...RIVAIS[k], idCarro: c.id, def: c.def, fator: fatorPara(pista, c.id, T) ?? RIVAIS[k].fator }
      })
      : RIVAIS.slice(0, n)
    const semente = prova?.semente ?? this.semente ?? hashSemente(pista, carro, ++this.corridas)
    // o safety car: na corrida solo com voltas e rivais, e na sala de corrida com voltas (o mesmo
    // carro, branco com a barra de luzes; na sala só o dono decide)
    this.sc = (this.corrida && nivel && lerSafetyCar()) || this.scNaSala ? novoSafetyCar(CARROS.find((q) => q.id === "carcara")?.def ?? this.def) : null
    this.paradoDesde.clear(); this.longeSC = []; this.vigiaSalaT = -Infinity; this.scRecebido = null; this.filaNaSala = false
    this.cena.safetyCar(null)
    // "Vai chover": cada corrida sorteia a sua chuva, e a pista volta seca para a largada
    if (this.clima.muda) { this.pista.tempo = novoTempo(this.pista, this.clima.tempo, true, semente); this.radioChuva = { veio: false, molhou: false, secou: false }; this.choveu = false }
    // grade parada (estudo 12): o jogador numa casa, os rivais nas outras, o mais lento na frente;
    // na corrida, pela classificação (o mais rápido na pole)
    let casa = casaDoJogador(lerPosicaoLargada(), quais.length + 1, semente), naCasa = naGrade(quais, casa)
    if (this.corrida && nivel) {
      const marcados = naTabela ? tempos(nivel, ref, quais.length) : quais.map((_, k) => (this.corrida!.melhorClass ?? CORRIDA.semVolta) * (1 + CORRIDA.espalha * (k - quais.length / 2)))
      const grade = prova?.grade ? gradeMarcada(this.corrida, prova.grade) : montarGrade(this.corrida, quais.map((q, k) => ({ nome: q.nome, tempo: marcados[k] })), semente)
      casa = casaNaGrade(this.corrida)
      naCasa = quais.map((q) => { const g = casaDaGrade(grade.findIndex((x) => x.nome === q.nome)); return { ...q, adiante: g.s, lado: g.lado } })
    }
    this.rivais = nivel ? novosRivais(this.pista, this.carro.def, naCasa, semente, true) : []
    const regras = this.regras()
    if (regras.pneus) for (const r of this.rivais) r.carro.pneu = novoPneu(this.pneuDoRival(r.nome), this.pista.comprimento)
    // o evento: todo mundo larga com o pneu de quem já andou 3 voltas forte (cada rival um pouco diferente)
    if (this.opcoes.evento && this.corrida?.base) {
      const eu = this.mundo.carro
      if (eu.pneu) eu.pneu = pneuGasto(eu.pneu.composto, EVENTO.desgaste, eu.pneu.volta)
      this.rivais.forEach((r, k) => { if (r.carro.pneu) r.carro.pneu = pneuGasto(r.carro.pneu.composto, EVENTO.desgaste + EVENTO.varia * Math.sin(k * 2.4), r.carro.pneu.volta) })
    }
    // os rivais também amassam (dono, 09/12: "já bateram na minha bunda e ignoraram")
    if (regras.dano) for (const r of this.rivais) r.carro.dano = novoDano()
    if (this.rivais.length) this.porNaGrade(casa)
    this.longe = []; this.toqueCarro = null
    // cada rival com a física e a forma do seu carro
    const montados = this.rivais.map((r) => {
      const c = CARROS.find((x) => x.id === r.idCarro) ?? this.carro
      const k = RIVAIS.findIndex((q) => q.nome === r.nome), estilo = VISUAIS_RIVAIS[k] ?? {}
      // a dupla da mesma equipe do jogador pinta com a reserva (pit.ts equipeVisivel), como a garagem dela
      const equipe = equipeVisivel(estilo.equipe ?? -1, this.visual.equipe)
      return { nome: r.nome, pintura: r.pintura, def: c.def, visual: { ...VISUAL_PADRAO, ...estilo, equipe, forma: formaDoCarro(c.id), pintura: r.pintura, numero: r.numero } }
    })
    this.carrosDosRivais = new Map(montados.map((m) => [m.nome, m]))
    this.cena.montarRivais(montados)
  }

  /** O pneu que o engenheiro põe para o tempo e o tamanho da corrida (pneus.ts). */
  private pneuDoEngenheiro(): Composto {
    return compostoDoTempo(this.clima.tempo, this.voltasComPneu() || 5)
  }

  /**
   * Voltas da corrida em que há pneus e dano: a corrida solo com voltas e a sala ao vivo de
   * voltas (não a arrancada). 0 nos outros modos.
   */
  private voltasComPneu(): number {
    if (this.corrida) return this.corrida.voltas
    // voltas livres (0): pneu e dano valem como numa prova longa
    return this.online && !this.arrancada ? this.online.sessao.voltas || 10 : 0
  }

  /** Pneus e dano valem? Na corrida solo com voltas sempre; na sala, se o dono ligou (desligados por padrão). */
  private regras(): { pneus: boolean; dano: boolean } {
    if (!this.voltasComPneu() || this.online?.rodovia) return { pneus: false, dano: false }
    const sala = this.online?.sessao.cfg
    return sala ? { pneus: sala.pneus, dano: sala.dano } : { pneus: true, dano: true }
  }

  /**
   * Pneus só na corrida com voltas (pneus.ts): o jogador larga com o do lobby (ou o do
   * engenheiro) e a troca no box sugere o do engenheiro. Fora da corrida o carro anda sem
   * eles, como sempre (os recordes seguem comparáveis).
   */
  private calcarPneus() {
    const c = this.mundo.carro
    const { pneus, dano } = this.regras(), escolha = this.opcoes.prova ? "auto" : lerPneuLargada(), eng = this.pneuDoEngenheiro()
    if (pneus) c.pneu = novoPneu(escolha === "auto" ? eng : escolha, this.pista.comprimento); else delete c.pneu
    // o dano das batidas (dano.ts): o box conserta junto com a troca. Na arrancada solo também
    // (dono, 09/12), sem box: lá o carro destruído acaba a prova. No Trânsito e no Drift é opção
    // do lobby (dono, 12/12), desligada de início e com recorde separado
    const danoSolo = this.arrancada || ((this.temTransito || this.temDrift) && !this.tutorial && this.danoOpcional)
    if (dano || (danoSolo && !this.online && !this.desafio)) c.dano = novoDano(); else delete c.dano
    this.destruidoEm = null; this.guinchoEm.clear()
    this.mundo.box = novoBox(eng)
  }

  /**
   * O pneu de cada rival: o do engenheiro, e no seco um passo mais macio para quem ataca e
   * um mais duro para quem poupa (jeito, disputa.ts). Numa corrida longa a escolha pesa.
   */
  private pneuDoRival(nome: string): Composto {
    const eng = this.pneuDoEngenheiro()
    if (molhado(this.clima.tempo)) return eng
    const j = RIVAIS.find((q) => q.nome === nome)?.jeito
    const secos: Composto[] = ["macio", "medio", "duro"], k = secos.indexOf(eng)
    if (!j || k < 0) return eng
    return secos[Math.max(0, Math.min(2, k + (j.agressao > 0.75 ? -1 : j.agressao < 0.4 ? 1 : 0)))]
  }

  /** Depois da bandeirada, com pit lane: o pódio espera o carro parar no box (ou este tempo do mundo). */
  private voltaDeVoltaAte: number | null = null
  /** A volta de desaceleração do jogador até a garagem (montada longe da entrada do box). */
  private boxFinal: ParadaRival | null = null
  private pilotoDoFim: { calma: number; piloto: Piloto } | null = null

  /** A linha de corrida e o ritmo do carro do jogador (× `calma`), para a volta de desaceleração. */
  private linhaDoFim(calma = 1): Piloto {
    if (this.pilotoDoFim?.calma === calma) return this.pilotoDoFim.piloto
    const t = linhaGuardada(this.pista), v = perfilGuardado(t, this.mundo.carro.def, 1)
    const piloto: Piloto = { trajeto: t, alvo: (_w, k) => v[k] * calma }
    this.pilotoDoFim = { calma, piloto }
    return piloto
  }

  /** Estação e tempo desta corrida (clima.ts): o lobby escolhe, a sala impõe o do dono. */
  private clima: Clima = climaDe()

  /**
   * Põe a chuva ou a neve na pista (a física lê de lá). O desafio de amigo e o tutorial são
   * sempre no seco: a volta do amigo foi no seco, e o tutorial ensina o carro, não o tempo.
   */
  private prepararTempo() {
    const sala = this.online?.sessao.cfg
    const c = sala ? climaDe(sala.estacao, sala.tempo) : climaDe()
    const p = this.opcoes.prova?.clima
    this.clima = p ? climaDe(p.estacao, p.tempo) : this.opcoes.desafio || this.opcoes.tutorial || this.opcoes.escola ? { estacao: c.estacao, tempo: "seco" } : c
    // o "Vai chover" na sala: o dono decide a chuva e manda a todos (quadroOnline)
    this.pista.tempo = novoTempo(this.pista, this.clima.tempo, this.clima.muda, this.semente ?? 1)
    this.radioChuva = { veio: false, molhou: false, secou: false }; this.choveu = false
  }

  /** "Vai chover": o que o rádio já avisou nesta prova, e se a pista chegou a molhar (conquista). */
  private radioChuva = { veio: false, molhou: false, secou: false }
  private choveu = false

  /**
   * Quanto da prova já foi (0 largada, 1 bandeirada) para a chuva do "Vai chover": na corrida,
   * pelo carro da frente, e só depois da largada (a classificação e a grade ficam no seco);
   * fora dela, pelo relógio (`TEMPO_FISICA.muda.semVoltas`).
   */
  private progressoDaProva(): number {
    const c = this.corrida, w = this.mundo, on = this.online
    if (on) {
      // na sala, depois que as luzes apagam: pelo carro da frente, ou pelo relógio sem voltas
      if (on.apagaEm === null || on.arrancada) return 0
      if (!on.sessao.voltas || on.rodovia) return (on.sessao.agoraSala() - on.apagaEm) / 1000 / TEMPO_FISICA.muda.semVoltas
      return Math.max(0, this.lider().m / (on.sessao.voltas * this.pista.comprimento))
    }
    if (!c || !c.voltas) return w.t / TEMPO_FISICA.muda.semVoltas
    if (c.fase !== "corrida" && c.fase !== "fim") return 0
    const L = this.pista.comprimento
    let m = distanciaCorrida(w, L)
    for (const r of this.rivais) m = Math.max(m, distanciaCorrida(r, L))
    return Math.max(0, m / (c.voltas * L))
  }

  /**
   * O rádio do "Vai chover" (uma vez cada): a chuva começou; a pista molhou e o pneu é de
   * seco (o box sugere o de chuva e oferece a parada); a pista secou com o de chuva.
   */
  private radioDoTempo() {
    const tp = this.pista.tempo, w = this.mundo, pneu = w.carro.pneu, r = this.radioChuva
    if (!tp?.roteiro) return
    if (tp.molhada > 0.3) this.choveu = true
    const fala = (titulo: string, linha: string) => this.radio(titulo, linha)
    if (!r.veio && tp.forca > 0.05) {
      r.veio = true
      fala("Rádio: começou a chover", pneu ? "A pista vai molhar em menos de uma volta. Pneu de chuva no box (tecla 4)" : "A pista vai molhar aos poucos: freie mais cedo")
    }
    if (!pneu || !this.pista.pit) return
    if (!r.molhou && tp.molhada >= 0.45 && pneu.composto !== "chuva") {
      r.molhou = true; r.secou = false
      w.box.trocar = "chuva"
      fala("Rádio: pista molhada", "Box, box! O pneu de chuva já rende mais (tecla 5 aceita)")
      if (!this.boxChamado) this.ofertaBox = { ate: w.t + BOX_AVISO }
    }
    if (r.veio && !r.secou && tp.molhada <= 0.18 && tp.forca < 0.05 && pneu.composto === "chuva") {
      r.secou = true; r.molhou = false
      w.box.trocar = compostoDoTempo("seco", this.voltasComPneu() || 5)
      fala("Rádio: a pista secou", `O pneu de chuva vai se desmanchar: ${COMPOSTOS[w.box.trocar].nome.toLowerCase()} no box (tecla 5 aceita)`)
      if (!this.boxChamado) this.ofertaBox = { ate: w.t + BOX_AVISO }
    }
  }

  /** O recorde e o fantasma da chuva e da neve ficam à parte dos do seco. */
  private chaveDoFantasma() {
    const t = this.clima.tempo
    return chaveFantasma(this.pista.def.id, this.def.id) + (this.clima.muda ? ":instavel" : molhado(t) ? `:${t}` : "")
  }

  /** Os bots da sala ao vivo (só o dono os simula), pelo id da sala. */
  private botsOnline = new Map<number, Rival>()

  /**
   * Os bots da sala (dono, 08/12: "podendo colocar mais bots"): rivais do computador no carro
   * da sala, cada um na casa dele da grade, pedidos no nível da sala contra o ouro do carro
   * na pista. Só o dono os simula; a sala os repassa como jogadores.
   */
  private criarBotsOnline() {
    const on = this.online
    this.botsOnline.clear(); on?.bots.clear()
    if (!on || !on.sessao.host || this.arrancada) { if (on) this.rivais = []; return }
    const s = on.sessao, bots = s.jogadores.filter((j) => j.bot)
    if (!bots.length) { this.rivais = []; return }
    const pista = this.pista.def.id, carro = s.cfg.carro
    const ref = MEDALHAS[pista]?.[carro]?.ouro ?? null
    const tempos = ref !== null ? temposDosRivais(s.cfg.nivel, ref, bots.length) : null
    const quais = bots.map((j, k) => {
      const base = RIVAIS.find((q) => q.nome === j.nome) ?? RIVAIS[k % RIVAIS.length], g = casaDaGrade(s.casa(j.id))
      const def = defDoJogador(j.idFisica) ?? this.def
      return { ...base, def, idCarro: carro, adiante: g.s, lado: g.lado, fator: (tempos && fatorPara(pista, carro, tempos[k])) ?? base.fator }
    })
    this.rivais = novosRivais(this.pista, this.def, quais, hashSemente(pista, carro, s.largada?.sorte ?? 0), true)
    // as regras da sala valem para os bots também (eram só dos jogadores): o pneu gasta (e o
    // "Vai chover" os manda ao box buscar o de chuva) e as batidas amassam
    const regras = this.regras()
    for (const r of this.rivais) {
      if (regras.pneus) r.carro.pneu = novoPneu(this.pneuDoRival(r.nome), this.pista.comprimento)
      if (regras.dano) r.carro.dano = novoDano()
    }
    this.rivais.forEach((r, k) => {
      const id = bots[k].id
      this.botsOnline.set(id, r)
      on.bots.set(id, { carro: r.carro, proj: r.proj, gas: 0, linhas: 0, sAnt: r.proj.s, chegou: false })
    })
  }

  /**
   * A escola: o carro no começo da lição e, na lição do vácuo, o rival de treino `adiante` m à
   * frente na linha de corrida, no mesmo embalo, num ritmo mais calmo que o perfil (escola.ts).
   */
  private porNaAula() {
    const e = this.escola!, w = this.mundo
    posicionarAula(w, e)
    const a = aulaAtual(e), tr = a.treino
    if (!tr) { if (this.rivais.length) { this.rivais = []; this.longe = []; this.cena.montarRivais([]) } return }
    const base = RIVAIS[1]
    this.rivais = novosRivais(this.pista, this.def, [{ ...base, def: this.def, idCarro: this.carro.id, adiante: w.proj.s + tr.adiante, fator: tr.fator, jeito: JEITO_TREINO }], 1)
    const r = this.rivais[0]
    segurarTreino(r, a)
    r.carro.vx = velocidade(w.carro); r.carro.cambio.marcha = w.carro.cambio.marcha
    this.longe = []; this.toqueCarro = null
    const estilo = VISUAIS_RIVAIS[1] ?? {}
    this.cena.montarRivais([{ nome: r.nome, pintura: r.pintura, def: this.def, visual: { ...VISUAL_PADRAO, ...estilo, forma: formaDoCarro(this.carro.id), pintura: r.pintura, numero: r.numero } }])
  }

  /** Põe o jogador parado na casa k da grade dos rivais (rivais.ts casaDaGrade). */
  private porNaGrade(k: number) {
    const p = this.pista, w = this.mundo, c = w.carro, g = casaDaGrade(k)
    const i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i]
    c.x = p.x[i] - Math.sin(h) * g.lado; c.y = p.y[i] + Math.cos(h) * g.lado; c.psi = h
    c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
    w.proj = projetar(p, c.x, c.y, i)
  }

  private recomecar() {
    this.voltaRebobinada = null
    if (this.online || this.etapaValeu) return // na sala ao vivo a largada é uma só; a etapa do campeonato que valeu, também
    this.resultadoFinal = null
    this.espectador = null; this.cena.olharDe = null
    this.podioEm = null
    this.voltaDeVoltaAte = null
    this.boxFinal = null
    this.cena.esconderPodio()
    descartarVolta(this.telemetria)
    zerarVolta(this.setores)
    this.fimVolta = null
    this.dicaEng = null
    this.mundo = this.novo(this.mundo.fantasma)
    this.criarRivais() // depois do mundo novo: põe o jogador na casa dele
    this.ct = novoControle()
    this.largada = this.tutorial || this.escola || this.arrancada ? null : novaLargada()
    this.cena.limparMarcas()
    this.criarTransito()
    this.criarDrift()
    this.criarArrancada()
    if (this.tutorial) {
      this.pararDemo()
      // Enter: a lição de agora de novo (no fim, o tutorial do começo); o relógio do mundo zerou
      const tu = this.tutorial.fase === "fim" ? novoTutorial() : this.tutorial
      tu.fase = "tentando"; tu.desde = 0
      this.tutorial = tu
      posicionar(this.mundo, tu)
    }
    if (this.escola) {
      // Enter: a lição de agora de novo (no fim, a escola do começo, com as notas guardadas)
      const e = this.escola.fase === "fim" ? novaEscola(this.carro.id) : this.escola
      e.fase = "tentando"; e.desde = 0
      this.escola = e
      this.porNaAula()
    }
  }

  /**
   * A classificação acabou: mundo novo na grade (a ordem pela melhor volta), rivais nas casas
   * deles e o semáforo. O fantasma e os recordes ficam.
   */
  private irParaGrade() {
    descartarVolta(this.telemetria)
    zerarVolta(this.setores)
    this.fimVolta = null; this.dicaEng = null
    this.mundo = this.novo(this.mundo.fantasma)
    this.criarRivais(true)
    this.ct = novoControle()
    this.largada = novaLargada()
    this.cena.limparMarcas()
    const c = this.corrida!, casa = casaNaGrade(c)
    if (c.base) this.aviso = { titulo: `Evento: ${c.base + 1}ª volta de ${c.voltas + c.base}`, linha: `Pneus gastos para todos · larga em P${casa + 1} · o box está aberto`, t: performance.now() }
    else if (this.opcoes.prova?.grade) this.aviso = { titulo: `${this.opcoes.prova.titulo} · larga em P${casa + 1} de ${c.grade.length}`, linha: this.opcoes.prova.linha, t: performance.now() }
    else this.aviso = { titulo: `Classificação: P${casa + 1} de ${c.grade.length}`, linha: c.melhorClass === null ? "Sem volta válida: larga em último" : `Sua melhor: ${tempoCorrida(c.melhorClass)} · ${c.voltas} voltas, valendo`, t: performance.now() }
  }

  /** Posição e volta da última vez que o som olhou (ganhou/perdeu posição, sino da última volta). */
  private ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
  /** As bandeiras de durante a corrida (bandeiras.ts), o último quadro delas e até quando a preta e branca fica na tela. */
  private bandeirasCorrida = novasBandeiras()
  private bandeiraT = 0
  private pretaBrancaAte = -Infinity

  /**
   * As bandeiras valem agora? Na corrida com voltas, durante a corrida; nas voltas livres, com
   * rivais na pista (dono, 19/12: "não vi nada das bandeiras" — o lobby vem em "Livre", e lá
   * elas não existiam). Fora de autódromo (rodovia, arrancada, drift, tutorial) e ao vivo, não.
   */
  private get bandeirasValem(): boolean {
    const c = this.corrida
    if (c) return c.fase === "corrida"
    return this.rivais.length > 0 && !this.transito && !this.arrancada && !this.temDrift && !this.tutorial && !this.escola && !this.online && !this.acabou
  }

  /** Quem está na corrida, onde e a que velocidade (fora: guinchado ou no box). */
  private naPistaDasBandeiras(): { eu: NaPista; outros: NaPista[] } {
    const L = this.pista.comprimento, w = this.mundo, on = this.online
    // na sala (só com o safety car): pelas linhas cruzadas; os bots do dono primeiro, na ordem de
    // `this.rivais` (passoBandeirasCorrida lê a amarela deles pelo índice)
    if (on) return {
      eu: { nome: EU, s: w.proj.s, m: this.minhaDistanciaNaSala(), v: velocidade(w.carro), foraDaPista: w.box.naPit || on.terminou },
      outros: [
        ...this.botsNaProva().map((b) => ({ nome: b.nome, s: b.s, m: b.m, v: b.v, foraDaPista: b.fora })),
        ...on.outrosNaProva().map((o) => ({ nome: o.nome, s: o.s, m: o.m, v: o.v, foraDaPista: o.terminou })),
        ...(this.sc && naPistaSC(this.sc) ? [{ nome: "SAFETY CAR", s: this.sc.s, m: this.sc.m, v: Math.max(this.sc.v, 9), foraDaPista: this.sc.naPit, semIncidente: true }] : []),
      ],
    }
    return {
      eu: { nome: EU, s: w.proj.s, m: distanciaCorrida(w, L), v: velocidade(w.carro), foraDaPista: w.box.naPit },
      outros: [
        ...this.rivais.map((r) => ({ nome: r.nome, s: r.proj.s, m: distanciaCorrida(r, L), v: velocidade(r.carro), foraDaPista: !!r.guinchado || !!r.box })),
        // o safety car também não se passa (e ele nunca é incidente)
        ...(this.sc && naPistaSC(this.sc) ? [{ nome: "SAFETY CAR", s: this.sc.s, m: this.sc.m, v: Math.max(this.sc.v, 9), foraDaPista: this.sc.naPit, semIncidente: true }] : []),
      ],
    }
  }

  /**
   * O safety car (safetycar.ts): só na corrida solo com voltas e rivais. `paradoDesde` guarda,
   * por rival, desde quando ele está parado na pista (a amarela dele) ou destruído.
   */
  private sc: SafetyCar | null = null
  private paradoDesde = new Map<string, number>()
  private longeSC: number[] = []

  /** O perfil de corrida em que o safety car se baseia (o do carro dele, no tempo de agora). */
  private perfilDoSC(sc: SafetyCar) {
    return perfilGuardado(linhaGuardada(this.pista), defNoTempo(sc.carro.def, this.pista.tempo?.planejada ?? 1), 1)
  }

  /** Onde está o líder da corrida (m da volta e m desde a largada), entre quem ainda corre. */
  private lider(): { s: number; m: number; v: number } {
    const L = this.pista.comprimento, w = this.mundo
    if (this.online) {
      let melhor = { s: w.proj.s, m: this.minhaDistanciaNaSala(), v: velocidade(w.carro) }
      for (const o of [...this.botsNaProva(), ...this.online.outrosNaProva()]) if (o.m > melhor.m) melhor = { s: o.s, m: o.m, v: o.v }
      return melhor
    }
    let melhor = { s: w.proj.s, m: distanciaCorrida(w, L), v: velocidade(w.carro) }
    for (const r of this.rivais) {
      if (r.guinchado) continue
      const m = distanciaCorrida(r, L)
      if (m > melhor.m) melhor = { s: r.proj.s, m, v: velocidade(r.carro) }
    }
    return melhor
  }

  /**
   * Dez vezes por segundo, com as bandeiras: chama o safety car se um rival está parado (ou
   * destruído) na pista há `SAFETY_CAR.parado` s, e diz a ele quando a pista ficou limpa.
   */
  private vigiarSafetyCar(t: number) {
    const sc = this.sc, c = this.corrida, b = this.bandeirasCorrida
    if (this.online) return // na sala, passoSCdaSala vigia
    if (!sc || !c) return
    for (const r of this.rivais) {
      // destruído conta mesmo marcado para o box (ele não chega lá: espera o guincho), e quem vai ao
      // box também, se parou na pista, fora da pit lane
      const pit = this.pista.pit
      const parado = !r.guinchado && ((!!r.carro.dano && destruido(r.carro.dano)) || (!r.box && b.amarelas.has(r.nome))
        || (!!r.box && velocidade(r.carro) < 3 && !(pit && entre(r.proj.s, pit.entra, pit.sai))))
      if (!parado) this.paradoDesde.delete(r.nome)
      else if (!this.paradoDesde.has(r.nome)) this.paradoDesde.set(r.nome, t)
    }
    if (comandaACorrida(sc)) { sc.limpa = this.paradoDesde.size === 0; return }
    const L = this.pista.comprimento, lider = this.lider()
    const faltam = c.voltas - Math.floor(lider.m / L)
    const parou = [...this.paradoDesde.entries()].find(([, desde]) => t - desde >= SAFETY_CAR.parado)
    if (!parou || sc.vezes >= SAFETY_CAR.maximo || faltam < SAFETY_CAR.faltam) return
    chamarSafetyCar(sc, this.pista, linhaGuardada(this.pista), lider.s, lider.m, lider.v)
    this.som?.semaforo("luz")
    this.radio("Safety car na pista", `${parou[0]} parou: amarela na pista toda. Fila atrás dele, sem ultrapassar`)
  }

  /**
   * Com o safety car: a fila. Cada rival recebe o carro logo à frente dele na ordem da corrida
   * (disputa.ts `fila`), o safety car para o primeiro; quem está parado, no box ou guinchado não
   * entra na fila. Sem ele, ninguém tem fila.
   */
  private montarFila(geral: boolean) {
    if (!geral) { for (const r of this.rivais) r.mente.fila = null; return }
    const L = this.pista.comprimento, w = this.mundo, sc = this.sc!, on = this.online
    const ordem: { quem: CorredorDaDisputa; m: number; rival?: Rival }[] = []
    if (naPistaSC(sc) && !sc.naPit) ordem.push({ quem: sc, m: sc.m })
    if (on) {
      // na sala (no dono): as distâncias pelas linhas cruzadas, e os amigos como os bots os enxergam
      this.filaNaSala = true
      if (!w.box.naPit && !on.terminou) ordem.push({ quem: w, m: this.minhaDistanciaNaSala() })
      for (const b of this.botsNaProva()) if (!b.fora && b.v >= 5) ordem.push({ quem: b.rival, m: b.m, rival: b.rival })
      for (const o of on.outrosNaProva()) {
        const quem = this.corredoresSala?.find((c) => c.carro === o.carro)
        if (quem && !o.terminou) ordem.push({ quem, m: o.m })
      }
    } else {
      if (!w.box.naPit) ordem.push({ quem: w, m: distanciaCorrida(w, L) })
      for (const r of this.rivais) if (!r.guinchado && !r.box && velocidade(r.carro) >= 5) ordem.push({ quem: r, m: distanciaCorrida(r, L), rival: r })
    }
    ordem.sort((a, b) => b.m - a.m)
    for (const r of this.rivais) r.mente.fila = null
    ordem.forEach((o, k) => { if (o.rival && k > 0) o.rival.mente.fila = ordem[k - 1].quem })
  }

  /** A sala é de corrida com voltas: tem safety car (só o dono decide; os outros seguem). */
  private get scNaSala() { const on = this.online; return !!on && !on.arrancada && !on.rodovia && on.sessao.voltas > 0 && on.sessao.cfg.safety }
  /** Na sala, o safety car manda na corrida agora (amarela geral para todos). */
  private get scNaSalaComanda() { return !!this.online && !!this.sc && comandaACorrida(this.sc) && this.online.apagaEm !== null }
  /** Os bots do dono estão com a amarela e a fila do safety car (para soltar quando ele sai). */
  private filaNaSala = false
  private vigiaSalaT = -Infinity
  /** Convidado da sala com o dono ainda nela: a chuva e o safety car vêm dele. */
  private get seguindoODono() { const s = this.online?.sessao; return !!s && !s.host && !s.hostSaiu }
  /** O que chegou do dono para o safety car e ainda não foi aplicado (passoSCdaSala). */
  private scRecebido: { sc: NonNullable<PistaDaSala["sc"]>; atraso: number } | null = null

  /** m desde a largada na sala, pelas linhas cruzadas (online/corrida.ts `outrosNaProva`). */
  private minhaDistanciaNaSala() { return ((this.online?.linhas ?? 0) - 1) * this.pista.comprimento + this.mundo.proj.s }

  /** Os bots do dono na prova: m pelas linhas que a sala conta, e se já saíram dela. */
  private botsNaProva() {
    const on = this.online, L = this.pista.comprimento, lista: { rival: Rival; nome: string; s: number; m: number; v: number; fora: boolean; terminou: boolean; destruido: boolean }[] = []
    if (!on) return lista
    for (const [id, r] of this.botsOnline) {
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
  private vigiarSCdaSala(t: number) {
    const sc = this.sc, on = this.online, w = this.mundo
    if (!sc || !on || !on.sessao.host || on.apagaEm === null) return
    // `apagaEm` vem já no semáforo (as luzes ainda acesas): o grid parado não é carro parado, e
    // quem sai devagar da largada tem `SALA_LARGOU` s antes de contar
    if (on.sessao.agoraSala() - on.apagaEm < SALA_LARGOU * 1000) { this.paradoDesde.clear(); return }
    const pit = this.pista.pit, L = this.pista.comprimento
    const naPitLane = (s: number) => !!pit && entre(s, pit.entra, pit.sai)
    const quem = [
      { nome: on.sessao.euJogador?.nome ?? "O dono", s: w.proj.s, v: velocidade(w.carro), terminou: on.terminou, destruido: !!w.carro.dano && destruido(w.carro.dano), fora: w.box.naPit, bot: false },
      ...this.botsNaProva().map((b) => ({ ...b, bot: true })),
      ...on.outrosNaProva().map((o) => ({ ...o, fora: false, bot: false })),
    ]
    const vivos = new Set<string>()
    for (const q of quem) {
      if (q.fora || q.terminou || !(q.destruido || (q.v < 3 && !naPitLane(q.s)))) continue
      vivos.add(q.nome)
      if (!this.paradoDesde.has(q.nome)) this.paradoDesde.set(q.nome, t)
    }
    for (const nome of [...this.paradoDesde.keys()]) if (!vivos.has(nome)) this.paradoDesde.delete(nome)
    const bots = new Set(quem.filter((q) => q.bot).map((q) => q.nome))
    const atrapalha = [...this.paradoDesde.entries()].filter(([nome, desde]) => bots.has(nome) || t - desde < GUINCHO)
    const lider = this.lider()
    // a prova acabou para o líder: o safety car não tem mais o que fazer
    if (comandaACorrida(sc) && lider.m >= on.sessao.voltas * L) { const antes = sc.fase; sc.fase = "fora"; sc.naPit = false; this.falaDoSC(antes, sc.fase); return }
    if (comandaACorrida(sc)) { sc.limpa = atrapalha.length === 0; return }
    const faltam = on.sessao.voltas - Math.floor(lider.m / L)
    const parou = atrapalha.find(([, desde]) => t - desde >= SAFETY_CAR.parado)
    if (!parou || sc.vezes >= SAFETY_CAR.maximo || faltam < SAFETY_CAR.faltam) return
    chamarSafetyCar(sc, this.pista, linhaGuardada(this.pista), lider.s, lider.m, lider.v)
    this.falaDoSC("fora", sc.fase, parou[0])
  }

  /**
   * O safety car na sala, a cada passo (240 Hz). O dono o move (como na corrida solo); o convidado
   * o segue pelo que o dono manda. Em todo lugar o carro de cada um bate nele.
   */
  private passoSCdaSala(dt: number) {
    const sc = this.sc!, on = this.online!, p = this.pista, t = this.mundo.t
    // o dono vigia dez vezes por segundo quem parou (com ou sem o safety car na pista; ela avisa)
    if (on.sessao.host && t - this.vigiaSalaT >= 0.1) { this.vigiaSalaT = t; this.vigiarSCdaSala(t) }
    const antes = sc.fase
    if (this.seguindoODono) {
      const r = this.scRecebido
      this.scRecebido = null
      seguirSafetyCar(sc, p, linhaGuardada(p), p.pit ?? null, r?.sc ?? null, r?.atraso ?? 0, dt)
    } else if (on.apagaEm !== null && sc.fase !== "fora") {
      passoSafetyCar(sc, p, linhaGuardada(p), this.perfilDoSC(sc), p.pit ?? null, this.lider(), dt)
    }
    this.falaDoSC(antes, sc.fase)
    if (naPistaSC(sc) && !sc.naPit) this.baterNoSC(sc, dt)
  }

  /** O rádio e o som quando o safety car muda de fase (na sala; o solo avisa onde decide). */
  private falaDoSC(antes: FaseSafetyCar, agora: FaseSafetyCar, quem?: string) {
    if (antes === agora) return
    if (antes === "fora" && agora === "pista") {
      // a amarela conta daqui: a ordem de antes (com verde) não vira ultrapassagem
      this.bandeirasCorrida = novasBandeiras(); this.bandeiraT = 0
      this.som?.semaforo("luz")
      this.radio("Safety car na pista", `${quem ? `${quem} parou` : "Carro parado na pista"}: amarela na pista toda. Fila atrás dele, sem ultrapassar`)
    } else if (agora === "entrando") this.radio("Safety car entra nesta volta", "Luzes apagadas: a corrida volta quando o líder cruzar a linha")
    else if (agora === "fora" && (antes === "relargada" || antes === "entrando")) { this.som?.semaforo("vai"); this.radio("Verde!", "Corrida liberada: pode ultrapassar") }
  }

  /** O jogador bate no safety car como num rival (ele não amassa: é só o empurrão e o dano do jogador). */
  private baterNoSC(sc: SafetyCar, dt: number) {
    const w = this.mundo
    for (const t of colisoes([w.carro, sc.carro], this.longeSC, dt)) {
      if (t.novo || t.vn > CONTATO.raspao) w.impacto = Math.max(w.impacto, t.vn)
      if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
    }
  }

  /** Uma fala do rádio no alto da tela por 6 s (e no console, para os testes). */
  private radio(titulo: string, linha: string) {
    this.aviso = { titulo, linha, t: performance.now(), dura: 6000 }
    console.info(`[V4] rádio: ${titulo} · ${linha}`)
  }

  /** Um passo do safety car na corrida (240 Hz): anda, entra no box e solta a relargada. */
  private passoDoSafetyCar(dt: number) {
    const sc = this.sc, c = this.corrida
    if (!sc || !c || sc.fase === "fora") return
    if (c.fase !== "corrida") { sc.fase = "fora"; this.cena.safetyCar(null); return }
    const ev = passoSafetyCar(sc, this.pista, linhaGuardada(this.pista), this.perfilDoSC(sc), this.pista.pit ?? null, this.lider(), dt)
    if (ev === "entra") this.radio("Safety car entra nesta volta", "Luzes apagadas: a corrida volta quando o líder cruzar a linha")
    else if (ev === "verde") { this.som?.semaforo("vai"); this.radio("Verde!", "Corrida liberada: pode ultrapassar") }
  }

  /**
   * Dez vezes por segundo: abre e fecha as amarelas e conta a ultrapassagem sob amarela, que soma
   * a mesma penalidade do corte (dono, 18/12: "faz as bandeiras").
   */
  private passoBandeirasCorrida(t: number) {
    if (t - this.bandeiraT < 0.1) return
    const dt = this.bandeiraT ? t - this.bandeiraT : 0.1, b = this.bandeirasCorrida, c = this.corrida
    this.bandeiraT = t
    const { eu, outros } = this.naPistaDasBandeiras(), antes = b.ultrapassagens
    const geral = !!this.sc && comandaACorrida(this.sc)
    passoBandeiras(b, t, dt, this.pista.comprimento, eu, outros, geral)
    // os rivais também respeitam a amarela (disputa.ts `amarela`); com o safety car, a pista toda
    this.rivais.forEach((r, k) => { r.mente.amarela = geral || amarelaPara(b, this.pista.comprimento, outros[k]) })
    this.montarFila(geral)
    this.vigiarSafetyCar(t)
    if (b.ultrapassagens > antes) {
      if (c) c.amarelas = b.ultrapassagens
      if (this.online) this.online.penalidade = b.ultrapassagens * CORRIDA.penalidade
      this.som?.evento("corte"); this.legenda("corte")
      // nas voltas livres não há tempo de prova para somar: só o aviso
      this.aviso = { titulo: geral ? "Safety car" : "Bandeira amarela", linha: c || this.online ? `Ultrapassou sob amarela: +${CORRIDA.penalidade} s de penalidade` : `Ultrapassou sob amarela (na corrida, +${CORRIDA.penalidade} s)`, t: performance.now() }
    }
  }

  /** A bandeira que o jogador vê agora no HUD (a preta e branca por 4 s depois da advertência). */
  private bandeiraNaTela(): BandeiraNaTela | null {
    if (this.sc && comandaACorrida(this.sc) && (this.bandeirasValem || this.online)) {
      if (this.corrida && this.mundo.t < this.pretaBrancaAte) return "pretaBranca"
      return this.sc.fase === "relargada" ? "relargada" : "safety"
    }
    if (!this.bandeirasValem) return null
    if (this.corrida && this.mundo.t < this.pretaBrancaAte) return "pretaBranca"
    const { eu, outros } = this.naPistaDasBandeiras()
    return bandeiraDoJogador(this.bandeirasCorrida, this.pista.comprimento, eu, outros)
  }

  /**
   * Na corrida, a cada 0,25 s: o som de ganhar ou perder posição (só se a nova durar esse
   * tempo, e no máximo um a cada 1,5 s: emparelhado, a ordem troca e destroca) e o sino ao
   * entrar na última volta.
   */
  private sonsDaCorrida(t: number) {
    const o = this.ouvido, c = this.corrida!
    if (t - o.t < 0.25) return
    o.t = t
    const todos = this.naCorrida(), L = this.pista.comprimento
    const pos = posicaoDoJogador(todos), volta = voltaAtual(c, todos[0].m, L)
    if (o.pos && pos !== o.pos && t - o.ultimoSom > 1.5 && c.inicio !== null && t - c.inicio > 3) { this.som?.evento(pos < o.pos ? "ganhou" : "perdeu"); this.legenda(pos < o.pos ? "ganhou" : "perdeu"); o.ultimoSom = t }
    if (o.volta && volta !== o.volta && volta === c.voltas && c.voltas > 1) { this.som?.evento("ultima"); this.legenda("ultima") }
    o.pos = pos; o.volta = volta
  }

  /**
   * Pódio (lote 4): 3 s depois da bandeirada do jogador, os três primeiros (pelo resultado de
   * agora; quem não chegou entra pelo tempo estimado) sobem no pódio com os seus carros.
   */
  private subirAoPodio() {
    if (!this.corrida) return
    const r = this.resultadoDaCorrida()
    const top = r.slice(0, 3).map((x): NoPodio | undefined => x.eu ? { nome: "VOCÊ", def: this.def, visual: this.visual, piloto: lerPiloto() } : this.carrosDosRivais.get(x.nome))
    this.cena.mostrarPodio(top.filter((x): x is NoPodio => !!x))
  }

  /** A classificação final travada (no campeonato ela vale pontos e não pode mudar depois), ou null. */
  private resultadoFinal: Resultado[] | null = null
  private resultadoDaCorrida(): Resultado[] {
    return this.resultadoFinal ?? resultado(this.corrida!, this.mundo.t, this.pista.comprimento, this.naCorrida(), this.mundo.cortes)
  }

  /** A corrida acabou para o jogador (bandeirada ou guincho): conta o feito e, no campeonato, a etapa. */
  private fecharCorrida(): Resultado[] {
    const c = this.corrida!, r = this.resultadoDaCorrida(), eu = r.find((x) => x.eu)!, pos = r.indexOf(eu) + 1
    if (this.opcoes.prova?.campeonato) {
      this.resultadoFinal = r
      this.opcoes.aoEtapa?.(r.map((x) => ({ nome: x.nome, fora: x.abandonou })))
    }
    this.fez({ tipo: "corrida", pista: this.pista.def.id, pos, de: r.length, largou: casaNaGrade(c) + 1, voltas: c.voltas, penal: eu.penal, molhado: molhado(this.clima.tempo) || this.choveu, abandonou: eu.abandonou })
    return r
  }

  /** O jogador recebeu a bandeirada: o som da melhor volta se ganhou, e a linha do registro. */
  private bandeirada() {
    if (this.rivais.length && !this.online) {
      // com pit lane e pneus, a volta de desaceleração acaba no box (dono, 08/12: a saída da pista ao acabar a partida)
      if (this.pista.pit && this.mundo.carro.pneu) this.voltaDeVoltaAte = this.mundo.t + JOGO_PODIO.voltaDeVolta
      else this.podioEm = this.mundo.t + JOGO_PODIO.espera
    }
    const c = this.corrida!, r = this.fecharCorrida()
    const pos = r.findIndex((x) => x.eu) + 1, eu = r[pos - 1]
    this.som?.evento("chegada"); this.legenda("chegada")
    if (pos === 1) this.som?.evento("vitoria")
    console.info(`[V4] corrida ${this.pista.def.id} ${c.voltas} voltas: P${pos} de ${r.length} · ${tempoCorrida(eu.tempo)}${eu.penal ? ` (+${eu.penal} s de corte)` : ""} · largou em P${casaNaGrade(c) + 1}`)
  }

  /** Metros desde a largada de cada um (o jogador como VOCÊ, sempre o primeiro) e a velocidade agora. */
  private naCorrida() {
    const L = this.pista.comprimento
    return [{ nome: EU, m: distanciaCorrida(this.mundo, L), v: velocidade(this.mundo.carro) }, ...this.rivais.map((r) => ({ nome: r.nome, m: distanciaCorrida(r, L), v: velocidade(r.carro) }))]
  }

  /** O modo Trânsito vale aqui? (não no desafio de amigo nem na sala ao vivo) */
  private get temTransito() { return this.modoTransito && !this.desafio }
  private get temDrift() { return this.modoDrift && !this.online && !this.desafio }

  /**
   * Arrancada: a prova nova, o jogador na faixa da esquerda e o rival (o mesmo carro) na da
   * direita. Na sala ao vivo (`sorte` da sala), o rival é o outro jogador: o dono na esquerda, o
   * convidado na direita, e a árvore é a mesma para os dois.
   */
  private criarArrancada(sorte?: number, atraso = 0) {
    if (!this.arrancada) return
    // sozinho, o jogador encosta no estágio (lote 5); na sala a árvore é a da sala, na linha
    this.arrancada = sorte === undefined ? novaArrancada(undefined, undefined, undefined, !this.online) : novaArrancada(sorte, 0.5, 0.5)
    // a árvore conta do relógio da sala: a aba que começou atrasada não fica atrás do outro
    this.arrancada.t = Math.max(0, atraso)
    this.novoRecordeArrancada = false
    this.recordeArrancada = lerRecordeArrancada(ler(this.chaveArrancada))
    const lado = this.ladoArrancada
    this.arrancada.jog.lado = lado; this.arrancada.rival.lado = lado === 1 ? -1 : 1
    this.mundo.proj = porNaFaixa(this.pista, this.mundo.carro, lado * ARRANCADA.faixa, this.arrancada.estagio ? ESTAGIO.recua : 0)
    this.mundo.voltaIni = null
    if (this.online) { this.rivalArrancada = null; return } // o outro carro vem da sala
    this.rivalArrancada = new RivalArrancada(this.pista, preparado(this.def))
    const pintura = (this.visual.pintura + 1) % PINTURAS.length
    this.cena.montarRivais([{ nome: this.carro.nome, pintura, def: this.def, visual: { ...VISUAL_PADRAO, forma: formaDoCarro(this.carro.id), pintura } }])
  }

  private get chaveArrancada() { return chaveRecordeArrancada(this.def.id) }

  /** A faixa do jogador na arrancada: +1 a esquerda; na sala, o convidado fica na direita. */
  private get ladoArrancada(): 1 | -1 { return this.online && this.online.sessao.eu !== 0 ? -1 : 1 }

  /** Arrancada na sala ao vivo: a prova mede o outro pelo carro que chega da sala; no fim, avisa a sala. */
  private passoArrancadaOnline(dt: number) {
    const a = this.arrancada!, on = this.online!, w = this.mundo
    if (on.preso) return // a árvore só começa na hora da sala
    const outro = on.outros()[0], r = outro ? on.sessao.remotos.get(outro.id) : undefined
    let riv = { s: 0, v: 0, lado: -this.ladoArrancada * ARRANCADA.faixa, deriva: 0, largura: w.carro.def.largura }
    if (r?.ultimo) {
      this.projOutro = projetar(this.pista, r.carro.x, r.carro.y, this.projOutro?.i ?? -1)
      riv = medir(this.projOutro, r.carro)
    }
    const ev = passoArrancada(a, dt, medir(w.proj, w.carro), riv, true)
    this.sonsDaArrancada(ev)
    if (ev.some((e) => e.tipo === "fim")) {
      const t = total(a.jog)
      on.chegarArrancada(Number.isFinite(t) ? t : null)
      this.gravarRecordeArrancada()
    }
    this.vencedorDaSala()
  }

  /** O resultado da sala decide quem ganhou a arrancada ao vivo (cada um mediu a própria prova). */
  private vencedorDaSala() {
    const a = this.arrancada!, res = this.online!.sessao.resultado
    if (a.fase !== "fim" || !res?.final || a.vencedor !== null) return
    const [p, s] = res.ordem, eu = this.online!.sessao.eu
    a.vencedor = !p || p.tempo === null ? "empate" : s && s.tempo === p.tempo ? "empate" : p.id === eu ? "jogador" : "rival"
    this.contarArrancada()
  }

  /** O tempo que o outro jogador mandou à sala (null: ficou fora; undefined: ainda correndo). */
  private totalDoOutro(): number | null | undefined {
    const on = this.online, o = on?.outros()[0]
    if (!on || !o) return undefined
    const res = on.sessao.resultado, linha = res?.ordem.find((x) => x.id === o.id)
    // sem tempo no resultado parcial pode ser "ainda não chegou": só o final diz que ficou fora
    return linha?.tempo ?? (res?.final ? null : undefined)
  }

  private gravarRecordeArrancada() {
    const rec = recordeDe(this.arrancada!.jog)
    if (rec && (!this.recordeArrancada || rec.et < this.recordeArrancada.et)) {
      this.recordeArrancada = rec; this.novoRecordeArrancada = true
      salvar(this.chaveArrancada, JSON.stringify(rec))
    }
  }

  /** Um passo da arrancada: o rival anda, a prova mede; no fim, o recorde. */
  private passoArrancadaJogo(dt: number) {
    if (this.arrancada) {
      turboDaLargada(this.arrancada, this.mundo.carro, dt)
      const j = this.arrancada.jog
      if (j.saiuEm !== null && j.t402 === null) rabisco(this.mundo.carro, j, j.s, dt)
    }
    if (this.online) { this.passoArrancadaOnline(dt); return }
    const a = this.arrancada, r = this.rivalArrancada
    if (!a || !r) return
    r.passo(a, dt)
    const w = this.mundo
    // invadiu a faixa: bate no rival como nos rivais de pista (antes o carro passava através dele)
    this.toqueCarro = null
    for (const t of colisoes([w.carro, r.carro], this.longe, dt)) {
      if (t.novo || t.vn > CONTATO.raspao) w.impacto = Math.max(w.impacto, t.vn)
      this.toqueCarro = t
    }
    const ev = passoArrancada(a, dt, medir(w.proj, w.carro), r.medida)
    this.sonsDaArrancada(ev)
    if (ev.some((e) => e.tipo === "fim")) { this.gravarRecordeArrancada(); this.contarArrancada() }
  }

  private contarArrancada() {
    const a = this.arrancada!, j = a.jog
    this.fez({ tipo: "arrancada", ganhou: a.vencedor === "jogador", reacao: j.queimou ? null : j.reacao, et: j.t402, v: j.v402 })
  }

  /** O som do que aconteceu na arrancada: a árvore, a saída, a chegada, as punições e o paraquedas. */
  private sonsDaArrancada(ev: EventoArrancada[]) {
    for (const e of ev) {
      if (e.tipo === "amarela") this.som?.semaforo("luz")
      else if (e.tipo === "verde") this.som?.semaforo("vai")
      else if (e.tipo === "saiu" && e.quem === "jogador" && !e.queimou && e.reacao <= ARRANCADA.perfeita + 0.2) this.som?.semaforo("perfeita")
      else if (!("quem" in e) || e.quem !== "jogador") continue
      else if (e.tipo === "chegou") { this.som?.evento("chegada"); this.legenda("chegada") }
      else if (e.tipo === "escorregou") this.som?.evento("corte")
      else if (e.tipo === "falta") this.som?.evento("perdeu")
      else if (e.tipo === "paraquedas") this.som?.paraquedas()
    }
  }

  /** Placar do drift zerado e o recorde desta pista e carro (só no modo Drift). */
  private criarDrift() {
    this.drift = null; this.novoRecordeDrift = false
    if (!this.tutorial && this.demo) this.demo = pilotoDeDrift() // recomeçou com o piloto dirigindo: ele segue, do zero
    this.driftDoBot = this.demo !== null && !this.tutorial
    if (!this.temDrift || this.tutorial) return
    this.drift = novoDrift()
    this.recordeDrift = lerRecordeDrift(ler(chaveRecordeDrift(this.pista.def.id, this.def.id, this.danoOpcional)))
  }

  /**
   * Trânsito do zero (trafego.ts): o jogador parado na faixa da direita da rodovia, o trânsito
   * à frente nas duas mãos, e o placar zerado. A semente segue a dos rivais: fixa com
   * autodash_v4_semente, senão uma por corrida.
   */
  private get chaveRecTransito() { return chaveRecordeTransito(this.pista.def.id, this.def.id, this.via, this.danoOpcional) }
  private criarTransito() {
    this.transito = null; this.placar = null; this.policia = null; this.novoRecordeTransito = false
    if (this.temTransito && this.online) { this.criarTransitoDaSala(this.online); return }
    if (this.temTransito) {
      const semente = this.opcoes.prova?.semente ?? this.semente ?? hashSemente("transito", this.pista.def.id, ++this.corridas)
      const w = this.mundo, c = w.carro, p = this.pista, i = Math.round(30 / PASSO), q = pontoLateral(p, i, TRANSITO.faixas[0])
      c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = 0; c.r = 0
      w.proj = projetar(p, c.x, c.y, i)
      this.transito = novoTransito(this.pista, semente, this.mundo, 0, this.via, true)
      this.placar = novoPlacar()
      this.policia = lerPolicia() ? novaPolicia() : null
      this.recordeTransito = lerRecordeTransito(ler(this.chaveRecTransito))
      this.recordeGravado = this.recordeTransito?.pontos ?? 0
      this.longe = []
    }
    this.cena.montarTrafego(this.transito ? this.transito.carros.length : 0, this.policia !== null)
  }

  /**
   * Trânsito com amigos (40): o dono simula os veículos em volta de todos, o convidado recebe os
   * mesmos (online/transito-sala.ts). Sem obras, polícia nem recorde: esses moram em volta de um
   * jogador só, e a placa da sala é a melhor rodada de cada um.
   */
  private criarTransitoDaSala(on: CorridaOnline) {
    const p = this.pista, g = posicaoNoGrid(p, 0), c = novoCarro(this.def, g.x, g.y, g.psi)
    this.transito = novoTransito(p, hashSemente("sala", on.sessao.cfg.carro), { carro: c, proj: projetar(p, g.x, g.y, g.i) }, 0, this.via, false, TRANSITO_SALA.grupos)
    this.placar = novoPlacar()
    this.recordeTransito = null
    this.longe = []
    if (!on.sessao.host) on.receberTransito(this.transito)
    this.cena.montarTrafego(this.transito.carros.length)
  }

  /** Na sala de trânsito, o R leva para trás do amigo mais perto, no embalo dele (e a rodada zera). */
  private reunir(on: CorridaOnline) {
    const w = this.mundo, tr = this.transito, pl = this.placar, p = this.pista
    if (!tr || !pl || on.preso || (this.largada && presa(this.largada))) return
    const amigo = on.amigoMaisPerto(w.proj.s)
    if (!amigo) { resgatar(w); return }
    const v = Math.max(15, vAoLongo(amigo.carro, amigo.proj.rumo) * 0.95)
    for (let m = 35; m < 300; m += 12) for (const f of VIAS[this.via].mao) {
      const s = ((amigo.proj.s - m) % p.comprimento + p.comprimento) % p.comprimento
      if (!cabe(p, tr, s, f, v, this.def.comprimento, [amigo])) continue
      const i = Math.floor(s / p.comprimento * p.n) % p.n, q = pontoLateral(p, i, TRANSITO.faixas[f]), c = w.carro
      c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = v; c.vy = 0; c.r = 0; c.delta = 0
      w.proj = projetar(p, c.x, c.y, i)
      if (pl.pontos > 0) zerarRodada(pl, w.t, true)
      pl.zerou = null
      for (const k of tr.carros) k.dsAntes = null
      this.cena.limparMarcas()
      this.aviso = { titulo: `Atrás de ${amigo.nome}`, linha: "A rodada recomeçou do zero", t: performance.now() }
      return
    }
    resgatar(w)
  }

  /** Tecla 3 no tutorial: o piloto de teste mostra a lição (de novo: devolve o carro). */
  private alternarDemo() {
    const tu = this.tutorial
    if (!tu || tu.fase === "fim") return
    if (tu.demo) { this.pararDemo(); tu.fase = "tentando"; tu.desde = this.mundo.t; posicionar(this.mundo, tu); return }
    mostrarComoFaz(this.mundo, tu)
    this.ct = novoControle(); this.cena.limparMarcas()
    this.demo = pilotoDeTeste(tu, this.mundo.t)
  }

  /**
   * Tecla 3 no modo Drift (dono, 08/12: "eu queria ver um bot conseguindo fazer a volta completa,
   * comigo spectando igual o tutorial"): o piloto de drift pega o carro de onde ele está; de novo,
   * devolve. A prova em que ele dirigiu não vale recorde.
   */
  private alternarBotDrift() {
    if (this.demo) {
      this.demo = null; this.ct = novoControle()
      this.aviso = { titulo: "Carro de volta", linha: `Esta prova não vale recorde${this.toquePx ? "" : " (Enter recomeça)"}`, t: performance.now() }
      return
    }
    this.demo = pilotoDeDrift(); this.driftDoBot = true
    this.aviso = { titulo: "Piloto de drift", linha: "Assista e veja onde ele puxa o freio de mão · 3 devolve o carro", t: performance.now() }
  }

  private pararDemo() {
    this.demo = null
    if (this.tutorial) this.tutorial.demo = false
    this.ct = novoControle()
  }

  /** O que a foto do rebobinar guarda (o resto se refaz sozinho). */
  private readonly raizes = () => [this.mundo, this.rivais, this.corrida, this.setores, this.longe, this.guinchoEm, this.ouvido, this.sc, this.paradoDesde]

  /** Avança a física `n` passos (usado pelo laço e pelas medidas). */
  /** Os carros que o desenho mistura entre passos (os da sala têm a interpolação deles). */
  private carrosDesenhados(): Carro[] {
    const l = this.desenhaveis
    l.length = 0
    l.push(this.mundo.carro)
    if (!this.online) {
      if (this.rivalArrancada) l.push(this.rivalArrancada.carro)
      for (const r of this.rivais) l.push(r.carro)
    }
    return l
  }
  private desenhaveis: Carro[] = []
  private poseDeDesenho = new PoseDeDesenho()

  passos(n: number) {
    const dt = 1 / HZ
    // os carros da sala só mudam de quadro em quadro (pacote e interpolação): a lista que os
    // bots enxergam é montada uma vez aqui, não em cada passo de 240 Hz
    this.corredoresSala = null; this.amigosNaPista = null
    for (let i = 0; i < n; i++) {
      // a pose de antes do último passo, para desenhar entre os dois (pose-de-desenho.ts)
      if (i === n - 1) this.poseDeDesenho.guardar(this.carrosDesenhados())
      if (this.irParaGradeEm !== null && this.mundo.t >= this.irParaGradeEm) { this.irParaGradeEm = null; this.irParaGrade() }
      const driftando = this.temDrift
      if (driftando) { this.ajudasDrift.abs = this.ajudas.abs; this.ajudasDrift.contra = this.ajudas.contra }
      if (this.demo && this.tutorial && !this.tutorial.demo) this.demo = null // a demonstração acabou: o carro volta para o jogador
      // a prova acabou para o jogador: o carro sai das mãos dele (volta de desaceleração)
      const acabou = !this.autopiloto && this.acabou
      // o piloto de teste e o de drift não trocam marcha: com eles no volante o câmbio é o
      // automático, e volta a ser o do jogador quando o carro volta (dono, 08/12: "ele não tá
      // deixando o câmbio automático, continua sequencial… não troca de marcha por nada")
      if (!acabou && !this.autopiloto) {
        const cb = this.mundo.carro.cambio
        cb.manual = this.demo ? false : this.sequencial
        cb.comEmbreagem = this.demo ? false : this.comEmbreagem
      }
      let cmd = this.autopiloto ? this.autopiloto(this.mundo)
        : acabou ? this.desacelerar()
        : this.demo ? lerTeclas(this.ct, SEM_TECLA, this.mundo.carro, AJUDAS_DEMO, dt, this.demo(this.mundo))
          : lerTeclas(this.ct, this.teclas, this.mundo.carro, driftando ? this.ajudasDrift : this.ajudas, dt, this.pad ?? this.volanteToque, this.opcoesAparelho.sensibilidade)
      const segura = this.passoLargada(dt, cmd.gas) || (this.online?.preso ?? false)
      if (segura) { cmd = { ...cmd, freio: 1 }; this.mundo.carro.cambio.re = false } // preso no freio até as luzes apagarem (o gás só ronca); a ré não engata no grid
      // na arrancada, depois da saída: o freio leve e o freio de mão puxa o paraquedas
      if (this.arrancada && !acabou) { const ev: EventoArrancada[] = []; cmd = comandoDaArrancada(this.arrancada, this.mundo.carro, cmd, ev); this.sonsDaArrancada(ev) }
      this.freando = cmd.freio > 0.05
      this.gas = cmd.gas
      this.cmd = cmd
      const w = this.mundo, antes = w.voltaIni, sAntes = w.proj.s, melhorAntes = w.melhor, cortesAntes = w.cortes, murosAntes = w.toquesMuro
      // vácuo: logo atrás de um rival o arrasto cai (para o jogador também)
      // (na sala de corrida, atrás dos amigos também)
      w.carro.vacuo = this.rivais.length ? vacuoAtras(w, this.rivais, this.pista.comprimento) : 0
      if (this.online && !this.arrancada) w.carro.vacuo = Math.max(w.carro.vacuo, vacuoAtras(w, this.amigosNaPista ??= this.online.remotosComoCorredores(), this.pista.comprimento))
      // e na rodovia, atrás de caminhão e ônibus
      if (this.transito) w.carro.vacuo = Math.max(w.carro.vacuo, vacuoAtras(w, this.transito.carros, this.pista.comprimento, abreOAr))
      if (this.pista.tempo) {
        atualizarTempo(this.pista.tempo, w.t)
        if (this.pista.tempo.roteiro) {
          // na sala, o convidado não sorteia: a chuva vem do dono (quadroOnline)
          if (!this.seguindoODono) passoDaChuva(this.pista.tempo, this.progressoDaProva(), w.t, dt)
          this.radioDoTempo()
        }
      }
      w.soPenalidade = this.corrida?.fase === "corrida"
      passoMundo(w, cmd)
      if (w.cortes > cortesAntes) {
        this.som?.evento("corte"); this.legenda("corte")
        // a primeira infração da corrida é a bandeira preta e branca (corrida.ts `advertencias`)
        if (w.soPenalidade && this.corrida && infracoes(this.corrida, w.cortes) <= CORRIDA.advertencias) this.pretaBrancaAte = w.t + 4
      }
      if (this.podeRebobinar) this.fotos.passo(w.t, this.raizes)
      this.online?.passo(w, cmd)
      if (this.online && this.sc) this.passoSCdaSala(dt)
      // os bots da sala ficam na grade durante a classificação (só a gente anda)
      if (this.rivais.length && !segura && !this.online?.classificando) this.passoRivais(dt)
      if (this.transito && !segura) this.passoTransito(dt)
      if (this.mundo.carro.dano || this.rivais.length) this.passoDestruidos()
      if (this.drift && !segura) passoDrift(this.drift, w.carro, faltaDe(w, murosAntes), dt, w.t)
      if (this.arrancada) this.passoArrancadaJogo(dt)
      const licao = this.tutorial?.fase
      if (this.escola) {
        this.cmdEscola = cmd
        const fimAntes = this.escola.fase
        // o rival de treino da lição do vácuo: onde ele está e se o carro bateu nele
        const tr = this.rivais[0]
        this.escola.treino = tr ? { ds: difS(tr.proj.s - w.proj.s, this.pista.comprimento), bateu: !!this.toqueCarro && this.toqueCarro.tipo !== "raspao" } : null
        if (passoEscola(this.escola, w, cmd, faltaDe(w, murosAntes), w.cortes > cortesAntes, dt)) { this.porNaAula(); this.ct = novoControle(); this.cena.limparMarcas() }
        if (this.escola.fase === "fim" && fimAntes !== "fim") this.som?.aviso("melhor")
      }
      if (this.tutorial && passoTutorial(this.tutorial, w, faltaDe(w, murosAntes), dt)) { posicionar(w, this.tutorial); this.ct = novoControle(); this.cena.limparMarcas() }
      if (this.tutorial?.fase === "fim" && licao !== "fim") this.fez({ tipo: "tutorial" })
      // só monta a lista de quem corre (240 Hz) quando alguém ainda pode cruzar a chegada
      if (this.corrida && this.corrida.inicio !== null && (this.corrida.fase === "corrida" || (this.corrida.fase === "fim" && this.corrida.chegada.size <= this.rivais.length))) {
        const c = this.corrida, fase = c.fase
        passoCorrida(c, w.t, this.pista.comprimento, this.naCorrida(), w.cortes)
        if (fase === "corrida" && c.fase === "fim") this.bandeirada()
        else if (c.fase === "corrida") { this.sonsDaCorrida(w.t); this.passoBandeirasCorrida(w.t) }
      } else if (!this.corrida && !segura && this.bandeirasValem) this.passoBandeirasCorrida(w.t)
      else if (this.scNaSalaComanda) this.passoBandeirasCorrida(w.t)
      else if (this.filaNaSala) { this.filaNaSala = false; for (const r of this.rivais) { r.mente.amarela = false; r.mente.fila = null } }
      if (this.voltaDeVoltaAte !== null && (w.box.parado || w.t >= this.voltaDeVoltaAte)) { this.voltaDeVoltaAte = null; this.podioEm = w.t + 0.8 }
      // quem está assistindo termina de ver: o pódio espera ele voltar
      if (this.podioEm !== null && w.t >= this.podioEm && !this.espectador) { this.podioEm = null; this.subirAoPodio() }
      if (acabou) continue // depois da chegada nada conta: nem volta, nem setor, nem telemetria
      if (w.voltaIni !== antes) this.cruzouLinha(antes !== null, melhorAntes)
      else if (passoSetores(this.setores, sAntes, w.proj.s, w.t, w.invalida)?.cor === "roxo") this.som?.aviso("roxo")
      if (w.voltaIni !== null) {
        const c = w.carro
        // logo depois da linha a projeção ainda pode cair no fim da volta (como no fantasma):
        // sem isto o primeiro passo gravava o metro ~1800 e a volta inteira era ignorada
        const tv = w.t - w.voltaIni, sv = w.proj.s > this.pista.comprimento / 2 && tv < 3 ? 0 : w.proj.s
        gravar(this.telemetria, { s: sv, kmh: velocidade(c) * 3.6, gas: cmd.gas, freio: cmd.freio, marcha: c.cambio.marcha, derivaGraus: Math.abs(deriva(c)) * 180 / Math.PI, volante: cmd.volante, roda: fracaoDoLimite(c), usoF: c.usoF, usoR: c.usoR, t: tv, lado: w.proj.lado, chao: this.chao() })
      }
      if (this.mundo.recorde && this.mundo.fantasma && !this.temDrift) {
        salvar(this.chave, JSON.stringify(this.mundo.fantasma))
      }
    }
  }

  /**
   * A prova acabou para o jogador (dono, 08/12: "quando você termina os modos ele não termina de
   * verdade, dá para correr infinitamente"): a bandeirada da corrida (e da sala ao vivo), a 3ª volta
   * do drift e do trânsito, os 402 m da arrancada. A sessão livre não acaba.
   */
  get acabou(): boolean {
    return this.corrida?.fase === "fim" || !!this.drift?.fim || !!this.placar?.fim
      || this.arrancada?.fase === "fim" // a arrancada acaba com o carro parado depois da chegada (o paraquedas e o freio são da prova)
      || !!this.online?.terminou
  }

  /** Na sala cada um tem a garagem da sua vez (o id), para não pararem um dentro do outro. */
  private vagaNaSala(pit: Pit, id: number) {
    const n = GARAGENS.equipes.length
    return vagaDe(pit, GARAGENS.equipes[id % n], id >= n)
  }

  /**
   * Volta de desaceleração: o carro anda sozinho, devagar e no seu lado da pista, enquanto alguém
   * ainda corre (rivais na corrida, a sala ao vivo); sem ninguém, freia até parar. O painel do
   * resultado fica na tela (Enter corre de novo).
   */
  private desacelerar(): Comando {
    const w = this.mundo, c = w.carro, p = this.pista, i = w.proj.i, v = velocidade(c)
    c.cambio.manual = false; c.cambio.re = false // o automático cuida das marchas (o recomeçar devolve o câmbio do jogador)
    // corrida com pit lane: a volta de desaceleração acaba na garagem, como a dos rivais (dono,
    // 09/12: "ninguém vai pro pit no final"). Até longe da entrada (que fica logo depois da
    // chegada), segue a linha no ritmo calmo; dali, o piloto do box leva até a vaga e para.
    const pit = p.pit
    if (pit && (this.corrida || this.online) && !this.arrancada) {
      const vaga = this.online ? this.vagaNaSala(pit, this.online.sessao.eu) : pit.box - PIT.vaga
      if (!this.boxFinal && !naJanela(p, pit, w.proj.s) && !entre(w.proj.s, pit.entra, pit.sai)) this.boxFinal = paradaFinal(p, pit, this.linhaDoFim(), vaga)
      if (this.boxFinal) return passoDoBox(this.boxFinal, w, p, pit, 1 / HZ).cmd ?? comandar(w, this.boxFinal.piloto)
      return comandar(w, this.linhaDoFim(BOX_RIVAL.calma))
    }
    const corre = this.corrida ? this.corrida.chegada.size <= this.rivais.length : this.online ? !this.online.sessao.resultado?.final : false
    // fora da linha de corrida: na faixa da arrancada, ou encostado à direita, longe da borda
    const lado = this.arrancada ? this.ladoArrancada * ARRANCADA.faixa : Math.max(-p.meia + 2.5, Math.min(p.meia - 2.5, -p.meia * 0.6))
    const erroRumo = Math.atan2(Math.sin(c.psi - p.rumo[i]), Math.cos(c.psi - p.rumo[i]))
    const volante = Math.max(-1, Math.min(1, -0.08 * (w.proj.lado - lado) - 2.5 * erroRumo + p.k[i] * (c.def.a + c.def.b) / c.def.esterco))
    const alvo = corre ? FIM_DE_PROVA.ritmo : 0
    const gas = v < alvo - 1 ? 0.35 : 0, freio = v > alvo + 1 ? FIM_DE_PROVA.freio : alvo === 0 ? 1 : 0
    return { volante, gas, freio, mao: false }
  }

  /**
   * O aviso opcional de box (dono, 09/12): com o carro batido ou pneu furado, "ir ao box?" por
   * uns segundos; a tecla 5 aceita e o HUD guia até a entrada. `nivelOferecido` evita insistir:
   * só avisa de novo se piorou.
   */
  private ofertaBox: { ate: number } | null = null
  private boxChamado = false
  private nivelOferecido = 0
  private trocasVistas = 0

  /** Liga ou apaga o aviso de box conforme o carro piorou (uma vez por quadro). */
  private avisoDeBox() {
    const w = this.mundo, d = w.carro.dano
    // parou no box (consertou): começa de novo
    if (w.box.trocas !== this.trocasVistas) { this.trocasVistas = w.box.trocas; this.boxChamado = false; this.nivelOferecido = 0 }
    this.radioDoTempo()
    if (!this.pista.pit || w.box.naPit) { this.ofertaBox = null; return }
    if (this.ofertaBox && w.t >= this.ofertaBox.ate) this.ofertaBox = null
    if (!d) return
    const g = gravidade(d)
    if (!this.boxChamado && !destruido(d) && g >= 0.3 && g >= this.nivelOferecido + 0.15) {
      this.ofertaBox = { ate: w.t + BOX_AVISO }; this.nivelOferecido = g
    }
  }

  /**
   * Sala com reviver (dono, 10/12: "se o carro ficar todo destruído, guindaste pegar a gente, é só
   * a gente voltar na pit lane com dano zero e pneus novos"): o guincho levou e o carro aparece
   * parado na vaga da garagem (sem pit lane, na beira da pista onde quebrou). A volta aberta não
   * conta (a próxima abre na linha), e ninguém ganha metros: o box fica logo depois da chegada.
   */
  private reviver() {
    const w = this.mundo, c = w.carro, p = this.pista, pit = p.pit
    const s = pit ? pit.box - PIT.vaga : w.proj.s
    const i = ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n
    const q = pontoLateral(p, i, pit ? faixaTrabalho(p, pit) : Math.sign(w.proj.lado || 1) * (p.meia - 2))
    c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
    c.dano = novoDano(); c.capota = null
    if (c.pneu) c.pneu = novoPneu(c.pneu.composto, c.pneu.volta)
    w.proj = projetar(p, c.x, c.y, i)
    w.voltaIni = null; w.invalida = false
    w.box.trocou = true // já sai consertado: a equipe não segura o carro de novo
    this.destruidoEm = null
    this.aviso = { titulo: "De volta", linha: "Carro consertado e pneu novo na garagem", t: performance.now() }
  }

  /** Relógio do mundo em que o carro do jogador ficou destruído (dano.ts), ou null. */
  private destruidoEm: number | null = null
  /** Rival destruído → relógio em que quebrou (o guincho chega `GUINCHO` s depois). */
  private guinchoEm = new Map<string, number>()

  /**
   * Carro destruído (dono, 09/12): o motor morre e ele espera o guincho, que vem por fora em
   * ~15 s e o tira da prova. O jogador abandona a corrida (o resultado mostra ABANDONOU); no
   * trânsito a prova acaba quando quebra. O rival guinchado sai da pista.
   */
  private passoDestruidos() {
    const w = this.mundo, c = w.carro, t = w.t
    if (c.dano && destruido(c.dano)) {
      if (this.destruidoEm === null) {
        this.destruidoEm = t; this.ofertaBox = null; this.boxChamado = false
        this.som?.evento("perdeu")
        if (this.placar && !this.placar.fim) { bater(this.placar); this.fimDoTransito() }
        if (this.drift && !this.drift.fim) { quebrarDrift(this.drift, t); this.fimDoDrift() }
      } else if (t - this.destruidoEm >= GUINCHO && this.online && !this.arrancada && this.online.sessao.cfg.reviver) {
        this.reviver()
      } else if (t - this.destruidoEm >= GUINCHO && this.corrida?.fase === "classificacao") {
        // na classificação o guincho leva o carro para os boxes: larga com o tempo que fez (ou em último)
        this.corrida.fase = "grade"; this.irParaGradeEm = t
      } else if (t - this.destruidoEm >= GUINCHO && this.corrida && !this.corrida.abandono.has(EU)) {
        const fase = this.corrida.fase
        abandonar(this.corrida, EU)
        if (fase !== "fim") { this.fecharCorrida(); this.fez({ tipo: "guincho" }) }
        if (fase !== "fim" && this.corrida.fase === "fim" && this.rivais.length && !this.online) this.podioEm = t + JOGO_PODIO.espera
      }
    }
    for (const r of this.rivais) {
      if (r.guinchado || !r.carro.dano || !destruido(r.carro.dano)) continue
      const em = this.guinchoEm.get(r.nome)
      if (em === undefined) { this.guinchoEm.set(r.nome, t); continue }
      if (t - em < GUINCHO) continue
      // o guincho levou: longe da pista, parado, e fora da corrida
      r.guinchado = true
      r.carro.x += 1e5; r.carro.vx = 0; r.carro.vy = 0; r.carro.r = 0
      if (this.corrida) abandonar(this.corrida, r.nome)
    }
  }

  /** Quem os bots da sala enxergam neste quadro (o jogador primeiro), ou null para montar. */
  private corredoresSala: CorredorDaDisputa[] | null = null

  private olhouBox = 0
  /**
   * Os rivais decidem ir ao box (lote 4, boxRival.ts), a cada meio segundo: pelo pneu ou pelo
   * dano, na corrida, longe da entrada (decidir já em cima dela jogaria o carro de lado).
   */
  private rivaisAoBox(dt: number) {
    const c = this.corrida, pit = this.pista.pit
    if (!c || (c.fase !== "corrida" && c.fase !== "fim") || !pit || (this.olhouBox += dt) < 0.5) return
    this.olhouBox = 0
    const L = this.pista.comprimento, equipes = this.rivais.map((r) => VISUAIS_RIVAIS[RIVAIS.findIndex((q) => q.nome === r.nome)]?.equipe ?? 0)
    this.rivais.forEach((r, k) => {
      if (r.box || r.guinchado) return
      const longe = !naJanela(this.pista, pit, r.proj.s) && !entre(r.proj.s, pit.entra, pit.sai)
      // a garagem da equipe dele; o segundo carro da equipe usa a vaga de trás
      const vaga = vagaDe(pit, equipes[k], equipes.indexOf(equipes[k]) < k)
      // recebeu a bandeirada: volta de desaceleração até a garagem, e fica (boxRival.ts)
      if (c.chegada.has(r.nome)) { if (longe) r.box = paradaFinal(this.pista, pit, r.mente.piloto, vaga); return }
      if (c.fase !== "corrida") return
      const tp = this.pista.tempo
      // "Vai chover": cada rival tem o seu ponto de ir buscar o pneu de chuva (não param todos juntos)
      const pede = tp?.roteiro && r.carro.pneu ? pneuQueAPistaPede(r.carro.pneu.composto, tp.molhada, limiarDaChuva(k), this.pneuDoRival(r.nome)) : null
      const motivo = longe ? querBox(r.carro, Math.floor(distanciaCorrida(r, L) / L) + c.base, c.voltas + c.base, r.paradas ?? 0, pede) : null
      if (!motivo) return
      const b: ParadaRival = { vaga, fase: "vai", troca: 0, motivo, piloto: null!, ...(motivo === "tempo" && pede ? { composto: pede } : {}) }
      b.piloto = pilotoDoBox(this.pista, pit, r.mente.piloto, vaga, () => b.fase)
      r.box = b
    })
  }

  /**
   * Os bots do dono na prova da sala vão ao box como os rivais da corrida solo (rivaisAoBox):
   * pneu gasto, carro amassado ou, no "Vai chover", o pneu que a pista pede. Cada um para na
   * garagem da vaga dele na sala. As voltas são as que a sala conta.
   */
  private botsDaSalaAoBox(dt: number) {
    const on = this.online, pit = this.pista.pit
    if (!on || !pit || on.apagaEm === null || on.sessao.agoraSala() < on.apagaEm || (this.olhouBox += dt) < 0.5) return
    this.olhouBox = 0
    const voltas = this.voltasComPneu(), tp = this.pista.tempo
    let k = -1
    for (const [id, r] of this.botsOnline) {
      k++
      const b = on.bots.get(id)
      if (!b || r.box || r.guinchado || b.chegou) continue
      if (naJanela(this.pista, pit, r.proj.s) || entre(r.proj.s, pit.entra, pit.sai)) continue
      const pede = tp?.roteiro && r.carro.pneu ? pneuQueAPistaPede(r.carro.pneu.composto, tp.molhada, limiarDaChuva(k), this.pneuDoRival(r.nome)) : null
      const motivo = querBox(r.carro, Math.max(0, b.linhas - 1), voltas, r.paradas ?? 0, pede)
      if (!motivo) continue
      const vaga = this.vagaNaSala(pit, id)
      const parada: ParadaRival = { vaga, fase: "vai", troca: 0, motivo, piloto: null!, ...(motivo === "tempo" && pede ? { composto: pede } : {}) }
      parada.piloto = pilotoDoBox(this.pista, pit, r.mente.piloto, vaga, () => parada.fase)
      r.box = parada
    }
  }

  /** Rivais andam e batem: entre eles e com o jogador (a batida não invalida a volta). */
  private passoRivais(dt: number) {
    const w = this.mundo, rs = this.rivais
    // sala ao vivo: os bots enxergam todo mundo, mas sem batida com a gente (como entre jogadores)
    if (this.online) {
      if (this.corredoresSala?.[0] !== w) this.corredoresSala = [w, ...this.online.remotosComoCorredores()]
      const sc = this.sc && naPistaSC(this.sc) && !this.sc.naPit ? this.sc : null
      passoRivais(rs, this.pista, w.vento ? w.ar : null, dt, sc ? [...this.corredoresSala, sc] : this.corredoresSala)
      this.botsDaSalaAoBox(dt)
      return
    }
    this.passoDoSafetyCar(dt)
    const sc = this.sc && naPistaSC(this.sc) && !this.sc.naPit ? this.sc : null
    passoRivais(rs, this.pista, w.vento ? w.ar : null, dt, sc ? [w, sc] : [w])
    this.rivaisAoBox(dt)
    if (sc) this.baterNoSC(sc, dt)
    this.toqueCarro = null
    if (!rs.length) return
    // um evento por contato (ou um toque forte no meio dele), como no muro; o rival tocado
    // fica cauteloso um instante (disputa.ts)
    for (const t of colisoes([w.carro, ...rs.map((r) => r.carro)], this.longe, dt)) {
      const forte = t.novo || t.vn > CONTATO.raspao
      for (const k of [t.a, t.b]) {
        if (k === 0) {
          if (forte) w.impacto = Math.max(w.impacto, t.vn)
          // amassa o jogador (a normal aponta do outro carro, b, para ele, a = 0)
          if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
          if (!this.toqueCarro || t.raspa > this.toqueCarro.raspa) this.toqueCarro = t
        } else {
          const r = rs[k - 1]
          if (forte) r.impacto = Math.max(r.impacto, t.vn)
          // amassa o rival (a normal aponta de b para a: para ele, do jeito que ele está no par)
          if (r.carro.dano && t.vn > DANO.minimo) { const s = k === t.a ? 1 : -1; amassar(r.carro.dano, zonaDa(s * t.nx, s * t.ny, r.carro.psi), t.vn, aoLongo(r.carro, t.x, t.y)) }
          if (t.novo && t.tipo !== "raspao") {
            tocou(r.mente)
            // tocado pelo jogador: buzina, pisca o alerta e fica bravo por uns segundos
            if (t.a === 0 || t.b === 0) { irritou(r.mente); this.buzinar(r.carro) }
          }
        }
      }
    }
  }

  /**
   * O trânsito anda e bate (com o jogador e entre si, pela mesma colisão dos rivais) e o
   * placar conta os pontos e os QUASE. Batida forte num veículo acaba a corrida; toque, muro ou
   * as quatro rodas fora zeram o combo; o raspão não (é o "passou raspando" que o modo quer).
   */
  private passoTransito(dt: number) {
    const w = this.mundo, tr = this.transito!, pl = this.placar!, pol = this.policia, b = tr.bloqueios, ar = w.vento ? w.ar : null
    const viaturas = pol?.viaturas ?? []
    const on = this.online, recebe = on?.recebeTransito ?? false, amigos = on ? (this.amigosNaPista ??= on.remotosComoCorredores()) : []
    if (recebe) on!.recebido!.passo(dt, on!.sessao.agoraSala())
    else if (amigos.length) passoTransito(tr, this.pista, ar, dt, [{ carro: w.carro, proj: w.proj, sinais: this.sinais }, ...amigos], null, 1 + amigos.length)
    else passoTransito(tr, this.pista, ar, dt, pol?.cacando ? [w, ...viaturas.filter((v) => v.ativa)] : [w], this.sinais)
    if (b) {
      const V = VIAS[this.via]
      const caidos = passoBloqueios(b, this.pista, w, V.mao, TRANSITO.faixas, () => sortear(tr), dt)
      if (caidos) { this.fez({ tipo: "cones", n: caidos }); pl.cones += caidos; if (!pl.fim) perderCombo(pl); w.impacto = Math.max(w.impacto, 1.2) }
    }
    if (pol && !pl.fim) {
      const antes = estrelasDe(pol.calor), multas = pol.multas, r = passoPolicia(pol, tr, this.pista, w, FICHAS[this.carro.id]?.maxima ?? 260, ar, dt, w.t)
      pl.pontos += r.pontos
      if (pol.multas > multas) { this.som?.radar(); this.legenda("radar"); this.fez({ tipo: "multa" }) }
      if (estrelasDe(pol.calor) > antes) this.som?.evento("corte")
      if (r.pontos) { this.som?.aviso("melhor"); this.fez({ tipo: "fuga", estrelas: antes }) }
      if (r.preso) {
        this.fez({ tipo: "preso" })
        if (this.via === "expressa") { zerarRodada(pl, w.t, true); this.gravarRecordeExpressa(true); this.som?.evento("perdeu") }
        else { bater(pl, "preso"); this.fimDoTransito() }
      }
    }
    this.toqueCarro = null
    // a ordem é fixa (a colisão guarda o contato por índice): eu, o trânsito, as obras e a polícia
    const nT = tr.carros.length, nB = b?.solidos.length ?? 0
    // o convidado da sala só cuida das batidas dele: entre os veículos, quem cuida é o dono
    for (const t of (recebe ? colisoesDoPrimeiro : colisoes)([w.carro, ...tr.carros.map((c) => c.carro), ...(b?.solidos ?? []), ...viaturas.map((v) => v.carro)], this.longe, dt)) {
      const forte = t.novo || t.vn > CONTATO.raspao
      // encostar numa viatura empurra e esquenta, mas só a pancada muito forte conta como batida
      const naViatura = t.a === 0 && t.b > nT + nB
      if (naViatura && t.novo && pol) encostou(pol, w.t)
      for (const k of [t.a, t.b]) {
        if (k === 0) {
          if (forte) w.impacto = Math.max(w.impacto, t.vn)
          // amassa o jogador (a normal aponta do outro carro, b, para ele, a = 0)
          if (w.carro.dano && t.vn > DANO.minimo) amassar(w.carro.dano, zonaDa(t.nx, t.ny, w.carro.psi), t.vn, aoLongo(w.carro, t.x, t.y))
          if (!this.toqueCarro || t.raspa > this.toqueCarro.raspa) this.toqueCarro = t
          // dono, 09/12: a batida amassa e a prova só acaba com o carro destruído (passoDestruidos);
          // sem dano (nunca no trânsito de hoje), a batida forte acabava ali (o 2D, modes/solo.ts)
          const batida = t.vn > PLACAR.batida * (naViatura ? 2 : 1)
          if (t.novo && batida && !pl.fim && this.porRodada) { zerarRodada(pl, w.t); this.gravarRecordeExpressa(true); this.som?.evento("perdeu") }
          else if (t.novo && batida && !pl.fim && !w.carro.dano) { bater(pl); this.fimDoTransito() }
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
      for (const t of colisoesDoPrimeiro([a.carro, ...tr.carros.map((c) => c.carro)], (this.longeDosAmigos[n] ??= []), dt)) {
        const o = tr.carros[t.b - 1]
        if (t.novo && t.tipo !== "raspao") o.alertaT = CONVERSA.alerta
      }
    })
    if (b) firmar(b)
    if (w.impacto > CONTATO.raspao || Math.abs(w.proj.lado) > this.pista.meia + w.carro.def.largura / 2) perderCombo(pl)
    const antes = pl.quase, estagio = pl.estagio
    passoPlacar(pl, tr, w, this.pista, dt, w.t)
    // os pontos correm sem parar: conta o feito a cada 500 pontos e a cada combo novo
    const marco = Math.floor(pl.pontos / 500) * 1000 + pl.maiorCombo
    if (marco !== this.marcoTransito) { this.marcoTransito = marco; this.fez({ tipo: "transito", pontos: pl.pontos, combo: pl.maiorCombo + 1, km: pl.m / 1000 }) }
    if (on) this.placarNaSala(on, pl, tr)
    this.gravarRecordeExpressa()
    if (pl.quase > antes) this.som?.aviso("roxo")
    if (pl.estagio > estagio) this.som?.aviso("melhor") // o trânsito ficou mais bravo
  }

  /** Na expressa e na sala a batida zera a rodada e a corrida segue; na mão dupla sozinho, ela acaba. */
  private get porRodada() { return this.via === "expressa" || !!this.online }
  /** Os amigos da sala de trânsito neste quadro, e os contatos de cada um com os veículos. */
  private amigosNaPista: ReturnType<CorridaOnline["remotosComoCorredores"]> | null = null
  private longeDosAmigos: number[][] = []

  /** O meu placar vai para a sala; e o trânsito de todos engrossa com a melhor rodada de qualquer um. */
  private placarNaSala(on: CorridaOnline, pl: Placar, tr: Transito) {
    const m = on.placar ??= { pontos: 0, melhor: 0, combo: 0 }
    m.pontos = Math.round(pl.pontos); m.melhor = Math.round(pl.melhorRodada); m.combo = pl.combo
    for (const q of on.sessao.placares.values()) tr.intensidade = Math.max(tr.intensidade, Math.min(1, q.melhor / PLACAR.pontosMax))
  }

  /** Semáforo: avança, toca os sons e diz se o carro ainda fica preso. */
  private passoLargada(dt: number, gas: number): boolean {
    const l = this.largada
    if (!l) return false
    for (const e of passoLargada(l, dt, gas)) {
      if (e.tipo === "luz") this.som?.semaforo("luz")
      else if (e.tipo === "apagou") {
        this.som?.semaforo("vai")
        if (this.corrida?.fase === "grade") largar(this.corrida, this.mundo.t, this.mundo.cortes)
      }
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

  /** Buzina de outro carro, mais baixa de longe e do lado em que ele está (`grave` < 1: caminhão e ônibus). */
  private buzinar(outro: Carro, grave = 1) {
    const c = this.mundo.carro, dx = outro.x - c.x, dy = outro.y - c.y, d = Math.hypot(dx, dy) || 1
    this.som?.buzina(d, -(-Math.sin(c.psi) * dx + Math.cos(c.psi) * dy) / d, grave)
    if (d < 60) this.legenda("buzina", ladoDoSom((-Math.sin(c.psi) * dx + Math.cos(c.psi) * dy) / d))
  }

  /** Quando cada amigo da sala pode soar a buzina de novo (ela é tocada em pedaços de 0,36 s enquanto ele segura). */
  private proxBuzina = new Map<number, number>()

  /** Os sinais do quadro: a seta que desliga sozinha, o som da buzina e do relé, e as luzes dos outros. */
  private quadroSinais(dt: number) {
    const s = this.sinais, agora = performance.now() / 1000, aceso = pisca(agora)
    if (!this.pausado) s.passo(this.mundo.carro.delta, dt)
    this.som?.buzinar(s.buzina)
    const piscando = s.alerta || s.seta !== 0
    if (piscando && aceso !== this.releAceso) this.som?.rele(aceso)
    this.releAceso = piscando && aceso
    const c = this.cena.sinais, on = this.online
    c.jogador = s; c.aceso = aceso
    if (on) {
      on.sinais = bitsDosSinais(s)
      c.rivais = on.outros().map((j): Sinais => {
        const r = on.sessao.remotos.get(j.id), b = r?.ultimo?.sinais ?? 0
        if (!b) return SEM_SINAIS
        const dele = sinaisDosBits(b)
        if (dele.buzina && agora >= (this.proxBuzina.get(j.id) ?? 0)) { this.proxBuzina.set(j.id, agora + 0.34); this.buzinar(r!.carro) }
        return dele
      })
    } else c.rivais = this.rivais.map((r) => (r.mente.bravo > DISPUTA.bravo - 1.2 ? ALERTA : null)) // tocado pelo jogador: pisca o alerta
    this.transito?.carros.forEach((k, n) => {
      if (!k.buzinou) return
      k.buzinou = false
      if (on?.sessao.host) on.buzinas.add(n)
      this.buzinar(k.carro, k.tipo === "carro" ? 1 : 0.62)
    })
  }

  /**
   * A ordem da corrida (estudo 12): pelos metros percorridos desde a largada, com a distância
   * de cada um para o jogador (> 0 à frente).
   */
  private posicoes() {
    const L = this.pista.comprimento, eu = distanciaCorrida(this.mundo, L)
    const l = [{ texto: "VOCÊ", m: 0, eu: true }, ...this.rivais.map((r) => ({ texto: r.numero ? `${r.numero} ${r.nome}` : r.nome, m: distanciaCorrida(r, L) - eu, eu: false }))]
    return l.sort((a, b) => b.m - a.m)
  }

  /** O nome em cima de cada carro: número e nome dos rivais, o nome de cada amigo na sala ao vivo. */
  private etiquetas() {
    if (this.arrancada && !this.online) return []
    const nomes = this.online ? this.online.outros().map((j) => j.nome) : this.rivais.map((r) => (r.numero ? `${r.numero} ${r.nome}` : r.nome))
    return this.cena.etiquetasRivais().flatMap((p, k) => (p && nomes[k] ? [{ ...p, texto: nomes[k] }] : []))
  }

  /** O ronco do rival mais perto: distância, quanto se aproxima e de que lado está. */
  /** A equipe do box (parafusadeira e martelo), ouvida de onde a câmera está (som-do-box.ts). */
  private ouvirBox() {
    const sons = this.cena.sonsDaEquipe()
    if (sons.length) { this.som?.box(sons, ouvidoDaCamera(this.cena.camera)); this.legenda("box") }
  }

  private readonly ouvidoCamera = new OuvidoDaCamera()
  private somDoRival() {
    const c = this.ouvidoCamera
    // quem pode soar: os rivais da pista, o rival da arrancada e os amigos da sala ao vivo (o
    // giro, a marcha e o pé deles vêm no pacote de estado)
    // acha o mais perto primeiro e só dele monta a fonte (sem uma lista de objetos por quadro)
    type Fonte = { carro: Carro; gas: number; rpm: number; marcha: number; trocando: boolean; cortou: boolean; motor?: MotorV4 }
    let melhor: Fonte | null = null, d2 = Infinity
    const perto = (k: Carro) => { const d = (k.x - c.x) ** 2 + (k.y - c.y) ** 2; if (d >= d2) return false; d2 = d; return true }
    const doCambio = (k: Carro, gas: number): Fonte => ({ carro: k, gas, rpm: k.cambio.rpm, marcha: k.cambio.marcha, trocando: k.cambio.trocando > 0, cortou: k.cambio.cortou })
    for (const r of this.rivais) if (perto(r.carro)) { melhor = doCambio(r.carro, r.gas ?? 1); melhor.motor = CARROS.find((x) => x.id === r.idCarro)?.motor ?? this.carro.motor }
    const ra = this.rivalArrancada
    if (ra && perto(ra.carro)) melhor = doCambio(ra.carro, ra.gas)
    if (this.online) for (const j of this.online.outros()) {
      const r = this.online.sessao.remotos.get(j.id), p = r?.ultimo
      if (r && p && perto(r.carro)) melhor = { carro: r.carro, gas: p.gas, rpm: p.rpm, marcha: Math.max(1, p.marcha), trocando: false, cortou: false }
    }
    // de longe já se ouve chegando (antes calava a 120 m); distância, Doppler e lado são da câmera
    if (!melhor || d2 > DE_FORA.alcance ** 2) return null
    const e = this.ouvidoCamera.de(melhor.carro)
    return { rpm: melhor.rpm, dist: e.dist, aproxima: e.aproxima, lado: e.lado, gas: melhor.gas, marcha: melhor.marcha, trocando: melhor.trocando, cortou: melhor.cortou, motor: melhor.motor ?? this.carro.motor }
  }

  /**
   * Passou pela linha: fecha a volta da telemetria (a primeira, saindo do grid, só
   * começa a gravar) e deixa uma linha no console, o registro da sessão.
   */
  private cruzouLinha(fechou: boolean, melhorAntes: number | null) {
    const w = this.mundo
    if (this.tutorial || this.arrancada || this.transito) return // no Pátio, na reta de arrancada e na rodovia as voltas não contam (nem histórico, nem telemetria)
    const sv = cruzarLinha(this.setores, w.voltaIni!, fechou ? w.ultima : null, w.ultimaValida)
    if (this.corrida) abrirClassificacao(this.corrida, w.t)
    if (!fechou || w.ultima === null) { descartarVolta(this.telemetria); return }
    this.desafio?.fechouVolta(w)
    const daClass = this.corrida?.fase === "classificacao" && fecharVoltaClass(this.corrida, w.ultima, w.ultimaValida, w.t)
    if (this.drift && !this.drift.fim) {
      fecharVoltaDrift(this.drift, w.ultima, w.t)
      if (this.drift.fim) this.fimDoDrift()
    }
    const medalha = w.ultimaValida && !this.transito && !this.temDrift ? ganhou(this.pista.def.id, this.carro.id, melhorAntes, w.ultima) : null
    if (w.ultimaValida && !this.temDrift) this.fez({ tipo: "volta", pista: this.pista.def.id, carro: this.carro.id, tempo: w.ultima, medalha: ganhou(this.pista.def.id, this.carro.id, null, w.ultima), molhado: molhado(this.clima.tempo) })
    this.fimVolta = { tempo: w.ultima, valida: w.ultimaValida, melhor: sv.melhor, medalha, t: w.t }
    this.som?.aviso(medalha || sv.melhor ? "melhor" : sv.setor?.cor === "roxo" ? "roxo" : "volta")
    if (medalha || sv.melhor) this.legenda("melhor")
    const refEng = this.telemetria.melhor // a melhor antes desta volta: a régua do engenheiro
    const recorde = fecharVolta(this.telemetria, w.ultima, w.ultimaValida)
    this.falarEngenheiro(refEng)
    if (recorde && !this.temDrift) { salvar(this.chaveTel, JSON.stringify(this.telemetria.melhor)) }
    const desde = w.t - w.ultima
    const erros = w.eventos.filter((e) => e.t >= desde).map((e) => e.erro)
    this.voltasSessao.push({
      pista: this.pista.def.id, acerto: this.idAcerto, quando: new Date().toISOString(), sequencial: this.sequencial, ajudas: { ...this.ajudas },
      erros: w.eventos.filter((e) => e.t >= desde).map((e) => ({ s: Math.round(e.s), erro: e.erro })), volta: this.telemetria.ultima,
    })
    if (this.voltasSessao.length > MAX_VOLTAS) this.voltasSessao.splice(0, this.voltasSessao.length - MAX_VOLTAS)
    salvar(CHAVE_VOLTAS, JSON.stringify(this.voltasSessao, arredondar))
    const ult = this.telemetria.ultima
    this.historico.push({
      quando: new Date().toISOString(), sessao: this.sessao, ordem: ++this.ordem, pista: this.pista.def.id, acerto: this.idAcerto,
      tempo: Math.round(w.ultima * 1000) / 1000, valida: w.ultimaValida, grama: (ult?.chao ?? []).filter((x) => x >= 2).length * 5,
      avisos: erros.length, sequencial: this.sequencial, camera: this.cena.modoCamera,
    })
    if (this.historico.length > MAX_HISTORICO) this.historico.splice(0, this.historico.length - MAX_HISTORICO)
    salvar(CHAVE_HISTORICO, JSON.stringify(this.historico))
    console.info(`[V4] ${this.pista.def.id} ${this.idAcerto} volta ${w.ultima.toFixed(3)} s${w.ultimaValida ? "" : " (inválida)"}${recorde ? " · melhor" : ""}${erros.length ? ` · ${erros.join(", ")}` : ""}`)
    // a 2ª volta de classificação fechou: o tempo fica na tela um instante e o carro vai para a grade
    if (daClass) this.irParaGradeEm = w.t + 2.5
  }

  /** A 3ª volta do drift fechou: o placar congela e, se for o melhor, vira o recorde. */
  private fimDoDrift() {
    const d = this.drift!, r = resumoDrift(d)
    if (!this.driftDoBot) this.fez({ tipo: "drift", pontos: r.pontos, maior: r.maior, giros: d.giros, perdidas: d.perdidas })
    this.novoRecordeDrift = !this.driftDoBot && r.pontos > 0 && (!this.recordeDrift || r.pontos > this.recordeDrift.pontos)
    if (this.novoRecordeDrift) salvar(chaveRecordeDrift(this.pista.def.id, this.def.id, this.danoOpcional), JSON.stringify(r, arredondar))
    this.som?.aviso("melhor")
    console.info(`[V4] drift ${this.pista.def.id} ${this.idAcerto}: ${r.pontos} pontos · ${r.sequencias} sequências · maior ${r.maior}${this.novoRecordeDrift ? " · recorde" : ""}`)
  }

  /**
   * Via expressa: a corrida não acaba, então o recorde é gravado quando a melhor rodada passa
   * dele (na batida e a cada passo de placar, só quando muda: no máximo uma gravação por 1.000 pontos).
   */
  private gravarRecordeExpressa(agora = false) {
    const pl = this.placar
    if (!pl || this.via !== "expressa" || this.online) return
    const r = resumo(pl)
    // recordeGravado começa no recorde salvo: passar dele é recorde novo
    if (r.pontos <= this.recordeGravado || (!agora && r.pontos < this.recordeGravado + 1000)) return
    salvar(this.chaveRecTransito, JSON.stringify(r, arredondar))
    this.recordeGravado = r.pontos
    if (!this.novoRecordeTransito && this.recordeTransito) this.som?.aviso("melhor")
    this.novoRecordeTransito = true
  }

  /** Bateu: a corrida acaba, o placar congela e, se for o melhor, vira o recorde deste carro. */
  private fimDoTransito() {
    const r = resumo(this.placar!)
    this.novoRecordeTransito = r.pontos > 0 && (!this.recordeTransito || r.pontos > this.recordeTransito.pontos)
    if (this.novoRecordeTransito) salvar(this.chaveRecTransito, JSON.stringify(r, arredondar))
    this.som?.evento(this.novoRecordeTransito ? "vitoria" : "perdeu")
    console.info(`[V4] trânsito ${this.pista.def.id} ${this.idAcerto}: ${r.pontos} pontos · ${r.quase} QUASE · combo x${r.combo + 1} · ${r.km.toFixed(2)} km${this.novoRecordeTransito ? " · recorde" : ""}`)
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

  /** O dano de 0 a 1 (1: quebrou), ou null sem dano nesta prova. */
  private danoDoCarro() { const d = this.mundo.carro.dano; return d ? Math.min(1, totalDano(d) / DANO.fora) : null }

  /** A árvore e os placares são por faixa (a esquerda primeiro): na sala o convidado corre na direita. */
  private porFaixa(a: Arrancada) { return a.jog.lado === 1 ? [a.jog, a.rival] : [a.rival, a.jog] }
  /** As luzes da árvore agora (o estágio acende com o carro parado na linha), ou null fora da arrancada. */
  private estadoDaArvore(): EstadoArvore | null {
    const a = this.arrancada
    if (!a) return null
    const [esq, dir] = this.porFaixa(a)
    return {
      acesas: a.fase === "arvore" ? a.acesas : 0,
      estagio: [esq.saiuEm === null, dir.saiuEm === null],
      verde: [a.verde && !esq.queimou, a.verde && !dir.queimou],
      vermelha: [esq.queimou || esq.falta === "faixa", dir.queimou || dir.falta === "faixa"],
    }
  }

  /** m antes da vaga em que a equipe já sai da garagem para esperar o carro. */
  private static readonly EQUIPE_SAI = 150
  private noBoxLista: CarroNoBox[] = []
  /**
   * Os carros que interessam às equipes do box (equipe3d.ts): o do jogador e os dos rivais
   * chegando, trocando, saindo ou parados no fim da prova.
   */
  private carrosNoBox(): CarroNoBox[] {
    const out = this.noBoxLista, pit = this.pista.pit, w = this.mundo
    out.length = 0
    if (!pit || this.arrancada || this.transito) return out
    // o vencedor: o menor tempo de chegada
    let venceu = "", melhor = Infinity
    for (const [nome, t] of this.corrida?.chegada ?? []) if (t < melhor) { melhor = t; venceu = nome }
    const por = (quem: number, c: Carro, vaga: number, fase: FaseNoBox | null, nome: string, plano: PlanoDaParada | null = null, falta = 0, composto = c.pneu?.composto) => {
      if (fase) out.push({ quem, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase, venceu: nome === venceu, plano: fase === "troca" ? plano : null, feito: plano ? plano.total - falta : 0, composto })
    }
    const fase = (b: ParadaRival, s: number): FaseNoBox | null =>
      b.fase === "troca" ? (b.fica ? "fica" : "troca") : b.fase === "sai" ? "sai" : b.vaga - s < JogoV4.EQUIPE_SAI && b.vaga - s > -PIT.folgaBox ? "vem" : null
    const s = w.proj.s, c = w.carro, b = w.box
    if (this.boxFinal) por(-1, c, this.boxFinal.vaga, fase(this.boxFinal, s), EU)
    else if (c.pneu || c.dano) {
      // as duas vagas da garagem do jogador: a mais perto de onde ele está
      const vaga = Math.abs(s - (pit.box - PIT.vaga)) < Math.abs(s - (pit.box + PIT.vaga)) ? pit.box - PIT.vaga : pit.box + PIT.vaga
      const f: FaseNoBox | null = b.troca > 0 ? "troca" : b.trocou ? (b.naPit ? "sai" : null) : b.naPit && vaga - s > -PIT.folgaBox ? "vem" : null
      por(-1, c, vaga, f, EU, b.plano, b.troca, b.trocar)
    }
    if (!this.online) this.rivais.forEach((r, k) => { if (r.box && !r.guinchado) por(k, r.carro, r.box.vaga, fase(r.box, r.proj.s), r.nome, r.box.plano ?? null, r.box.troca) })
    return out
  }

  /** Desenha o quadro atual (3D + HUD). Devolve os ms gastos. */
  /** Quando a coluna de cronometragem foi repintada (ms, performance.now). */
  private placarEm = -Infinity

  desenhar(dt: number): number {
    // os carros na fração do passo em que o relógio está (pose-de-desenho.ts); a física volta no fim
    const sobra = this.pausado && !this.online ? 1 : Math.min(1, Math.max(0, this.sobra))
    this.poseDeDesenho.misturar(sobra)
    try { return this.desenharQuadro(dt) } finally { this.poseDeDesenho.voltar() }
  }

  private desenharQuadro(dt: number): number {
    const t0 = performance.now()
    const w = this.mundo, tv = tempoDaVolta(w)
    // no desafio, o fantasma na pista é o do amigo
    // no trânsito o fantasma não aparece: a prova é de pontos, não de volta
    const pose = !this.fantasmaLigado || this.transito || this.temDrift ? null : this.desafio ? this.desafio.pose(w) : w.fantasma && tv !== null ? poseDoFantasma(w.fantasma, tv) : null
    this.cena.luzesLargada(this.largada && !this.largada.apagou ? this.largada.acesas : 0)
    const b = this.bandeirasCorrida, L = this.pista.comprimento
    this.cena.paineisDeBandeira(this.bandeirasValem && (b.amarelas.size || b.verdes.length) ? (s) => corDoTrecho(b, L, s) : () => null)
    const a = this.arrancada, arvore = this.estadoDaArvore()
    if (a && arvore) {
      const [esq, dir] = this.porFaixa(a)
      this.cena.arvoreArrancada(arvore)
      this.cena.placarArrancada(0, esq.t402, esq.v402)
      this.cena.placarArrancada(1, dir.t402, dir.v402)
    }
    const on = this.online?.carros()
    if (on) this.cena.desenharRivais(on.carros, dt, on.is)
    else if (this.rivalArrancada) this.cena.desenharRivais([this.rivalArrancada.carro], dt, [this.rivalArrancada.proj.i])
    else this.cena.desenharRivais(this.rivais.map((r) => r.carro), dt, this.rivais.map((r) => r.proj.i))
    if (this.sc) this.cena.safetyCar(naPistaSC(this.sc) ? this.sc.carro : null, this.sc.proj.i, this.sc.fase === "pista")
    this.cena.jogadorEmS = w.proj.s
    if (this.transito) this.cena.desenharTrafego(this.transito.carros, dt, this.transito.bloqueios, this.policia)
    this.cena.desenharBox(this.carrosNoBox(), !!this.corrida && this.corrida.chegada.size > 0, dt)
    // a coluna de cronometragem (detalhes3d.ts): as posições, duas vezes por segundo
    if (t0 - this.placarEm > 500) { this.placarEm = t0; this.cena.placar(!on && this.rivais.length && !this.arrancada ? this.posicoes() : null) }
    // volante de verdade (volante.ts): o do carro gira o mesmo que o da mão
    const real = this.pad?.real && !this.demo && !this.autopiloto ? this.pad.real : null
    this.cena.volanteNaMao = real ? noCarro(real.giro, real.graus, w.carro.def).volante : null
    if (this.espectador) this.passoEspectador(dt)
    this.cena.desenhar(w.carro, this.freando, pose, dt, w.proj.i)
    const hc = this.hud.canvas
    if (this.espectador) { this.hudEspectador(hc); return performance.now() - t0 }
    if (this.ajudaAuto && velocidade(w.carro) > 15) { this.ajudaAuto = false; this.mostrarAjuda = false }
    if (this.teclasAuto && velocidade(w.carro) > 15) { this.teclasAuto = false; this.mostrarTeclas = false; salvar(CHAVE_VIU_TECLAS, "1") }
    // sugere o [R] quando o carro está parado fora do traçado
    desenharHud(this.hud, hc.width, hc.height, w, {
      toque: this.toquePx, zoom: this.zoomHud,
      rebobinou: this.voltaRebobinada !== null && this.voltaRebobinada === w.voltaIni,
      semErro: this.tutorial !== null,
      penalidade: w.soPenalidade ? CORRIDA.penalidade : null,
      advertencia: w.soPenalidade && !!this.corrida && infracoes(this.corrida, w.cortes) <= CORRIDA.advertencias,
      semVolta: this.tutorial !== null || this.arrancada !== null || this.transito !== null,
      ajudas: this.ajudas, fantasmaLigado: this.fantasmaLigado && !this.desafio && !this.transito && !this.temDrift, pausado: this.pausado,
      ajuda: this.mostrarAjuda || this.paradoT > RESGATE.parado,
      fps: this.mostrarFps || this.opcoesAparelho.fps ? 1000 / media(this.quadros) : null, msPorQuadro: media(this.custo),
      rotulos: this.rotulos,
      teclas: this.mostrarTeclas ? {
        apertadas: this.teclas, cmd: this.cmd,
        acao: this.acao && performance.now() - this.acao.t < 800 ? this.acao.nome : null,
      } : null,
      telemetria: this.mostrarTelemetria ? this.telemetria : null,
      setores: this.setores,
      controle: this.leitorPad.ativo && this.pad !== null,
      rivais: this.online
        ? this.online.outros().flatMap((j) => { const c = this.online!.bots.get(j.id)?.carro ?? this.online!.sessao.remotos.get(j.id)?.carro; return c && !this.online!.escondido(j.id) ? [{ x: c.x, y: c.y, cor: PINTURAS[j.visual.pintura % PINTURAS.length].corpo }] : [] })
        : this.rivais.map((r) => ({ x: r.carro.x, y: r.carro.y, cor: PINTURAS[r.pintura].corpo })),
      vizinhos: this.rivais.length ? this.vizinhos() : null,
      spotter: this.rivais.length ? spotter(w.carro, this.rivais.map((r) => r.carro)) : null,
      drs: this.drs.aberta,
      posicoes: on || !this.rivais.length ? null : this.posicoes(),
      etiquetas: this.etiquetas(),
      fimVolta: this.fimVolta && w.t - this.fimVolta.t < 3.5 && !this.placar?.fim && !this.drift?.fim ? this.fimVolta : null,
      engenheiro: this.dicaEng && w.t - this.dicaEng.t < 6 ? this.dicaEng : null,
      aviso: this.avisoNaTela,
      largada: this.largada,
      acerto: `${this.carro.nome} · ${this.acerto.nome} · N/U`,
      carro: this.carro.id,
    }, this.freando, pose)
    this.desafio?.desenhar(this.hud, hc.width, hc.height, w, this.fantasmaLigado)
    if (this.corrida) {
      const c = this.corrida, L = this.pista.comprimento, todos = this.naCorrida()
      const eu = todos[0]
      desenharCorrida(this.hud, hc.width, hc.height, {
        corrida: c, zoom: this.zoomHud, t: w.t, comAviso: !!this.avisoNaTela, foraDaLinha: w.voltaIni === null,
        volta: voltaAtual(c, eu.m, L), posicao: posicaoDoJogador(todos), total: todos.length,
        penal: penalidade(c, w.cortes), bandeira: this.bandeiraNaTela(), resultado: c.fase === "fim" ? this.resultadoDaCorrida() : null,
        rodape: this.rodape(this.etapaValeu ? "Enter segue para a tabela" : this.opcoes.prova ? "Enter tenta de novo · Esc lobby" : "Enter corre de novo (com classificação) · Esc lobby"),
      })
      if (w.carro.pneu || w.carro.dano) {
        this.avisoDeBox()
        const pit = this.pista.pit, L = this.pista.comprimento
        desenharPneus(this.hud, hc.width, hc.height, {
          zoom: this.zoomHud, pneu: w.carro.pneu, box: w.box, temPit: !!pit, tecla: "4", voltaDeVolta: this.voltaDeVoltaAte !== null, dano: w.carro.dano,
          ofertaBox: !!this.ofertaBox, ateEntrada: this.boxChamado && pit ? ((pit.entra - w.proj.s) % L + L) % L : null,
          guincho: this.destruidoEm === null ? null : Math.max(0, GUINCHO - (w.t - this.destruidoEm)),
        })
      }
    }
    else if (this.bandeirasValem || this.scNaSalaComanda) { const b = this.bandeiraNaTela(); if (b) desenharBandeira(this.hud, hc.width, hc.height, b, w.t, this.zoomHud) }
    if (this.escola) desenharEscola(this.hud, hc.width, hc.height, this.escola, w.t, this.cmdEscola, this.rodape("Enter repete a lição · R volta ao começo · Esc lobby"))
    if (this.tutorial) desenharTutorial(this.hud, hc.width, hc.height, this.tutorial, w.t, this.rodape("Enter repete o tutorial · Esc lobby"))
    if (this.arrancada) desenharArrancada(this.hud, hc.width, hc.height, { rodape: this.rodape(this.online ? "Esc sai da sala" : "Enter corre de novo · Esc lobby"), a: this.arrancada, recorde: this.recordeArrancada, novoRecorde: this.novoRecordeArrancada, rival: this.online?.outros()[0]?.nome ?? "RIVAL", online: !!this.online, totalOutro: this.totalDoOutro() })
    if (this.drift) desenharDrift(this.hud, hc.width, hc.height, { rodape: this.rodape("Enter corre de novo · O troca o modo · Esc lobby"), drift: this.drift, recorde: this.recordeDrift, novo: this.novoRecordeDrift, t: w.t, piloto: this.demo !== null && !this.tutorial, bot: this.driftDoBot, dano: this.danoDoCarro() })
    if (this.placar) desenharTransito(this.hud, hc.width, hc.height, { rodape: this.rodape("Enter corre de novo · Esc lobby"), placar: this.placar, recorde: this.recordeTransito, novo: this.novoRecordeTransito, t: w.t, contramao: naContramao(w, this.via), via: this.via, rodadas: this.porRodada,
      dano: this.danoDoCarro(), policia: this.policia,
      bloqueio: this.transito?.bloqueios ? proximoBloqueio(this.transito.bloqueios, this.pista.comprimento, w.proj.s) : null,
      radar: this.policia ? proximoRadar(this.pista.comprimento, w.proj.s) : null,
    })
    this.online?.desenharHud(this.hud, hc.width, hc.height, w)
    if (!this.pausado && !this.toquePx) desenharSinais(this.hud, hc.width, hc.height, this.sinais, performance.now() / 1000)
    if (this.legendas.ligadas) desenharLegendas(this.hud, hc.width, hc.height, this.legendas.textos(performance.now() / 1000))
    return performance.now() - t0
  }

  /**
   * 2: publica a sua melhor volta nesta pista e carro como desafio (E1) e copia o link. Sem a
   * API, o link leva o fantasma dentro (#d=). A tela de amigos do lobby faz o mesmo.
   */
  private async publicarDesafio() {
    const f = lerFantasmaSalvo(this.chave)
    if (!f) { this.aviso = { titulo: "Sem volta para desafiar", linha: "Feche uma volta válida e aperte 2", t: performance.now() }; return }
    this.aviso = { titulo: "Publicando o desafio…", linha: "", t: performance.now() }
    try {
      const p = await publicar(f, { nome: lerNome() || "PILOTO", pista: this.pista.def.id, idFisica: this.def.id })
      let copiou = false
      try { await navigator.clipboard.writeText(p.link); copiou = true } catch { /* sem permissão */ }
      this.aviso = { titulo: p.codigo ? `Desafio ${p.codigo}` : "Desafio pronto (link longo)", linha: copiou ? "Link copiado: mande para um amigo" : p.link.slice(0, 60), t: performance.now() }
      console.info(`[V4] desafio publicado: ${p.link.length > 120 ? `${p.link.slice(0, 120)}… (${p.link.length} caracteres)` : p.link}`)
    } catch {
      this.aviso = { titulo: "Não deu para publicar", linha: "Tente pela tela de amigos do lobby", t: performance.now() }
    }
  }

  private quadro(t: number) {
    if (this.raf === -1) return
    const intervalo = this.ultimoT ? t - this.ultimoT : 0
    const dt = this.ultimoT ? Math.min(0.25, intervalo / 1000) : 1 / 60
    this.ultimoT = t
    if (this.vitrine) {
      // a corrida fica parada onde estava; só a vitrine anda
      const t0 = performance.now()
      this.vitrine.quadro(dt, this.hud)
      this.som?.plateia(this.cena.ouvirTorcida())
      this.ouvirBox()
      guardar(this.quadros, dt * 1000); guardar(this.custo, performance.now() - t0)
      this.raf = requestAnimationFrame((tt) => this.quadro(tt))
      return
    }
    this.lerPad()
    // ao vivo a corrida não para: com o menu aberto o carro segue sem comando
    if (!this.pausado || this.online) {
      this.sobra += dt * HZ * (t < this.lentoAte ? REBOBINAR.lento : 1)
      const n = Math.min(MAX_PASSOS, Math.floor(this.sobra))
      this.sobra -= n
      if (this.sobra > MAX_PASSOS) this.sobra = 0
      this.passos(n)
      const v = velocidade(this.mundo.carro)
      // virado (capotar.ts) o resgate vale até no meio da pista
      const virado = !!this.mundo.carro.capota?.parado
      this.paradoT = v * 3.6 < RESGATE.kmh && (virado || Math.abs(this.mundo.proj.lado) > this.pista.meia) ? this.paradoT + dt : 0
    }
    if (this.sala) {
      if (this.online) this.quadroOnline(dt)
      this.sala.quadro(dt)
      this.som?.plateia(this.cena.ouvirTorcida())
      this.ouvirBox()
      this.raf = requestAnimationFrame((tt) => this.quadro(tt))
      return
    }
    const w = this.mundo, chao = piso(w)
    const c = w.carro, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const ar = Math.hypot(c.vx * cp - c.vy * sp - w.ar.x, c.vx * sp + c.vy * cp - w.ar.y)
    if (this.transito) { this.som?.ambiente(acusticaDaRodovia(w.proj.s)); const sir = this.policia && !this.pausado && !this.placar?.fim ? sireneDe(this.policia, c) : null; this.som?.sirene(sir); if (sir) this.legenda("sirene") }
    // o ouvido é a câmera (som-de-fora.ts): de fora, o carro chega, passa e vai embora
    this.ouvidoCamera.daCamera(this.cena.camera, dt)
    this.som?.ouvir(this.ouvidoCamera.de(c))
    // efeitos do chão (efeitos-carro.ts): a prancha raspando no vale ou na zebra e a pedra da brita
    const vc = velocidade(c), assoalho = this.pausado ? 0 : faiscaDoAssoalho(vc, this.pista.kv[w.proj.i] ?? 0, chao.zebra, !!w.salsicha)
    const pedras = this.pausado ? 0 : pedrasDaBrita(chao.brita, vc)
    if (!this.pausado) { const clack = passoDRS(this.drs, w.proj.i, this.pista.n, this.cena.zonaDRS, this.freando ? 1 : 0); if (clack) this.som?.drs(clack) }
    // assistindo a outro carro, o chão, o vento e as batidas do carro do jogador não são de onde se ouve
    const meu = this.espectador ? 0 : 1
    this.som?.atualizar(c, { gas: this.pausado ? 0 : this.gas, zebra: chao.zebra * meu, grama: chao.grama * meu, brita: chao.brita * meu, impacto: w.impacto * meu, raspa: w.raspa * meu, ar: ar * meu, parado: this.pausado && !this.online, assoalho, pedras })
    this.som?.rival(this.somDoRival())
    // a plateia de onde a câmera está (plateia.ts): murmúrio, o "uuuh" do carro passando, palmas na festa
    this.som?.plateia(this.cena.ouvirTorcida())
    this.ouvirBox()
    for (const r of this.rivais) r.impacto = 0
    for (const c of this.transito?.carros ?? []) c.impacto = 0
    // faísca e raspagem: o muro manda; sem muro, o contato com um rival (C3)
    const toque = w.contatoMuro ?? this.toqueCarro, raspa = w.contatoMuro ? w.raspa : this.toqueCarro?.raspa ?? 0
    this.cena.sentir(chao.zebra, chao.grama + chao.brita, w.impacto, w.ar, chao.brita, raspa, toque, { assoalho, pedras, gas: this.pausado ? 0 : this.gas })
    this.impactoDaFita = Math.max(this.impactoDaFita, w.impacto)
    if (!this.pausado) this.gravarNaFita(chao, raspa, toque)
    this.leitorPad.vibrar(this.pausado || this.espectador ? 0 : forcaDaBatida(w.impacto), this.pausado || this.espectador ? 0 : toque ? forcaDaRaspa(raspa) : 0)
    // força no volante (forca-volante.ts, experimental): solta na pausa e no replay
    if (forcaVolante.pronto) { if (this.pausado || this.sala) void forcaVolante.soltar(); else forcaVolante.aplicar(forcaDoCarro(w.carro)) }
    this.tremerAparelho(this.pausado || this.espectador ? 0 : forcaDaBatida(w.impacto))
    if (!this.pausado && forcaDaBatida(w.impacto) > 0.25) this.legenda("batida")
    w.impacto = 0
    if (this.online) this.quadroOnline(dt)
    this.quadroSinais(dt)
    const ms = this.desenhar(dt)
    guardar(this.quadros, dt * 1000); guardar(this.custo, ms)
    if (intervalo > 0) { this.janelaIntervalo.push(intervalo); this.janelaCusto.push(ms) }
    if (this.janelaIntervalo.length >= ESCALA.janela) this.ajustarEscala()
    this.raf = requestAnimationFrame((tt) => this.quadro(tt))
  }

  // ---- vitrine das animações (F8, vitrine-animacoes.ts)
  private vitrine: VitrineAnimacoes | null = null
  private alternarVitrine() {
    if (this.vitrine) { this.vitrine.sair(); this.vitrine = null; this.sobra = 0; return }
    // a vitrine para o jogo: na sala ao vivo a corrida não para, e sem boxes não há o que ver
    if (!this.pista.pit || this.online) return
    this.vitrine = new VitrineAnimacoes(this.pista, this.cena, this.def, this.visual, this.som)
  }

  // ---- assistir a quem ainda corre, na volta de desaceleração (espectador.ts)
  private espectador: Espectador | null = null

  /** Todos da corrida, na ordem da classificação (o jogador também); vazio onde não há a quem assistir. */
  private naPista(): PilotoNaPista[] {
    if (this.arrancada) return []
    if (this.online) return this.online.rodovia ? [] : this.online.naPista(this.mundo)
    const c = this.corrida, L = this.pista.comprimento
    if (!c) return []
    const de = new Map(this.rivais.map((r) => [r.nome, r]))
    return this.resultadoDaCorrida().flatMap((x): PilotoNaPista[] => {
      if (x.eu) return [{ id: EU, nome: EU, carro: this.mundo.carro, i: this.mundo.proj.i, m: 0, acabou: true, fora: x.abandonou, eu: true }]
      const r = de.get(x.nome)
      if (!r) return []
      const fora = !!r.guinchado
      return [{ id: r.nome, nome: r.numero ? `${r.numero} ${r.nome}` : r.nome, carro: r.carro, i: r.proj.i, m: distanciaCorrida(r, L), acabou: fora || c.chegada.has(r.nome) || c.abandono.has(r.nome), fora }]
    }).sort(porOrdem)
  }

  /** A prova acabou para o jogador e alguém ainda corre. */
  private get podeAssistir() { return this.acabou && !this.espectador && !this.pausado && this.naPista().some((p) => !p.acabou) }

  /** F, Y no controle ou o botão: a câmera sai do carro (que segue sozinho para a garagem) e vai atrás de quem corre. */
  assistir() {
    if (!this.podeAssistir) return
    this.criarSom()
    this.soltarTeclas()
    const primeiro = this.naPista().find((p) => !p.acabou)!
    // já no pódio: ele sai da frente e volta quando a pessoa terminar de assistir
    if (this.cena.noPodio) { this.cena.esconderPodio(); this.podioEm = this.mundo.t }
    this.espectador = new Espectador(this.pista, (x, y, i) => this.cena.alturaEm(x, y, i), primeiro.id)
  }

  /** De volta ao carro do jogador (ou ao pódio, se ele já chegou à garagem). */
  pararDeAssistir() {
    if (!this.espectador) return
    this.espectador = null
    this.cena.olharDe = null
    this.cena.corte(this.mundo.carro.psi)
  }

  /** A câmera deste quadro; sem mais ninguém correndo, volta para o carro do jogador. */
  private passoEspectador(dt: number) {
    const e = this.espectador!, a = this.pausado ? null : this.leitorPad.analogicos()
    if (a) {
      const passo = dt * 400 // px por s de arrasto com o analógico no batente
      if (a.olhaX || a.olhaY) e.girar(-a.olhaX * passo, -a.olhaY * passo)
      const gatilhos = (this.pad?.gas ?? 0) - (this.pad?.freio ?? 0)
      if (e.camera === "voo") e.toque = { frente: -a.y, lado: a.x, sobe: gatilhos, turbo: false }
      else if (gatilhos) e.aproximar(Math.exp(-gatilhos * dt * 1.5))
    }
    const o = e.quadro(this.naPista(), this.pausado && !this.online ? 0 : dt)
    if (o) this.cena.olharDe = o
    else { this.pararDeAssistir(); this.aviso = { titulo: "Todos chegaram", linha: "A corrida acabou para todo mundo", t: performance.now() } }
  }

  private hudEspectador(hc: HTMLCanvasElement) {
    const l = this.naPista(), alvo = l.find((p) => p.id === this.espectador!.alvo)
    const cores = this.online ? this.online.outros().map((j) => ({ id: String(j.id), pintura: j.visual.pintura })) : this.rivais.map((r) => ({ id: r.nome, pintura: r.pintura }))
    desenharHudEspectador(this.hud, hc.width, hc.height, this.pista, {
      alvo: alvo?.carro ?? null, etiquetas: this.etiquetas(), desce: 36,
      rivais: l.filter((p) => !p.eu && !p.fora && p !== alvo).map((p) => ({ x: p.carro.x, y: p.carro.y, cor: PINTURAS[cores.find((c) => c.id === p.id)?.pintura ?? 0].corpo })),
    })
    if (this.legendas.ligadas) desenharLegendas(this.hud, hc.width, hc.height, this.legendas.textos(performance.now() / 1000))
  }

  /** Para a página: null sem nada a oferecer. */
  get estadoEspectador(): EstadoEspectador | null {
    const e = this.espectador
    if (!e) return this.podeAssistir ? { aberto: false, camera: "atras", orbita: { volta: 0, sobe: 0, dist: 0, fov: 0, alto: 0 }, alvo: null, lista: [] } : null
    const l = this.naPista(), k = l.findIndex((p) => p.id === e.alvo), p = l[k], L = this.pista.comprimento
    const voltas = this.online ? this.online.sessao.voltas : this.corrida?.voltas ?? 0
    return {
      aberto: true, camera: e.camera, orbita: { ...e.orbita },
      alvo: p ? { nome: p.nome, pos: k + 1, kmh: Math.round(velocidade(p.carro) * 3.6), chegou: p.acabou, volta: voltas && !p.acabou ? `${Math.min(voltas, Math.max(1, Math.floor(p.m / L) + 1)) + (this.corrida?.base ?? 0)}/${voltas + (this.corrida?.base ?? 0)}` : null } : null,
      lista: l.map((q) => ({ id: q.id, nome: q.nome, acabou: q.acabou, fora: !!q.fora, eu: !!q.eu, alvo: q.id === e.alvo })),
    }
  }

  /** O que a tela de quem assiste pede (Espectador.tsx). */
  readonly comandosEspectador = {
    girar: (dx: number, dy: number) => this.espectador?.girar(dx, dy),
    aproximar: (vezes: number) => this.espectador?.aproximar(vezes),
    ajustar: (m: Partial<Orbita>) => this.espectador?.ajustar(m),
    camera: (c: CameraEspectador) => this.espectador?.mudarCamera(c),
    mirar: (id: string) => this.espectador?.mirar(id),
    trocar: (d: 1 | -1) => this.espectador?.trocar(this.naPista(), d),
    voar: (eixo: "frente" | "lado" | "sobe", v: number) => { if (this.espectador) this.espectador.toque[eixo] = v },
    entrar: () => this.assistir(),
    sair: () => this.pararDeAssistir(),
  }

  // ---- replay e modo foto (replay.ts, sala-de-replay.ts)
  private fita = new Gravador()
  private impactoDaFita = 0
  private sala: SalaDeReplay | null = null

  /** Guarda este quadro na fita (30 por segundo): o jogador, os rivais, o trânsito e as viaturas. */
  private gravarNaFita(chao: { zebra: number; grama: number; brita: number }, raspa: number, contato: { x: number; y: number } | null) {
    const w = this.mundo, on = this.online?.carros() ?? null, sinais = this.cena.sinais
    const outros = on ? on.carros : this.rivalArrancada ? [this.rivalArrancada.carro] : this.rivais.map((r) => r.carro)
    const is = on ? on.is : this.rivalArrancada ? [this.rivalArrancada.proj.i] : this.rivais.map((r) => r.proj.i)
    const transito = this.transito?.carros ?? [], viaturas = this.policia?.viaturas ?? []
    if (!this.fita.quer(w.t, 1 + outros.length + transito.length + viaturas.length)) return
    this.fita.comecar(w.t, { ...chao, impacto: this.impactoDaFita, raspa, contato, ar: w.ar, luzes: this.largada && !this.largada.apagou ? this.largada.acesas : 0, cacando: !!this.policia?.cacando }, this.estadoDaArvore())
    this.impactoDaFita = 0
    this.fita.por(w.carro, { ...SEM_MARCAS, ...this.luzesDe(this.sinais), i: w.proj.i, gas: this.gas, freando: this.freando })
    outros.forEach((c, k) => this.fita.por(c, { ...SEM_MARCAS, ...this.luzesDe(sinais.rivais[k] ?? SEM_SINAIS), i: is[k], freando: c.ax < -3 }))
    for (const v of transito) this.fita.por(v.carro, { ...SEM_MARCAS, i: v.proj.i, ativo: v.ativo, freando: v.freando, farol: v.farolT > 0, alerta: v.alertaT > 0, extra: guardarVeiculo(v) })
    for (const v of viaturas) this.fita.por(v.carro, { ...SEM_MARCAS, i: v.proj.i, ativo: v.ativa, freando: v.freando })
  }

  private luzesDe(s: Sinais) { return { farol: s.farol, alerta: s.alerta, seta: s.seta } }

  /** Dá para ver o replay agora? Ao vivo, só depois de terminar (a corrida não espera). */
  get temReplay() { return this.fita.dura >= 1 && (!this.online || this.acabou) }

  /** Abre o replay dos últimos segundos, com o jogo pausado por baixo. null se não há o que mostrar. */
  abrirReplay(): SalaDeReplay | null {
    const fita = this.temReplay ? this.fita.tirar() : null
    if (!fita) return null
    this.pausar(true)
    const rivais = this.online ? this.online.outros().length : this.rivalArrancada ? 1 : this.rivais.length
    this.sala = new SalaDeReplay(fita, this.cena, this.pista, { rivais, transito: this.transito?.carros ?? [], policia: this.policia }, this.som)
    this.som?.pausar(false) // o replay tem som, mesmo com a corrida parada por baixo
    return this.sala
  }

  fecharReplay() {
    this.sala?.fechar()
    this.sala = null
    this.ultimoT = 0
    this.som?.pausar(this.pausado && !this.online)
  }

  /** A foto do instante, pronta para baixar ou compartilhar. */
  async fotografar(filtro: Filtro): Promise<Blob | null> {
    const foto = await this.sala?.fotografar(filtro, `${this.carro.nome} · ${this.pista.def.nome}`) ?? null
    if (foto) this.fez({ tipo: "foto" })
    return foto
  }

  /** A prova da sala acabou e já foi contada como feito. */
  private contouSala = false
  /** Sala ao vivo: semáforo na hora da sala, estado a 30 Hz e os carros dos outros. */
  private quadroOnline(dt: number) {
    const on = this.online!
    const sorte = on.quadro(this.mundo, dt)
    if (on.terminou && !this.contouSala) { this.contouSala = true; this.fez({ tipo: "sala" }) }
    // na arrancada a largada é a árvore dela (a mesma sorte para os dois); na corrida, o semáforo
    if (sorte !== null) {
      if (this.arrancada) this.criarArrancada(sorte, (on.sessao.agoraSala() - on.sessao.largada!.em) / 1000)
      else this.largada = novaLargada(sorte)
      if (on.rodovia) this.aviso = { titulo: "Trânsito com amigos", linha: "Vale a melhor rodada de cada um · R volta para perto do amigo", t: performance.now() }
    }
    // a vaga muda quando sai a grade (classificação): vai para ela enquanto preso, ou no
    // quadro da largada (aba que voltou do fundo depois do semáforo ainda larga da casa certa)
    // (na arrancada a faixa é a do lugar na sala, e a largada já montou a prova acima)
    const vaga = on.arrancada ? on.sessao.eu : on.vaga
    if ((on.preso || (sorte !== null && !on.arrancada)) && this.gradeDe !== vaga) {
      this.gradeDe = vaga
      if (this.arrancada) this.criarArrancada()
      else { irParaGrid(this.mundo, on.sessao.casa(on.sessao.eu)); this.criarBotsOnline() }
    }
    if (this.transito) on.quadroTransito(this.transito, !on.preso && !(this.largada && presa(this.largada)))
    // a chuva e o safety car: o dono manda; o convidado aplica o que chegou
    const tp = this.pista.tempo
    if (on.sessao.host && (tp?.roteiro || this.sc)) {
      on.mandarPista(tp?.roteiro ? { forca: tp.forca, molhada: tp.molhada } : null, this.sc ? estadoDoSC(this.sc) : null)
    } else {
      const novo = on.pistaNova()
      if (novo?.pista.chuva && tp?.roteiro) porChuva(tp, novo.pista.chuva.forca, novo.pista.chuva.molhada)
      if (novo?.pista.sc) this.scRecebido = { sc: novo.pista.sc, atraso: novo.atraso }
    }
    // os bots do dono: o que a sala manda aos outros (onde estão e o pé no gás)
    for (const [id, r] of this.botsOnline) { const b = on.bots.get(id); if (b) { b.proj = r.proj; b.gas = r.gas ?? 1 } }
    this.botsAoBox()
    if (on.versao !== this.versaoOnline) {
      this.versaoOnline = on.versao
      // cada um com o carro e a pintura que escolheu na garagem
      this.cena.montarRivais(on.outros().map((j) => ({ nome: j.nome, pintura: j.visual.pintura, def: defDoJogador(j.idFisica) ?? undefined, visual: j.visual, piloto: j.piloto })))
    }
  }

  /** Os bots do dono que receberam a bandeirada vão para a garagem da vaga deles e ficam (como os rivais da corrida solo). */
  private botsAoBox() {
    const pit = this.pista.pit, on = this.online
    if (!pit || !on) return
    for (const [id, r] of this.botsOnline) {
      if (r.box || !on.bots.get(id)?.chegou || naJanela(this.pista, pit, r.proj.s) || entre(r.proj.s, pit.entra, pit.sai)) continue
      r.box = paradaFinal(this.pista, pit, r.mente.piloto, this.vagaNaSala(pit, id))
    }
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
    // a via expressa não tem fim: a melhor rodada que ainda não foi gravada vai agora
    this.gravarRecordeExpressa(true)
    cancelAnimationFrame(this.raf)
    if (this.fundo !== null) clearInterval(this.fundo)
    this.raf = -1
    removeEventListener("keydown", this.onKey)
    removeEventListener("keyup", this.onKey)
    removeEventListener("resize", this.onResize)
    removeEventListener("blur", this.soltarTeclas)
    document.removeEventListener("visibilitychange", this.aoEsconder)
    this.caixa.removeEventListener("wheel", this.onRoda)
    void forcaVolante.soltar()
    this.caixa.removeEventListener("pointerdown", this.onBotaoDireito)
    this.caixa.removeEventListener("contextmenu", this.semMenu)
    this.soltarCameraLivre()
    this.cena.encerrar()
    this.som?.fechar()
    this.som = null
  }

  /** Só para medir no console do dev server. */
  get estado() { return { mundo: this.mundo, cena: this.cena, gl: this.gl } }
}

function guardar(l: number[], v: number) { l.push(v); if (l.length > 60) l.shift() }
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0 }
