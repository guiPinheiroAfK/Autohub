// AutoDash V4 — o protótipo jogável: laço em passo fixo, teclado, fantasma salvo e desenho.
import { lerPreparacao, preparar, semNitro } from "./preparacao"
import { encherNitro } from "./nitro"
import { PoseDeDesenho } from "./pose-de-desenho"
import { registroControle } from "./registro-controle"
import { type AcaoControle, ACOES, type AcaoSinal, mapaTeclas, rotuloAcao } from "./controles"
import { type FonteSinal, type Sinais, SinaisJogador } from "./sinais"
import { acusticaDaRodovia } from "./marcos-rodovia"
import { type Policia, sireneDe } from "./policia"
import { type Opcoes, aparelhoDeToque, gravarOpcoes, lerOpcoes } from "./opcoes"
import { MedidorFps } from "./medidor-fps"
import { NIVEIS, NOME_NIVEL as NOME_GRAFICO, type NivelGrafico, baixarNaVisita, deveBaixarNivel, nivelAbaixo, nivelDe } from "./graficos"
import { sombraNoHud, zoomDoHud } from "./hud-zoom"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Carro, type Comando, HZ, deriva, fracaoDoLimite, velocidade } from "./carro"
import { AJUDAS_PADRAO, type Ajudas, type Teclas, lerRoda, lerTeclas, novaRodaMarcha, novoControle } from "./controle"
import { type Analogico, LeitorPad } from "./gamepad"
import { ESCALA, decidirEscala, novaEscala } from "./escala"
import { type CameraEspectador, Espectador, type PilotoNaPista } from "./espectador"
import type { Orbita } from "./camera-replay"
import { type Largada, novaLargada, presa } from "./largada"
import { type Medalha, metas } from "./medalhas"
import { NOME_NIVEL, fatorPara } from "./ritmo"
import { PINTURAS } from "./modelo"
import { lerVisual, salvarVisual } from "./visual"
import { type Rival, type Toque } from "./rivais"
import { type ParadaRival } from "./boxRival"
import { linhaGuardada, perfilGuardado } from "./linha"
import { type Piloto } from "./piloto"
import type { CarroNoBox } from "./equipe3d"
import { NOME_SERVICO, outroServico, planoDaParada } from "./oficina"
import { OuvidoDaCamera } from "./som-de-fora"
import { CENAS_ANIMACAO, VitrineAnimacoes } from "./vitrine-animacoes"
import { CENA_PASSEIO, type OlharDoPasseio, type PontoDoPasseio, olharDoPasseio, pontosDoPasseio } from "./tour"
import { FUNDO_VIVO } from "./fundo-vivo"
import { type Demonstracao, devolver, etapaDe, faixaDaVitrine, novaDemonstracao, passoDaDemo, passoDaVitrine, passoDoGuincho, planoDaDemo, querDRS } from "./demonstracao"
import { type Bancada, aplicarBancada, novaBancada } from "./bancada"
import { GARAGENS, type Pit, vagaDe } from "./pit"
import { difS, distanciaCorrida, vacuoAtras } from "./disputa"
import { cruzaALinha, faiscaDoAssoalho, novoDRS, passoDRS, pedrasDaBrita } from "./efeitos-carro"
import { DRS_AVISO, DRS_REGRA, type MomentoDRS, type PlacaDRS, ateALinha, drsNaProva, intervaloAFrente, motivoSemDRS, naZonaDRS, pedeIntervalo, placaDRS } from "./drs"
import { type Fantasma, type Mundo, RESGATE, novoMundo, passoMundo, piso, resgatar } from "./mundo"
import { PISTAS, type Projecao, montarPista, pontoLateral, projetar } from "./pista"
import { Cena3D } from "./render3d"
import { REBOBINAR, Rebobinador } from "./rebobinar"
import { Gravador } from "./replay"
import { type Filtro, SalaDeReplay } from "./sala-de-replay"
import type { EstadoArvore } from "./cenario-arrancada"
import { ouvidoDaCamera } from "./som-do-box"
import { SomMotor, descreverMotor } from "./som"
import { CARROS, nomeDaClasse } from "./carros"
import { type Setores, novosSetores, passoSetores, zerarVolta } from "./setores"
import { type Amostra, type Telemetria, descartarVolta, gravar, lerVolta, novaTelemetria } from "./telemetria"
import { ventoDaPista } from "./vento"
import { type Tutorial, PISTA_PATIO, mostrarComoFaz, novoTutorial, passoTutorial, pilotoDeDrift, pilotoDeTeste, posicionar } from "./drift-tutorial"
import { type Escola, PISTA_ESCOLA, novaEscola, passoEscola } from "./escola"
import { type Arrancada, type EventoArrancada, PISTA_ARRANCADA, preparado, type RecordeArrancada, RivalArrancada, burnoutNaArrancada, comandoDaArrancada, esquentarPneu, novaArrancada, semReNaArrancada } from "./arrancada"
import { type Drift, PISTA_PARQUE, type RecordeDrift, defDrift, faltaDe, passoDrift } from "./drift"
import { type Feito, type Prova, acabouAProva, relogioDaCarreira, seguirNoFim } from "./prova"
import { type ProvaRelogio, fantasmaDoAlvo, melhorDoRelogio, melhorMedalha, novaProvaRelogio } from "./fantasma-alvo"
import { CORRIDA, type Corrida, type Resultado, EU, abandonar, passoCorrida, infracoes } from "./corrida"
import { acelerarParada, quemSai } from "./carreira-provas"
import { type BandeiraNaTela } from "./hud-corrida"
import { type FaseSafetyCar, type SafetyCar, estadoDoSC, naPistaSC } from "./safetycar"
import { type NaPista, novasBandeiras } from "./bandeiras"
import { abreOAr, PISTA_RODOVIA, PLACAR, type Placar, type RecordeTransito, TRANSITO, type Transito, VIAS, cabe, vAoLongo, zerarRodada } from "./trafego"
import { DesafioNoJogo } from "./online/desafio"
import { type Desafio, lerNome, publicar } from "./online/fantasma-amigo"
import { type CorridaOnline, irParaGrid } from "./online/corrida"
import type { PistaDaSala } from "./online/protocolo"
import type { NoPodio } from "./podio"
import { defDoJogador } from "./online/sala"
import { type Clima, atualizarTempo, climaDe, molhado, passoDaChuva, porChuva } from "./clima"
import { type Composto, COMPOSTOS, proximoComposto } from "./pneus"
import { DANO, destruido, totalDano } from "./dano"
import type { Corredor as CorredorDaDisputa } from "./disputa"
import { forcaDoCarro, forcaVolante } from "./forca-volante"
import { type Legenda, Legendas, contornoNoHud, usarPaleta } from "./acessivel"
import { lerRegraDRS, CAMERAS, CHAVE_ACERTO, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_MUDO, CHAVE_VIU_TECLAS, CHAVE_PISTA, CHAVE_RETROVISOR, type RegistroVolta, type ResumoVolta, acertoDe, chaveFantasma, chaveTelemetria, defDe, gravar as salvar, ler, lerAcerto, lerCamera, lerCarro, lerFantasmaSalvo, lerHistorico, lerNivelRivais, lerPista, lerSemente, lerVoltasCorrida, lerCarroDaArrancada, lerVolanteSalvo, lerSequencial, lerComEmbreagem, lerControlesSalvos, lerVia, lerDanoOpcional, lerAjudas, gravarAjudas, comNivelTc, nivelTc, lerVoltasGuardadas, lerTransito, lerParque, lerDrift, lerTraseira, type NivelTc } from "./salvos"
import * as mBand from "./jogo-bandeiras"
import * as mBox from "./jogo-box"
import * as mArr from "./jogo-arrancada"
import * as mTra from "./jogo-transito"
import * as mEsp from "./jogo-espectador"
import * as mEnt from "./jogo-entrada"
import * as mCor from "./jogo-corrida"
import * as mDes from "./jogo-desenho"
import * as mAula from "./jogo-aula"
import type { Parte } from "./aula-abertura"

export type { ResumoVolta }
export const arredondar = (_k: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)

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
  /**
   * A aula da abertura (aula-abertura.ts, jogo-aula.ts): a parte em que começa (a reta, as curvas
   * ou a corrida em Shibuya). No fim (ou no Tab da corrida) chama `aoSeguir`.
   */
  aula?: Parte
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
  /** A bancada do carro vale nesta prova (F7, ou o menu no celular). */
  bancada: boolean
  /** A demonstração do bot vale aqui (F9, demonstracao.ts), ou já está rodando. */
  demonstracao: boolean
  pista: string; carro: string; acerto: string | null; rivais: string
  melhor: number | null; fantasma: boolean; linha: boolean; som: boolean
  /** Sala ao vivo: a corrida não para nem recomeça. */
  online: boolean
  /** Os quadros por segundo da última janela (a mediana), ou null antes da primeira. */
  fps: number | null
  /** O nível de gráficos que vale agora (no "auto", o detectado; graficos.ts). */
  nivel: NivelGrafico
  /** O Automático baixou o nível nesta corrida porque pesava. */
  baixou?: boolean
  /** Há o que ver no replay (e no modo foto). */
  replay: boolean
  /** Dá para voltar uns segundos: quantos usos restam (null: à vontade), ou false. */
  rebobinar: { resta: number | null } | false
  camera: number; tc: NivelTc; abs: boolean; contra: boolean; retrovisor: boolean
  /** Um volante de verdade ligado (volante.ts): a assistida não mexe na direção. */
  volante?: boolean
  opcoes: Opcoes
  /** Prova da carreira: o menu volta para o hub dela (no meio da prova, desistindo). */
  carreira?: boolean
  /** A prova já acabou e Enter segue (etapa ou carreira): recomeçar não vale mais. */
  segue?: boolean
}

/** O que o menu de pausa muda sem sair da corrida. */
/** `bancada`: a tecla de um item da bancada (bancada.ts ITENS_BANCADA), apertada no menu (celular). */
export type MudancaPausa = Partial<Pick<EstadoPausa, "camera" | "tc" | "abs" | "contra" | "retrovisor">> & { opcoes?: Partial<Opcoes>; bancada?: string; demonstracao?: true }

/** O que os botões de toque precisam saber (TelaJogo pergunta umas vezes por segundo). */
export interface EstadoToque {
  /** O botão do nitro (só com garrafa e gás). */
  nitro?: boolean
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
  /** O carro tem híbrido com carga (botão ⚡), e a asa móvel está liberada ou aberta (botão DRS). */
  hibrido: boolean; drs: boolean
  /** Na aula da abertura: os botões que a lição de agora pede (piscam) e se há o que pular. */
  aula?: readonly AcaoControle[] | null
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
export const FIM_DE_PROVA = { ritmo: 18, freio: 0.3 }
/** s que o aviso "ir ao box?" fica na tela. */
export const BOX_AVISO = 8

/** Pódio: s entre a bandeirada do jogador e os três primeiros nele. */
export const JOGO_PODIO = { espera: 3 }
/** s que o guincho leva para chegar ao carro destruído (dono, 09/12: "uns 15 s"). */
export const GUINCHO = 15
/** "Vai chover": o quanto a pista molha (0,35 a 0,65) até o rival `k` ir buscar o pneu de chuva (cada um no seu). */
export const limiarDaChuva = (k: number) => 0.35 + 0.3 * ((Math.sin(k * 12.9898 + 1) * 43758.5453) % 1 + 1) % 1
/** s depois das luzes apagarem na sala até um carro parado começar a contar para o safety car. */
export const SALA_LARGOU = 5

const SEM_TECLA: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
/** O piloto de teste dirige sempre com a direção de drift ligada (ele conta com ela). */
const AJUDAS_DEMO: Ajudas = { ...AJUDAS_PADRAO, tc: false, drift: true }

/** A quantos metros da vaga a equipe sai da garagem para esperar o carro (carrosNoBox). */
export const EQUIPE_SAI = 150

export class JogoV4 {
  pista = montarPista(lerPista())
  carro = lerCarro()
  acerto = lerAcerto(this.carro)
  def = defDe(this.carro, this.acerto)
  mundo: Mundo
  cena: Cena3D
  hud: CanvasRenderingContext2D
  ct = novoControle()
  teclas: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false, embreagem: false }
  /** O botão do nitro (controles.ts, `nitro`) segurado na tecla e no controle (jogo-entrada.ts). */
  nitroTecla = false; nitroPad = false
  ajudas: Ajudas = lerAjudas()
  fantasmaLigado = true
  pausado = false
  mostrarAjuda = false // a primeira vez de cada modo tem as Dicas (TelaJogo); a tecla 0 abre a lista toda
  /** A ajuda some sozinha quando o carro anda de verdade pela primeira vez (H mostra de novo). */
  ajudaAuto = true
  mostrarFps = false
  private raf = 0
  ultimoT = 0
  private sobra = 0
  paradoT = 0
  quadros: number[] = []
  custo: number[] = []
  // escala automática (escala.ts): uma janela de intervalos entre quadros e de `custo`;
  // vale para a visita toda (troca de pista e de acerto não volta a 1)
  private janelaIntervalo: number[] = []
  private janelaCusto: number[] = []
  private escala = novaEscala()
  private retroAuto = true // o automático ainda pode desligar o retrovisor (uma vez só)
  freando = false
  /** A asa móvel do jogador (efeitos-carro.ts passoDRS; com física desde 24/12, drs.ts). */
  drs = novoDRS()
  /** A regra do DRS desta prova (lobby; na sala, a da F1) e o momento dela, reaproveitado a cada passo. */
  regraDRS = lerRegraDRS()
  private readonly momento: MomentoDRS = { regra: "f1", corrida: false, voltaDoLider: 1, neutralizada: false }
  /** O clack da asa no último passo da física (o quadro toca). */
  private drsClack: "abre" | "fecha" | null = null
  /** Por que a asa não liberou ao cruzar a linha desta zona (o HUD explica: drs.ts placaDRS). */
  private drsMotivoNaLinha: string | null = null

  gas = 0
  cmd: Comando | null = null           // último comando mandado ao carro (painel de teclas)
  acao: { nome: string; t: number } | null = null // última tecla de ação, pisca no painel
  /** O painel das teclas de dirigir: só na primeira vez neste navegador (some quando o carro embala); I liga. */
  mostrarTeclas = ler(CHAVE_VIU_TECLAS) !== "1"
  teclasAuto = this.mostrarTeclas
  som: SomMotor | null = null
  /** Receita do desenho do carro atual (visual.ts), salva por carro; a pintura (V) mora nela. */
  get visual() {
    // na aula da abertura, o TAIFU do filme ("Shibuya · Tufão azul")
    if (this.aulaJogo) return mAula.visualDaAula()
    const v = lerVisual(this.carro.id), p = this.opcoes.prova?.adesivo
    // na carreira, o adesivo do patrocinador vai no carro (estudo 19); fora dela, a receita pura
    return p ? { ...v, patrocinador: p } : v
  }
  aviso: { titulo: string; linha: string; t: number; dura?: number } | null = null
  chave: string
  chaveTel: string
  /** Telemetria da volta atual, da última e da melhor (J mostra o gráfico). */
  telemetria: Telemetria
  mostrarTelemetria = false
  setores: Setores
  /** Só para medir no dev server: um piloto que substitui o teclado (null = teclado). */
  autopiloto: ((w: Mundo) => Comando) | null = null
  fimVolta: { tempo: number; valida: boolean; melhor: boolean; medalha: Medalha | null; t: number } | null = null
  /** Frase do engenheiro sobre a última volta (fica 6 s) e as chaves das últimas dicas. */
  dicaEng: { frase: string; ganhou: boolean; t: number } | null = null
  dicasRecentes: string[] = []
  /** Semáforo da largada (null depois que já mostrou a reação). */
  largada: Largada | null = novaLargada()
  leitorPad = new LeitorPad()
  /** Buzina, farol, alerta e setas do jogador (sinais.ts): teclado, controle e toque mexem no mesmo. */
  readonly sinais = new SinaisJogador()
  releAceso = false
  /** Controles personalizados (controles.ts), lidos ao abrir o jogo. */
  private controles = lerControlesSalvos()
  teclaAcao: Record<string, AcaoControle> = mapaTeclas(this.controles)
  rotulos = Object.fromEntries(ACOES.map((a) => [a, rotuloAcao(this.controles, a)])) as Record<AcaoControle, string>
  nivelRivais = lerNivelRivais()
  /** Modo Trânsito (trafego.ts): 3 voltas no meio de carros de rua, pontos por QUASE. */
  modoTransito = lerTransito()
  /** A via do Trânsito (salvos.ts): fixa na corrida (muda no lobby). */
  via = lerVia()
  /** Dano no Trânsito e no Drift (opção do lobby, recorde separado). */
  danoOpcional = lerDanoOpcional()
  /** A polícia do Trânsito (policia.ts), ou null com ela desligada. */
  policia: Policia | null = null
  /** Na via expressa o recorde é gravado ao longo da corrida: o último gravado. */
  recordeGravado = 0
  transito: Transito | null = null
  marcoTransito = 0
  placar: Placar | null = null
  recordeTransito: RecordeTransito | null = null
  novoRecordeTransito = false
  /** Modo Drift (drift.ts): 3 voltas sozinho, pontos por andar de lado, sem controle de tração. */
  modoDrift = lerDrift() && !this.modoTransito
  drift: Drift | null = null
  recordeDrift: RecordeDrift | null = null
  novoRecordeDrift = false
  /** Tutorial de drift (drift-tutorial.ts): só quando a página abre o jogo nele. */
  tutorial: Tutorial | null = null
  /** Escola de pilotagem (escola.ts): só quando a página abre o jogo nela. */
  escola: Escola | null = null
  cmdEscola: Comando | null = null
  /** A aula da abertura (jogo-aula.ts): só quando a página abre o jogo nela. */
  aulaJogo: mAula.AulaNoJogo | null = null
  /** Arrancada (arrancada.ts): a prova, o rival na outra faixa e o recorde do carro. */
  arrancada: Arrancada | null = null
  rivalArrancada: RivalArrancada | null = null
  /** Calor do pneu de trás na arrancada (0..1, `esquentarPneu`): o burnout no HUD. */
  calorDoPneu = 0
  recordeArrancada: RecordeArrancada | null = null
  novoRecordeArrancada = false
  /** O piloto de teste dirigindo a lição (tecla 3): o analógico dele no lugar do teclado. */
  demo: ((w: Mundo) => Analogico) | null = null
  /** No modo Drift o piloto de drift pegou o carro nesta prova: ela não vale recorde. */
  driftDoBot = false
  /** As ajudas do jogador sem o controle de tração e com a direção de drift (o drift troca só essas). */
  private ajudasDrift: Ajudas = { ...AJUDAS_PADRAO, tc: false, drift: true }
  /** A traseira do acerto de drift (lobby). */
  private traseira = lerTraseira()
  sequencial = lerSequencial()
  /** Manual com embreagem: as marchas só trocam com a embreagem apertada. */
  comEmbreagem = lerComEmbreagem()
  /** O jogador escolheu o Manual com embreagem: o Z (automático) e a volta ao manual não esquecem. */
  private querEmbreagem = this.comEmbreagem
  /** Corrida com classificação e N voltas (corrida.ts); null na sessão livre. */
  corrida: Corrida | null = null
  /** Relógio do mundo em que o carro vai da classificação para a grade (null fora disso). */
  irParaGradeEm: number | null = null
  voltasCorrida = lerVoltasCorrida()
  rivais: Rival[] = []
  /** O carro e a receita de cada rival, pelo nome (para o pódio). */
  carrosDosRivais = new Map<string, NoPodio>()
  /** Tempo do mundo em que o pódio aparece (3 s depois da bandeirada), ou null. */
  podioEm: number | null = null
  /**
   * Semente da corrida dos rivais (disputa.ts): a mesma semente dá a mesma corrida. Cada
   * corrida (recomeçar, O, N, X) sorteia a sua pelo número da corrida; `semente` fixa uma
   * (dev server: chave autodash_v4_semente).
   */
  semente: number | null = lerSemente()
  corridas = 0
  /** Por par de carros, há quanto tempo não se tocam (colisoes, um evento por contato). */
  longe: number[] = []
  /** O contato do jogador com um rival neste passo (faísca e raspagem quando não há muro). */
  toqueCarro: Toque | null = null
  private roda = novaRodaMarcha()
  /** Voltas fechadas (desta visita e das anteriores, guardadas no navegador); Y baixa um arquivo para estudar. */
  voltasSessao: RegistroVolta[] = lerVoltasGuardadas()
  historico: ResumoVolta[] = lerHistorico()
  readonly sessao = new Date().toISOString()
  ordem = 0
  pad: Analogico | null = null
  private readonly onKey: (e: KeyboardEvent) => void
  private readonly onResize: () => void
  private readonly onRoda: (e: WheelEvent) => void
  private readonly gl: HTMLCanvasElement
  private readonly caixa: HTMLElement
  readonly opcoes: OpcoesJogo
  /** Fantasma do amigo (separado de `mundo.fantasma`, que é o seu recorde). */
  desafio: DesafioNoJogo | null = null
  /** O contra o relógio da carreira (fantasma-alvo.ts): as voltas pedidas e o fantasma do alvo, à parte do seu recorde. */
  relogio: ProvaRelogio | null = null
  /** A melhor medalha das tentativas de antes desta mesma prova do relógio (já paga na carreira). */
  relogioPago: Medalha | "sem" | null = null
  /** Corrida ao vivo (E2): os outros jogadores no lugar dos rivais. */
  online: CorridaOnline | null = null
  private versaoOnline = -1
  /** Vaga da grade em que o carro foi posto (a vaga do convidado chega com a lista da sala). */
  private gradeDe = -1
  /** Arrancada ao vivo: onde está o carro do outro jogador (dica da projeção). */
  projOutro: Projecao | null = null

  // campos explícitos: `erasableSyntaxOnly` proíbe propriedades no construtor
  constructor(gl: HTMLCanvasElement, hud: HTMLCanvasElement, caixa: HTMLElement, opcoes: OpcoesJogo = {}) {
    // só no desenvolvimento: a medição de desempenho mexe na escala e no retrovisor pela página
    if (import.meta.env.DEV) (globalThis as { __jogo?: unknown }).__jogo = this
    this.leitorPad.usar(this.controles.botoes)
    this.leitorPad.ajustar(this.opcoesAparelho)
    this.leitorPad.usarVolante(lerVolanteSalvo())
    void forcaVolante.retomar()
    this.gl = gl
    this.caixa = caixa
    this.opcoes = opcoes
    this.def = this.defDoCarro() // a preparação da garagem (fora da sala)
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
    if (opcoes.aula) mAula.configurarAula(this, opcoes.aula)
    if (opcoes.arrancada || opcoes.online?.arrancada) {
      this.carro = lerCarroDaArrancada()
      this.acerto = lerAcerto(this.carro)
      this.def = this.defDoCarro()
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
    this.criarRelogio()
    if (this.tutorial) posicionar(this.mundo, this.tutorial)
    if (this.escola) this.porNaAula()
    this.nivel = nivelDe(this.opcoesAparelho, aparelhoDeToque())
    this.cena = new Cena3D(gl, this.pista, this.def, this.visual, this.clima, this.nivel)
    this.cena.modoCamera = lerCamera()
    // no Baixo o espelho começa desligado (a pausa e a tecla 1 ligam); no toque também, em qualquer
    // nível (dono, 28/12: "o HUD no celular tá EXTREMAMENTE poluído"): lá o espelho é escolha da pausa
    this.cena.retrovisorLigado = this.retrovisorDoNivel(this.nivel) && ler(CHAVE_RETROVISOR) !== "0"
    this.criarRivais()
    this.criarTransito()
    this.criarDrift()
    this.criarArrancada()
    if (this.aulaJogo) mAula.comecarAula(this)
    this.hud = hud.getContext("2d")!
    if (!NIVEIS[this.nivel].hudSombra) sombraNoHud(this.hud, false)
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
    this.def = this.defDoCarro()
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
  fez(f: Feito) {
    if (this.demo) return
    // prova da carreira: o dano, as paradas e a melhor volta vão junto (reparo, parada obrigatória e retrospectiva)
    if (f.tipo === "corrida" && this.opcoes.prova?.daCarreira) {
      const v = this.mundo.voltas
      this.opcoes.aoFeito?.({ ...f, dano: this.danoDoCarro() ?? 0, paradas: this.mundo.box.trocas, melhorVolta: v.length ? Math.min(...v) : null })
      return
    }
    this.opcoes.aoFeito?.(f)
  }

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
    // o HUD é redesenhado inteiro a cada quadro: no Baixo (sem sombra no texto), 1,5 em vez de 2 (letra ainda nítida)
    const dpr = Math.min(window.devicePixelRatio || 1, NIVEIS[this.nivel].hudSombra ? 2 : 1.5)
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
    // no passeio do tour, a tecla de pilotar devolve a câmera ao carro (e segue valendo)
    if (this.passeio && e.type === "keydown" && ["gas", "freio", "esq", "dir", "mao"].includes(this.teclaAcao[e.key.toLowerCase()] ?? "")) this.sairDoPasseio()
    return mEnt.tecla(this, e)
  }

  /** 4: o pneu da próxima parada (vale a qualquer hora: dá para escolher antes de entrar). */
  trocarPneuDoBox() {
    if (!this.mundo.carro.pneu) return
    const b = this.mundo.box
    b.trocar = proximoComposto(b.trocar)
    this.aviso = { titulo: `Box: ${COMPOSTOS[b.trocar].nome}`, linha: COMPOSTOS[b.trocar].dica, t: performance.now() }
  }
  /** 6: arrumar tudo ou só os pneus na próxima parada (oficina.ts); não muda a parada em andamento. */
  trocarServicoDoBox() {
    const w = this.mundo, b = w.box, c = w.carro
    if (!this.pista.pit || (!c.pneu && !c.dano)) return
    b.servico = outroServico(b.servico)
    const s = Math.round(planoDaParada(!!c.pneu, c.dano, b.servico).total)
    this.aviso = { titulo: `Box: ${NOME_SERVICO[b.servico].toLowerCase()}`, linha: b.servico === "tudo" ? `pneus e 70% da lataria · ~${s} s como está` : `rodas e pneus novos, a lataria fica · ~${s} s`, t: performance.now() }
  }
  /** 5: aceitou o aviso, e o HUD leva até a entrada da pit lane. */
  aceitarBox() { if (this.ofertaBox && !this.boxChamado) { this.boxChamado = true; this.ofertaBox = null } }
  /** 3: o piloto de teste mostra como se faz (tutorial e Drift). */
  alternarPiloto() { if (this.tutorial) this.alternarDemo(); else if (this.drift) this.alternarBotDrift() }

  /** R, Y no controle e o botão do toque: de volta à pista; na arrancada recomeça e no tutorial repõe a lição. */
  resgate() {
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
  voltaRebobinada: number | null = null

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
  sinalizar(a: AcaoSinal, desce: boolean, fonte: FonteSinal, repete = false) {
    const s = this.sinais
    if (a === "buzina" || a === "farol") s.segurar(a, fonte, desce)
    else if (!desce || repete) return
    else if (a === "alerta") s.alternarAlerta()
    else s.alternarSeta(a === "setaEsq" ? 1 : -1)
  }

  sinalToque(a: AcaoSinal, desce: boolean) { return mEnt.sinalToque(this, a, desce) }

  private lerPad() { return mEnt.lerPad(this) }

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
  soltarTeclas = () => {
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

  tocar(tecla: keyof Teclas, apertada: boolean) { return mEnt.tocar(this, tecla, apertada) }

  acaoToque(a: AcaoToque) { return mEnt.acaoToque(this, a) }

  /**
   * A etapa do campeonato já valeu, ou a prova da carreira acabou (estudo 20): Enter segue (para a
   * tabela ou o hub da carreira) e a prova não recomeça.
   */
  get etapaValeu() { return seguirNoFim(this.opcoes.prova, this.acabou, mEnt.etapaValeu(this)) || (!!this.aulaJogo && this.corrida?.fase === "fim") }
  recomecarOuSeguir() { return mEnt.recomecarOuSeguir(this) }

  /**
   * O contra o relógio da carreira (estudo 20, frente B): o fantasma do tempo-alvo (o ouro) pela
   * linha de corrida e as voltas pedidas; no fim, o resultado e Enter volta para a carreira.
   */
  private criarRelogio() {
    const r = relogioDaCarreira(this.opcoes.prova)
    if (!r) { this.relogio = null; this.relogioPago = null; return }
    // a tentativa de antes já pagou o que fez (cada volta vale na hora): o placar desconta
    const antes = this.relogio, m = antes ? melhorDoRelogio(antes) : null
    if (antes?.feitas.length) this.relogioPago = melhorMedalha(this.relogioPago, m !== null ? metas(this.pista.def.id, this.carro.id, m).tem ?? "sem" : null)
    const fator = r.alvo !== null ? fatorPara(this.pista.def.id, this.carro.id, r.alvo) ?? 1 : 1
    // o fantasma é o mesmo a cada tentativa: só a contagem zera
    const fantasma = this.relogio?.fantasma ?? (r.alvo !== null ? fantasmaDoAlvo(this.pista, this.def, r.alvo, fator) : null)
    this.relogio = novaProvaRelogio(r.alvo, r.voltas, fantasma)
  }

  /** A última volta pedida do relógio fechou: a chegada (o placar fica no HUD). */
  fimDoRelogio() {
    const r = this.relogio!
    this.som?.evento("chegada"); this.legenda("chegada")
    console.info(`[V4] relógio da carreira ${this.pista.def.id}: ${r.feitas.map((t) => (t === null ? "inválida" : t.toFixed(3))).join(" · ")}${r.alvo !== null ? ` · alvo ${r.alvo.toFixed(3)}` : ""}`)
  }

  /** px dos botões do canto de baixo à direita (o HUD desvia deles), ou 0 sem toque. */
  toquePx = 0
  usarToque(px: number) { return mEnt.usarToque(this, px) }

  rodape(texto: string) { return mEnt.rodape(this, texto) }
  /** Volante do toque (dedo arrastando ou celular inclinado): -1..1, > 0 à esquerda; null solta. */
  volanteToque: Analogico | null = null
  volanteDoToque(v: number | null) { return mEnt.volanteDoToque(this, v) }

  get estadoToque(): EstadoToque { return mEnt.estadoToque(this) }

  /** O menu de pausa mudou alguma coisa: vale na hora e fica guardado. */
  mudarNaPausa(m: MudancaPausa): EstadoPausa {
    if (m.camera !== undefined) { this.cena.modoCamera = m.camera; salvar(CHAVE_CAMERA, String(m.camera)) }
    if (m.retrovisor !== undefined) { this.cena.retrovisorLigado = m.retrovisor; salvar(CHAVE_RETROVISOR, m.retrovisor ? "1" : "0") }
    if (m.tc !== undefined) this.ajudas = comNivelTc(this.ajudas, m.tc)
    if (m.abs !== undefined) this.ajudas.abs = m.abs
    if (m.contra !== undefined) this.ajudas.contra = m.contra
    // a bancada pelo menu (o celular não tem F7): abre o painel e aplica o item
    if (m.bancada !== undefined && this.podeBancada) { this.bancada ??= novaBancada(this.defOriginal); this.teclaDaBancada(m.bancada) }
    if (m.demonstracao) this.alternarDemonstracao()
    if (m.tc !== undefined || m.abs !== undefined || m.contra !== undefined) gravarAjudas(this.ajudas)
    if (m.opcoes) {
      this.opcoesAparelho = { ...this.opcoesAparelho, ...m.opcoes }; gravarOpcoes(this.opcoesAparelho); this.som?.volumes(this.opcoesAparelho)
      this.leitorPad.ajustar(this.opcoesAparelho)
      // gráficos: a resolução, o acabamento, as sombras, o HUD e o espelho mudam na hora; a torcida,
      // as partículas e o reflexo, na próxima pista montada
      if (m.opcoes.graficos !== undefined) this.nivelBaixado = false // escolheu de novo: o automático pode baixar outra vez
      const n = nivelDe(this.opcoesAparelho, aparelhoDeToque())
      if (n !== this.nivel) this.trocarNivel(n)
      this.aplicarAcessivel()
    }
    return this.estadoPausa
  }
  /** Volumes, toque e vibração (opcoes.ts). */
  opcoesAparelho = lerOpcoes()
  /** O nível de gráficos (graficos.ts): decidido ao montar a cena, muda na pausa e no Automático. */
  private nivel: NivelGrafico = "baixo"
  /** O Automático já baixou o nível nesta corrida (graficos.ts `deveBaixarNivel`; o teto vale a visita toda). */
  private nivelBaixado = false
  /** Janelas pesadas seguidas com a resolução no piso (o Automático baixa o nível na terceira). */
  private janelasPesadas = 0
  /** fps da última janela de escala (a mediana do intervalo). */
  private fpsJanela: number | null = null

  /** O espelho começa ligado neste nível? (no toque, nunca: o HUD do celular já é cheio) */
  private retrovisorDoNivel(n: NivelGrafico) { return NIVEIS[n].retrovisor && !aparelhoDeToque() }

  /** Troca o nível ao vivo: a cena (pixels, acabamento, sombras), o HUD e o espelho. */
  private trocarNivel(n: NivelGrafico) {
    const antes = this.nivel
    this.nivel = n
    const retro = this.cena.aplicarNivel(n) && !aparelhoDeToque()
    sombraNoHud(this.hud, NIVEIS[n].hudSombra)
    if (!retro) this.cena.retrovisorLigado = false
    else if (!this.retrovisorDoNivel(antes) && ler(CHAVE_RETROVISOR) !== "0") this.cena.retrovisorLigado = true
    this.ajustar()
  }
  /** Quanto os blocos do HUD crescem: no celular deitado (hud-zoom.ts). */
  get zoomHud() { return this.toquePx ? zoomDoHud(this.hud.canvas.clientHeight) : 1 }

  /** Celular: um tranco curto na batida (o controle tem o dele, gamepad.ts). */
  private tremeuEm = 0
  private tremerAparelho(batida: number) {
    const t = performance.now()
    if (!this.toquePx || !this.opcoesAparelho.vibrar || batida < 0.004 || t - this.tremeuEm < 180) return
    this.tremeuEm = t
    try { navigator.vibrate?.(Math.round(25 + 110 * Math.min(1, Math.sqrt(batida)))) } catch { /* sem vibração */ }
  }
  // ---------- acessibilidade (pacote 3, acessivel.ts) ----------
  legendas = new Legendas()
  private aplicarAcessivel() {
    const o = this.opcoesAparelho
    this.cena.calma = o.calma
    this.cena.reflexo = o.reflexo
    this.cena.nitidez = o.nitidez
    this.cena.retroTemporario = o.retroModo === "tab"; this.cena.retroSegundos = o.retroSegundos; this.cena.retroQps = o.retroQps
    contornoNoHud(this.hud, o.contraste)
    usarPaleta(o.daltonico)
    this.legendas.ligadas = o.legendas
  }
  /** O aviso escrito de um som (se as legendas estiverem ligadas). */
  legenda(tipo: Legenda, lado = "") { this.legendas.dizer(tipo, performance.now() / 1000, lado) }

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
  criarSom(): boolean {
    if (this.som) return true
    try { this.som = new SomMotor(this.carro.motor) } catch { return false /* sem Web Audio: segue mudo */ }
    this.som.volumes(this.opcoesAparelho)
    if (ler(CHAVE_MUDO) === "1") this.som.alternar()
    if (this.pausado && !this.online) this.som.pausar(true)
    // o som nasce na primeira tecla, quase sempre com a corrida já montada: os bancos dos rivais vão já
    if (this.rivais.length) this.som.motoresDaCorrida(this.motoresDaProva())
    return true
  }

  get estadoPausa(): EstadoPausa {
    return {
      pista: this.pista.def.nome, carro: this.carro.nome, acerto: this.acerto.nome,
      rivais: this.aulaJogo ? (this.aulaJogo.aula.parte === "aula" ? "aula da abertura: a 1ª volta com ajuda (Tab pula)" : "corrida da abertura (Tab vai ao lobby)") : this.opcoes.prova ? this.opcoes.prova.titulo : this.online ? "corrida ao vivo (não pausa)" : this.transito ? (this.via === "expressa" ? "trânsito na expressa (sem fim)" : "trânsito na rodovia (até bater)") : this.tutorial ? "tutorial de drift (Pátio)" : this.escola ? "escola de pilotagem (Autódromo de Teste)" : this.arrancada ? "arrancada (402 m contra um rival)" : this.drift ? "drift (3 voltas, sem controle de tração)" : this.nivelRivais ? `rivais ${NOME_NIVEL[this.nivelRivais]}` : "contra o relógio",
      bancada: this.podeBancada, demonstracao: this.podeDemonstracao || !!this.demonstracao, melhor: this.mundo.melhor, fantasma: this.fantasmaLigado, linha: this.cena.linhaVisivel, som: this.som ? !this.som.mudo : ler(CHAVE_MUDO) !== "1",
      online: !!this.online, fps: this.fpsJanela, nivel: this.nivel, baixou: this.nivelBaixado, replay: this.temReplay, rebobinar: this.podeRebobinar && this.fotos.pode(this.mundo.t) ? { resta: this.usosRestantes } : false, camera: this.cena.modoCamera, tc: nivelTc(this.ajudas), abs: this.ajudas.abs, contra: this.ajudas.contra, volante: this.leitorPad.tipo === "volante" || this.leitorPad.tipo === "volante-sem-calibrar",
      retrovisor: this.cena.retrovisorLigado, opcoes: this.opcoesAparelho,
      carreira: !!this.opcoes.prova?.daCarreira, segue: this.etapaValeu,
    }
  }

  /**
   * N: próximo carro (carros.ts): troca a física e o som juntos. Cada carro tem recordes e
   * fantasma próprios; recomeça do grid. Fica salvo para a próxima visita. Cada carro tem
   * as suas medalhas em cada pista (medalhas.ts).
   */
  trocarCarro() {
    this.encerrarDemonstracao()
    this.carro = CARROS[(CARROS.indexOf(this.carro) + 1) % CARROS.length]
    this.acerto = acertoDe(this.carro, this.acerto.id) // a mesma asa no carro novo
    this.def = this.defDoCarro()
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
  get idAcerto() {
    if (this.acerto !== this.carro.acertos[0]) return `${this.carro.id}-asa-${this.acerto.id}`
    return this.carro.id
  }

  /** V: próxima pintura. Fica salva para a próxima visita. */
  trocarPintura() {
    const v = this.visual
    v.pintura = (v.pintura + 1) % PINTURAS.length
    salvarVisual(this.carro.id, v)
    this.cena.pintura(v.pintura)
    this.aviso = { titulo: `Pintura: ${PINTURAS[v.pintura].nome}`, linha: "V troca", t: performance.now() }
  }

  /** O aviso de agora (some em 2,5 s). */
  get avisoNaTela() { return this.aviso && performance.now() - this.aviso.t < (this.aviso.dura ?? 2500) ? this.aviso : null }

  private lerTelemetria(): Telemetria {
    let salva = null
    try { salva = lerVolta(ler(this.chaveTel)) } catch { /* telemetria estragada */ }
    return novaTelemetria(salva)
  }

  /**
   * X: próxima pista. Cada pista tem o seu fantasma, telemetria e medalhas; a cena 3D é
   * montada de novo (o cenário depende do traçado). Fica salva para a próxima visita.
   */
  trocarPista() {
    const i = PISTAS.findIndex((p) => p.id === this.pista.def.id)
    const def = PISTAS[(i + 1) % PISTAS.length]
    salvar(CHAVE_PISTA, def.id)
    this.pista = montarPista(def)
    this.remontar()
    this.aviso = { titulo: def.nome, linha: `${(this.pista.comprimento / 1000).toFixed(2).replace(".", ",")} km · X troca de pista`, t: performance.now() }
  }

  /** C: próxima câmera (atrás, capô, longe, dentro). Fica salva para a próxima visita. */
  trocarCamera() {
    this.cena.modoCamera = (this.cena.modoCamera + 1) % 4
    this.aviso = { titulo: `Câmera: ${CAMERAS[this.cena.modoCamera]}`, linha: "C troca · Tab segurado olha para trás · 1 retrovisor", t: performance.now() }
    salvar(CHAVE_CAMERA, String(this.cena.modoCamera))
  }

  /** Monta tudo de novo para a pista e o acerto atuais (cena, mundo, recordes, largada). */
  remontar() {
    this.prepararTempo()
    this.chave = this.chaveDoFantasma()
    this.chaveTel = chaveTelemetria(this.pista.def.id, this.def.id)
    this.telemetria = this.lerTelemetria()
    this.setores = novosSetores(this.pista.comprimento)
    this.dicaEng = null; this.dicasRecentes = []
    const { modoCamera, linhaVisivel, retrovisorLigado } = this.cena
    this.cena.destruir()
    this.cena = new Cena3D(this.gl, this.pista, this.def, this.visual, this.clima, this.nivel)
    this.cena.modoCamera = modoCamera; this.cena.linhaVisivel = linhaVisivel; this.cena.retrovisorLigado = retrovisorLigado
    this.cena.escala = this.escala.escala
    this.aplicarAcessivel() // a câmera calma e o reflexo da chuva valem na cena nova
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
  trocarAcerto() {
    const as = this.carro.acertos
    this.acerto = as[(as.indexOf(this.acerto) + 1) % as.length]
    this.def = this.defDoCarro()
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
  baixarVoltas() {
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
  trocarMarcha(d: 1 | -1) {
    if (!this.sequencial) this.usarSequencial(true)
    this.mundo.carro.cambio.pedido = d
  }

  /** Sequencial (o jogador troca) ou automático. Fica salvo para a próxima visita. */
  usarSequencial(sim: boolean) {
    this.sequencial = sim
    this.comEmbreagem = sim && this.querEmbreagem
    this.mundo.carro.cambio.manual = sim
    this.mundo.carro.cambio.comEmbreagem = this.comEmbreagem
    // na 1ª volta da aula o câmbio é o automático dela: o do jogador volta na corrida (jogo-aula.ts)
    if (!this.aulaJogo || this.aulaJogo.aula.parte === "corrida") salvar(CHAVE_CAMBIO, this.comEmbreagem ? "embreagem" : sim ? "sequencial" : "automatico")
    this.aviso = sim
      ? { titulo: this.comEmbreagem ? "Manual com embreagem" : "Câmbio sequencial", linha: `${this.rotulos.sobe} sobe · ${this.rotulos.reduz} reduz · Z volta ao automático`, t: performance.now() }
      : { titulo: "Câmbio automático", linha: `${this.rotulos.sobe} ou ${this.rotulos.reduz} liga o sequencial de novo`, t: performance.now() }
  }

  /** Mundo novo com o vento do jogo (os testes de critério correm sem vento). */
  novo(fantasma: Fantasma | null): Mundo {
    // no Drift o carro anda com o acerto de drift por cima (volante de 52°, a traseira escolhida)
    // na arrancada o carro é o preparado (arrancada.ts: pneu de arrancada e motor mais forte)
    const w = this.temDrift ? novoMundo(this.pista, defDrift(this.def, this.traseira), null) : novoMundo(this.pista, this.arrancada ? preparado(this.def) : this.def, fantasma)
    if (this.temDrift) w.rodouEm = Infinity // no drift rodar é manobra: sem o aviso RODOU
    w.vento = ventoDaPista(this.pista.def)
    w.carro.cambio.manual = this.sequencial
    w.carro.cambio.comEmbreagem = this.comEmbreagem
    return w
  }

  criarRivais(daGrade = false) {
    mCor.criarRivais(this, daGrade)
    // o som do rival solta os bancos de motor que saíram da prova e já baixa os de agora (som.ts motoresDaCorrida)
    this.som?.motoresDaCorrida(this.motoresDaProva())
  }
  private motoresDaProva() { return [this.carro.motor, ...this.rivais.map((r) => CARROS.find((x) => x.id === r.idCarro)?.motor ?? this.carro.motor)] }

  pneuDoEngenheiro(): Composto { return mBox.pneuDoEngenheiro(this) }

  voltasComPneu(): number { return mBox.voltasComPneu(this) }

  regras(): { pneus: boolean; dano: boolean; combustivel: boolean } { return mBox.regras(this) }

  calcarPneus() { return mBox.calcarPneus(this) }

  pneuDoRival(nome: string): Composto { return mBox.pneuDoRival(this, nome) }

  /** A volta de desaceleração do jogador até a garagem (montada longe da entrada do box). */
  boxFinal: ParadaRival | null = null
  private pilotoDoFim: { calma: number; piloto: Piloto } | null = null

  /** A linha de corrida e o ritmo do carro do jogador (× `calma`), para a volta de desaceleração. */
  linhaDoFim(calma = 1): Piloto {
    if (this.pilotoDoFim?.calma === calma) return this.pilotoDoFim.piloto
    const t = linhaGuardada(this.pista), v = perfilGuardado(t, this.mundo.carro.def, 1)
    const piloto: Piloto = { trajeto: t, alvo: (_w, k) => v[k] * calma }
    this.pilotoDoFim = { calma, piloto }
    return piloto
  }

  /** Estação e tempo desta corrida (clima.ts): o lobby escolhe, a sala impõe o do dono. */
  clima: Clima = climaDe()

  private prepararTempo() { return mBox.prepararTempo(this) }

  /** "Vai chover": o que o rádio já avisou nesta prova, e se a pista chegou a molhar (conquista). */
  radioChuva = { veio: false, molhou: false, secou: false }
  choveu = false

  private progressoDaProva(): number { return mBox.progressoDaProva(this) }

  radioDoTempo() { return mBox.radioDoTempo(this) }

  /** O recorde e o fantasma da chuva e da neve ficam à parte dos do seco. */
  private chaveDoFantasma() {
    const t = this.clima.tempo
    return chaveFantasma(this.pista.def.id, this.def.id) + (this.clima.muda ? ":instavel" : molhado(t) ? `:${t}` : "")
  }

  /** Os bots da sala ao vivo (só o dono os simula), pelo id da sala. */
  botsOnline = new Map<number, Rival>()

  private criarBotsOnline() { return mCor.criarBotsOnline(this) }

  private porNaAula() { return mCor.porNaAula(this) }

  porNaGrade(k: number) { return mCor.porNaGrade(this, k) }

  recomecar() {
    this.voltaRebobinada = null
    this.encerrarDemonstracao()
    if (this.online || this.etapaValeu) return // na sala ao vivo a largada é uma só; a etapa do campeonato que valeu, também
    this.resultadoFinal = null
    this.espectador = null; this.cena.olharDe = null
    this.podioEm = null
    this.boxFinal = null
    this.cena.esconderPodio()
    descartarVolta(this.telemetria)
    zerarVolta(this.setores)
    this.fimVolta = null
    this.dicaEng = null
    this.mundo = this.novo(this.mundo.fantasma)
    this.bancadaUsou = false // o carro novo é o de sempre (a bancada mexia no de antes)
    this.criarRivais() // depois do mundo novo: põe o jogador na casa dele
    this.ct = novoControle()
    this.largada = this.tutorial || this.escola || this.arrancada ? null : novaLargada()
    this.cena.limparMarcas()
    this.criarTransito()
    this.criarDrift()
    this.criarArrancada()
    this.criarRelogio()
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

  private irParaGrade() { return mCor.irParaGrade(this) }

  /** Posição e volta da última vez que o som olhou (ganhou/perdeu posição, sino da última volta). */
  ouvido = { pos: 0, volta: 0, t: 0, ultimoSom: -Infinity }
  /** As bandeiras de durante a corrida (bandeiras.ts), o último quadro delas e até quando a preta e branca fica na tela. */
  bandeirasCorrida = novasBandeiras()
  bandeiraT = 0
  pretaBrancaAte = -Infinity

  get bandeirasValem(): boolean { return mBand.bandeirasValem(this) }

  naPistaDasBandeiras(): { eu: NaPista; outros: NaPista[] } { return mBand.naPistaDasBandeiras(this) }

  /**
   * O safety car (safetycar.ts): só na corrida solo com voltas e rivais. `paradoDesde` guarda,
   * por rival, desde quando ele está parado na pista (a amarela dele) ou destruído.
   */
  sc: SafetyCar | null = null
  paradoDesde = new Map<string, number>()
  longeSC: number[] = []

  perfilDoSC(sc: SafetyCar) { return mBand.perfilDoSC(this, sc) }

  lider(): { s: number; m: number; v: number } { return mBand.lider(this) }

  vigiarSafetyCar(t: number) { return mBand.vigiarSafetyCar(this, t) }

  montarFila(geral: boolean) { return mBand.montarFila(this, geral) }

  get scNaSala() { return mBand.scNaSala(this) }
  get scNaSalaComanda() { return mBand.scNaSalaComanda(this) }
  /** Os bots do dono estão com a amarela e a fila do safety car (para soltar quando ele sai). */
  filaNaSala = false
  vigiaSalaT = -Infinity
  get seguindoODono() { return mBand.seguindoODono(this) }
  /** O que chegou do dono para o safety car e ainda não foi aplicado (passoSCdaSala). */
  scRecebido: { sc: NonNullable<PistaDaSala["sc"]>; atraso: number } | null = null

  minhaDistanciaNaSala() { return mBand.minhaDistanciaNaSala(this) }

  botsNaProva() { return mBand.botsNaProva(this) }

  vigiarSCdaSala(t: number) { return mBand.vigiarSCdaSala(this, t) }

  private passoSCdaSala(dt: number) { return mBand.passoSCdaSala(this, dt) }

  falaDoSC(antes: FaseSafetyCar, agora: FaseSafetyCar, quem?: string) { return mBand.falaDoSC(this, antes, agora, quem) }

  baterNoSC(sc: SafetyCar, dt: number) { return mBand.baterNoSC(this, sc, dt) }

  /** Uma fala do rádio no alto da tela por 6 s (e no console, para os testes). */
  radio(titulo: string, linha: string) {
    this.aviso = { titulo, linha, t: performance.now(), dura: 6000 }
    console.info(`[V4] rádio: ${titulo} · ${linha}`)
  }

  passoDoSafetyCar(dt: number) { return mBand.passoDoSafetyCar(this, dt) }

  private passoBandeirasCorrida(t: number) { return mBand.passoBandeirasCorrida(this, t) }

  bandeiraNaTela(): BandeiraNaTela | null { return mBand.bandeiraNaTela(this) }

  private sonsDaCorrida(t: number) { return mDes.sonsDaCorrida(this, t) }

  private subirAoPodio() { return mCor.subirAoPodio(this) }

  /** A classificação final travada (no campeonato ela vale pontos e não pode mudar depois), ou null. */
  resultadoFinal: Resultado[] | null = null
  resultadoDaCorrida(): Resultado[] { return mCor.resultadoDaCorrida(this) }

  fecharCorrida(): Resultado[] { return mCor.fecharCorrida(this) }

  private bandeirada() { return mCor.bandeirada(this) }

  /** Metros desde a largada de cada um (o jogador como VOCÊ, sempre o primeiro) e a velocidade agora. */
  naCorrida() {
    const L = this.pista.comprimento
    return [{ nome: EU, m: distanciaCorrida(this.mundo, L), v: velocidade(this.mundo.carro) }, ...this.rivais.map((r) => ({ nome: r.nome, m: distanciaCorrida(r, L), v: velocidade(r.carro) }))]
  }

  /**
   * O mesmo que naCorrida, nos objetos de sempre (o passo de 240 Hz não cria lista nem objeto):
   * só para quem lê na hora, como passoCorrida.
   */
  private naCorridaDoPasso() {
    const L = this.pista.comprimento, l = this.quemCorre
    l.length = this.rivais.length + 1
    const eu = (l[0] ??= { nome: EU, m: 0, v: 0 })
    eu.nome = EU; eu.m = distanciaCorrida(this.mundo, L); eu.v = velocidade(this.mundo.carro)
    for (let k = 0; k < this.rivais.length; k++) {
      const r = this.rivais[k], q = (l[k + 1] ??= { nome: r.nome, m: 0, v: 0 })
      q.nome = r.nome; q.m = distanciaCorrida(r, L); q.v = velocidade(r.carro)
    }
    return l
  }
  private readonly quemCorre: { nome: string; m: number; v: number }[] = []
  /** Para a direção de prova (vigiarDirecao): criada uma vez, o passo não cria closure. */
  readonly foraDaPista = (nome: string) => mCor.foraDaPista(this, nome)

  /** O modo Trânsito vale aqui? (não no desafio de amigo nem na sala ao vivo) */
  get temTransito() { return this.modoTransito && !this.desafio }
  get temDrift() { return this.modoDrift && !this.online && !this.desafio }

  private criarArrancada(sorte?: number, atraso = 0) { return mArr.criarArrancada(this, sorte, atraso) }

  get chaveArrancada() { return mArr.chaveArrancada(this) }

  /** Tab ou o botão Pular da aula da abertura: a parte seguinte (na corrida, o lobby). */
  pularAula() { if (this.aulaJogo && !this.pausado) mAula.pular(this) }
  /** O que vem depois de pular, para o botão: "aula" (a ajuda sai e a corrida vale) ou "lobby". */
  get proximoDaAula(): string | null {
    if (!this.aulaJogo) return null
    return this.aulaJogo.aula.parte === "aula" ? "aula" : "lobby"
  }

  /** O botão do controle de uma ação (o HUD da aula diz qual apertar). */
  botaoDe(a: AcaoControle) { return this.controles.botoes[a] }

  /** O carro escolhido sem a preparação (o rival da arrancada e o de treino da Escola andam nele). */
  get defOriginal() { return defDe(this.carro, this.acerto) }

  /**
   * A física do carro escolhido: o acerto de asa e a preparação da garagem (preparacao.ts). Na
   * sala ao vivo e no desafio, o carro original: ali todos correm no mesmo pé.
   */
  defDoCarro() {
    const base = this.defOriginal
    if (this.opcoes?.desafio) return base
    // na sala ao vivo, o carro original; na de sorteio, com a preparação da oficina (online/oficina.ts)
    if (this.opcoes?.online) return preparar(base, this.opcoes.online.prep)
    // a etapa da carreira traz as peças compradas lá (carreira.ts); fora dela, as da Garagem.
    // Na carreira o nitro fica na garagem (só em evento que deixa: a frente da carreira liga)
    const prova = this.opcoes?.prova, daProva = prova?.prep
    return preparar(base, daProva ? (prova.nitro ? daProva : semNitro(daProva)) : lerPreparacao(this.carro.id))
  }

  get ladoArrancada(): 1 | -1 { return mArr.ladoArrancada(this) }

  passoArrancadaOnline(dt: number) { return mArr.passoArrancadaOnline(this, dt) }

  vencedorDaSala() { return mArr.vencedorDaSala(this) }

  totalDoOutro(): number | null | undefined { return mArr.totalDoOutro(this) }

  gravarRecordeArrancada() { return mArr.gravarRecordeArrancada(this) }

  private passoArrancadaJogo(dt: number) { return mArr.passoArrancadaJogo(this, dt) }

  contarArrancada() { return mArr.contarArrancada(this) }

  sonsDaArrancada(ev: EventoArrancada[]) { return mArr.sonsDaArrancada(this, ev) }

  private criarDrift() { return mTra.criarDrift(this) }

  get chaveRecTransito() { return mTra.chaveRecTransito(this) }
  private criarTransito() { return mTra.criarTransito(this) }

  criarTransitoDaSala(on: CorridaOnline) { return mTra.criarTransitoDaSala(this, on) }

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

  private carrosDesenhados(): Carro[] { return mDes.carrosDesenhados(this) }
  desenhaveis: Carro[] = []
  private poseDeDesenho = new PoseDeDesenho()

  private readonly amostra: Amostra = { s: 0, kmh: 0, gas: 0, freio: 0, marcha: 1, derivaGraus: 0, volante: 0, roda: 0, usoF: 0, usoR: 0, t: 0, lado: 0, chao: 0 }

  /** Avança a física `n` passos (usado pelo laço e pelas medidas). */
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
      // na arrancada, esperando a verde com o pé no freio, o automático não engata a ré
      this.ct.semRe = !!this.arrancada && !acabou && semReNaArrancada(this.arrancada)
      // antes do estágio, freio e gás juntos fazem o burnout, e a roda girando esquenta o pneu
      this.ct.linha = !!this.arrancada && !acabou && burnoutNaArrancada(this.arrancada)
      if (this.arrancada && !this.online) this.calorDoPneu = esquentarPneu(this.mundo.carro, dt)
      if (this.demonstracao) this.passoDemonstracao()
      let cmd = this.autopiloto ? this.autopiloto(this.mundo)
        : acabou ? this.desacelerar()
        : this.demo ? lerTeclas(this.ct, SEM_TECLA, this.mundo.carro, AJUDAS_DEMO, dt, this.demo(this.mundo))
          : lerTeclas(this.ct, this.teclas, this.mundo.carro, driftando ? this.ajudasDrift : this.ajudas, dt, this.pad ?? this.volanteToque, this.opcoesAparelho.sensibilidade)
      const segura = this.passoLargada(dt, cmd.gas) || (this.online?.preso ?? false)
      if (segura) { cmd = { ...cmd, freio: 1 }; this.mundo.carro.cambio.re = false } // preso no freio até as luzes apagarem (o gás só ronca); a ré não engata no grid
      // na arrancada, depois da saída: o freio leve e o freio de mão puxa o paraquedas
      if (this.arrancada && !acabou) { const ev: EventoArrancada[] = []; cmd = comandoDaArrancada(this.arrancada, this.mundo.carro, cmd, ev); this.sonsDaArrancada(ev) }
      // o nitro (nitro.ts): o botão próprio, só no carro com a garrafa
      if (this.mundo.carro.def.nitro) cmd.nitro = !acabou && !this.autopiloto && !this.demo && (this.nitroTecla || this.nitroPad)
      // na 1ª volta da aula, o piloto da linha ajuda (gás, freio e volante; a ajuda vai saindo)
      if (this.aulaJogo && !acabou && !this.autopiloto) cmd = mAula.comandoDaAula(this, cmd)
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
      if (w.carro.combustivel !== undefined && w.box.naPit && this.corrida?.voltas) w.box.tanque = mBox.tanqueDaProva(this)
      // a bancada mexeu no carro: nenhuma volta vale recorde (bancada.ts)
      if (this.bancadaUsou && w.voltaIni !== null) w.invalida = true
      this.passoDRSJogador(cmd)
      passoMundo(w, cmd)
      // o engenheiro da carreira (carreira-equipe): a equipe dele troca mais rápido
      if (w.box.troca > 0 && this.opcoes.prova?.equipe) acelerarParada(w.box, dt, this.opcoes.prova.equipe)
      if (w.cortes > cortesAntes) {
        this.som?.evento("corte"); this.legenda("corte")
        // a primeira infração da corrida é a bandeira preta e branca (corrida.ts `advertencias`)
        if (w.soPenalidade && this.corrida && infracoes(this.corrida, w.cortes) <= CORRIDA.advertencias) this.pretaBrancaAte = w.t + 4
      }
      if (this.podeRebobinar) this.fotos.passo(w.t, this.raizes)
      this.online?.passo(w, cmd)
      if (this.online && this.sc) this.passoSCdaSala(dt)
      // os bots da sala ficam na grade durante a classificação (só a gente anda)
      if (this.rivais.length && !segura && !this.online?.classificando) { this.passoDRSRivais(); this.passoRivais(dt) }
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
        passoCorrida(c, w.t, this.pista.comprimento, this.naCorridaDoPasso(), w.cortes)
        if (this.opcoes.prova?.eliminacao && c.fase === "corrida") this.eliminar(c)
        if (fase === "corrida" && c.fase === "fim") this.bandeirada()
        else if (c.fase === "corrida") { this.sonsDaCorrida(w.t); this.passoBandeirasCorrida(w.t) }
      } else if (!this.corrida && !segura && this.bandeirasValem) this.passoBandeirasCorrida(w.t)
      else if (this.scNaSalaComanda) this.passoBandeirasCorrida(w.t)
      else if (this.filaNaSala) { this.filaNaSala = false; for (const r of this.rivais) { r.mente.amarela = false; r.mente.fila = null } }
      // quem está assistindo termina de ver: o pódio espera ele voltar
      if (this.podioEm !== null && w.t >= this.podioEm && !this.espectador) { this.podioEm = null; this.subirAoPodio() }
      if (acabou) continue // depois da chegada nada conta: nem volta, nem setor, nem telemetria
      if (w.voltaIni !== antes) { encherNitro(w.carro); this.cruzouLinha(antes !== null, melhorAntes) }
      else if (passoSetores(this.setores, sAntes, w.proj.s, w.t, w.invalida)?.cor === "roxo") this.som?.aviso("roxo")
      if (w.voltaIni !== null) {
        const c = w.carro
        // logo depois da linha a projeção ainda pode cair no fim da volta (como no fantasma):
        // sem isto o primeiro passo gravava o metro ~1800 e a volta inteira era ignorada
        const tv = w.t - w.voltaIni, sv = w.proj.s > this.pista.comprimento / 2 && tv < 3 ? 0 : w.proj.s
        // a amostra de rascunho: gravar copia os números e não guarda o objeto
        const a = this.amostra
        a.s = sv; a.kmh = velocidade(c) * 3.6; a.gas = cmd.gas; a.freio = cmd.freio; a.marcha = c.cambio.marcha; a.derivaGraus = Math.abs(deriva(c)) * 180 / Math.PI
        a.volante = cmd.volante; a.roda = fracaoDoLimite(c); a.usoF = c.usoF; a.usoR = c.usoR; a.t = tv; a.lado = w.proj.lado; a.chao = this.chao()
        gravar(this.telemetria, a)
      }
      if (this.mundo.recorde && this.mundo.fantasma && !this.temDrift) {
        salvar(this.chave, JSON.stringify(this.mundo.fantasma))
      }
    }
  }

  /**
   * A prova acabou para o jogador (dono, 08/12: "quando você termina os modos ele não termina de
   * verdade, dá para correr infinitamente"): a bandeirada da corrida (e da sala ao vivo), a 3ª volta
   * do drift e do trânsito, os 402 m da arrancada (com o carro parado: o paraquedas e o freio são da
   * prova), as voltas do relógio da carreira. A sessão livre não acaba (prova.ts acabouAProva).
   */
  get acabou(): boolean { return acabouAProva(this) }

  /** Na sala cada um tem a garagem da sua vez (o id), para não pararem um dentro do outro. */
  vagaNaSala(pit: Pit, id: number) {
    const n = GARAGENS.equipes.length
    return vagaDe(pit, GARAGENS.equipes[id % n], id >= n)
  }

  private desacelerar(): Comando { return mCor.desacelerar(this) }

  /**
   * O aviso opcional de box (dono, 09/12): com o carro batido ou pneu furado, "ir ao box?" por
   * uns segundos; a tecla 5 aceita e o HUD guia até a entrada. `nivelOferecido` evita insistir:
   * só avisa de novo se piorou.
   */
  ofertaBox: { ate: number } | null = null
  boxChamado = false
  nivelOferecido = 0
  trocasVistas = 0

  avisoDeBox() { return mBox.avisoDeBox(this) }

  reviver() { return mCor.reviver(this) }

  /** Relógio do mundo em que o carro do jogador ficou destruído (dano.ts), ou null. */
  destruidoEm: number | null = null
  /** Rival destruído → relógio em que quebrou (o guincho chega `GUINCHO` s depois). */
  guinchoEm = new Map<string, number>()

  private passoDestruidos() { return mCor.passoDestruidos(this) }

  /** Quem os bots da sala enxergam neste quadro (o jogador primeiro), ou null para montar. */
  corredoresSala: CorredorDaDisputa[] | null = null

  olhouBox = 0
  rivaisAoBox(dt: number) { return mBox.rivaisAoBox(this, dt) }

  botsDaSalaAoBox(dt: number) { return mBox.botsDaSalaAoBox(this, dt) }

  private passoRivais(dt: number) { return mCor.passoRivaisDoJogo(this, dt) }

  /** O momento da prova para a regra do DRS (drs.ts), no objeto de sempre. */
  private momentoDRS(): MomentoDRS {
    const m = this.momento, on = this.online
    m.regra = on ? "f1" : querDRS(this.demonstracao) ? "livre" : this.regraDRS
    m.corrida = on ? on.apagaEm !== null && on.sessao.voltas > 0 : this.corrida?.fase === "corrida"
    m.voltaDoLider = m.corrida ? Math.floor(this.lider().m / this.pista.comprimento) + 1 : 1
    m.neutralizada = (!!this.sc && naPistaSC(this.sc)) || this.bandeirasCorrida.amarelas.size > 0
    return m
  }

  /** Onde estão os outros carros (para o intervalo na linha de detecção). */
  private projecoesDosOutros(): { s: number }[] {
    const ps: { s: number }[] = [this.mundo.proj]
    for (const r of this.rivais) if (!r.guinchado && !r.box) ps.push(r.proj)
    for (const a of this.amigosNaPista ?? []) ps.push(a.proj)
    return ps
  }

  /** A asa do jogador neste passo: abre no botão (tecla, controle ou tela) quando a regra libera. */
  private passoDRSJogador(cmd: Comando) {
    const w = this.mundo, zona = this.cena.zonaDRS, c = w.carro
    if (!zona) { c.drs = false; return }
    const m = this.momentoDRS(), pode = drsNaProva(m) && !w.box.naPit && !this.arrancada
    const cruza = cruzaALinha(this.drs, w.proj.i, this.pista.n, zona)
    const intervalo = cruza && pedeIntervalo(m) ? intervaloAFrente(w.proj.s, velocidade(c), this.projecoesDosOutros().slice(1), this.pista.comprimento) : 0
    const libera = !pedeIntervalo(m) || (cruza && intervalo <= DRS_REGRA.janela)
    // o motivo fica guardado até sair da zona, para a placa dizer por que não abriu
    if (cruza) this.drsMotivoNaLinha = motivoSemDRS(m, intervalo, w.box.naPit)
    else if (!naZonaDRS(w.proj.i, zona, this.pista.n)) this.drsMotivoNaLinha = null
    const pedir = !!this.teclas.drs || !!this.pad?.drs || querDRS(this.demonstracao)
    const clack = passoDRS(this.drs, w.proj.i, this.pista.n, zona, cmd.freio, pedir, libera, pode)
    if (clack) this.drsClack = clack
    c.drs = this.drs.aberta
  }

  /**
   * A placa do DRS no HUD (dono, 27/12: "o jogo decide quando vale?"): quanto falta para a zona,
   * se vale e com que botão abre, ou por que não abre. null: pista sem zona (ou arrancada).
   */
  placaDoDRS(): PlacaDRS | null {
    const zona = this.cena.zonaDRS
    // na 1ª volta da aula não há DRS (uma placa a mais para quem está aprendendo)
    if (!zona || this.arrancada || this.aulaJogo?.aula.parte === "aula") return null
    const w = this.mundo, n = this.pista.n, i = w.proj.i, m = this.momentoDRS()
    const naZona = naZonaDRS(i, zona, n), ate = ateALinha(i, zona, n, this.pista.comprimento / n)
    let motivo: string | null = null, nota: string | undefined
    if (naZona) motivo = motivoSemDRS(m, 0, w.box.naPit)
    else if (ate <= DRS_AVISO.perto) {
      const pede = pedeIntervalo(m)
      const intervalo = pede ? intervaloAFrente(w.proj.s, velocidade(w.carro), this.projecoesDosOutros().slice(1), this.pista.comprimento) : 0
      motivo = motivoSemDRS(m, intervalo, w.box.naPit)
      if (!motivo && pede) nota = `a ${intervalo.toFixed(1).replace(".", ",")} s do da frente: vale`
    }
    const tecla = Object.keys(this.teclaAcao).find((k) => this.teclaAcao[k] === "drs")
    const botao = this.toquePx ? "toque no botão DRS" : `aperte ${tecla ? tecla.toUpperCase() : "o botão do DRS"}${this.pad && this.controles.botoes.drs === 11 ? " (ou R3)" : ""}`
    return placaDRS({ regra: m.regra, aberta: this.drs.aberta, liberado: this.drs.liberado, naZona, ate, motivo, motivoNaLinha: this.drsMotivoNaLinha, botao, nota })
  }

  /** A asa dos rivais: abrem sozinhos na zona quando a regra libera (fecham ao frear). */
  private passoDRSRivais() {
    const zona = this.cena.zonaDRS
    if (!zona) return
    const m = this.momentoDRS(), na = drsNaProva(m), L = this.pista.comprimento
    let outros: { s: number }[] | null = null
    for (const r of this.rivais) {
      const e = (r.drs ??= novoDRS()), pode = na && !r.box && !r.guinchado
      const cruza = pode && cruzaALinha(e, r.proj.i, this.pista.n, zona)
      const libera = !pedeIntervalo(m) || (cruza && intervaloAFrente(r.proj.s, velocidade(r.carro), (outros ??= this.projecoesDosOutros()).filter((p) => p !== r.proj), L) <= DRS_REGRA.janela)
      passoDRS(e, r.proj.i, this.pista.n, zona, r.carro.ax < -4 ? 1 : 0, true, libera, pode)
      r.carro.drs = e.aberta
    }
  }

  private passoTransito(dt: number) { return mTra.passoTransitoDoJogo(this, dt) }

  /** Na expressa e na sala a batida zera a rodada e a corrida segue; na mão dupla sozinho, ela acaba. */
  get porRodada() { return this.via === "expressa" || !!this.online }
  /** Os amigos da sala de trânsito neste quadro, e os contatos de cada um com os veículos. */
  amigosNaPista: ReturnType<CorridaOnline["remotosComoCorredores"]> | null = null
  longeDosAmigos: number[][] = []

  /** O meu placar vai para a sala; e o trânsito de todos engrossa com a melhor rodada de qualquer um. */
  placarNaSala(on: CorridaOnline, pl: Placar, tr: Transito) {
    const m = on.placar ??= { pontos: 0, melhor: 0, combo: 0 }
    m.pontos = Math.round(pl.pontos); m.melhor = Math.round(pl.melhorRodada); m.combo = pl.combo
    for (const q of on.sessao.placares.values()) tr.intensidade = Math.max(tr.intensidade, Math.min(1, q.melhor / PLACAR.pontosMax))
  }

  private passoLargada(dt: number, gas: number): boolean { return mCor.passoLargadaDoJogo(this, dt, gas) }

  vizinhos() { return mDes.vizinhos(this) }

  buzinar(outro: Carro, grave = 1) { return mTra.buzinar(this, outro, grave) }

  /** Quando cada amigo da sala pode soar a buzina de novo (ela é tocada em pedaços de 0,36 s enquanto ele segura). */
  proxBuzina = new Map<number, number>()

  private quadroSinais(dt: number) { return mDes.quadroSinais(this, dt) }

  posicoes() { return mCor.posicoes(this) }

  etiquetas() { return mCor.etiquetas(this) }

  /** O ronco do rival mais perto: distância, quanto se aproxima e de que lado está. */
  /** A equipe do box (parafusadeira e martelo), ouvida de onde a câmera está (som-do-box.ts). */
  private ouvirBox() {
    const sons = this.cena.sonsDaEquipe()
    if (sons.length) { this.som?.box(sons, ouvidoDaCamera(this.cena.camera)); this.legenda("box") }
    // o caminhão do guincho (som-guincho.ts): todo quadro, a lista vazia solta as vozes
    this.som?.guincho(this.cena.sonsDoGuincho(), ouvidoDaCamera(this.cena.camera))
  }

  readonly ouvidoCamera = new OuvidoDaCamera()
  /** O rival que o motor de fora está tocando e desde quando (s; jogo-desenho.ts `somDoRival`). */
  rivalOuvido: Carro | null = null
  rivalOuvidoDesde = 0
  private somDoRival() { return mDes.somDoRival(this) }

  private cruzouLinha(fechou: boolean, melhorAntes: number | null) { return mCor.cruzouLinha(this, fechou, melhorAntes) }

  fimDoDrift() { return mTra.fimDoDrift(this) }

  gravarRecordeExpressa(agora = false) { return mTra.gravarRecordeExpressa(this, agora) }

  fimDoTransito() { return mTra.fimDoTransito(this) }

  falarEngenheiro(ref: Telemetria["melhor"]) { return mBox.falarEngenheiro(this, ref) }

  /**
   * Eliminação da carreira (carreira-provas.ts quemSai): a cada volta do líder sai o último. O rival
   * eliminado some da pista como o guinchado; o jogador eliminado recebe a bandeirada ali.
   */
  private eliminar(c: Corrida) {
    const fora = quemSai(c, this.naCorridaDoPasso(), this.pista.comprimento)
    if (!fora) return
    abandonar(c, fora)
    const r = fora === EU ? null : this.rivais.find((x) => x.nome === fora)
    if (r) { r.guinchado = true; r.carro.x += 1e5; r.carro.vx = 0; r.carro.vy = 0; r.carro.r = 0 }
    this.aviso = { titulo: fora === EU ? "Eliminado" : `${fora} eliminado`, linha: fora === EU ? "Você era o último quando o líder fechou a volta" : "O último de cada volta sai da prova", t: performance.now() }
  }

  /** O dano de 0 a 1 (1: quebrou), ou null sem dano nesta prova. */
  danoDoCarro() { const d = this.mundo.carro.dano; return d ? Math.min(1, totalDano(d) / DANO.fora) : null }

  porFaixa(a: Arrancada) { return mTra.porFaixa(a) }
  estadoDaArvore(): EstadoArvore | null { return mArr.estadoDaArvore(this) }

  noBoxLista: CarroNoBox[] = []
  carrosNoBox(): CarroNoBox[] { return mBox.carrosNoBox(this) }

  /** Desenha o quadro atual (3D + HUD). Devolve os ms gastos. */
  /** Quando a coluna de cronometragem foi repintada (ms, performance.now). */
  placarEm = -Infinity
  /** Quando o HUD foi pintado pela última vez (jogo-desenho.ts: no máximo `HUD_MS` por pintura). */
  hudEm = -Infinity
  /** O medidor de FPS (F4, medidor-fps.ts): o que ele desliga do desenho enquanto mede. */
  semHud = false
  semDesenho = false
  private medidor: MedidorFps | null = null
  private readonly pixelDoMedidor = new Uint8Array(4)
  alternarMedidor() {
    if (this.medidor) { this.medidor.parar(); this.medidor = null; return }
    this.medidor = new MedidorFps({
      cena: this.cena, toque: aparelhoDeToque(),
      nivel: () => this.nivel, trocarNivel: (n) => this.trocarNivel(n), ajustar: () => this.ajustar(),
      semHud: (v) => { this.semHud = v }, semDesenho: (v) => { this.semDesenho = v },
      buracos: () => this.som?.buracos() ?? null,
    })
  }

  desenhar(dt: number): number {
    // os carros na fração do passo em que o relógio está (pose-de-desenho.ts); a física volta no fim
    const sobra = this.pausado && !this.online ? 1 : Math.min(1, Math.max(0, this.sobra))
    this.poseDeDesenho.misturar(sobra)
    if (this.passeio) this.passoDoPasseio(dt)
    try { return this.desenharQuadro(dt) } finally { this.poseDeDesenho.voltar() }
  }

  private desenharQuadro(dt: number): number { return mDes.desenharQuadro(this, dt) }

  /**
   * 2: publica a sua melhor volta nesta pista e carro como desafio (E1) e copia o link. Sem a
   * API, o link leva o fantasma dentro (#d=). A tela de amigos do lobby faz o mesmo.
   */
  async publicarDesafio() {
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
    const tq = performance.now()
    const intervalo = this.ultimoT ? t - this.ultimoT : 0
    const dt = this.ultimoT ? Math.min(0.25, intervalo / 1000) : 1 / 60
    this.ultimoT = t
    if (this.vitrine) {
      // a corrida fica parada onde estava; só a vitrine anda
      const t0 = performance.now()
      this.vitrine.quadro(dt, this.hud)
      // a demonstração passa por todas as cenas sozinha e volta para a pista no fim
      const d = this.demonstracao
      if (d && etapaDe(d) === "animacoes") {
        const k = passoDaVitrine(d, dt, (i) => CENAS_ANIMACAO[i].id)
        if (k === null) this.alternarVitrine()
        else { if (k !== this.vitrine.cena) this.vitrine.trocar(k); faixaDaVitrine(this.hud, d) }
      }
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
    if (this.drsClack) { this.som?.drs(this.drsClack); this.drsClack = null }
    // assistindo a outro carro, o chão, o vento e as batidas do carro do jogador não são de onde se ouve
    const meu = this.espectador ? 0 : 1
    this.som?.atualizar(c, { gas: this.pausado ? 0 : this.gas, zebra: chao.zebra * meu, grama: chao.grama * meu, brita: chao.brita * meu, impacto: w.impacto * meu, raspa: w.raspa * meu, ar: ar * meu, parado: this.pausado && !this.online, assoalho, pedras, barreira: w.barreira })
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
    if (this.medidor) {
      // o quadro espera a placa terminar (1 pixel lido da tela): cpu antes, cpu + placa depois
      const cpu = performance.now() - tq, r = this.cena.renderer, gl = r.getContext()
      r.setRenderTarget(null)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixelDoMedidor)
      if (!this.medidor.quadro(cpu, performance.now() - tq, r.info.render.calls)) this.medidor = null // acabou: a tabela fica na tela
      this.janelaIntervalo.length = this.janelaCusto.length = 0 // a escala automática não decide enquanto mede
    } else if (this.janelaIntervalo.length >= ESCALA.janela) this.ajustarEscala()
    this.raf = requestAnimationFrame((tt) => this.quadro(tt))
  }

  // ---- a bancada do pacote do carro (F7, bancada.ts): sem parar o jogo
  bancada: Bancada | null = null
  /** A bancada já mexeu no carro nesta corrida (fica até a próxima): as voltas não valem. */
  bancadaUsou = false
  /** A bancada vale aqui: só no modo desenvolvedor, fora da sala, da carreira e do desafio. */
  get podeBancada() { return this.opcoesAparelho.dev && !this.online && !this.opcoes.prova && !this.desafio && !this.sala }
  alternarBancada() {
    if (this.bancada) { this.bancada = null; return }
    if (this.podeBancada) this.bancada = novaBancada(this.defOriginal)
  }
  teclaDaBancada(tecla: string): boolean {
    if (!this.bancada || aplicarBancada(this.bancada, this.mundo, tecla) === null) return false
    this.bancadaUsou = true; this.mundo.invalida = this.mundo.voltaIni !== null
    return true
  }

  // ---- a demonstração do bot (F9, demonstracao.ts): voltas comparadas, guincho e vitrine
  demonstracao: Demonstracao | null = null
  /** Só na pista livre: sem prova, sala, desafio, modo de jogo nem carro quebrado. */
  get podeDemonstracao() {
    return this.podeBancada && !this.corrida && !this.placar && !this.drift && !this.arrancada && !this.escola && !this.tutorial
      && !this.transito && !this.vitrine && this.destruidoEm === null
  }
  alternarDemonstracao() {
    if (this.demonstracao) { this.encerrarDemonstracao(); return }
    if (!this.podeDemonstracao) {
      this.aviso = { titulo: "Demonstração do bot", linha: "Só na pista livre: Corrida com 0 voltas (treino), fora da sala e do desafio", t: performance.now() }
      return
    }
    const w = this.mundo, c = w.carro
    const d = novaDemonstracao(w, this.pista, planoDaDemo(!!this.cena.zonaDRS, !!c.def.hibrido, !!this.pista.pit), CENAS_ANIMACAO.length)
    this.demonstracao = d
    // o bot não troca marcha no sequencial: com ele no volante o câmbio é o automático
    c.cambio.manual = false; c.cambio.comEmbreagem = false
    this.bancadaUsou = true // nenhuma volta vale recorde (bancada.ts)
    this.autopiloto = (m) => passoDaDemo(d, m, this.pista.comprimento)
    this.aviso = { titulo: "Demonstração do bot", linha: "Assista: voltas comparadas, o guincho e as animações · F9 encerra", t: performance.now() }
  }
  private encerrarDemonstracao() {
    const d = this.demonstracao
    if (!d) return
    this.demonstracao = null
    if (this.vitrine) this.alternarVitrine()
    if (this.destruidoEm !== null) this.reviver()
    devolver(d, this.mundo.carro)
    this.autopiloto = null; this.ct = novoControle()
  }
  /** As etapas que o jogo faz (o guincho, abrir a vitrine e devolver o carro); as voltas são de demonstracao.ts. */
  private passoDemonstracao() {
    const d = this.demonstracao!, w = this.mundo
    if (etapaDe(d) === "guincho") {
      passoDoGuincho(d, this.cena.guinchoNaTela(w.carro)?.fase ?? null, this.destruidoEm === null, w.t)
      if (etapaDe(d) !== "guincho") { devolver(d, w.carro); this.autopiloto = null; this.ct = novoControle() }
      if (etapaDe(d) === "animacoes") { this.alternarVitrine(); if (!this.vitrine) d.k++ }
    } else if (etapaDe(d) === "animacoes" && !this.vitrine) d.k++ // fechou a vitrine na mão: pula para o quadro
    if (etapaDe(d) === "fim" && this.autopiloto) { this.autopiloto = null; this.ct = novoControle() }
  }

  // ---- vitrine das animações (F8, vitrine-animacoes.ts)
  vitrine: VitrineAnimacoes | null = null
  alternarVitrine(id?: string) {
    if (this.vitrine) { this.vitrine.sair(); this.vitrine = null; this.sobra = 0; return }
    // a vitrine para o jogo: na sala ao vivo a corrida não para, e sem boxes não há o que ver
    if (!this.pista.pit || this.online) return
    this.vitrine = new VitrineAnimacoes(this.pista, this.cena, this.def, this.visual, this.som, id)
  }
  /** O tour das novidades (tour.ts) abre a vitrine direto numa cena, pelo id dela (ou o passeio do fundo vivo). */
  abrirVitrineEm(id: string) {
    if (id === CENA_PASSEIO) { this.comecarPasseio(); return }
    if (this.vitrine) this.alternarVitrine()
    // o som só nasce se a página já recebeu um clique (o navegador bloqueia antes disso)
    if (globalThis.navigator?.userActivation?.hasBeenActive) this.criarSom()
    this.alternarVitrine(id)
  }

  // ---- o passeio do tour (itens "Fundo vivo", tour.ts): a câmera passeia devagar, do alto, pelo
  // entorno da pista, nos lugares onde o fundo vivo (fundo-vivo.ts) pôs mais coisa
  passeio: { pontos: PontoDoPasseio[]; t: number } | null = null
  private olharPasseio: OlharDoPasseio = { de: [0, 0, 0], para: [0, 0, 0], fov: 46 }
  comecarPasseio() {
    const f = FUNDO_VIVO.ultimo, pecas = f && f.p === this.pista ? f.postas : []
    this.passeio = { pontos: pontosDoPasseio(pecas, this.pista), t: 0 }
  }
  /** Qualquer tecla de pilotar (ou o gatilho do controle) volta para o carro. */
  sairDoPasseio() {
    if (!this.passeio) return
    this.passeio = null
    this.cena.olharDe = null
    this.cena.corte(this.mundo.carro.psi)
  }
  private passoDoPasseio(dt: number) {
    const ps = this.passeio
    if (!ps) return
    if ((this.pad?.gas ?? 0) > 0.2 || (this.pad?.freio ?? 0) > 0.2) { this.sairDoPasseio(); return }
    ps.t += dt
    this.cena.olharDe = olharDoPasseio(ps.pontos, ps.t, this.olharPasseio)
  }

  // ---- assistir a quem ainda corre, na volta de desaceleração (espectador.ts)
  espectador: Espectador | null = null

  naPista(): PilotoNaPista[] { return mEsp.naPista(this) }

  get podeAssistir() { return mEsp.podeAssistir(this) }

  assistir() { return mEsp.assistir(this) }

  pararDeAssistir() { return mEsp.pararDeAssistir(this) }

  passoEspectador(dt: number) { return mEsp.passoEspectador(this, dt) }

  hudEspectador(hc: HTMLCanvasElement) { return mEsp.hudEspectador(this, hc) }

  get estadoEspectador(): EstadoEspectador | null { return mEsp.estadoEspectador(this) }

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
  fita = new Gravador()
  impactoDaFita = 0
  sala: SalaDeReplay | null = null

  private gravarNaFita(chao: { zebra: number; grama: number; brita: number }, raspa: number, contato: { x: number; y: number } | null) { return mEsp.gravarNaFita(this, chao, raspa, contato) }

  luzesDe(s: Sinais) { return mEsp.luzesDe(s) }

  get temReplay() { return mEsp.temReplay(this) }

  abrirReplay(): SalaDeReplay | null { return mEsp.abrirReplay(this) }

  fecharReplay() { return mEsp.fecharReplay(this) }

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

  private botsAoBox() { return mBox.botsAoBox(this) }

  /**
   * Escala automática, uma vez por janela: presa na GPU baixa a resolução (até 0,6);
   * presa na CPU desliga o retrovisor e avisa (a tecla 1 liga de novo e o automático
   * não desliga mais nesta visita). A decisão é de escala.ts.
   */
  private ajustarEscala() {
    const intervalo = mediana(this.janelaIntervalo)
    // logo depois de montar a pista o quadro pesa por compilar shaders e subir texturas: essa janela
    // não decide nada (30/12: um tranco na largada desligava o retrovisor pela visita inteira)
    if (performance.now() - this.cena.montadaEm < ESCALA.carregando) {
      this.janelaIntervalo.length = this.janelaCusto.length = 0
      this.fpsJanela = intervalo > 0 ? Math.round(1000 / intervalo) : null
      return
    }
    const d = decidirEscala(this.escala, {
      intervalo, custo: media(this.janelaCusto),
      retrovisor: this.cena.retrovisorLigado, podeDesligarRetro: this.retroAuto,
    })
    this.janelaIntervalo.length = this.janelaCusto.length = 0
    this.fpsJanela = intervalo > 0 ? Math.round(1000 / intervalo) : null
    // a resolução já caiu tudo e segue pesado: no Automático, um nível abaixo nesta visita (o
    // aviso usa a vaga de sempre; dono, 28/12: o HUD do celular já está cheio)
    this.janelasPesadas = intervalo > ESCALA.pesado && this.escala.escala <= ESCALA.piso ? this.janelasPesadas + 1 : 0
    if (this.opcoesAparelho.graficos === "auto" && this.nivel !== "baixo" && deveBaixarNivel(this.janelasPesadas, this.escala.escala)) {
      const n = nivelAbaixo(this.nivel)
      this.janelasPesadas = 0; this.nivelBaixado = true
      baixarNaVisita(n)
      this.trocarNivel(n)
      this.aviso = { titulo: `Gráficos: ${NOME_GRAFICO[n]}`, linha: "O automático baixou para manter o jogo liso", t: performance.now() }
    }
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
export const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0 }
