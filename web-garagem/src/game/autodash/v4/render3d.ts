// AutoDash V4 — desenho 3D (Three.js, ADR 0016). Só lê o mundo; não muda a física.
//
// Eixos: a física é um plano (x, y) com y para a esquerda. No Three o "para cima"
// é y, então o ponto (x, y) vira (x, altura, -y) e a direção psi vira rotation.y = psi.
// A altura é a da pista (pista.ts `z`, relevo) ou a do terreno (terreno.ts) em volta.
import { linhaDoDRS, retaDoDRS, zonaDeDRS } from "./drs3d"
import { CHAMA_NITRO, chamaDoNitro, estouroNaReducao } from "./efeitos-carro"
import { definirReflexo, escurecer } from "./reflexo"
import { FUMACA_DO_FILME, Particulas } from "./particulas3d"
import { Obstaculos } from "./folga-da-camera"
import { Destrocos, type RastroDeBatida, batidaPeloTranco, novoRastro } from "./destrocos3d"
import { PneusDaBarreira } from "./pneus-da-barreira3d"
import { GRADE, PessoalDoGrid } from "./grade3d"
import { LinhaDeCorrida } from "./linha3d"
import { Retrovisor } from "./retrovisor3d"
import { COR } from "./cores3d"
import { montarPitLane, montarPocas, montarPortico, pintarRodovia, plantarArvores } from "./cenario3d"
import { type GuinchoNaTela, Resgates, type SomDoGuincho } from "./resgate3d"
import { noVao, redeDeSocorro } from "./posto-guincho3d"
import { SUSPENSAO, mola, porG, puloDe, rolagemDe, suspender } from "./suspensao3d"
import type { PainelDeBordo } from "./painel3d"
import { esquentarFreios, sujarPneus } from "./freio3d"
import { type CorDoPainel, PaineisDeBandeira } from "./bandeiras3d"
import { type InstancedMesh, type Material, type SkinnedMesh, AmbientLight, Box3, BoxGeometry, Float32BufferAttribute, BufferGeometry, Color, MeshPhongMaterial, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, Euler, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PerspectiveCamera, Quaternion, PlaneGeometry, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from "three"
import { forcaDaBatida, forcaDaRaspa, temPneus } from "./bordas"
import { type Carro, type CarroDef, escorrega, fracaoDoLimite, velocidade } from "./carro"
import { soltar } from "./soltar"
import { ligarSomePerto, sumirPerto } from "./some-perto"
import { montarArredores } from "./arredores"
import { malhaDeManchas, opacidadeDaSombra } from "./cenario-pecas"
import { ambienteDe } from "./ambiente"
import { montarCenario } from "./cenario"
import { Detalhes, type LinhaDaColuna } from "./detalhes3d"
import { Entorno } from "./entorno3d"
import { montarTela } from "./tela3d"
import { lerHora, lerNevoa } from "./hora"
import { type Clima, TEMPO_FISICA, climaDe } from "./clima"
import { Precipitacao, montarEstacao, quedaDo } from "./estacao3d"
import { type Cabine, animarCabine } from "./cabine3d"
import type { Jeito } from "./troca3d"
import { animarPiloto, mostrarPiloto, vestirPiloto } from "./piloto3d"
import { type VisualPiloto, coresDoPiloto, lerPiloto } from "./traje"
import { ParaBrisaMolhado, type Vidro } from "./parabrisa3d"
import { ChuvaNaPista, MOLHADO, luzesNaChuvaNa } from "./molhado3d"
import { EspelhoMolhado, type EstiloReflexo, malhasDoMaterial, miudosDoEspelho } from "./espelho3d"
import { CeuCarregado } from "./nuvens3d"
import { NUVENS } from "./cenario-ceu"
import { FACHO } from "./refletores3d"
import { ALERTA, SEM_SINAIS, type Sinais } from "./sinais"
import { LuzesSinais } from "./sinais3d"
import { acenderFreio, montarCarro, montarCockpit, orientarSombra, pintar, posarRodas } from "./modelo"
import { type NoPodio, PODIO, animarPodio, montarPodio } from "./podio"
import { type Cerimonia, type OpcoesFim, montarCerimonia } from "./fim-de-corrida"
import { type OuvirPlateia, animoDaPlateia, pertoDaPlateia } from "./plateia"
import { CORES, VISUAL_PADRAO, type VisualCarro, coresDe, normalizarVisual } from "./visual"
import { PASSO, type Pista, type Projecao, pontoLateral, projetar } from "./pista"
import { muroDoLado, naFrenteDasGaragens, portaDasGaragens } from "./pit"
import type { Dano } from "./dano"
import { Pedacos } from "./pedacos3d"
import { EFEITOS } from "./efeitos"
import { JUNTAR, guardados, juntarParado } from "./juntar3d"
import { RAIOS_TELA } from "./acabamento"
import { FitasDeAr } from "./fitas3d"
import { ENCOSTAS, comEncostas } from "./encostas"
import { RELOGIO_DAS_SALAS } from "./interiores"
import { RAYLEIGH, marcarRayleigh } from "./rayleigh"
import { beiradasDa, desceu } from "./beirada"
import { QUARTO } from "./cenario-quarto"
import { plantarTufos } from "./grama3d"
import { amassarCarro } from "./amassado"
import { Bandeirada, type CarroNoBox, EQUIPE, EquipeDoBox, type SomDaEquipe } from "./equipe3d"
import { Torcida, assentosDaCena } from "./torcida3d"
import { GARAGEM_3D } from "./garagens3d"
import { texAsfalto, texBeiraDeNeve, texBrita, texDoChao, texLamaDeNeve } from "./texturas"
import { type Terreno, montarTerreno } from "./terreno"
import { noTunel } from "./marcos-rodovia"
import { ALTURA_LUZ, DesenhoTransito, RAIO_RODA } from "./trafego3d"
import { ARRANCADA, PISTA_ARRANCADA } from "./arrancada"
import { DesenhoBloqueios } from "./bloqueios3d"
import type { Bloqueios } from "./bloqueios"
import type { Olhar } from "./camera-replay"
import type { Policia } from "./policia"
import { type CarroTransito, PISTA_RODOVIA, sinaisDoTransito } from "./trafego"
import { type CenaArrancada, type EstadoArvore, montarArrancada, posarParaquedas } from "./cenario-arrancada"
import { BrilhoRivais, atualizarFarois, fachoAlto, farois, haloDeFarol, lenteDe } from "./farois3d"
import { NIVEIS, type NivelGrafico } from "./graficos"
import { Acabamento, GRADES, TOM } from "./acabamento"
import { capturarReflexo, esquecerReflexo, soltarReflexo } from "./reflexo-capturado"
import type { LuzAssada } from "./quarto-detalhes"
import { variarChao } from "./variacao-chao"
import { type SombrasReais, montarSombras } from "./sombras-reais"
import { TOM_ASFALTO, alturaNaAmostra, alturaNaPista, faixa, gradePintada, parede, peDoMuro, quadriculado } from "./fitas-da-pista"
import { placa } from "./placas3d"
import { MOLHADO as BEIRA_MOLHADA, guardRail, placasDeFreada, trechosDeGuardRail } from "./beira3d"

/** A pintura da área de escape: a faixa azul colada na zebra e a vermelha depois (m e cor). */
const ESCAPE_PINTURA = { azul: 2.2, vermelho: 1.6, corAzul: 0x2f5fb3, corVermelho: 0xc23a32 }


/** O asfalto molhado do "Vai chover" com a pista encharcada (o mesmo da chuva). */
const ASFALTO_MOLHADO = { cor: new Color(0x80868e), brilho: new Color(0x5a6068) }
/** O que as rodas levantam (spray) na chuva e na neve, em cor RGB 0..1. */
const SPRAY = { chuva: [0.78, 0.8, 0.84], neve: [0.95, 0.96, 0.98] } as const
/** A brita coberta de neve: a cor da pedra bem baixa e um brilho próprio branco-azulado por cima. */
const BRITA_NA_NEVE = { cor: 0.32, brilho: 0xb4bcc6 }
/** A grama e a terra molhadas na chuva: a cor da textura multiplicada por isto. */
const CHAO_MOLHADO = 0.84

/** Teto de carros com sinal ligado ao mesmo tempo, e m da câmera até onde os do trânsito aparecem. */
const CARROS_COM_SINAL = 64, SINAL_LONGE = 260

/** m da câmera até onde o facho no chão de um rival aparece. */
const FACHO_PERTO = 90
/** m da câmera até onde o piloto do rival mexe os braços (mais longe, atrás do vidro, não se vê). */
const PILOTO_PERTO = 40
/** m da câmera até onde a batida de um rival solta destroços (mais longe não se vê e gastaria o pool). */
export const DESTROCOS_PERTO = 140

/** O sol e o céu do Alto (multiplicam os do ambiente; só de dia e ao ar livre: `balancearLuz`). */
export const LUZ_DO_ALTO = { sol: 1.3, ceu: 0.7 } // dono, 28/12: a sombra do Alto bem marcada (antes 1,1 e 0,9)

/** Os ambientes de autódromo de campo, onde as curvas levam guard-rail no lugar do concreto (beira3d.ts). */
const GUARD_RAIL_EM: readonly string[] = ["dia", "serra", "litoral", "sertao"]

/** m de folga entre a câmera de trás e o muro (estudo 21: antes ela passava por ele na curva). */
export const CAMERA_NO_MURO = 0.5




/**
 * Emoção (rodada 5: "a emoção ainda não existe"). Só desenho: nada disto mexe na física.
 * - tremor: a câmera vibra com a velocidade, muito mais na zebra e na grama, e leva
 *   um tranco na batida;
 * - campo de visão abre com a velocidade (a pista "corre" mais nas bordas);
 * - fumaça sai das rodas de trás quando o pneu escorrega ou patina;
 * - a câmera segue a direção do carro mais devagar, para o carro girar na tela quando
 *   se vira (antes ele ficava sempre reto no meio e a curva parecia não acontecer);
 * - as rodas da frente aparecem viradas pela fração da curva no limite (`rodaNoLimite`
 *   na curva mais fechada que o pneu aguenta), não pelo ângulo real: com a direção
 *   assistida o ângulo certo é pequeno (4° a 6° em alta) e some na tela.
 */
/** O muro entre a pista e o box (m): o concreto e a tela de proteção por cima, até `tela`. */

/** A cabeça sente a troca de marcha no cockpit (troca3d.ts, tranco de −1 a 1): m para a frente e rad de aceno por unidade. */
export const TRANCO_CAMERA = { anda: 0.012, acena: 0.02 }

/** O volante do cockpit (render3d, girarVolante): até 900°/s, com 50 ms de atraso. */
export const VOLANTE_MAO = { rapidez: 900 * Math.PI / 180, atraso: 0.05 }

/** Ângulo das rodas da frente no desenho (rad). */
const rodaNaTela = (c: Carro) => Math.max(-0.6, Math.min(0.6, fracaoDoLimite(c) * EMOCAO.rodaNoLimite))

/**
 * Câmera do capô (C). O dono controla melhor por ela (05/12), mas "não vê a pista à
 * frente": antes ficava a 1,15 m olhando reto pelo nariz para 30 m à frente, e na curva
 * a pista sumia para o lado. Agora fica mais alta, mira um pouco para baixo e mais longe,
 * abre mais o campo de visão e vira a "cabeça" para dentro da curva, como o piloto olha
 * a tangência: o giro do carro em `cabeca` s, no máximo `cabecaMax` rad.
 */
/**
 * Câmeras de dentro e de fora (05/12, pedido do dono): `dentro` é o banco do motorista
 * (modo 3, vai junto com o chassi: rola, mergulha e sobe a rampa); `tras` é segurar Tab,
 * na frente do carro olhando para ele; `re` liga sozinha com a ré, alta, na frente,
 * mirando atrás do carro. O retrovisor desenha o que fica atrás numa faixa no alto da
 * tela (fração da largura), com ângulo aberto para mostrar os lados.
 */
/** Câmera livre: rad por px de mouse, quanto ela desce e sobe (rad) e a pressa de voltar (1/s). */
export const ORBITA = { porPx: 0.006, altoMin: -0.12, altoMax: 1.1, volta: 3.5 }

const VISTA = {
  dentro: { fov: 72, olhaBaixo: 0.04, tremor: 0.5 },
  tras: { dist: 6, alto: 1.5, mira: 0, miraAlto: 0.7, fov: 62 },
  re: { dist: 6.5, alto: 3.6, mira: -7, miraAlto: 0.3, fov: 62 },
}

const CAPO = { alto: 1.4, olhaM: 38, olhaY: 0.45, fovExtra: 8, cabeca: 0.35, cabecaMax: 0.3, segue: 4, rampa: 0.5 }

/**
 * A pancada no desenho (dono, 27/12: "falta de batidas mais agressivas"), pela força da batida
 * (bordas.ts forcaDaBatida, 0..1). Na carroceria: rad/s que a rolagem e a arfagem ganham de uma
 * vez (na mola de SUSPENSAO, ~0,6 do impulso / 11 rad/s de pico: ~5° de rolagem e ~3° de mergulho
 * com a força cheia) e o pulo (m/s para cima a partir de `pulaDe`: ~8 cm com a cheia). Na câmera:
 * m/s de empurrão na direção da batida e rad/s de solavanco, numa mola de `molaCam` rad/s que passa
 * do ponto (~0,15 m e ~2,5° de pico). `poeira`: a partir de que força o concreto levanta pó;
 * `replay`: s entre duas levas de peças no replay (a fita repete o quadro da batida).
 */
export const BATIDA_3D = { rola: 1.5, arfa: 1, pula: 1.3, pulaDe: 0.3, camera: 2.2, cameraRola: 0.6, molaCam: 9, amorteceCam: 0.35, poeira: 0.25, replay: 0.25 }

const EMOCAO = {
  tremorVel: 0.006, tremorZebra: 0.09, tremorGrama: 0.13, tremorBatida: 0.05, // m
  fovBase: 60, fovPorKmh: 0.07, fovMax: 18,
  // o nitro aceso abre a visão de uma vez e volta devagar (dono, 27/12: "o nitro não mudou quase nada")
  fovNitro: 7, nitroEntra: 6, nitroSai: 1.8,
  // a câmera mira para onde o carro anda (não para onde ele aponta) e gira devagar:
  // na curva o carro aparece virado para dentro, de lado, com as rodas esterçadas
  // (vídeo de referência do dono, Roblox GT3: ~20–25° na tela; a V4 mostrava 6–16°)
  segueRumo: 1.5, segueDeriva: 1, inclina: 0.035, // rad de rolagem da câmera por g lateral
  rodaNoLimite: 0.45, // rad desenhados com a roda no limite (~26°)
  fumaca: 220, fumacaVida: 1.6, fumacaTam: 2.4,
  // muro: tremor contínuo raspando e faíscas no canto que encosta
  tremorRaspa: 0.05, faiscas: 160, faiscaVida: 0.35, faiscaTam: 0.3, faiscaPorS: 260,
  // pedrinhas da brita (no mesmo lote das faíscas: nenhuma chamada a mais): vivem mais e quicam
  pedraVida: 0.9,
}



export class Cena3D {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  /** O azul da distância a marcar na cena no primeiro quadro (rayleigh.ts); 0 depois. */
  private forcaRayleigh = 0
  /** Os raios do sol baixo (raios3d.ts), ou null. */
  private solDosRaios: Vector3 | null = null
  private corDosRaios: [number, number, number] = [1, 0.8, 0.55]
  /** As fitas de ar da asa do jogador (fitas3d.ts), ou null. */
  private fitas: FitasDeAr | null = null
  readonly camera = new PerspectiveCamera(62, 16 / 9, 0.3, 2500)
  private carro: Group
  private fantasma: Group
  /** A linha de corrida pintada na pista (linha3d.ts). */
  private linha!: LinhaDeCorrida
  linhaVisivel = true
  // emoção: o chão sob as rodas e a batida do quadro (vêm do jogo, em sentir())
  private zebra = 0; private grama = 0; private tranco = 0; private tempo = 0
  private panoCam = 0 // 0..1: o paraquedas aberto afasta a câmera de trás
  /** A zona de DRS desta pista (amostras da linha e do fim da reta), ou null: o jogo toca o clack. */
  zonaDRS: { linha: number; fim: number } | null = null
  private raspa = 0 // 0..1 raspando no muro neste quadro
  /** As peças soltas e as faíscas da batida (destrocos3d.ts), a batida que chegou em `sentir` e onde, e as quinas da capotagem já vistas. */
  private destrocos: Destrocos
  private readonly pedacos = new Pedacos()
  private batidaAgora = 0
  private ondeBateu = { x: 0, y: 0, tem: false }
  /** As pilhas de pneus da barreira, que a pancada derruba (pneus-da-barreira3d.ts). */
  private pneusDaBarreira: PneusDaBarreira | null = null
  /** A pancada no corpo do carro e na câmera (BATIDA_3D): o pulo (m e m/s), o empurrão da câmera (m, Three) e o solavanco dela (rad). */
  private pulo = 0; private puloV = 0
  private chute = { x: 0, z: 0, vx: 0, vz: 0, rola: 0, rolaV: 0 }
  /** No replay a fita repete o quadro da batida: só uma leva de peças por batida. */
  private replayBateuEm = -Infinity
  private quinasVistas = 0
  private chaoDosDestrocos = (x: number, z: number) => this.alturaEm(x, -z, this.dicaChao)
  /** O pessoal da equipe em volta do carro no grid, que sai na primeira luz (grade3d.ts); null na arrancada e na rodovia. */
  private grade: PessoalDoGrid | null = null
  private luzesAcesas = 0
  private chaoDaGrade = (x: number, y: number) => this.alturaEm(x, y, this.dicaChao)
  /** Marcas de pneu, fumaça e faíscas (particulas3d.ts). */
  private particulas!: Particulas
  /** Os caminhões do guincho em cena (resgate3d.ts). */
  private resgates!: Resgates
  private camRumo = 0
  private olhar = 0 // câmera do capô: quanto a "cabeça" já virou para dentro da curva (rad)
  private camPos = new Vector3()
  /** Para onde a câmera vai neste quadro (reusado: um Vector3 a menos por quadro). */
  private alvoCam = new Vector3()
  // estado da suspensão de desenho (ângulo e rapidez) e das acelerações suavizadas da câmera
  private rol = 0; private rolV = 0; private arf = 0; private arfV = 0
  private axS = 0; private ayS = 0
  private giroRoda = 0
  private marchaAntes = 1; private chama = 0 // estouro do escapamento na redução (s restantes)
  private gasChama = 0 // o gás do quadro de antes (a chama ao tirar o pé)
  modoCamera = 0 // 0 atrás, 1 capô, 2 longe, 3 dentro
  /** Tab segurado: vê o carro de frente. Ao soltar, no retrovisor "tab", ele aparece por `retroSegundos`. */
  get olharTras() { return this.olhandoTras }
  set olharTras(v: boolean) {
    if (this.olhandoTras && !v) this.retroAte = performance.now() + this.retroSegundos * 1000
    this.olhandoTras = v
  }
  private olhandoTras = false
  /** O retrovisor só depois de olhar para trás (opcoes.ts `retroModo`), por `retroSegundos`. */
  retroTemporario = false
  retroSegundos = 15
  /** Quantas imagens por segundo o retrovisor tira (opcoes.ts `retroQps`; 0: todo quadro). */
  private qpsRetro = 30
  set retroQps(q: number) { this.qpsRetro = q; if (this.retrovisor) this.retrovisor.ms = msDoRetro(q) }
  private retroAte = -Infinity
  /**
   * Câmera livre (pacote 3, dono 20/12: "câmera livre quando aperta o botão direito, igual o
   * Roblox"): segurando o botão direito, o mouse gira a câmera de fora em volta do carro
   * (`orbitaGiro`, rad em volta; `orbitaAlto`, rad para cima). Soltou, ela volta para trás do
   * carro em ~1 s. Na câmera do capô e na de dentro, nada muda.
   */
  orbitaLivre = false
  /** Câmera calma (acessibilidade, pacote 3): sem tremida, sem deitar nas curvas e sem abrir a visão com a velocidade. */
  calma = false
  /** 0..1 do nitro na câmera (EMOCAO.fovNitro), suavizado. */
  private nitroFov = 0
  private orbitaGiro = 0
  private orbitaAlto = 0
  /** A câmera livre de agora (giro, alto), para outra cena ficar igual (a página de comparação). */
  get orbita(): [number, number] { return [this.orbitaGiro, this.orbitaAlto] }
  set orbita([giro, alto]: [number, number]) { this.orbitaGiro = giro; this.orbitaAlto = alto }
  /** O mouse andou (px) com o botão direito apertado. */
  girarLivre(dx: number, dy: number) {
    this.orbitaGiro = Math.atan2(Math.sin(this.orbitaGiro - dx * ORBITA.porPx), Math.cos(this.orbitaGiro - dx * ORBITA.porPx))
    this.orbitaAlto = Math.max(ORBITA.altoMin, Math.min(ORBITA.altoMax, this.orbitaAlto + dy * ORBITA.porPx))
  }
  retrovisorLigado = true
  /** O espelho de cima (retrovisor3d.ts). */
  private retrovisor!: Retrovisor
  private cockpit: Group
  private q = new Quaternion(); private qv = new Quaternion(); private eu = new Euler()
  private v3 = new Vector3()
  escala = 1     // resolução interna (cai sozinha se o quadro pesar)
  private pista: Pista
  private ceu: Mesh
  private def: CarroDef
  private rivais: Group[] = []
  /** Os rivais montados (o medidor de FPS os esconde). */
  get carrosRivais(): readonly Group[] { return this.rivais }
  /** O medidor de FPS (medidor-fps.ts): o espelho da chuva desligado e o que some do desenho. */
  espelhoLigado = true
  /** Gráficos → Reflexo da chuva (opcoes.ts); vale na hora. */
  set reflexo(e: EstiloReflexo) { this.estiloReflexo = e; if (this.espelho) this.espelho.estilo = e }
  private estiloReflexo: EstiloReflexo = "bonito"
  ocultos: readonly Object3D[] = []
  get temEspelho() { return !!this.espelho && this.nivel === "alto" }
  private podio: Group | null = null // pódio depois da bandeirada (podio.ts)
  private equipe: EquipeDoBox | null = null
  private torcida: Torcida | null = null
  /** s (m) dos carros que a torcida acompanha: o jogador e os rivais (o último quadro). */
  private sTorcida: number[] = []
  private festa = 0
  private bandeirada: Bandeirada | null = null
  private podioT = 0
  /** O trânsito (trafego3d.ts): duas malhas instanciadas para todos os carros de rua. */
  private transito: DesenhoTransito | null = null
  private poseTransito = new Group()
  private bloqueios: DesenhoBloqueios | null = null
  private giroTransito: number[] = []
  private bandeiras: Mesh[]
  private entorno: Entorno | null = null
  private detalhes: Detalhes | null = null
  private ar = { x: 0, y: 0 }
  private luzes: MeshBasicMaterial[] = []
  /** Os painéis de luz dos fiscais (bandeiras3d.ts), na corrida e fora dela (apagados). */
  private paineis: PaineisDeBandeira | null = null
  private terreno: Terreno
  private dicaFantasma = -1
  private sol: readonly [number, number, number] // posição do sol: a sombra dos carros cai para longe dele
  /** O desenho da reta de arrancada (árvore, placares), só nela. */
  private arrancada: CenaArrancada | null = null

  /** O que cai do céu perto da câmera (estacao3d.ts), quando o clima tem. */
  private queda: Precipitacao | null = null
  /** As gotas e o limpador no para-brisa, de dentro, na chuva e na neve (parabrisa3d.ts). */
  private parabrisa: ParaBrisaMolhado | null = null
  /** A película de água, as luzes na chuva e os focos da chuva (molhado3d.ts, estudo 22). */
  private chuvaNaPista!: ChuvaNaPista
  /** O espelho da água no asfalto (espelho3d.ts): no Alto, com a pista que molha. */
  private espelho: EspelhoMolhado | null = null
  /** O espelho da chuva desenhou a cena neste quadro: o retrovisor fica para o próximo (30/12: os dois no mesmo quadro davam um tranco de ~2 ms). */
  private espelhoDesenhou = false
  /** Quantas peças do cenário viraram quantas malhas na montagem (juntar3d.ts). */
  juntado = { antes: 0, depois: 0 }
  /** As gotas na lente, guardadas na montagem (a página de comparação monta cada metade com as suas chaves). */
  private comGotas = EFEITOS.gotas
  /** Sem as gotas na lente (a abertura, dono 31/12: "quem viu sem as gotículas acha mais bonito"). */
  semGotasNaLente() { this.comGotas = false }
  /** A altura (y do Three) da pista embaixo do carro, onde fica o plano do espelho. */
  private alturaDoEspelho = 0
  /** O teto de nuvem baixo da chuva, da neve e do nublado (nuvens3d.ts), Médio e Alto. */
  private ceuCarregado: CeuCarregado | null = null
  /** As nuvens de longe (cenario-ceu.ts), que giram devagar em volta da pista com o vento. */
  private nuvensDeLonge: Object3D | null = null
  /** As luzes na chuva cuidam do halo dos faróis (sem os Points de antes). */
  private haloNaChuva = false
  /** O material da borda das vagas do jogador (pisca). */
  private destaqueVaga: MeshBasicMaterial | null = null

  /** Chuva ou neve: as rodas levantam água ou neve (spray) andando rápido. */
  private spray: readonly [number, number, number] | null = null
  /** "Vai chover": o asfalto e as poças que acompanham a pista molhada (null nos outros tempos). */
  private asfaltoQueMolha: MeshPhongMaterial | null = null
  private pocasQueMolham: Mesh | null = null
  private luzSol!: DirectionalLight
  private forcaSol = 0
  private luzCeu!: HemisphereLight
  private forcaCeu = 0
  /** De dia e ao ar livre: no Alto o sol sobe e o céu desce um pouco (`LUZ_DO_ALTO`). */
  private solComSombra = false
  /** O fator do sol de agora (1, ou o do Alto): o quadro multiplica a força do sol por ele. */
  private ganhoSol = 1
  private naRodovia = false

  /**
   * O nível de gráficos (graficos.ts `NIVEIS`): o teto de pixels, o acabamento, as sombras, os
   * lotes de partículas e a torcida. O Baixo é o "leve" de antes: no máximo 1 pixel por pixel de
   * tela (o 1,5 de sempre num celular de tela densa são 2,25 vezes os pixels) e um terço da torcida.
   * Muda ao vivo em `aplicarNivel` (pixels, acabamento, sombras); o resto, na próxima pista.
   */
  private nivel: NivelGrafico
  get nivelGrafico(): NivelGrafico { return this.nivel }
  /** O nível Baixo (os gráficos leves de antes). */
  get leve() { return this.nivel === "baixo" }
  private readonly toque = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches
  private get tetoPixel() { return this.pixelLeve ? 1 : Math.min(window.devicePixelRatio || 1, NIVEIS[this.nivel].pixel[this.toque ? "toque" : "mesa"]) }
  /** A nitidez "leve" das opções: 1 pixel por pixel do sistema, em qualquer nível (opcoes.ts `nitidez`). */
  private pixelLeve = false
  set nitidez(n: "nativa" | "leve") {
    if ((n === "leve") === this.pixelLeve) return
    this.pixelLeve = n === "leve"
    if (this.larguraTela > 1) this.tamanho(this.larguraTela, this.alturaTela)
  }
  /** O passe final do Médio e do Alto (acabamento.ts); null no Baixo ou sem WebGL2 de verdade. */
  private acabamento: Acabamento | null = null
  /** A sombra do sol de verdade (sombras-reais.ts, só no Alto). */
  private sombras!: SombrasReais
  /** Os faróis do jogador (o facho vivo, farois3d.ts `atualizarFarois`): à noite, na névoa e na rodovia. */
  private farolGrupo: Group | null = null
  private nevoa = false
  private chove = false
  private nomeAmbiente: NonNullable<Pista["def"]["ambiente"]>
  private larguraTela = 1; private alturaTela = 1

  /**
   * `nivelOuLeve`: o nível de gráficos, ou (o jeito de antes) true = Baixo e false = Médio.
   * `filme`: a abertura (a fumaça grossa do drift).
   */
  constructor(canvas: HTMLCanvasElement, pista: Pista, def: CarroDef, visual: VisualCarro = VISUAL_PADRAO, clima: Clima = climaDe(), nivelOuLeve: boolean | NivelGrafico = false, filme = false) {
    esquecerReflexo()
    this.pista = pista
    this.def = def
    this.nivel = typeof nivelOuLeve === "boolean" ? (nivelOuLeve ? "baixo" : "medio") : nivelOuLeve
    const leve = this.leve
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    this.renderer.setPixelRatio(this.tetoPixel)
    // a hora e a névoa do lobby (hora.ts): só desenho, lidas ao montar a cena
    this.nevoa = lerNevoa()
    const s = this.scene, amb = ambienteDe(pista, lerHora(), this.nevoa, clima)
    this.nomeAmbiente = pista.def.ambiente ?? "dia"
    // o tom (acabamento.ts): só o ombro do Neutral, em todos os níveis; a exposição é a da pista. As
    // contas do renderer valem o quadro inteiro (o espelho e o acabamento juntos): `info.reset` em desenhar
    const grade = GRADES[this.nomeAmbiente]
    this.renderer.toneMapping = TOM
    this.renderer.toneMappingExposure = grade.exposicao
    this.renderer.info.autoReset = false
    this.ligarAcabamento()
    s.background = new Color(amb.horizonte)
    s.fog = new Fog(amb.horizonte, amb.neblina[0], amb.neblina[1])
    this.forcaRayleigh = EFEITOS.rayleigh && !amb.interior ? (amb.escuro ? RAYLEIGH.noite : 1) : 0
    // o leque de raios do sol baixo, ao ar livre e no seco (raios3d.ts; dono, 28/12)
    // (era um leque de triângulos; o dono, 28/12: "0 realismo". Agora é na tela, no Alto: a luz do
    // céu escorrendo do sol e cortada pelo que está na frente — acabamento.ts `RAIOS`)
    if (EFEITOS.raios && !amb.interior && !amb.escuro && (clima.tempo === "seco" || clima.tempo === "nublado")) {
      const d = new Vector3(...amb.sol.pos).normalize()
      if (d.y > 0.02 && d.y < RAIOS_TELA.solAlto) {
        this.solDosRaios = d
        const k = new Color(amb.sol.cor); this.corDosRaios = [k.r, k.g * 0.92, k.b * 0.8]
      }
    }
    this.acabamento?.raiosDeSol(this.solDosRaios, this.corDosRaios)
    if (EFEITOS.fitas && !amb.interior && clima.tempo === "chuva") this.fitas = new FitasDeAr(s)
    this.luzCeu = new HemisphereLight(amb.ceuLuz, amb.chaoLuz, amb.hemisferio); this.forcaCeu = amb.hemisferio
    this.solComSombra = !amb.escuro && !amb.interior
    s.add(this.luzCeu, new AmbientLight(0xffffff, amb.ambiente))
    const sol = new DirectionalLight(amb.sol.cor, amb.sol.forca); sol.position.set(...amb.sol.pos); s.add(sol)
    this.luzSol = sol; this.forcaSol = amb.sol.forca
    this.balancearLuz()
    this.sol = amb.sol.pos
    this.sombras = montarSombras(this.renderer, sol, s, this.nivel, amb)

    // chão, asfalto, linhas, zebras, muro
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    const neve = clima.tempo === "neve", chuva = clima.tempo === "chuva"
    // "Vai chover" (clima.ts): céu nublado, e a chuva, o asfalto molhado e as poças vêm e vão com a pista
    const muda = !!clima.muda
    const texChao = texDoChao(amb, clima)
    const grama = texChao(); grama.anisotropy = aniso
    // o que os carros refletem: o céu, os morros e o chão desta pista (reflexo.ts)
    const corChao = corMedia(grama, amb.sol.forca)
    definirReflexo({ zenite: amb.zenite, horizonte: amb.horizonte, morro: amb.morro, chao: escurecer(corChao, 0.7), neon: amb.neonNoReflexo })
    // com relevo, o terreno em volta acompanha a pista e o plano fica embaixo, no horizonte
    // dentro de casa (quarto, subsolo) não há morro nem terreno em volta (estudo 19): a malha fica
    // escondida, não nula, para o plano de fundo não subir e cobrir os andares do subsolo
    this.terreno = montarTerreno(pista, grama, amb.vales?.(pista) ?? [], 30, { morros: !amb.interior, malha: !amb.interior })
    // a neve devolve quase toda a luz: com o sol fraco do céu fechado ficava cinza-barro; um
    // brilho próprio (a mesma textura) a deixa branca sem apagar o relevo pintado
    // (dono, 28/12: "a neve em si está feia"): o relevo do terreno, com o sol baixo do céu fechado,
    // fazia manchas escuras pelo campo todo. Menos sol e mais brilho próprio: a neve fica branca e
    // o relevo aparece de leve (era cor 1 e brilho 0x8a919b)
    // e na chuva (melhoria 5) a grama e a terra molhadas ficam um tom mais escuras
    const brilhoDaNeve = (m: MeshLambertMaterial) => { if (neve) { m.color.setScalar(0.85); m.emissive.setHex(0x9ea7b3); m.emissiveMap = m.map } else if (chuva && EFEITOS.estacoes) m.color.setScalar(CHAO_MOLHADO); return m }
    // o plano ganha manchas grandes de pasto, roçado e lavoura (dono, 16/12: "o fundo fundo é
    // aquele verde plano eterno"): a cor por vértice escurece ou amarela a textura em talhões de
    // ~100 m, mais forte longe da pista (perto ela fica como era)
    const chao = new Mesh(new PlaneGeometry(6000, 6000, 90, 90), brilhoDaNeve(new MeshLambertMaterial({ map: grama, vertexColors: true })))
    chao.name = "chao" // o reflexo capturado esconde o plano (reflexo-capturado.ts)
    variarChao(chao.material, neve ? "neve" : "chao", this.nivel)
    this.sombras.marcarChao(chao)
    chao.rotation.x = -Math.PI / 2; chao.position.y = this.terreno.malha ? this.terreno.base - 0.05 : -0.03
    // centrado na pista (pista longa passava de ~1,7 km da largada e a borda aparecia na
    // névoa; estudo 11-pistas-longas.md), andando em múltiplos do ladrilho de 24 m para a
    // textura seguir alinhada com a do terreno
    const centro = (a: Float64Array) => { let lo = Infinity, hi = -Infinity; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v) } return Math.round((lo + hi) / 2 / 24) * 24 }
    chao.position.x = centro(pista.x); chao.position.z = -centro(pista.y)
    talhoes(chao.geometry, pista, neve, centro(pista.x), centro(pista.y))
    s.add(chao)
    if (this.terreno.malha) {
      brilhoDaNeve(this.terreno.malha.material as MeshLambertMaterial)
      this.terreno.malha.name = "terreno"
      variarChao(this.terreno.malha.material as MeshLambertMaterial, neve ? "neve" : "chao", this.nivel)
      // a encosta íngreme vira a rocha do bioma (encostas.ts; dono, 28/12)
      if (EFEITOS.encostas) comEncostas(this.terreno.malha.material as MeshLambertMaterial, neve ? "neve" : (amb.chao in ENCOSTAS.rocha ? amb.chao : "grama"))
      this.sombras.marcarChao(this.terreno.malha)
      s.add(this.terreno.malha)
    }
    // a faixa até o muro: com relevo, a grama anda junto com a pista (o terreno, de malha mais
    // grossa, fica um palmo abaixo e não fura o chão nos grampos); sem relevo ela é o plano, e
    // só a neve pede a faixa (a lama pisada da beira)
    if (this.terreno.malha || neve) {
      const tex = (neve ? texLamaDeNeve : texChao)(); tex.anisotropy = aniso; tex.repeat.set(1 / 24, 1 / 24)
      const mat = new MeshLambertMaterial({ map: tex })
      if (chuva && EFEITOS.estacoes) mat.color.setScalar(CHAO_MOLHADO)
      variarChao(mat, neve ? "neve" : "faixa", this.nivel)
      for (const lado of [-1, 1]) { const f = new Mesh(faixa(pista, lado * pista.meia, lado * (pista.muro + 0.3), this.terreno.malha ? -0.01 : -0.008), mat); this.sombras.marcarChao(f); s.add(f) }
    }
    const vc = <M extends MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial>(m: M) => { m.vertexColors = true; return m }
    const m = pista.meia
    const asfalto = texAsfalto(); asfalto.anisotropy = aniso
    // molhado: mais escuro e com brilho (o sol baixo da chuva risca o asfalto); na neve, um
    // cinza pisado com a beira branca de neve compactada
    const matAsfalto = chuva || muda
      ? vc(new MeshPhongMaterial({ map: asfalto, color: 0x80868e, shininess: 80, specular: 0x5a6068 }))
      : vc(new MeshLambertMaterial({ map: asfalto, color: neve ? 0xb4b9c0 : 0xffffff }))
    if (muda) this.asfaltoQueMolha = matAsfalto as MeshPhongMaterial
    // o ruído do chão antes do molhado (molhado3d.ts encadeia o dele por cima deste)
    variarChao(matAsfalto, "asfalto", this.nivel)
    const pistaAsfalto = new Mesh(faixa(pista, -m, m, 0, undefined, TOM_ASFALTO), matAsfalto)
    this.sombras.marcarChao(pistaAsfalto)
    s.add(pistaAsfalto)
    if (chuva || neve || muda) this.pocasQueMolham = montarPocas(s, pista, amb.horizonte, neve)
    if (neve) {
      const beira = new MeshBasicMaterial({ map: texBeiraDeNeve(), transparent: true, depthWrite: false, color: 0xe8edf2 })
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * (m - 1.1), lado * (m + 0.02), 0.018), beira))
    }
    // o cenário antes do muro: a faixa de serviço do guincho desvia do que ele pôs no chão, e os
    // portões de serviço abrem vão no muro e na tela (posto-guincho3d.ts)
    const cen = montarCenario(s, pista, this.terreno.altura, amb, corChao)
    this.ceu = cen.ceu; this.bandeiras = cen.bandeiras
    const nuv = s.getObjectByName("nuvens")
    this.nuvensDeLonge = nuv?.userData.gira ? nuv : null
    if (!leve && EFEITOS.nuvens && CeuCarregado.quer(clima.tempo, !!amb.interior)) { this.ceuCarregado = new CeuCarregado(amb, clima.tempo); this.ceu.add(this.ceuCarregado.malha) }
    if (cen.pneus.onde.length) this.pneusDaBarreira = new PneusDaBarreira(cen.pneus.pilha, cen.pneus.faixa, cen.pneus.onde, leve)
    // as garagens recuadas (pit.ts) ocupam o que era mato atrás do muro: ali não nasce nada
    const pit = pista.pit, fundoGaragens = portaDasGaragens(pista) + GARAGEM_3D.fundo + 4
    const naGaragem = (x: number, y: number) => { if (!pit) return false; const pr = projetar(pista, x, y); return naFrenteDasGaragens(pit, pr.s, pr.lado) && Math.abs(pr.lado) < fundoGaragens }
    const rede = redeDeSocorro(pista, (x, y) => cen.evitar(x, y) || naGaragem(x, y), this.terreno.altura, pista.def.id !== PISTA_ARRANCADA.id && pista.def.id !== PISTA_RODOVIA.id)
    // (dono, 28/12: "a zebra fica clipando por cima do chão às vezes"): a 1–1,5 cm do asfalto, de
    // longe a profundidade não separa uma da outra (no Quarto a câmera vê a centenas de metros) e o
    // chão ganhava em pedaços. A pintura vai para a frente no teste de profundidade (polygon offset).
    // A linha da beira pega a luz da cena (era sem luz: de noite e dentro de casa, com o brilho do
    // Alto, o branco puro estourava num risco aceso)
    const pintado = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }
    // o guard-rail triplo nas curvas dos autódromos de campo (beira3d.ts): ali o muro de concreto
    // não é desenhado (a física segue com ele; a face do aço fica na linha do muro)
    const passoGR = pista.comprimento / pista.n
    const comGuardRail = EFEITOS.beira && GUARD_RAIL_EM.includes(pista.def.ambiente ?? "dia") && pista.def.id !== PISTA_ARRANCADA.id && pista.def.id !== PISTA_RODOVIA.id
    const trechosGR = comGuardRail ? trechosDeGuardRail(pista, (i, lado) => (pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passoGR, lado, 0)) && !noVao(rede, i, lado)) : null
    if (trechosGR) s.add(...guardRail(pista, trechosGR, EFEITOS.estacoes ? clima.tempo : "seco"))
    for (const lado of [-1, 1]) {
      s.add(new Mesh(faixa(pista, lado * (m - 0.35), lado * (m - 0.15), 0.01), new MeshLambertMaterial({ color: COR.linha, ...pintado })))
      // zebra nas curvas: por dentro e por fora, 3 m de cada cor
      const naCurva = (i: number) => Math.abs(pista.k[i]) > 1 / 400
      s.add(new Mesh(faixa(pista, lado * m, lado * (m + 1.1), 0.015, naCurva, (i) => (Math.floor(i / 3) % 2 ? COR.zebraA : COR.zebraB)), vc(new MeshLambertMaterial(pintado))))
      // caixa de brita por fora das curvas que a pista pede, do fim da zebra até o muro
      if (pista.brita.some((b) => b === lado)) {
        const brita = texBrita(); brita.anisotropy = aniso
        // a estação (melhoria 5): na neve a brita fica coberta (o brilho próprio branco por cima, as
        // pedras escuras aparecendo); na chuva, molhada e mais escura
        const mBrita = new MeshLambertMaterial({ map: brita })
        if (EFEITOS.estacoes && neve) { mBrita.color.setScalar(BRITA_NA_NEVE.cor); mBrita.emissive.setHex(BRITA_NA_NEVE.brilho) }
        else if (EFEITOS.estacoes && chuva) mBrita.color.setScalar(BEIRA_MOLHADA)
        s.add(new Mesh(faixa(pista, lado * (m + 1.1), lado * (pista.muro - 0.2), 0.012, (i) => pista.brita[i] === lado), mBrita))
      }
      // área de escape asfaltada (pista.ts ESCAPE): asfalto do fim da zebra até o muro, com a faixa
      // azul colada na zebra e a vermelha logo depois, como nos circuitos de F1 de hoje
      if (pista.escape.some((e) => e === lado)) {
        const noEscape = (i: number) => pista.escape[i] === lado
        const z0 = m + 1.1, z1 = pista.muro - 0.2
        s.add(new Mesh(faixa(pista, lado * z0, lado * z1, 0.011, noEscape, TOM_ASFALTO), matAsfalto))
        const pinta = vc(new MeshLambertMaterial(pintado))
        const azul = Math.min(z1, z0 + ESCAPE_PINTURA.azul), vermelho = Math.min(z1, azul + ESCAPE_PINTURA.vermelho)
        s.add(new Mesh(faixa(pista, lado * z0, lado * azul, 0.013, noEscape, () => (neve ? 0x8fa6c4 : ESCAPE_PINTURA.corAzul)), pinta))
        if (vermelho > azul) s.add(new Mesh(faixa(pista, lado * azul, lado * vermelho, 0.013, noEscape, () => (neve ? 0xc49a9a : ESCAPE_PINTURA.corVermelho)), pinta))
      }
      const [muroA, muroB] = amb.muro ?? [COR.muro, COR.muroFaixa]
      // na frente das garagens (pit.ts) o muro dá lugar a elas (a física segue com ele: é a porta)
      const passo = pista.comprimento / pista.n
      // no alto da pilha de livros do Quarto a borda some (beirada.ts): dá para cair
      const beira = beiradasDa(pista)
      const semMuro = (i: number) => (pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passo, lado, 0)) && !noVao(rede, i, lado) && !beira?.[i] && !trechosGR?.[lado > 0 ? 0 : 1][i]
      const geoMuro = parede(pista, lado * pista.muro, 0.9, (i) => (Math.floor(i / 8) % 2 ? muroA : muroB), semMuro)
      // no Quarto a borda laranja do autorama pega a luz assada do abajur (cenario-quarto.ts): embaixo
      // da cama ela escurece junto com o chão, em vez de brilhar por igual (pacote I, 28/12)
      ;(s.userData.luzAssada as LuzAssada | undefined)?.assar(geoMuro)
      // o concreto molhado na chuva escurece como a pedra e o aço (melhoria 5)
      s.add(new Mesh(geoMuro, vc(new MeshLambertMaterial({ side: DoubleSide, color: new Color(1, 1, 1).multiplyScalar(chuva && EFEITOS.estacoes ? BEIRA_MOLHADA : 1) }))))
    }
    if (pista.pit) ({ equipe: this.equipe, bandeirada: this.bandeirada, destaqueVaga: this.destaqueVaga } = montarPitLane(s, pista, pista.pit, matAsfalto, vc, normalizarVisual(visual).equipe, amb.muro ?? [COR.muro, COR.muroFaixa], coresDe(normalizarVisual(visual))))
    // a reta de arrancada tem o desenho dela (cenario-arrancada.ts): sem o quadriculado, o pórtico e as placas de freada
    const naArrancada = pista.def.id === PISTA_ARRANCADA.id, naRodovia = pista.def.id === PISTA_RODOVIA.id
    if (naArrancada) this.arrancada = montarArrancada(s, pista)
    this.naRodovia = naRodovia
    if (naRodovia) pintarRodovia(s, pista)
    // largada: quadriculado
    // deitada, atravessando a pista e inclinada com a rampa (reta, ficava meio enterrada na Serra)
    if (!naArrancada && !naRodovia) {
      const gLarg = new PlaneGeometry(2.4, pista.def.largura).rotateX(-Math.PI / 2).rotateZ(Math.atan(pista.inclina[0]))
      const larg = new Mesh(gLarg, new MeshBasicMaterial({ map: quadriculado() }))
      larg.rotation.y = pista.rumo[0]
      larg.position.set(pista.x[0], pista.z[0] + 0.02, -pista.y[0])
      s.add(larg)
    }
    // grade de largada pintada (dono, 08/12: "falta marcações de grid na pista"): uma caixa por
    // casa da corrida (rivais.ts, casaDaGrade), aberta para trás, com a linha na frente do bico.
    // Na reta de arrancada e no Pátio não tem grade.
    if (!naArrancada && !naRodovia && pista.def.id !== "patio-drift" && pista.def.id !== "parque-drift") s.add(gradePintada(pista))
    // a zona de DRS na reta mais comprida (drs3d.ts): só nos circuitos
    if (!naArrancada && !naRodovia && pista.def.escapes) {
      const drs = zonaDeDRS(pista)
      if (drs) { s.add(drs); this.zonaDRS = { linha: linhaDoDRS(pista)!, fim: retaDoDRS(pista)!.fim % pista.n } }
    }
    // placas de freada por fora de cada curva fechada
    if (EFEITOS.beira && !naArrancada && !naRodovia) s.add(...placasDeFreada(pista, Math.min(m + 2.2, pista.muro - 0.7)))
    else for (const c of naArrancada || naRodovia ? [] : pista.curvas) {
      if (c.raio > 120 || c.nome.endsWith("(saída)")) continue
      for (const d of [150, 100, 50]) {
        const i = (c.ini - d + pista.n) % pista.n
        // na rua o muro fica a 7 m: a placa vai para a calçada, à frente dele
        const q = pontoLateral(pista, i, -c.lado * Math.min(m + 2.2, pista.muro - 0.7))
        const pl = placa(String(d))
        pl.position.set(q.x, pista.z[i] + 1.2, -q.y)
        pl.rotation.y = pista.rumo[i] - Math.PI / 2 // de frente para quem chega
        s.add(pl)
      }
    }
    // placas no muro, arquibancadas nas curvas lentas, tendas e postos de fiscal (arredores.ts);
    // nada nasce na faixa de serviço nem no posto do guincho
    const evitarCen = (x: number, y: number) => cen.evitar(x, y) || naGaragem(x, y) || rede.ocupa(x, y)
    const arredor0 = montarArredores(s, pista, amb, this.terreno.altura, evitarCen)
    // paddock, estacionamentos, torres de TV, telões, roda-gigante e helicóptero (entorno3d.ts)
    if (!naArrancada && !naRodovia) { this.grade = new PessoalDoGrid(coresDe(normalizarVisual(visual)).corpo); s.add(this.grade.grupo) }
    this.entorno = naArrancada || naRodovia ? null : new Entorno(s, pista, amb, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor0(x, y), normalizarVisual(visual).equipe)
    // a capa de neve do muro e a TecPro só onde há muro (na frente das garagens não)
    const passoMuro = pista.comprimento / pista.n
    const temMuro = (i: number, lado: number) => (pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passoMuro, lado, 0)) && !noVao(rede, i, lado)
    // salsichas, TecPro, coluna de posições, direção de prova, centro médico e passarela (detalhes3d.ts)
    this.detalhes = naArrancada || naRodovia ? null
      : new Detalhes(s, pista, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor0(x, y) || (this.entorno?.ocupa(x, y) ?? false), temMuro, pista.def.id === "serra-longa")
    const arredor = (x: number, y: number) => arredor0(x, y) || (this.entorno?.ocupa(x, y) ?? false) || (this.detalhes?.ocupa(x, y) ?? false)
    // a estação: bonecos e montes de neve, folhas caídas, canteiros (estacao3d.ts)
    // onde o muro virou guard-rail a capa de neve é a tira fina em cima da lâmina (melhoria 5)
    const noGuardRail = EFEITOS.estacoes && trechosGR ? (i: number, lado: number) => !!trechosGR[lado > 0 ? 0 : 1][i] : undefined
    const daEstacao = montarEstacao(s, pista, clima, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor(x, y), temMuro, this.nivel, noGuardRail)
    const evitar = (x: number, y: number) => evitarCen(x, y) || arredor(x, y) || daEstacao(x, y)
    // os tufos de grama no Médio e no Alto (grama3d.ts; dono, 28/12: "a grama poderia ter um up")
    if (amb.chao === "grama" || amb.chao === "restinga" || amb.chao === "terra") plantarTufos(s, pista, clima, this.terreno.altura, evitar, this.nivel, amb.chao)
    plantarArvores(s, pista, this.terreno, amb.arvores, amb.copa, evitar, amb.alcanceArvores, cen.manchas, amb.sol.pos, amb.arvore, amb.copas, neve, this.nivel)
    // a torcida de todas as arquibancadas e da grade: uma malha, animada no shader (torcida3d.ts)
    const cadaAssento = Math.max(1, Math.round(1 / NIVEIS[this.nivel].torcida))
    const assentos = assentosDaCena(s).filter((_, k) => k % cadaAssento === 0)
    if (assentos.length) { this.torcida = new Torcida(assentos, pista, 31, clima); s.add(this.torcida.malha) }
    const queda = muda ? "chuva" : quedaDo(clima)
    if (queda) this.queda = new Precipitacao(s, queda, !!amb.escuro, leve)
    this.spray = chuva || muda ? SPRAY.chuva : neve ? SPRAY.neve : null
    // sombras pintadas (estudo 05, passos 2 e 3): árvores, pneus e passarela numa malha só,
    // e a faixa escura ao pé do muro em outra (sem shadow map)
    const opac = opacidadeDaSombra(amb)
    if (cen.manchas.length) s.add(malhaDeManchas(cen.manchas, opac))
    const pe = new Mesh(peDoMuro(pista, Math.min(0.5, opac * 0.9)), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    pe.renderOrder = -1
    s.add(pe)
    if (!naArrancada && !naRodovia) { this.luzes = montarPortico(s, pista); this.paineis = new PaineisDeBandeira(this.pista); s.add(this.paineis.grupo) }
    // a tela de proteção em cima do muro (tela3d.ts), menos na frente das garagens; dentro de casa
    // (quarto, subsolo) não tem: a borda do autorama e a parede bastam
    // Shibuya é aberta (dono, 26/12: "pode ser aberta sem essas grades, acho que fica mais charmoso, mais real")
    if (!naArrancada && !naRodovia && !amb.interior && !amb.semTela) {
      const passoTela = pista.comprimento / pista.n, L = pista.comprimento
      // a abertura do fiscal da bandeirada (equipe3d.ts): ele sobe no muro do lado oposto aos boxes
      const doFiscal = (i: number, lado: number) => !!pista.pit && lado === -pista.pit.lado && Math.abs(((i * passoTela + EQUIPE.antesDaLinha + L / 2) % L) - L / 2) < 2.5
      s.add(montarTela(pista, (i, lado) => (pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passoTela, lado, 0)) && !doFiscal(i, lado) && !noVao(rede, i, lado), Math.min(8, this.renderer.capabilities.getMaxAnisotropy())))
    }

    // o cenário parado juntado por material (juntar3d.ts): a cor desce para os vértices, menos chamadas
    // em todas as passadas; antes do cubo do reflexo e antes de qualquer desenho
    if (JUNTAR.ligado) this.juntado = juntarParado(s, guardados(this))
    // o reflexo do Médio e do Alto: o cubo da própria cena, tirado uma vez com o cenário montado e
    // antes dos carros (reflexo-capturado.ts), na largada
    const px = NIVEIS[this.nivel].reflexoPx
    if (px > 0 && Acabamento.possivel(this.renderer)) {
      try { capturarReflexo(this.renderer, s, new Vector3(pista.x[0], pista.z[0] + 3, -pista.y[0]), amb, px) } catch { /* fica o cubo pintado */ }
    }
    // no filme da abertura, a fumaça grossa do drift (FUMACA_DO_FILME), dos quatro carros
    this.particulas = new Particulas(s, pista, this.spray, COR.marca, filme ? (leve ? FUMACA_DO_FILME.leve : FUMACA_DO_FILME) : null,
      { chao: amb.chao, tempo: clima.tempo, nivel: this.nivel, altura: this.terreno.altura })
    this.destrocos = new Destrocos(leve)
    s.add(this.destrocos.grupo)
    // as peças que saem do próprio carro (a asa, a roda do carro destruído; pedacos3d.ts)
    s.add(this.pedacos.grupo)
    this.resgates = new Resgates(s, pista, (g, x, y, psi, i) => this.assentar(g, x, y, psi, i), { rede, escuro: !!amb.escuro, alt: this.terreno.altura })
    this.linha = new LinhaDeCorrida(s, pista, def)

    this.fantasma = montarCarro(def, VISUAL_PADRAO, "fantasma"); this.fantasma.visible = false
    this.carro = montarCarro(def, visual, "jogador")
    this.sombras.marcarCarro(this.carro, true)
    this.escuro = !!amb.escuro
    this.facho = fachoAlto(def, this.escuro); this.carro.add(this.facho)
    this.luzesSinais = new LuzesSinais(CARROS_COM_SINAL, haloDeFarol(), this.escuro); s.add(this.luzesSinais.grupo)
    // na chuva o halo dos faróis vem das luzes na chuva (molhado3d.ts): sem o brilho de antes
    this.haloNaChuva = !!amb.escuro && luzesNaChuvaNa(pista.def.id, chuva || muda)
    // à noite, o facho dos faróis (estudo 01, mais vida): a poça no chão e, sem chuva, o cone e o
    // brilho (na chuva eles são das LuzesNaChuva), saindo das lentes do modelo. Na névoa e na
    // rodovia (o túnel) ele também é montado, apagado: o facho vivo (farois3d.ts) acende quando precisa
    this.chove = chuva || muda
    if (amb.escuro || this.nevoa || naRodovia) {
      const f = farois(def, !this.haloNaChuva, !this.haloNaChuva, lenteDe(this.carro))
      f.visible = !!amb.escuro
      this.farolGrupo = f
      this.carro.add(f)
    }
    vestirPiloto(this.carro, coresDoPiloto(lerPiloto(), coresDe(visual)))
    this.cockpit = montarCockpit(def); this.cockpit.visible = false
    ;(this.carro.userData.chassi as Group).add(this.cockpit)
    // na chuva e na neve, de dentro: as gotas (ou flocos) no vidro e o limpador (parabrisa3d.ts)
    const vidro = this.cockpit.userData.parabrisa as Vidro | null
    if ((chuva || neve || muda) && vidro) { this.parabrisa = new ParaBrisaMolhado(vidro, neve, !!amb.escuro, !leve); this.parabrisa.grupo.visible = true; this.cockpit.add(this.parabrisa.grupo) }
    // o retrovisor depois de tudo montado: ele separa as peças miúdas do cenário (some longe no espelho)
    this.retrovisor = new Retrovisor(this.renderer, s, pista, [this.ceu, this.linha.mesh], this.queda ? [this.queda.obj] : [])
    this.retrovisor.ms = msDoRetro(this.qpsRetro)
    s.add(this.fantasma, this.carro)
    // o espelho da água (desenha só no Alto): o asfalto sai do desenho espelhado (ele é o espelho).
    // Nasce também no Médio (30/12: a pista montada no Médio e o nível subido para o Alto ficava
    // com a chuva caindo e o asfalto seco); sem desenhar, é uma textura de 1 pixel
    if (!leve && EFEITOS.espelho && (chuva || muda || (MOLHADO.sempreMolhadas[pista.def.id] ?? 0) > 0)) {
      this.espelho = new EspelhoMolhado(this.renderer, [...malhasDoMaterial(s, matAsfalto), ...miudosDoEspelho(s)])
      this.espelho.carros = () => this.rivais
      this.espelho.estilo = this.estiloReflexo
    }
    // a película de água no asfalto e as luzes na chuva (molhado3d.ts), com a cena toda montada
    this.chuvaNaPista = new ChuvaNaPista({ espelho: this.espelho,
      cena: s, asfalto: matAsfalto, seco: !(chuva || muda), amb, pista: pista.def.id, molhavel: chuva || muda, leve,
      chao: (x, z) => this.terreno.altura(x, -z), carro: this.carro, def, rivais: () => this.rivais, defRivais: () => this.defRivais,
      queda: () => (this.queda && quedaDo(clima) !== "neve" ? this.queda : null), parabrisa: () => this.parabrisa, cockpit: this.cockpit, vidro, sol: this.luzSol, ceu: this.ceu,
    })
    // o facho dos postes (refletores3d.ts): os cenários montam; no Baixo (ou com a chave desligada) some
    const fachos = !leve && EFEITOS.refletores
    s.traverse((o) => { if (o.userData.facho) o.visible = fachos })
  }

  /** A vitrine (F8, "Chuva de verdade"): chuva e noite por cima de qualquer prova, só no desenho. */
  chuvaDeVitrine(ligar: boolean, noite = true) { this.chuvaNaPista.forcar(ligar, noite) }

  /** Lista o cenário parado e pequeno (antes de entrarem carros, linha e partículas). */



  /**
   * As poças da física (clima.ts pocasDa), desenhadas onde estão: na chuva, água escura que
   * pega a cor do céu; na neve, placas de gelo claras. Uma malha só.
   */
  /**
   * "Vai chover": o asfalto vai do seco (cor cheia, sem brilho) ao molhado da chuva (escuro e
   * brilhante) com a pista, e as poças aparecem depois de `pocaDe` molhada, como na física.
   */
  private molharAsfalto(m: number) {
    const mat = this.asfaltoQueMolha
    if (mat) {
      mat.color.setHex(0xffffff).lerp(ASFALTO_MOLHADO.cor, m)
      mat.specular.setRGB(0, 0, 0).lerp(ASFALTO_MOLHADO.brilho, m)
      mat.shininess = 8 + 72 * m
    }
    const pocas = this.pocasQueMolham
    if (pocas) {
      const u = Math.min(1, Math.max(0, (m - TEMPO_FISICA.muda.pocaDe) / 0.3))
      ;(pocas.material as MeshBasicMaterial).opacity = 0.8 * u
      pocas.visible = u > 0
    }
  }





  /** A árvore da arrancada (só na reta dela). */
  arvoreArrancada(e: EstadoArvore) { this.arrancada?.arvore(e) }

  /** O placar da chegada de uma faixa na arrancada (0 esquerda, 1 direita). */
  placarArrancada(faixa: 0 | 1, et: number | null, kmh: number | null) { this.arrancada?.placar(faixa, et, kmh) }

  /** Acende as luzes do pórtico (0..5) junto com o semáforo do HUD. */
  /** Os painéis dos fiscais: a cor do trecho em cada metro da volta (bandeiras.ts `corDoTrecho`). */
  paineisDeBandeira(corEm: (s: number) => CorDoPainel) {
    this.paineis?.acender(corEm, performance.now() % 800 < 520)
  }

  /** A vitrine (F8) recomeça a cena da largada: o pessoal volta para o grid. */
  reiniciarGrade() { if (this.grade) { this.grade.saindo = null; this.grade.grupo.visible = false } }
  /** A vitrine recomeça a cena da batida: as peças do chão somem. */
  limparDestrocos() { this.destrocos.limpar(); this.pedacos.limpar(); this.fitas?.limpar(); this.pneusDaBarreira?.restaurar() }
  /** Quantos rivais a cena tem montados (a vitrine F8 usa o 1º na batida de rival). */
  get quantosRivais() { return this.rivais.length }

  luzesLargada(acesas: number) {
    this.luzesAcesas = acesas
    this.luzes.forEach((m, k) => m.color.setHex(k < acesas ? 0xff2a1a : 0x2a0a0a))
  }

  /** A câmera do replay neste quadro (camera-replay.ts); null: a do jogo. */
  olharDe: Olhar | null = null
  /** Força o jeito de trocar de marcha do piloto (a vitrine: "Sequencial na alavanca", "Borboleta no volante"); null, o do carro. */
  trocaForcada: Jeito | null = null
  /**
   * Volante de verdade (volante.ts): o ângulo do volante do carro (rad, > 0 à esquerda), igual ao
   * da mão. Com ele, o volante do cockpit e as rodas da frente mostram o ângulo real, não o
   * exagerado do teclado (rodaNaTela). null: teclado, controle ou toque.
   */
  volanteNaMao: number | null = null
  /** O ângulo em que o volante do cockpit está agora (rad, > 0 à esquerda). */
  private volanteAgora = 0

  /**
   * O volante do cockpit gira até o ângulo pedido como uma mão gira (dono, 16/12: "um volante
   * real, virando até chegar ali, mesmo que rápido"): no máximo `VOLANTE_MAO.rapidez` rad/s e
   * com um atraso curto, em vez de pular de uma posição para outra.
   */
  private girarVolante(alvo: number, dt: number) {
    const V = VOLANTE_MAO, k = 1 - Math.exp(-dt / V.atraso)
    const passo = Math.max(-V.rapidez * dt, Math.min(V.rapidez * dt, (alvo - this.volanteAgora) * k))
    this.volanteAgora += passo
    return this.volanteAgora
  }
  /** Os bloqueios (obras, acidentes) do último quadro do jogo: o replay os desenha parados onde ficaram. */
  bloqueiosNaTela: Bloqueios | null = null
  private emReplay = false

  /** Entra no replay: sem marcas novas, retrovisor, guincho nem pódio, com os carros à vista. */
  entrarNoReplay() {
    this.emReplay = true
    if (this.podio) this.podio.visible = false
    this.fantasma.visible = false
    this.carro.visible = true
    for (const r of this.rivais) r.visible = true
    this.resgates.mostrar(false)
  }

  sairDoReplay() {
    this.emReplay = false
    this.olharDe = null
    if (this.podio) this.podio.visible = true
    this.resgates.mostrar(true)
    this.corte(this.camRumo)
  }

  /** O carro saltou: a câmera corta para trás dele em vez de correr até lá. */
  corte(psi: number) {
    this.camPos.set(0, 0, 0); this.dicaCam = -1
    this.camRumo = psi
    this.particulas.soltarRodas()
  }

  alturaEm(x: number, y: number, dica: number) { return this.pista.plana ? 0 : alturaNaPista(this.pista, x, y, dica) }

  /** Desenha o quadro atual em outra resolução e o entrega ainda pintado (o navegador apaga a tela depois). */
  fotografar(w: number, h: number, usar: (gl: HTMLCanvasElement) => void) {
    const r = this.renderer, antes = r.getSize(new Vector2()), px = r.getPixelRatio(), aspecto = this.camera.aspect, a = this.acabamento
    r.setPixelRatio(1); r.setSize(w, h, false)
    a?.tamanho(w, h, 1)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    // a foto sem o desfoque de velocidade (o quadro parado)
    a?.quadro({ vel: 0, calma: true, dt: 0 })
    this.renderizar()
    usar(r.domElement)
    r.setPixelRatio(px); r.setSize(antes.x, antes.y, false)
    a?.tamanho(antes.x, antes.y, px)
    this.camera.aspect = aspecto; this.camera.updateProjectionMatrix()
    this.renderizar()
  }

  /** O quadro na tela: pelo acabamento (Médio/Alto) ou direto. */
  private renderizar() {
    this.espelhoDesenhou = false
    if (this.espelho && this.nivel === "alto" && this.espelhoLigado) this.espelhoDesenhou = this.espelho.desenhar(this.renderer, this.scene, this.camera, this.alturaDoEspelho, this.chuvaNaPista.asfalto.uniforms.uMolhado.value as number)
    else this.espelho?.desligar() // fora do Alto: o asfalto volta ao céu refletido (sem a imagem velha)
    if (this.acabamento) this.acabamento.desenhar()
    else this.renderer.render(this.scene, this.camera)
  }

  tamanho(w: number, h: number) {
    this.larguraTela = w; this.alturaTela = h
    this.renderer.setSize(w, h, false)
    this.renderer.setPixelRatio(this.tetoPixel * this.escala)
    this.acabamento?.tamanho(w, h, this.renderer.getPixelRatio())
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Monta (ou desmonta) o acabamento do nível de agora; sem WebGL2 de verdade, ou se falhar, fica sem. */
  private ligarAcabamento() {
    const quer = NIVEIS[this.nivel].posProcesso && Acabamento.possivel(this.renderer)
    if (!quer) { this.acabamento?.destruir(); this.acabamento = null; return }
    try {
      if (this.acabamento) this.acabamento.ligar(this.nivel)
      else this.acabamento = new Acabamento(this.renderer, this.scene, this.camera, this.nivel, this.toque)
      this.acabamento.usarGrade(GRADES[this.nomeAmbiente])
      this.acabamento.raiosDeSol(this.solDosRaios, this.corDosRaios)
    } catch { this.acabamento?.destruir(); this.acabamento = null }
  }

  /**
   * No Alto (sombra de verdade), de dia e ao ar livre, o sol sobe 30% e o céu desce 30%: com o
   * hemisfério mandando a sombra quase sumia (pacote E; 28/12: 30%, dono quis a sombra marcada). No Baixo e no Médio a luz é a de sempre;
   * à noite e dentro de casa a "luz do sol" é a das lâmpadas e fica como está (pacote I, 28/12).
   */
  private balancearLuz() {
    const alto = this.nivel === "alto" && this.solComSombra
    this.ganhoSol = alto ? LUZ_DO_ALTO.sol : 1
    this.luzCeu.intensity = this.forcaCeu * (alto ? LUZ_DO_ALTO.ceu : 1)
    this.luzSol.intensity = this.forcaSol * this.ganhoSol
  }

  /**
   * Troca o nível ao vivo (a pausa, ou o Automático baixando): os pixels, o acabamento e as sombras
   * valem já; a torcida, as partículas e o reflexo, na próxima pista montada. Devolve se o
   * retrovisor começa ligado neste nível (quem decide é o jogo, com a escolha guardada do jogador).
   */
  aplicarNivel(n: NivelGrafico): boolean {
    if (n !== this.nivel) {
      this.nivel = n
      this.ligarAcabamento()
      this.sombras.ligar(n)
      this.balancearLuz()
      this.tamanho(this.larguraTela, this.alturaTela)
    }
    return NIVEIS[n].retrovisor
  }

  /**
   * O que o jogo conta do chão e da batida neste quadro (só para o desenho). `raspa` é a
   * velocidade ao longo do muro (m/s) e `muro` o ponto onde o carro encosta (faíscas).
   */
  sentir(zebra: number, grama: number, impacto: number, ar?: { x: number; y: number }, brita = 0, raspa = 0, muro: { x: number; y: number } | null = null,
    extra?: { assoalho: number; pedras: number; gas: number }) {
    this.zebra = zebra; this.grama = grama
    if (ar) this.ar = ar
    // tranco pelo quadrado da força (até 25 m/s): toque mal mexe, pancada sacode
    const b = forcaDaBatida(impacto)
    if (b > 0) this.tranco = Math.min(1, this.tranco + b)
    // a batida solta peças em `desenhar` (onde o carro está)
    if (b > this.batidaAgora) { this.batidaAgora = b; this.ondeBateu.tem = !!muro; if (muro) { this.ondeBateu.x = muro.x; this.ondeBateu.y = muro.y } }
    this.raspa = muro ? forcaDaRaspa(raspa) : 0
    this.particulas.sentir(grama, brita, extra, this.ar, this.raspa, muro, b)
  }

  /** Noite: o jogador e os rivais acendem os faróis. */
  private escuro = false
  /**
   * Setas, alerta e piscada de farol (sinais.ts): o jogo preenche antes de cada quadro; `rivais`
   * na ordem de `montarRivais`. `aceso` é a fase das que piscam.
   */
  readonly sinais: { jogador: Sinais; rivais: (Sinais | null)[]; aceso: boolean } = { jogador: SEM_SINAIS, rivais: [], aceso: false }
  private luzesSinais: LuzesSinais
  private facho: Mesh
  private caixaSinal = { comprimento: 0, largura: 0, altura: 0.66 }
  /** As luzes de um carro de corrida (jogador ou rival) neste quadro. */
  private sinalizar(g: Group, def: CarroDef, s: Sinais, re: boolean) {
    const c = this.caixaSinal
    c.comprimento = def.comprimento; c.largura = def.largura
    g.updateMatrix()
    this.luzesSinais.carro(g.matrix, c, s, this.sinais.aceso, false, re)
  }
  private brilhoRivais: BrilhoRivais | null = null
  private defRivais: CarroDef[] = []


  /** O guincho do carro no HUD (hud-guincho.ts): a fase e os s até ele chegar; null sem guincho. */
  guinchoNaTela(c: Carro): GuinchoNaTela | null { return this.resgates.naTela(c) }
  /** Os caminhões do guincho para o som deste quadro (som-guincho.ts). */
  sonsDoGuincho(): SomDoGuincho[] { return this.resgates.sons() }


  /**
   * Monta (ou desmonta, com lista vazia) os carros dos rivais. Na sala ao vivo cada um vem com o
   * próprio carro (`def`) e a própria receita (`visual`). O nome fica no HUD (`etiquetasRivais`),
   * que não custa chamada de desenho.
   */
  montarRivais(quais: { nome: string; pintura: number; def?: CarroDef; visual?: VisualCarro; piloto?: VisualPiloto }[]) {
    // corrida nova: os caminhões de antes vão embora
    this.resgates.largarTodos()
    this.destrocos.limpar()
    this.pedacos.limpar()
    this.pneusDaBarreira?.restaurar()
    // cada carro tem os próprios materiais e texturas (modelo.ts), então solta tudo
    for (const g of this.rivais) { this.scene.remove(g); soltar(g) }
    if (this.brilhoRivais) { this.scene.remove(this.brilhoRivais.pontos); soltar(this.brilhoRivais.pontos); this.brilhoRivais = null }
    this.defRivais = quais.map((q) => q.def ?? this.def)
    this.rivais = quais.map((q, k) => {
      const g = montarCarro(this.defRivais[k], q.visual ?? { ...VISUAL_PADRAO, pintura: q.pintura }, "rival")
      sumirPerto(g)
      // o amigo da sala com o macacão dele (traje.ts); os rivais ficam com o de fábrica
      if (q.piloto) vestirPiloto(g, coresDoPiloto(q.piloto, coresDe(q.visual ?? { ...VISUAL_PADRAO, pintura: q.pintura })))
      if (this.escuro) { const f = farois(this.defRivais[k], false, !this.haloNaChuva, lenteDe(g)); g.userData.facho = f; g.add(f) }
      g.userData.rastro = novoRastro() // a batida dele vista pelo tranco (destrocos3d.ts)
      this.sombras.marcarCarro(g, false)
      this.scene.add(g)
      return g
    })
    if (this.escuro && quais.length && !this.haloNaChuva) { this.brilhoRivais = new BrilhoRivais(quais.length); this.scene.add(this.brilhoRivais.pontos) }
    this.materiaisAfinados = false
    this.montadaEm = performance.now()
  }

  /**
   * Onde fica, na tela (0..1, de cima para baixo), o ponto 2,1 m acima de cada rival, e a que
   * distância (m) da câmera; null atrás dela, fora da tela ou além de `ate` m. Chamar depois
   * de `desenhar` (a câmera do quadro).
   */
  etiquetasRivais(ate = 160): ({ u: number; v: number; d: number } | null)[] {
    const p = this.tmpEtiqueta, cam = this.camera
    return this.rivais.map((g) => {
      if (!g.visible) return null
      p.copy(g.position); p.y += 2.1
      const d = p.distanceTo(cam.position)
      if (d > ate) return null
      p.project(cam)
      if (p.z > 1 || p.x < -1.05 || p.x > 1.05 || p.y < -1.05 || p.y > 1.05) return null
      return { u: (p.x + 1) / 2, v: (1 - p.y) / 2, d }
    })
  }
  private tmpEtiqueta = new Vector3()

  /** O safety car (safetycar.ts): montado na primeira vez que sai, com a barra de luzes no teto. */
  private sc: Group | null = null
  private luzesSC: [MeshBasicMaterial, MeshBasicMaterial] | null = null

  /**
   * Desenha o safety car em `c` (null: guardado). `luzes`: a barra pisca (apagada na volta em
   * que ele entra no box). Uma malha de carro e duas da barra.
   */
  safetyCar(c: Carro | null, i = 0, luzes = true) {
    if (!c) { if (this.sc) this.sc.visible = false; return }
    if (!this.sc) {
      const g = montarCarro(c.def, { ...VISUAL_PADRAO, pintura: 5 }, "rival")
      const caixa = new Box3().setFromObject(g), teto = caixa.max.y, L = Math.min(1.3, (caixa.max.z - caixa.min.z) * 0.65)
      const mats: [MeshBasicMaterial, MeshBasicMaterial] = [new MeshBasicMaterial({ color: 0xffa000 }), new MeshBasicMaterial({ color: 0xffa000 })]
      for (const [k, lado] of [[0, -1], [1, 1]] as const) {
        const m = new Mesh(new BoxGeometry(0.22, 0.12, L / 2), mats[k])
        m.position.set(-0.15, teto + 0.06, lado * L / 4)
        g.add(m)
      }
      sumirPerto(g)
      this.scene.add(g)
      this.sc = g; this.luzesSC = mats
    }
    const g = this.sc
    g.visible = true
    this.assentar(g, c.x, c.y, c.psi, i)
    // o giro pelo tempo de verdade do quadro (era 1/60 fixo: a 120 Hz a roda girava o dobro), e a
    // frente esterça como a do carro dele
    const h = Math.min(1 / 30, Math.max(0, this.tempo - ((g.userData.tAntes as number | undefined) ?? this.tempo)))
    g.userData.tAntes = this.tempo
    g.userData.giro = (g.userData.giro ?? 0) - (c.vx / (g.userData.raioRoda as number)) * h
    posarRodas(g, c.delta, g.userData.giro, undefined)
    // pisca uma de cada vez, como a barra de verdade
    const fase = Math.floor(this.tempo * 4) % 2
    this.luzesSC![0].color.setHex(luzes && fase === 0 ? 0xffb020 : 0x3a2a10)
    this.luzesSC![1].color.setHex(luzes && fase === 1 ? 0xffb020 : 0x3a2a10)
  }

  /** Posição dos rivais neste quadro (rodas esterçam e giram; luz de freio pela desaceleração). */
  desenharRivais(cs: Carro[], dt: number, is: number[] = []) {
    const h = Math.min(dt, 1 / 30), passo = this.pista.comprimento / this.pista.n
    this.sTorcida.length = 1 + cs.length
    cs.forEach((_, k) => { this.sTorcida[1 + k] = (is[k] ?? 0) * passo })
    cs.forEach((c, k) => {
      const g = this.rivais[k]
      if (!g) return
      this.assentar(g, c.x, c.y, c.psi, is[k] ?? 0)
      amassarCarro(g, this.equipe ? this.equipe.danoNaTela(k, c.dano) : c.dano)
      this.destrocosDoRival(c, g, h)
      // a fumaça na cor da receita do rival (estudo 19; sem cor, a branca de sempre)
      this.particulas.tingirFumaca(c, (g.userData.corFumaca as readonly [number, number, number] | null | undefined) ?? null)
      if (!this.emReplay) this.particulas.fumacaDoBurnout(c, h, g.position.y) // o burnout do rival da arrancada
      this.particulas.fumacaDoDrift(c, h, g.position.y) // só no filme da abertura: o rival de lado também solta
      g.userData.giro = (g.userData.giro ?? 0) - (c.vx / (g.userData.raioRoda as number)) * h
      posarRodas(g, rodaNaTela(c), g.userData.giro, c.dano, this.equipe?.rodasDe(k))
      this.despedacar(c, g, this.equipe ? this.equipe.danoNaTela(k, c.dano) : c.dano)
      // o guincho depois das rodas: o carro puxado rola (resgate3d.ts)
      if (c.dano && (this.emReplay || !this.resgates.guinchar(c, g, is[k] ?? 0, this.tempo))) this.particulas.fumacaDoMotor(c, c.dano, h, g.position.y)
      esquentarFreios(g, c, h)
      // o piloto do rival só mexe a malha de perto (de longe, atrás do vidro, não se vê)
      const pertoDaCamera = g.visible && g.position.distanceToSquared(this.camera.position) < PILOTO_PERTO * PILOTO_PERTO
      animarPiloto(g, c, rodaNaTela(c), this.curvaAFrente(is[k] ?? 0, velocidade(c)), h, pertoDaCamera, true)
      suspender(g, c, h)
      acenderFreio(g, c.ax < -3)
      if (g.visible) this.sinalizar(g, this.defRivais[k] ?? this.def, this.sinais.rivais[k] ?? SEM_SINAIS, c.cambio.re)
      if (this.arrancada) posarParaquedas(g, c, this.tempo + k)
      // a mancha de sombra só de perto: de longe não se vê e é 1 chamada por carro (estudo 12:
      // 7 rivais na tela passavam o pico de 180)
      const longe = g.position.distanceToSquared(this.camera.position)
      const sb = g.userData.sombra as Mesh | undefined
      if (sb) sb.visible = longe < 70 * 70
      const facho = g.userData.facho as Group | undefined
      if (facho) facho.visible = longe < FACHO_PERTO * FACHO_PERTO
      this.brilhoRivais?.posar(k, g, this.defRivais[k] ?? this.def)
    })
    this.brilhoRivais?.pronto()
  }

  /**
   * O carro que se despedaça (pedacos3d.ts; dono, 28/12): a asa voa com a traseira muito batida e,
   * no carro destruído, uma roda sai e a lataria solta uma chuva de lascas (uma vez por carro).
   */
  private despedacar(c: Carro, g: Group, d: Dano | undefined) {
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), vx = c.vx * cp - c.vy * sp, vz = -(c.vx * sp + c.vy * cp)
    if (!this.pedacos.carro(g, d, vx, vz) || this.emReplay) return
    const cor = (g.userData.pintura as { tinta?: MeshPhongMaterial } | undefined)?.tinta?.color.getHex() ?? 0xb0b0b0
    this.destrocos.batida(g.position.x, g.position.y + 0.4, g.position.z, vx, vz, 0, 0, 1, cor)
  }

  /**
   * Os destroços de um rival (estudo 20, frente C): a batida forte, vista pelo tranco, solta
   * lascas na cor dele, cacos e faísca no mesmo pool do jogador (nenhuma chamada a mais); capotando,
   * as quinas e o teto raspando. Só perto da câmera (de longe não se vê e gastaria o pool); no
   * replay nada solta.
   */
  private destrocosDoRival(c: Carro, g: Group, h: number) {
    const r = g.userData.rastro as RastroDeBatida | undefined
    if (!r) return
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), vx = c.vx * cp - c.vy * sp, vz = -(c.vx * sp + c.vy * cp)
    const forca = forcaDaBatida(batidaPeloTranco(r, g.position.x, g.position.z, vx, vz, h))
    const perto = g.visible && g.position.distanceToSquared(this.camera.position) < DESTROCOS_PERTO * DESTROCOS_PERTO
    const k = c.capota, quinas = k ? k.batidas : 0
    if (perto && !this.emReplay) {
      const cor = (g.userData.pintura as { tinta?: MeshPhongMaterial } | undefined)?.tinta?.color.getHex() ?? 0xb0b0b0
      if (forca > 0) this.destrocos.batida(r.px, g.position.y + 0.3, r.pz, vx, vz, r.nx, r.nz, forca, cor)
      if (k && quinas > r.quinas) this.destrocos.batida(g.position.x, g.position.y, g.position.z, vx, vz, 0, 0, 0.55, cor)
      if (k && !k.parado && Math.cos(k.fi) < 0.5) this.destrocos.raspar(g.position.x, this.alturaEm(c.x, c.y, this.dicaChao), g.position.z, vx, vz, h)
    }
    r.quinas = quinas
  }

  /**
   * Os destroços do jogador neste quadro: a batida forte solta lascas na cor do carro, fibra e
   * cacos de vidro, com faísca; capotando, cada quina que bate solta mais e o teto raspando
   * chispa. A pancada (dono, 27/12) também levanta a nuvem, derruba as pilhas da barreira de
   * pneus, dá o solavanco na carroceria e o empurrão na câmera (BATIDA_3D). No replay a batida
   * solta tudo de novo enquanto a fita toca (uma vez por batida: a fita repete o quadro).
   */
  private soltarDestrocos(c: Carro, g: Group, h: number, i: number) {
    const D = this.destrocos, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const vx = c.vx * cp - c.vy * sp, vz = -(c.vx * sp + c.vy * cp), y0 = g.position.y, b = this.batidaAgora
    if (b > 0 && (!this.emReplay || (h > 0 && this.tempo - this.replayBateuEm > BATIDA_3D.replay))) {
      if (this.emReplay) this.replayBateuEm = this.tempo
      const o = this.ondeBateu, px = o.tem ? o.x : g.position.x, pz = o.tem ? -o.y : g.position.z
      // o lado do contato, medido da linha do meio da pista: no muro (ou nos pneus da barreira) a
      // batida empurra para a pista, pela normal dele; no carro, do contato para o meio do carro
      const P = this.pista, j = ((i % P.n) + P.n) % P.n, hr = P.rumo[j]
      const lado = o.tem ? (o.x - P.x[j]) * -Math.sin(hr) + (o.y - P.y[j]) * Math.cos(hr) : 0
      const noMuro = o.tem && Math.abs(lado) > P.muro - 0.5, pneus = noMuro && temPneus(P, j, Math.sign(lado))
      let nx = noMuro ? Math.sign(lado) * Math.sin(hr) : g.position.x - px, nz = noMuro ? Math.sign(lado) * Math.cos(hr) : g.position.z - pz, n = Math.hypot(nx, nz)
      if (n < 1e-3) { nx = -vx; nz = -vz; n = Math.hypot(nx, nz) || 1 }
      nx /= n; nz /= n
      const tinta = (g.userData.pintura as { tinta?: MeshPhongMaterial } | undefined)?.tinta
      D.batida(px, y0 + 0.3, pz, vx, vz, nx, nz, b, tinta?.color.getHex() ?? 0xb0b0b0)
      const k = this.leve ? 0.5 : 1
      if (pneus) {
        this.pneusDaBarreira?.bater(px, pz, nx, nz, vx, vz, b)
        this.particulas.nuvemDaBatida(px, y0, pz, vx, vz, Math.round((6 + 26 * b) * k), true)
      } else if (b > BATIDA_3D.poeira) this.particulas.nuvemDaBatida(px, y0, pz, vx, vz, Math.round((3 + 14 * b) * k), false)
      // a carroceria sente o tranco: rola e mergulha para longe do muro, e pula na pancada
      const lat = nx * -sp + nz * -cp, lon = nx * cp + nz * -sp, B = BATIDA_3D
      this.rolV += B.rola * b * lat; this.arfV += B.arfa * b * lon
      if (b > B.pulaDe) this.puloV = Math.max(this.puloV, B.pula * b)
      // e a câmera leva o empurrão junto (nada na câmera calma)
      if (!this.calma) { const ch = this.chute; ch.vx += nx * B.camera * b; ch.vz += nz * B.camera * b; ch.rolaV += B.cameraRola * b * (lat >= 0 ? 1 : -1) }
    }
    this.batidaAgora = 0
    // o pulo da pancada: cai com a gravidade e assenta
    if (this.pulo > 0 || this.puloV > 0) {
      this.puloV -= 9.81 * h; this.pulo += this.puloV * h
      if (this.pulo <= 0) { this.pulo = 0; this.puloV = 0 }
      g.position.y += this.pulo
    }
    this.pneusDaBarreira?.quadro(h)
    const k = c.capota
    if (k && !this.emReplay) {
      if (k.batidas > this.quinasVistas) D.batida(g.position.x, y0, g.position.z, vx, vz, 0, 0, 0.55, (g.userData.pintura as { tinta?: MeshPhongMaterial } | undefined)?.tinta?.color.getHex() ?? 0xb0b0b0)
      this.quinasVistas = k.batidas
      // de lado ou de teto e ainda andando: a lataria raspa no asfalto
      if (!k.parado && Math.cos(k.fi) < 0.5) D.raspar(g.position.x, this.alturaEm(c.x, c.y, this.dicaChao), g.position.z, vx, vz, h)
    } else this.quinasVistas = 0
    D.quadro(h, this.chaoDosDestrocos)
    this.pedacos.quadro(h, this.chaoDosDestrocos)
  }

  /**
   * O pessoal do grid: monta em volta do carro parado perto da largada (a primeira vez), sai na
   * primeira luz ou quando o carro anda, e some quando o jogador vai longe.
   */
  private pessoalDoGrid(c: Carro, i: number, h: number) {
    const gr = this.grade, p = this.pista
    if (!gr) return
    const v = velocidade(c), s = i * PASSO, perto = Math.min(s, p.comprimento - s) < 80
    if (gr.saindo === null && v < 0.5 && perto && !this.emReplay) gr.montar(c.x, c.y, c.psi)
    if (gr.saindo === false && (this.luzesAcesas > 0 || v > 1)) gr.sair(c.x, c.y, c.psi, p.pit ? p.pit.lado : 1, p.muro, p.meia, pontoLateral(p, i, 0))
    const g0 = gr.gente[0]
    gr.quadro(h, this.chaoDaGrade, c, !!g0 && Math.hypot(g0.x - c.x, g0.y - c.y) < GRADE.some)
  }

  /** A curvatura da pista (1/m, > 0 à esquerda) ~1 s à frente da amostra `i`: para onde o piloto olha. */
  private curvaAFrente(i: number, v: number) {
    const p = this.pista
    return p.k[(i + Math.round(Math.max(8, v) / PASSO) + p.n) % p.n] ?? 0
  }

  private giroViatura: number[] = []
  /** m da largada em que o jogador está (o jogo informa antes de desenhar). */
  jogadorEmS = 0
  private caixaTransito = { comprimento: 0, largura: 0, altura: 0 }
  private sinalTransito: Sinais = { ...SEM_SINAIS }
  /** Monta (ou desmonta, com zero) o trânsito: `vagas` veículos, a reserva junto (trafego3d.ts). */
  montarTrafego(vagas: number, policia = false) {
    if (this.transito) { this.scene.remove(this.transito.grupo); soltar(this.transito.grupo); this.transito = null }
    if (this.bloqueios) { this.scene.remove(this.bloqueios.grupo); soltar(this.bloqueios.grupo); this.bloqueios = null }
    this.giroTransito = new Array(vagas).fill(0)
    if (!vagas) return
    // a mais: os carros parados dos acidentes e as viaturas
    this.transito = new DesenhoTransito(vagas + 6 + (policia ? 4 : 0), this.escuro)
    sumirPerto(this.transito.grupo); sumirPerto(this.luzesSinais.grupo)
    this.scene.add(this.transito.grupo)
    this.bloqueios = new DesenhoBloqueios(this.pista, this.escuro)
    this.scene.add(this.bloqueios.grupo)
  }

  /** Posição do trânsito neste quadro: assentado no relevo como os rivais, rodas girando. A reserva some. */
  desenharTrafego(vs: readonly CarroTransito[], dt: number, b: Bloqueios | null = null, pol: Policia | null = null) {
    const d = this.transito
    this.bloqueiosNaTela = b
    if (!d) return
    const h = Math.min(dt, 1 / 30), g = this.poseTransito
    d.comecar()
    vs.forEach((v, k) => {
      if (!v.ativo) return
      const c = v.carro
      this.assentar(g, c.x, c.y, c.psi, v.proj.i)
      g.updateMatrix()
      this.giroTransito[k] = ((this.giroTransito[k] ?? 0) - (c.vx / RAIO_RODA[v.tipo]) * h) % (Math.PI * 2)
      d.por(v.tipo, v.cor, g.matrix, this.giroTransito[k], c.delta)
      if (g.position.distanceToSquared(this.camera.position) > SINAL_LONGE * SINAL_LONGE) return
      const def = c.def, cx = this.caixaTransito
      cx.comprimento = def.comprimento; cx.largura = def.largura; cx.altura = ALTURA_LUZ[v.tipo]
      sinaisDoTransito(v, this.sinalTransito)
      this.luzesSinais.carro(g.matrix, cx, this.sinalTransito, this.sinais.aceso, v.freando)
    })
    const cx = this.caixaTransito, agora = performance.now() / 1000
    cx.comprimento = 4.5; cx.largura = 1.85; cx.altura = ALTURA_LUZ.carro
    // os carros parados na pista, com o alerta ligado
    if (b) {
      this.bloqueios?.desenhar(b, this.jogadorEmS, agora)
      b.solidos.forEach((c, k) => {
        const o = b.lista[k >> 1]
        if (!o || o.tipo === "obra" || c.x > 1e6) return
        this.assentar(g, c.x, c.y, c.psi, this.dicaChao); g.updateMatrix()
        d.por("carro", (o.versao * 13 + k * 29) % 56, g.matrix, 0, 0.3)
        this.luzesSinais.carro(g.matrix, cx, ALERTA, this.sinais.aceso)
      })
    }
    pol?.viaturas.forEach((v, k) => {
      if (!v.ativa) return
      const c = v.carro
      this.assentar(g, c.x, c.y, c.psi, v.proj.i); g.updateMatrix()
      this.giroViatura[k] = ((this.giroViatura[k] ?? 0) - (c.vx / RAIO_RODA.carro) * h) % (Math.PI * 2)
      d.por("carro", 0, g.matrix, this.giroViatura[k], c.delta, "viatura")
      this.luzesSinais.carro(g.matrix, cx, SEM_SINAIS, false, v.freando)
      if (pol.cacando) this.luzesSinais.giroflex(g.matrix, 1.62, agora + k * 0.13)
    })
    d.pronto()
  }

  /** Troca a pintura do carro (V no jogo). */
  pintura(i: number) { pintar(this.carro, i) }

  limparMarcas() { this.particulas.limparMarcas() }

  /**
   * Põe um carro no chão da amostra `i`: na altura da pista e inclinado com ela (arfagem
   * pela rampa na direção do nariz, rolagem pela rampa de lado quando o carro está torto).
   * A altura é a do chão desenhado no ponto (antes era a da amostra, em degraus de até
   * 12 cm por metro na Serra). A sombra assenta vértice a vértice (`alturaNaPista`).
   */
  private assentar(g: Group, x: number, y: number, psi: number, i: number) {
    const p = this.pista, inc = p.inclina[i], d = p.rumo[i] - psi
    g.rotation.order = "YZX"
    g.position.set(x, p.plana ? 0 : alturaNaPista(p, x, y, i), -y)
    g.rotation.set(Math.atan(inc * Math.sin(d)), psi, Math.atan(inc * Math.cos(d)))
    this.dicaChao = i
    orientarSombra(g, this.sol, this.chao)
  }
  private dicaChao = 0
  private dicaCam = -1
  /** Os materiais da cena já passaram por `afinarMateriais` (de novo a cada troca de rivais). */
  private materiaisAfinados = false
  /**
   * Quando a cena (ou os rivais) foi montada (performance.now): os primeiros segundos compilam
   * shaders e sobem texturas, e a escala automática não decide por eles (jogo.ts).
   */
  montadaEm = performance.now()
  private readonly projCam: Projecao = { i: 0, s: 0, lado: 0, rumo: 0 }
  /**
   * A câmera de trás (Three) do lado de dentro do muro: na curva, atrás do carro, ela passava
   * pela parede e a tela mostrava o muro por dentro. Puxa para `CAMERA_NO_MURO` m antes dele,
   * pela normal da pista (o mesmo jeito de `chao`); do lado do box, o muro é o de lá.
   */
  private dentroDoMuro(v: Vector3) {
    const p = this.pista, pr = projetar(p, v.x, -v.z, this.dicaCam, this.projCam)
    this.dicaCam = pr.i
    const sg = Math.sign(pr.lado) || 1, lim = (p.pit ? muroDoLado(p, pr.s, sg) : p.muro) - CAMERA_NO_MURO
    if (Math.abs(pr.lado) <= lim) return
    const puxa = sg * lim - pr.lado
    v.x -= Math.sin(pr.rumo) * puxa; v.z -= Math.cos(pr.rumo) * puxa
  }
  /**
   * Põe um ponto da sombra (Three) no chão: além do muro ele para no pé do muro (fora, o
   * terreno é mais baixo e a mancha flutuaria); a altura é a de `alturaNaPista`.
   */
  private chao = (v: Vector3) => {
    // os pontos da sombra ficam a poucos metros do carro (a dica): ±6 amostras bastam, e a mesma
    // projeção dá a altura (29/12: eram duas buscas de ±40 por ponto, 18 pontos por carro, todo quadro)
    const p = this.pista, pr = projetar(p, v.x, -v.z, this.dicaChao, this.projChao, 6), lim = p.muro - 0.05
    let lado = pr.lado
    if (Math.abs(lado) > lim) {
      const puxa = Math.sign(lado) * lim - lado // para a esquerda (física) é (-sen, cos); no Three, (-sen, -cos)
      v.x -= Math.sin(pr.rumo) * puxa; v.z -= Math.cos(pr.rumo) * puxa
      lado += puxa
    }
    v.y = p.plana ? 0 : alturaNaAmostra(p, v.x, -v.z, pr.i, lado)
  }
  private readonly projChao: Projecao = { i: 0, s: 0, lado: 0, rumo: 0 }

  /**
   * A equipe do box e a bandeira (equipe3d.ts), depois de `desenharRivais` e antes de
   * `desenhar` (que desenha o quadro): o carro no macaco sobe uns centímetros. `bandeira`:
   * alguém já recebeu a bandeirada.
   */
  /** As posições da corrida na coluna de cronometragem (null: só o nome da pista). */
  placar(linhas: readonly LinhaDaColuna[] | null) {
    this.detalhes?.placar(linhas)
  }

  desenharBox(carros: readonly CarroNoBox[], bandeira: boolean, dt: number) {
    const h = Math.min(dt, 1 / 30)
    this.festa = bandeira ? 1 : 0
    this.bandeirada?.passo(bandeira && !this.emReplay, h)
    if (!this.equipe) return
    this.equipe.passo(this.emReplay ? [] : carros, h)
    // o do jogador sobe em `desenhar`, que o põe no lugar depois
    for (const c of carros) {
      const e = c.quem < 0 ? 0 : this.equipe.ergueDe(c.quem), g = this.rivais[c.quem]
      if (e && g) g.position.y += e
    }
  }

  /**
   * A plateia ouvida da câmera (plateia.ts): a distância até o lugar ocupado mais perto, o
   * ânimo dele com os carros que passam, e a festa (bandeirada ou pódio). null sem torcida.
   */
  ouvirTorcida(): OuvirPlateia | null {
    if (!this.torcida) return null
    const c = this.camera.position
    let d2 = Infinity, s = 0
    for (const a of this.torcida.amostra) {
      const q = (a.x - c.x) ** 2 + (a.z - c.z) ** 2
      if (q < d2) { d2 = q; s = a.s }
    }
    if (d2 === Infinity) return null
    return { perto: pertoDaPlateia(Math.sqrt(d2)), animo: animoDaPlateia(s, this.sTorcida, this.pista.comprimento), festa: this.podio ? 1 : this.festa }
  }
  /** Os barulhos da equipe do box desde o último quadro (o som toca, som-do-box.ts). */
  sonsDaEquipe(): SomDaEquipe[] { return this.equipe?.tirarSons() ?? [] }

  /** Desenha um quadro. `fantasma` é a pose do fantasma, ou null. */
  desenhar(c: Carro, freando: boolean, fantasma: { x: number; y: number; psi: number } | null, dt: number, i = 0) {
    // o azul da distância (rayleigh.ts): no primeiro quadro, com a cena inteira montada; ao ar livre
    if (this.forcaRayleigh > 0) { marcarRayleigh(this.scene, this.forcaRayleigh); this.forcaRayleigh = 0 }
    if (!this.materiaisAfinados) { afinarMateriais(this.scene); this.materiaisAfinados = true }
    this.renderer.info.reset?.() // as contas do quadro inteiro (cena, acabamento e espelho)
    // na rodovia não há traçado: o caminho é a faixa, e a linha passaria por cima do trânsito
    this.linha.pintar(c, i, this.linhaVisivel && !this.emReplay && this.pista.def.id !== PISTA_RODOVIA.id)
    if (this.torcida) {
      this.sTorcida[0] = i * (this.pista.comprimento / this.pista.n)
      if (this.sTorcida.length < 1) this.sTorcida.length = 1
      this.torcida.animar(this.sTorcida, Math.min(dt, 1 / 30), this.festa)
    }
    const g = this.carro, p = this.pista
    this.assentar(g, c.x, c.y, c.psi, i)
    // capotando (capotar.ts): o carro inteiro gira no eixo do comprimento, com o centro de massa
    // na altura que a física dá e no lugar dela (a direita do carro é +z local)
    if (c.capota) {
      const k = c.capota, h = c.def.altura
      g.rotation.x += k.fi
      g.position.y += k.y - h * Math.cos(k.fi)
      g.position.x -= h * Math.sin(k.fi) * Math.sin(c.psi); g.position.z -= h * Math.sin(k.fi) * Math.cos(c.psi)
    }
    // caindo da beirada (beirada.ts): desce até o taco e tomba de bico
    if (c.queda != null) {
      g.position.y -= desceu(c.queda, Math.max(0, g.position.y - QUARTO.chao - 0.05))
      g.rotation.x += Math.min(1.2, c.queda * 1.4) * 0.35; g.rotation.z -= Math.min(1.2, c.queda * 1.4)
    }
    if (this.equipe) g.position.y += this.equipe.ergueDe(-1) // no macaco do box (equipe3d.ts)
    this.soltarDestrocos(c, g, Math.min(dt, 1 / 30), i)
    this.pessoalDoGrid(c, i, Math.min(dt, 1 / 30))
    if (this.arrancada) posarParaquedas(g, c, this.tempo)
    const h = Math.min(dt, 1 / 30)
    // dano (dano.ts): a lataria amassa e o motor batido solta fumaça
    amassarCarro(g, this.equipe ? this.equipe.danoNaTela(-1, c.dano) : c.dano)
    // rodas: as da frente esterçam, todas giram com a velocidade
    this.giroRoda -= (c.vx / (g.userData.raioRoda as number)) * h
    posarRodas(g, this.volanteNaMao !== null ? c.delta : rodaNaTela(c), this.giroRoda, c.dano, this.equipe?.rodasDe(-1))
    this.despedacar(c, g, this.equipe ? this.equipe.danoNaTela(-1, c.dano) : c.dano)
    // o guincho depois das rodas (o carro puxado rola) e, com todos os carros no lugar, os portões
    if (c.dano && (this.emReplay || !this.resgates.guinchar(c, g, i, this.tempo))) this.particulas.fumacaDoMotor(c, c.dano, h, g.position.y)
    if (!this.emReplay) this.resgates.quadro(this.tempo)
    esquentarFreios(g, c, h)
    sujarPneus(g, (k) => this.particulas.sujeiraDaRoda(k), (k) => this.particulas.corDaSujeira(k))
    // o piloto vivo (piloto3d.ts): os braços no volante que as rodas mostram, a mão no câmbio
    // (manual) e a cabeça na tangência da curva ~1 s à frente
    // (troca no sequencial e no automático: na alavanca ou na borboleta, troca3d.ts)
    animarPiloto(g, c, this.volanteNaMao !== null ? c.delta : rodaNaTela(c), this.curvaAFrente(i, velocidade(c)), h, true, true, this.trocaForcada)
    // carroceria: rola para fora da curva e mergulha na freada, numa mola que passa um
    // pouco do ponto (é aí que a inércia aparece). Esquerda da física é -z no Three.
    const ch = g.userData.chassi as Group
    const S = SUSPENSAO
    ;[this.rol, this.rolV] = mola(this.rol, this.rolV, porG(c.ay, rolagemDe(c.def)), S.mola, S.amortece, h)
    ;[this.arf, this.arfV] = mola(this.arf, this.arfV, porG(c.ax, S.arfagemPorG), S.mola, S.amortece, h)
    ch.rotation.x = this.rol
    ch.rotation.z = this.arf
    acenderFreio(g, freando)
    this.facho.visible = this.sinais.jogador.farol
    this.sinalizar(g, c.def, this.sinais.jogador, c.cambio.re)
    this.luzesSinais.pronto(); this.luzesSinais.comecar()
    // escapamento estoura quando reduz com giro (como no vídeo de referência; som.ts toca os
    // pipocos pela mesma conta): a chama pisca a cada pipoco, mais tempo quanto mais pipocos
    const marcha = c.cambio.marcha
    const pipocos = estouroNaReducao(this.marchaAntes, marcha, c.cambio.rpm, c.def.motor.rpmCorte, velocidade(c))
    if (pipocos) this.chama = 0.06 + 0.07 * pipocos
    this.marchaAntes = marcha
    // e também ao tirar o pé com o giro alto (os pipocos do som.ts) e batendo no limitador
    // (pacote do carro, 24/12): um clarão curto, que pisca
    const gas = c.cambio.gasAntes, giro = c.cambio.rpm / c.def.motor.rpmCorte
    if (this.gasChama > 0.6 && gas < 0.1 && giro > 0.7) this.chama = Math.max(this.chama, 0.18)
    // no limitador, um clarão a cada corte (pelo tempo, não por sorteio a cada quadro)
    if (c.cambio.cortou && Math.sin(this.tempo * 47) > 0.3) this.chama = Math.max(this.chama, 0.04)
    this.gasChama = gas
    this.chama = Math.max(0, this.chama - h)
    // a chama cresce com o clarão e some suave; o tremor é um seno no tempo (antes, sorteio a cada
    // quadro: piscava mais rápido quanto mais quadros por segundo)
    // o nitro aceso (carro.ts `nitroAceso`): a chama fica azul e acesa enquanto ele queima
    const nitro = chamaDoNitro(c, this.tempo)
    const forca = nitro ?? Math.min(1, this.chama / 0.12)
    ;((g.userData.chamas as Mesh[] | undefined) ?? []).forEach((m, k) => {
      const cor = (m.material as MeshBasicMaterial).color, quer = nitro !== null ? CHAMA_NITRO.cor : CORES.chama
      if (cor.getHex() !== quer) cor.setHex(quer)
      // os diamantes de choque (diamantes.ts) acendem no nitro
      const md = m.material as MeshBasicMaterial
      if (md.userData.uNitro) { md.userData.uNitro.value = nitro !== null ? 1 : 0; md.userData.uTempoD.value = this.tempo }
      m.visible = forca > 0.02
      if (m.visible) { const tr = 0.85 + 0.15 * Math.sin(this.tempo * 90 + k * 2.1); m.scale.set((0.5 + 1.1 * forca) * tr, (0.8 + 0.4 * forca) * tr, 0.8 + 0.4 * forca) }
    })
    if (!this.emReplay) this.particulas.vaporDoEscape(c, g, h)
    // as fitas de ar nas pontas da asa, na chuva e rápido (fitas3d.ts)
    this.fitas?.quadro(g, c.def, velocidade(c) * 3.6, !this.emReplay, h, this.camera.position)
    this.fantasma.visible = !!fantasma
    if (fantasma) {
      this.dicaFantasma = projetar(p, fantasma.x, fantasma.y, this.dicaFantasma).i
      this.assentar(this.fantasma, fantasma.x, fantasma.y, fantasma.psi, this.dicaFantasma)
      this.fantasma.position.y += 0.01
    } else this.dicaFantasma = -1
    if (!this.emReplay) this.particulas.marcar(c, i)
    this.particulas.soltarFumaca(c, h, p.z[i])
    this.particulas.soltarFaiscas(c, h, p.z[i])

    // câmera: segue a direção do carro puxada para onde ele anda (a deriva aparece)
    const v = velocidade(c)
    const alvoRumo = c.psi + (v > 3 ? escorrega(c) * EMOCAO.segueDeriva : 0)
    let d = alvoRumo - this.camRumo
    d = Math.atan2(Math.sin(d), Math.cos(d))
    // parado ou devagar a câmera volta logo para trás do carro (manobra, resgate)
    this.camRumo += d * Math.min(1, dt * (EMOCAO.segueRumo + Math.max(0, 6 - v) * 0.5))
    const dentro = this.modoCamera === 3, capo = this.modoCamera === 1 || dentro
    const vista = this.olharTras ? VISTA.tras : c.cambio.re ? VISTA.re : null
    const [atrasBase, alto, frente] = [[6.4, 2.3, 5], [-0.6, CAPO.alto, CAPO.olhaM], [13, 5.5, 4]][dentro ? 1 : this.modoCamera]
    // a câmera sente o carro: acelerando fica para trás, freando chega perto, e na
    // curva escorrega para fora
    this.axS += (c.ax - this.axS) * Math.min(1, h * 3)
    this.ayS += (c.ay - this.ayS) * Math.min(1, h * 3)
    const solta = capo ? 0 : 1
    // com o paraquedas aberto (arrancada) a câmera de trás recua e sobe: o pano fica embaixo do carro na tela, sem tampá-lo
    const pano = capo ? 0 : Math.min(1, (c.paraquedas ?? 0) / ARRANCADA.paraquedas.cda)
    this.panoCam += (pano - this.panoCam) * Math.min(1, h * 2)
    const atras = atrasBase + solta * Math.max(-1.2, Math.min(1.2, this.axS * 0.12)) + this.panoCam * 5
    const cx = Math.cos(this.camRumo), cy = Math.sin(this.camRumo)
    const fora = -solta * Math.max(-0.9, Math.min(0.9, this.ayS * 0.07)) // para o lado de fora da curva
    // relevo: a câmera de trás anda na altura do carro e mira nele sem inclinar junto com
    // a rampa, então a pista à frente aparece subindo ou despencando. A do capô inclina
    // com o carro pela metade (a cabeça do piloto compensa um pouco)
    const zDe = (m: number) => p.z[(i + Math.round(m / PASSO) + p.n * 4) % p.n]
    // A do capô parte da altura do carro (`assentar`, suave). Antes partia de `p.z[i]`, que sobe
    // em degraus de 1 m: na subida a câmera pulava uns 10 cm a cada metro e o capô tremia na
    // tela (dono, 08/12: "convulsões… nas subidas abaixo de 100 km/h").
    const zCarro = g.position.y
    const zCam = capo ? zCarro - p.inclina[i] * atras : p.z[i]
    const zOlha = capo ? zCarro + (zDe(frente) - p.z[i]) * CAPO.rampa : p.z[i]
    const alvo = this.alvoCam.set(c.x - cx * atras - cy * fora, alto + this.panoCam * 2.2 + zCam, -(c.y - cy * atras + cx * fora))
    if (capo) { const cp = Math.cos(c.psi), sp = Math.sin(c.psi); alvo.set(c.x - cp * atras, alto + zCam, -(c.y - sp * atras)) }
    this.camPos.lerp(alvo, capo ? 1 : Math.min(1, dt * 12))
    if (this.camPos.lengthSq() === 0) this.camPos.copy(alvo)
    // depois de um corte a câmera procura onde está a partir do carro (do zero, a busca local podia
    // parar na largada e prender a câmera no muro de lá até o carro voltar: página de comparação, 28/12)
    if (this.dicaCam < 0) this.dicaCam = i
    if (!capo) this.dentroDoMuro(this.camPos)
    this.camera.position.copy(this.camPos)
    // câmera livre: gira a posição de sempre em volta do carro (em zero é a de sempre, sem pulo)
    if (!this.orbitaLivre) { const k = Math.exp(-ORBITA.volta * Math.min(dt, 0.1)); this.orbitaGiro *= k; this.orbitaAlto *= k }
    const orbita = !capo && (Math.abs(this.orbitaGiro) > 1e-3 || Math.abs(this.orbitaAlto) > 1e-3)
    if (orbita) {
      const ox = this.camPos.x - c.x, oz = this.camPos.z + c.y, dist = Math.hypot(ox, oz)
      const a = Math.atan2(oz, ox) + this.orbitaGiro, rente = Math.cos(this.orbitaAlto)
      this.camera.position.set(c.x + Math.cos(a) * dist * rente, this.camPos.y + Math.sin(this.orbitaAlto) * dist, -c.y + Math.sin(a) * dist * rente)
    }
    // tremor: um pouco com a velocidade, muito na zebra e na grama, e o tranco da batida
    this.tempo += h
    RELOGIO_DAS_SALAS.value = this.tempo % 3600 // a TV e quem anda nas salas atrás das janelas (interiores.ts)
    // a borda das vagas do jogador pisca (garagens3d.ts)
    if (this.destaqueVaga) this.destaqueVaga.opacity = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(this.tempo * 4))
    this.tranco = Math.max(0, this.tranco - h * 3)
    const kmh = v * 3.6, rapido = Math.min(1, kmh / 120)
    const amp = this.calma ? 0 : EMOCAO.tremorVel * kmh / 100 + rapido * (EMOCAO.tremorZebra * puloDe(c.def) * this.zebra + EMOCAO.tremorGrama * this.grama) + EMOCAO.tremorBatida * this.tranco * 6 + EMOCAO.tremorRaspa * this.raspa
    const t = this.tempo
    this.camera.position.y += amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 37.3) * 0.4)
    this.camera.position.x += amp * 0.5 * Math.sin(t * 47.1)
    // o empurrão da pancada (BATIDA_3D): uma mola que passa do ponto e volta
    const ck = this.chute, B = BATIDA_3D
    if (ck.vx || ck.vz || ck.x || ck.z || ck.rola || ck.rolaV) {
      const w2 = B.molaCam * B.molaCam, zw = 2 * B.amorteceCam * B.molaCam, hh = Math.min(h, 1 / 30)
      ck.vx += (-w2 * ck.x - zw * ck.vx) * hh; ck.x += ck.vx * hh
      ck.vz += (-w2 * ck.z - zw * ck.vz) * hh; ck.z += ck.vz * hh
      ck.rolaV += (-w2 * ck.rola - zw * ck.rolaV) * hh; ck.rola += ck.rolaV * hh
      if (Math.abs(ck.x) + Math.abs(ck.z) + Math.abs(ck.vx) + Math.abs(ck.vz) + Math.abs(ck.rola) + Math.abs(ck.rolaV) < 1e-3) ck.x = ck.z = ck.vx = ck.vz = ck.rola = ck.rolaV = 0
      if (!this.calma) { this.camera.position.x += ck.x; this.camera.position.z += ck.z }
    }
    const alvoOlhar = capo ? Math.max(-CAPO.cabecaMax, Math.min(CAPO.cabecaMax, c.r * CAPO.cabeca)) : 0
    this.olhar += (alvoOlhar - this.olhar) * Math.min(1, h * CAPO.segue)
    const olhaRumo = capo ? c.psi + this.olhar : this.camRumo
    // girando livre, a mira vai do ponto à frente para o próprio carro
    const noCarro = orbita ? Math.min(1, (Math.abs(this.orbitaGiro) + Math.abs(this.orbitaAlto)) * 3) : 0, ad = frente * (1 - noCarro)
    this.camera.lookAt(c.x + Math.cos(olhaRumo) * ad, (capo ? CAPO.olhaY : 0.9) + zOlha, -(c.y + Math.sin(olhaRumo) * ad))
    // a câmera deita um pouco para dentro da curva
    // (no capô a câmera rola com a carroceria, como a cabeça de quem está dentro: o capô fica
    // parado na tela e o horizonte é que inclina. Antes ela deitava para dentro enquanto o capô
    // rolava para fora, e um lado do capô parecia levantar: dono, 08/12)
    if (!this.calma) this.camera.rotateZ((capo ? -this.rol : Math.max(-0.06, Math.min(0.06, this.ayS / 9.81 * EMOCAO.inclina))) + this.chute.rola)
    // o nitro: o empurrão nas costas vira a visão abrindo (entra rápido, sai devagar)
    const alvoNitro = c.nitroAceso && !this.calma ? 1 : 0
    this.nitroFov += (alvoNitro - this.nitroFov) * Math.min(1, h * (alvoNitro > this.nitroFov ? EMOCAO.nitroEntra : EMOCAO.nitroSai))
    const abre = this.calma ? 0 : Math.min(EMOCAO.fovMax, kmh * EMOCAO.fovPorKmh) + EMOCAO.fovNitro * this.nitroFov
    let fov = EMOCAO.fovBase + abre + (capo ? CAPO.fovExtra : 0)
    // a câmera de fora no olho do piloto (Olhar.cabine, o filme da abertura): o cockpit aparece e anima
    const naCabine = !!this.olharDe?.cabine && !vista
    this.cockpit.visible = (dentro || naCabine) && !vista
    if (this.cockpit.visible) (this.cockpit.userData.painel as PainelDeBordo | undefined)?.atualizar(c, this.tempo, h)
    this.verPorFora(!this.cockpit.visible)
    if (vista) {
      // olhar para trás (Tab) e ré: na frente do carro, mirando nele ou atrás dele
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z0 = p.z[i]
      this.camPos.set(c.x + cp * vista.dist, z0 + vista.alto, -(c.y + sp * vista.dist))
      this.camera.position.copy(this.camPos)
      this.camera.lookAt(c.x + cp * vista.mira, z0 + vista.miraAlto, -(c.y + sp * vista.mira))
      fov = vista.fov
    } else if (dentro) {
      // no banco: o olho anda com o chassi (rolagem, mergulho, rampa) e a cabeça vira para a tangência
      g.updateMatrixWorld(true)
      this.camera.position.copy(this.cockpit.userData.olho as Vector3).applyMatrix4(ch.matrixWorld)
      this.camPos.copy(this.camera.position)
      this.camera.position.y += VISTA.dentro.tremor * amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 37.3) * 0.4)
      ch.getWorldQuaternion(this.q)
      this.camera.quaternion.copy(this.q).multiply(this.qv.setFromEuler(this.eu.set(0, -Math.PI / 2 + this.olhar, 0)))
      this.camera.rotateX(-VISTA.dentro.olhaBaixo)
      ;(this.cockpit.userData.volante as Group).rotation.x = -this.girarVolante(this.volanteNaMao ?? rodaNaTela(c) * 4.5, dt)
      // as mãos, a alavanca e as borboletas (cabine3d.ts); a cabeça sente o tranco da troca
      const tranco = animarCabine(this.cockpit, c, dt, true, this.trocaForcada)
      this.camera.translateZ(-TRANCO_CAMERA.anda * tranco); this.camera.rotateX(-TRANCO_CAMERA.acena * tranco)
      fov = VISTA.dentro.fov + abre * 0.6
    }
    if ((!dentro && !naCabine) || vista) animarCabine(this.cockpit, c, dt, false, this.trocaForcada)
    // guinchado: a câmera sai do carro e mostra o resgate de fora (a da física ficava olhando a
    // pista vazia enquanto o guindaste levava o carro: dono, 09/12)
    const resgate = this.resgates.de(c)
    if (resgate && !vista) {
      fov = this.resgates.filmar(resgate, this.camera, h)
      this.camPos.copy(this.camera.position)
      this.cockpit.visible = false
      this.verPorFora(true)
    }
    // dentro do carro o teto fica a ~8 cm do olho: com o corte de 30 cm da câmera ele sumia e o
    // interior piscava (dono, 09/12: "vendo o teto transparente"). Lá dentro o corte é a 8 cm
    const perto = this.cockpit.visible ? 0.08 : 0.3
    if (Math.abs(this.camera.fov - fov) > 0.05 || this.camera.near !== perto) { this.camera.fov = fov; this.camera.near = perto; this.camera.updateProjectionMatrix() }
    if (this.podio && !this.emReplay) this.olharPodio(h)
    if (this.olharDe) this.porOlhar(this.olharDe, c, dt)
    // bandeiras: apontam para onde o ar vai, esticam com a força e tremulam
    const fa = Math.hypot(this.ar.x, this.ar.y), ang = Math.atan2(this.ar.y, this.ar.x)
    this.bandeiras.forEach((b, k) => {
      b.rotation.y = ang + 0.12 * Math.sin(this.tempo * (3 + fa * 0.6) + k)
      b.rotation.x = 0.25 * Math.sin(this.tempo * (5 + fa) + k * 2)
      b.scale.set(0.35 + 0.65 * Math.min(1, fa / 8), 1, 1)
      b.rotation.z = -(1 - Math.min(1, fa / 6)) * 1.1 // vento fraco: o pano cai
    })
    this.entorno?.quadro(this.tempo, c.x, c.y)
    this.ceuCarregado?.quadro(h)
    if (this.nuvensDeLonge) this.nuvensDeLonge.rotation.y += NUVENS.gira * h
    this.ceu.position.copy(this.camera.position) // o céu acompanha: nunca se chega perto dele
    // no túnel (rodovia) não bate sol nem chove
    const coberto = this.naRodovia ? noTunel(this.pista.comprimento * i / this.pista.n) : 0
    this.luzSol.intensity = this.forcaSol * this.ganhoSol * (1 - 0.7 * coberto)
    const tp = this.pista.tempo, cai = tp?.cai ?? 1
    this.alturaDoEspelho = this.pista.z[i] // o plano do espelho da água: a pista embaixo do carro
    if (this.queda) {
      this.queda.atualizar(h, this.camera.position, this.ar, tp?.forca ?? 0.5, cai)
      this.queda.obj.visible = coberto < 1 && cai > 0
    }
    if (this.parabrisa && this.cockpit.visible) this.parabrisa.atualizar(h, tp?.forca ?? 0.5, coberto > 0.5, cai, v, this.ayS)
    this.chuvaNaPista.quadro(h, this.camera, tp ? tp.molhada : this.spray === SPRAY.chuva ? 1 : 0, tp ? tp.forca * cai : this.spray === SPRAY.chuva ? 0.5 : 0, coberto > 0.5, this.cockpit.visible, this.ar, v, this.ayS)
    if (tp?.roteiro) this.molharAsfalto(tp.molhada)
    // só na câmera de trás do carro: quem cola na traseira não tapa a vista
    const deTras = !capo && !dentro && !vista && !resgate && !this.podio && !this.olharDe
    // a sombra de verdade segue o jogador (Alto) e o facho vivo acende na névoa e no túnel
    this.sombras.quadro(g.position, this.rivais)
    atualizarFarois(this.farolGrupo, { escuro: this.escuro, nevoa: this.nevoa, coberto, chuva: this.chove && cai > 0.05, vivo: NIVEIS[this.nivel].farolVivo }, h)
    ligarSomePerto(deTras ? this.camera.position.distanceTo(g.position) : null, this.camera, this.renderer.domElement.width)
    this.acabamento?.quadro({ vel: v, calma: this.calma || this.emReplay || !!this.olharDe, dt: h, nitro: this.nitroFov, cabine: this.cockpit.visible })
    // as gotas na lente: chovendo, de fora do carro e fora do túnel (de dentro é o para-brisa que molha)
    // a força dos fachos: a água no ar (chuva caindo, névoa) acende o cone; no túnel, o seco
    FACHO.forca.value = FACHO.seco + (this.chove ? (FACHO.chuva - FACHO.seco) * cai * (1 - coberto) : 0) + (this.nevoa ? FACHO.nevoa : 0)
    this.acabamento?.gotasNaLente(this.comGotas && this.chove && !this.cockpit.visible && coberto < 0.5 ? Math.min(1, (tp?.forca ?? 0.6) * cai * 1.3) : 0, v, h)
    // as matrizes da cena uma vez por quadro (30/12): o espelho da chuva, a cena e o retrovisor
    // desenham a mesma cena parada, e o Three percorria a árvore inteira em cada um
    this.scene.updateMatrixWorld()
    this.scene.matrixWorldAutoUpdate = false
    // o rival além do fim da névoa não aparece (a névoa já o apagou): sai do desenho deste quadro
    // (30/12; 5 chamadas por carro, na cena e no retrovisor)
    const nevoa = this.scene.fog as Fog | null, longe = this.longeDaNevoa
    if (nevoa) for (const r of this.rivais) if (r.visible && r.position.distanceToSquared(this.camera.position) > nevoa.far * nevoa.far) { r.visible = false; longe.push(r) }
    for (const o of this.ocultos) if (o.visible) { o.visible = false; longe.push(o) }
    try {
      this.renderizar()
      ligarSomePerto(null)
      if (this.retrovisorLigado && (!this.retroTemporario || performance.now() < this.retroAte) && !vista && !this.podio && !this.emReplay && !this.olharDe) this.retrovisor.desenhar(c, i, this.carro, this.espelhoDesenhou)
      else this.retrovisor.invalidar()
    } finally {
      this.scene.matrixWorldAutoUpdate = true
      for (const r of longe) r.visible = true
      longe.length = 0
    }
  }
  private readonly longeDaNevoa: Object3D[] = []

  /**
   * O cenário de perto da pista como pontos (folga-da-camera.ts), sem os carros nem o céu: o filme da
   * abertura afasta as câmeras dele. Monte depois dos rivais.
   */
  obstaculos(): Obstaculos {
    return Obstaculos.doCenario(this.scene, this.pista, [this.carro, this.fantasma, this.ceu, ...this.rivais])
  }

  /** De dentro a lataria e o piloto somem; no carro aberto a lataria fica: é ela que se vê do banco. */
  private verPorFora(fora: boolean) {
    const aberto = !!(this.cockpit.userData.cabine as Cabine).aberto
    for (const m of this.carro.userData.carroceria as Mesh[]) m.visible = fora || aberto
    mostrarPiloto(this.carro, fora)
  }

  private porOlhar(o: Olhar, c: Carro, dt: number) {
    if (o.cabine && this.cockpit.visible) {
      // no olho do piloto (o mesmo do modo de dentro), mirando em `para`: o volante gira com a mão,
      // a alavanca e as borboletas mexem e a cabeça sente o tranco da troca (cabine3d.ts)
      const ch = this.carro.userData.chassi as Group
      this.carro.updateMatrixWorld(true)
      this.camera.position.copy(this.cockpit.userData.olho as Vector3).applyMatrix4(ch.matrixWorld)
      this.camera.up.set(0, 1, 0)
      this.camera.lookAt(o.para[0], o.para[2], -o.para[1])
      ;(this.cockpit.userData.volante as Group).rotation.x = -this.girarVolante(this.volanteNaMao ?? rodaNaTela(c) * 4.5, dt)
      const tranco = animarCabine(this.cockpit, c, dt, true, this.trocaForcada)
      this.camera.translateZ(-TRANCO_CAMERA.anda * tranco); this.camera.rotateX(-TRANCO_CAMERA.acena * tranco)
      this.verPorFora(false)
      // o teto a ~8 cm do olho: o corte da câmera bem perto (senão o interior pisca)
      if (this.camera.fov !== o.fov || this.camera.near !== 0.06) { this.camera.fov = o.fov; this.camera.near = 0.06; this.camera.updateProjectionMatrix() }
      return
    }
    // de fora (replay ou espectador), o carro do jogador aparece inteiro, mesmo com a câmera de dentro escolhida
    if (this.cockpit.visible) { this.cockpit.visible = false; this.verPorFora(true) }
    this.camera.position.set(o.de[0], o.de[2], -o.de[1])
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(o.para[0], o.para[2], -o.para[1])
    if (o.rol) this.camera.rotateZ(o.rol)
    if (this.camera.fov !== o.fov || this.camera.near !== 0.3) { this.camera.fov = o.fov; this.camera.near = 0.3; this.camera.updateProjectionMatrix() }
  }

  /**
   * Retrovisor: uma câmera no teto olhando para trás desenha numa textura pequena, e a
   * textura vai espelhada num quadro no alto da tela. O próprio carro some nessa vista
   * (senão a asa e o teto tapavam tudo).
   */

  /**
   * Pódio (lote 4): monta os três primeiros na reta, 40 m depois da largada, de frente para
   * quem vem pela pista, e esconde os carros da corrida. A câmera passa a balançar na frente
   * dele (`olharPodio`) até `esconderPodio`.
   */
  mostrarPodio(top: readonly NoPodio[], fim?: Omit<OpcoesFim, "pista" | "leve">) {
    this.esconderPodio()
    // o fim de corrida de cinema (fim-de-corrida.ts, estudo 22): o palco se põe sozinho na pista
    if (fim) {
      const g = montarCerimonia(top, { ...fim, pista: this.pista, leve: this.leve })
      this.scene.add(g)
      this.podio = g; this.podioT = 0
      return
    }
    const p = this.pista, i = Math.round(40 / PASSO) % p.n, h = p.rumo[i]
    const g = montarPodio(top)
    g.position.set(p.x[i], p.z[i], -p.y[i])
    // +z do grupo (a frente do pódio) apontando para a largada: quem olha vem pela pista
    g.rotation.y = Math.atan2(-Math.cos(h), Math.sin(h))
    this.scene.add(g)
    this.podio = g; this.podioT = 0
  }

  esconderPodio() {
    if (!this.podio) return
    ;(this.podio.userData.cerimonia as Cerimonia | undefined)?.destruir()
    this.scene.remove(this.podio); soltar(this.podio)
    this.podio = null
    this.carro.visible = true
    for (const r of this.rivais) r.visible = true
  }

  get noPodio() { return this.podio !== null }

  /** A câmera na frente do pódio, indo e voltando devagar de um lado ao outro; devolve o fov. */
  private olharPodio(h: number) {
    const g = this.podio!, c = PODIO.cam
    this.podioT += h
    const fim = g.userData.cerimonia as Cerimonia | undefined
    if (fim) fim.quadro(this.podioT)
    else animarPodio(g, this.podioT)
    this.carro.visible = false; this.fantasma.visible = false; this.cockpit.visible = false; this.linha.mesh.visible = false
    this.verPorFora(true)
    for (const r of this.rivais) r.visible = false
    if (fim) {
      // a câmera do roteiro (os cortes de cada etapa)
      this.camera.position.copy(fim.de); this.camPos.copy(fim.de)
      this.camera.up.set(0, 1, 0)
      this.camera.lookAt(fim.para)
      if (Math.abs(this.camera.fov - fim.fov) > 0.05 || this.camera.near !== 0.3) { this.camera.fov = fim.fov; this.camera.near = 0.3; this.camera.updateProjectionMatrix() }
      return
    }
    const a = c.balanco * Math.sin(this.podioT * c.vel)
    // um pouco mais longe no começo: a câmera chega perto do pódio nos primeiros segundos
    const d = c.dist + 10 * Math.exp(-this.podioT * 0.8)
    this.camera.position.set(Math.sin(a) * d, c.alto, Math.cos(a) * d).applyMatrix4(g.matrixWorld)
    this.camPos.copy(this.camera.position)
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(this.v3.set(0, g.userData.centro as number, 0).applyMatrix4(g.matrixWorld))
  }

  destruir() {
    this.acabamento?.destruir(); this.acabamento = null
    this.sombras.destruir()
    soltarReflexo(this.renderer)
    this.parabrisa?.destruir()
    this.chuvaNaPista.destruir()
    this.espelho?.destruir(); this.espelho = null
    this.ceuCarregado?.destruir(); this.ceuCarregado = null
    soltar(this.scene)
    this.retrovisor.destruir()
    this.renderer.dispose()
  }

  /**
   * Fim do jogo (voltar ao lobby): além de soltar tudo, devolve o contexto WebGL na hora.
   * Sem isto, cada ida e volta deixa um contexto vivo até a coleta de lixo, e o navegador
   * avisa "too many active WebGL contexts" depois de uns 16. Trocar de pista ou de carro
   * usa `destruir`, que mantém o contexto do mesmo canvas.
   */
  encerrar() {
    this.destruir()
    this.renderer.forceContextLoss()
  }
}

/**
 * A cor do chão como ela sai na tela (a média da textura, com a luz de dia), para o pé dos
 * morros emendar com o plano. Sem canvas (testes), um verde de grama.
 */
/** A copa da caatinga: três bolos achatados e tortos juntos (a copa baixa, larga e falhada). */

function corMedia(t: { image?: unknown }, sol: number): number {
  const cv = t.image as HTMLCanvasElement | undefined, ctx = cv?.getContext?.("2d")
  const d = ctx?.getImageData?.(0, 0, cv!.width, cv!.height)?.data
  if (!d || !d.length) return 0x4f7a38
  let r = 0, g = 0, b = 0, n = 0
  for (let k = 0; k < d.length; k += 4 * 16) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++ }
  const luz = Math.min(1.25, 0.55 + 0.3 * sol)
  return new Color().setRGB(r / n / 255, g / n / 255, b / n / 255, SRGBColorSpace).multiplyScalar(luz).getHex()
}

/**
 * Talhões no plano: cada vértice ganha um tom (células de ~110 m sorteadas entre lavoura
 * amarelada, mato mais escuro, roçado claro e pasto), que vai de nada na beira da pista a cheio
 * a 150 m dela. (`ox`, `oy`): onde o meio do plano caiu, nas coordenadas da física; o plano está
 * em pé antes do `rotation.x`, e o y dele é o y da física.
 */
function talhoes(g: BufferGeometry, p: Pista, neve: boolean, ox: number, oy: number) {
  const P = g.getAttribute("position"), cor = new Float32Array(P.count * 3).fill(1)
  const h = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v) }
  for (let k = 0; k < P.count && !neve; k++) {
    const x = P.getX(k) + ox, y = P.getY(k) + oy, ci = Math.floor(x / 110), cj = Math.floor(y / 110)
    let d2 = Infinity
    for (let i = 0; i < p.n; i += 8) d2 = Math.min(d2, (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2)
    const forca = Math.min(1, Math.max(0, (Math.sqrt(d2) - p.muro - 20) / 150))
    if (!forca) continue
    const v = h(ci, cj), w = h(ci + 17, cj - 9)
    const tom = v < 0.2 ? [1.2, 1.08, 0.58] : v < 0.42 ? [0.66, 0.78, 0.64] : v < 0.58 ? [1.1, 1.1, 0.86] : [0.88 + 0.18 * w, 0.93 + 0.14 * w, 0.88]
    for (let c = 0; c < 3; c++) cor[3 * k + c] = 1 + (tom[c] - 1) * forca
  }
  g.setAttribute("color", new Float32BufferAttribute(cor, 3))
}

/**
 * O que fazia o Three refazer a conta do shader a cada objeto, todo quadro (otimização de 29/12, na
 * Internacional com chuva, Alto): com a cena montada, uma vez.
 * - Transparente de dupla face (alambrado, torcida, faixas): o Three desenhava duas vezes (o verso e
 *   depois a frente) e marcava o material para recompilar nas duas. São peças planas: uma passada
 *   só (`forceSinglePass`) dá a mesma imagem com a metade das chamadas.
 * - Um material usado ao mesmo tempo por malha instanciada e malha comum (ou instanciada com e sem
 *   cor por instância): cada jeito de desenhar fica com a cópia dele do material.
 * A aparência não muda.
 */
export function afinarMateriais(cena: Object3D) {
  const porMat = new Map<Material, Map<string, Mesh[]>>()
  // os carros ficam de fora (o vidro deles não é plano: o verso precisa vir antes)
  const fora = new Set<Material>()
  for (const c of cena.children) if (c.userData.raioRoda !== undefined) c.traverse((o) => { const m = (o as Mesh).material; if (m) for (const x of ([] as Material[]).concat(m)) fora.add(x) })
  cena.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    if (Array.isArray(m.material) || fora.has(m.material)) return
    if (m.material.transparent && m.material.side === DoubleSide) m.material.forceSinglePass = true
    const im = o as InstancedMesh, jeito = im.isInstancedMesh ? (im.instanceColor ? "ic" : "i") : (o as SkinnedMesh).isSkinnedMesh ? "s" : "m"
    let j = porMat.get(m.material)
    if (!j) { j = new Map(); porMat.set(m.material, j) }
    const l = j.get(jeito); if (l) l.push(m); else j.set(jeito, [m])
  })
  let copias = 0
  for (const [mat, jeitos] of porMat) {
    if (jeitos.size < 2) continue
    // o jeito com mais malhas fica com o original; os outros ganham uma cópia cada
    const ordem = [...jeitos.values()].sort((a, b) => b.length - a.length)
    for (const l of ordem.slice(1)) {
      // o `clone` do Three não leva o remendo de shader (rayleigh.ts, a película molhada): vai junto
      const c = mat.clone(); c.onBeforeCompile = mat.onBeforeCompile; c.customProgramCacheKey = mat.customProgramCacheKey
      c.userData = mat.userData
      copias++; for (const m of l) m.material = c
    }
  }
  return copias
}

/** O intervalo do retrovisor para `q` imagens por segundo (com folga para o quadro que chega um pouco antes). */
function msDoRetro(q: number) { return q > 0 ? 1000 / q - 1.5 : 0 }
