// AutoDash V4 — desenho 3D (Three.js, ADR 0016). Só lê o mundo; não muda a física.
//
// Eixos: a física é um plano (x, y) com y para a esquerda. No Three o "para cima"
// é y, então o ponto (x, y) vira (x, altura, -y) e a direção psi vira rotation.y = psi.
// A altura é a da pista (pista.ts `z`, relevo) ou a do terreno (terreno.ts) em volta.
import { linhaDoDRS, retaDoDRS, zonaDeDRS } from "./drs3d"
import { EFEITOS, aquecerEscape, estouroNaReducao, marcasDoPneu, vaporDoEscape } from "./efeitos-carro"
import { definirReflexo, escurecer } from "./reflexo"
import type { PainelDeBordo } from "./painel3d"
import { esquentarFreios } from "./freio3d"
import { type CorDoPainel, PaineisDeBandeira } from "./bandeiras3d"
import {
  AmbientLight, Box3, BoxGeometry, BufferAttribute, Float32BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, IcosahedronGeometry, MeshPhongMaterial, Matrix4, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, Group, HemisphereLight, Euler, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera, PerspectiveCamera, Quaternion, PlaneGeometry, Points, PointsMaterial, Sphere, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { forcaDaBatida, forcaDaRaspa } from "./bordas"
import { type Carro, type CarroDef, G, aderencia, escorrega, fracaoDoLimite, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { soltar } from "./soltar"
import { ligarSomePerto, sumirPerto } from "./some-perto"
import { montarArredores } from "./arredores"
import { type Mancha, direcaoDaSombra, malhaDeManchas, opacidadeDaSombra } from "./cenario-pecas"
import { ambienteDe } from "./ambiente"
import { montarCenario } from "./cenario"
import { Detalhes, type LinhaDaColuna } from "./detalhes3d"
import { Entorno } from "./entorno3d"
import { montarTela } from "./tela3d"
import { lerHora, lerNevoa, misturar } from "./hora"
import { type Clima, TEMPO_FISICA, climaDe, pocasDa } from "./clima"
import { Precipitacao, montarEstacao, quedaDo } from "./estacao3d"
import type { Cabine } from "./cabine3d"
import { mostrarPiloto, vestirPiloto } from "./piloto3d"
import { type VisualPiloto, coresDoPiloto, lerPiloto } from "./traje"
import { ParaBrisaMolhado, type Vidro } from "./parabrisa3d"
import { ALERTA, SEM_SINAIS, type Sinais } from "./sinais"
import { LuzesSinais } from "./sinais3d"
import { acenderFreio, montarCarro, montarCockpit, orientarSombra, pintar, posarRodas } from "./modelo"
import { type NoPodio, PODIO, animarPodio, montarPodio } from "./podio"
import { type OuvirPlateia, animoDaPlateia, pertoDaPlateia } from "./plateia"
import { VISUAL_PADRAO, type VisualCarro, coresDe, normalizarVisual } from "./visual"
import { PASSO, type Pista, pontoLateral, projetar } from "./pista"
import { PIT, type Pit, entre, naFrenteDasGaragens, naGaragem, portaDasGaragens, recuoDo } from "./pit"
import { amassarCarro } from "./amassado"
import { Bandeirada, type CarroNoBox, EQUIPE, EquipeDoBox, type SomDaEquipe } from "./equipe3d"
import { Torcida, assentosDaCena } from "./torcida3d"
import { type CoresMinhas, GARAGEM_3D, montarGaragens } from "./garagens3d"
import { CAMINHAO, CaminhaoIndo, GUINCHO_3D, type Quebra, RAIO_RODA_GUINCHO, montarBraco, montarGuincho, posarGuincho, poseDoGuincho } from "./guincho3d"
import { type Dano, ativo, destruido } from "./dano"
import { texAsfalto, texBeiraDeNeve, texBrita, texDoChao, texLamaDeNeve, texPoca } from "./texturas"
import { type Terreno, montarTerreno } from "./terreno"
import { noTunel } from "./marcos-rodovia"
import { ALTURA_LUZ, DesenhoTransito, RAIO_RODA } from "./trafego3d"
import { ARRANCADA, PISTA_ARRANCADA } from "./arrancada"
import { DesenhoBloqueios } from "./bloqueios3d"
import type { Bloqueios } from "./bloqueios"
import type { Olhar } from "./camera-replay"
import type { Policia } from "./policia"
import { type CarroTransito, PISTA_RODOVIA, TRANSITO, sinaisDoTransito } from "./trafego"
import { lerVia } from "./salvos"
import { type CenaArrancada, type EstadoArvore, montarArrancada, posarParaquedas } from "./cenario-arrancada"
import { BrilhoRivais, fachoAlto, farois, haloDeFarol } from "./farois3d"
import { TOM_ASFALTO, alturaNaPista, faixa, gradePintada, parede, peDoMuro, quadriculado } from "./fitas-da-pista"
import { placa, rotulo } from "./placas3d"

/** A pintura da área de escape: a faixa azul colada na zebra e a vermelha depois (m e cor). */
const ESCAPE_PINTURA = { azul: 2.2, vermelho: 1.6, corAzul: 0x2f5fb3, corVermelho: 0xc23a32 }

export const COR = {
  grama: 0x4f8a3c, asfalto: 0x5a5d63, linha: 0xf1f1f1, zebraA: 0xd92b2b, zebraB: 0xf4f4f4,
  muro: 0xd8d8d8, muroFaixa: 0x1d4ed8,
  tronco: 0x6b4423, copa: 0x2f6b2f, placa: 0xfacc15, marca: 0x111111,
}

/** O asfalto molhado do "Vai chover" com a pista encharcada (o mesmo da chuva). */
const ASFALTO_MOLHADO = { cor: new Color(0x80868e), brilho: new Color(0x5a6068) }
/** O que as rodas levantam (spray) na chuva e na neve, em cor RGB 0..1. */
const SPRAY = { chuva: [0.78, 0.8, 0.84], neve: [0.95, 0.96, 0.98] } as const

/** Teto de carros com sinal ligado ao mesmo tempo, e m da câmera até onde os do trânsito aparecem. */
const CARROS_COM_SINAL = 64, SINAL_LONGE = 260

/** m da câmera até onde o facho no chão de um rival aparece. */
const FACHO_PERTO = 90

/** Suspensão só de desenho: quanto a carroceria inclina por g e a mola que a leva até lá. */
// rolagem 4°/g → 2,5°/g (08/12): carro esportivo rola uns 1,5–3°/g; com 4° parecia um sedã mole
const SUSPENSAO = { rolagemPorG: 2.5 * Math.PI / 180, arfagemPorG: 2.2 * Math.PI / 180, mola: 11, amortece: 0.45 }

/** Um passo `h` s da mola de desenho (frequência `w`, amortecimento `z`): [ângulo, velocidade]. */
function mola(ang: number, vel: number, alvo: number, w: number, z: number, h: number): [number, number] {
  vel += (w * w * (alvo - ang) - 2 * z * w * vel) * h
  return [ang + vel * h, vel]
}

/** A aceleração (m/s²) virada em ângulo de desenho por g, até 1,6 g. */
const porG = (a: number, k: number) => Math.max(-1.6, Math.min(1.6, a / 9.81)) * k

/** Um guincho em cena: o roteiro, as peças e o estado das rodas e das molas da carroceria. */
interface RegGuincho {
  q: Quebra; t0: number; caminhao: Group; braco: Mesh; cabo: Mesh; indo?: CaminhaoIndo; tAnt?: number
  giro: number; rol: number; rolV: number; arf: number; arfV: number
}

const MARCAS = 2400 // quadriláteros de marca de pneu (anel)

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
export const MURO_BOX = { alto: 1.15, tela: 3.2 }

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
  // `cada`: o espelho é redesenhado a cada 2 quadros (no outro fica a imagem anterior);
  // `longe`/`miudo`: na passada dele some o que tem raio < 25 m e está a mais de 300 m.
  // Baixar o `far` para 300 m tirava mais chamadas, mas apagava os morros (16% dos
  // pixels do espelho); assim muda 0,02% (estudos-v5/04-otimizacao.md, passo 2).
  retrovisor: { largura: 0.3, topo: 0.012, fov: 18, aspecto: 4, px: 512, alto: 1.15, borda: 3, cada: 2, longe: 300, miudo: 25 },
}

const CAPO = { alto: 1.4, olhaM: 38, olhaY: 0.45, fovExtra: 8, cabeca: 0.35, cabecaMax: 0.3, segue: 4, rampa: 0.5 }

const EMOCAO = {
  tremorVel: 0.006, tremorZebra: 0.09, tremorGrama: 0.13, tremorBatida: 0.05, // m
  fovBase: 60, fovPorKmh: 0.07, fovMax: 18,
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

/**
 * Linha de corrida pintada na pista. A cor diz o que fazer agora, pela velocidade
 * de quem joga: verde dá para ir, amarelo é frear logo, vermelho é frear já (a freada
 * que falta para chegar à velocidade daquele trecho passa do que o pneu dá). Some
 * atrás do carro e esmaece longe.
 */
// vermelho a 60% da freada possível: sobra margem para o tempo de reação (no vídeo da
// rodada 5, com o vermelho a 85%, quem freava no vermelho ainda entrava rápido)
// `fator`: fração da aderência na velocidade de cada trecho. 0,92 sem vento passava limpo;
// com o vento do jogo o piloto dos testes a 92% (e até a 89%) escapava de frente no
// Curvão com vento a favor (a asa perde carga). A 88% fez 8 voltas limpas.
const LINHA = { largura: 1.3, alcance: 380, some: 260, freadaBoa: 0.35, freadaLimite: 0.6, fator: 0.88 }

export class Cena3D {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(62, 16 / 9, 0.3, 2500)
  private carro: Group
  private fantasma: Group
  private marcas: BufferGeometry
  private marcaIdx = 0
  private linhaCor!: BufferAttribute
  private linhaVel!: Float64Array // m/s alvo em cada metro da linha
  private linhaMesh!: Mesh
  linhaVisivel = true
  // emoção: o chão sob as rodas e a batida do quadro (vêm do jogo, em sentir())
  private zebra = 0; private grama = 0; private tranco = 0; private tempo = 0
  private panoCam = 0 // 0..1: o paraquedas aberto afasta a câmera de trás
  private fumaca!: Points
  private fumacaVida = new Float32Array(EMOCAO.fumaca)
  private fumacaTom = new Float32Array(EMOCAO.fumaca * 3) // cinza da fumaça ou bege da poeira de brita
  private brita = 0
  private fumacaVel = new Float32Array(EMOCAO.fumaca * 3)
  private fumacaIdx = 0
  private fumacaSobra = 0
  private faiscas!: Points
  private faiscaVida = new Float32Array(EMOCAO.faiscas)
  private faiscaVel = new Float32Array(EMOCAO.faiscas * 3)
  private faiscaIdx = 0
  private faiscaSobra = 0
  /** 0 faísca do muro, 1 pedrinha da brita, 2 faísca do assoalho: a cor, o tamanho e o quique mudam. */
  private faiscaTipo = new Uint8Array(EMOCAO.faiscas)
  private assoalho = 0; private assoalhoSobra = 0 // a prancha raspando no chão (efeitos-carro.ts)
  private pedras = 0; private pedraSobra = 0
  /** Fração da fumaça de cada partícula (o vapor do escape é quase transparente). */
  private fumacaAlfa = new Float32Array(EMOCAO.fumaca).fill(1)
  private calor = 0; private vaporSobra = 0; private gas = 0 // o escape quente (efeitos-carro.ts)
  private escapeMundo = new Vector3()
  /** A zona de DRS desta pista (amostras da linha e do fim da reta), ou null: o jogo toca o clack. */
  zonaDRS: { linha: number; fim: number } | null = null
  private raspa = 0 // 0..1 raspando no muro neste quadro
  private batidaNova = 0 // 0..1 da batida ainda não transformada em faísca
  private contatoMuro: { x: number; y: number } | null = null
  private ultimaRoda: ({ x: number; y: number; z: number } | null)[] = [null, null, null, null]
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
  modoCamera = 0 // 0 atrás, 1 capô, 2 longe, 3 dentro
  olharTras = false // Tab segurado: vê o carro de frente
  /**
   * Câmera livre (pacote 3, dono 20/12: "câmera livre quando aperta o botão direito, igual o
   * Roblox"): segurando o botão direito, o mouse gira a câmera de fora em volta do carro
   * (`orbitaGiro`, rad em volta; `orbitaAlto`, rad para cima). Soltou, ela volta para trás do
   * carro em ~1 s. Na câmera do capô e na de dentro, nada muda.
   */
  orbitaLivre = false
  /** Câmera calma (acessibilidade, pacote 3): sem tremida, sem deitar nas curvas e sem abrir a visão com a velocidade. */
  calma = false
  private orbitaGiro = 0
  private orbitaAlto = 0
  /** O mouse andou (px) com o botão direito apertado. */
  girarLivre(dx: number, dy: number) {
    this.orbitaGiro = Math.atan2(Math.sin(this.orbitaGiro - dx * ORBITA.porPx), Math.cos(this.orbitaGiro - dx * ORBITA.porPx))
    this.orbitaAlto = Math.max(ORBITA.altoMin, Math.min(ORBITA.altoMax, this.orbitaAlto + dy * ORBITA.porPx))
  }
  retrovisorLigado = true
  private cockpit: Group
  private retro = new PerspectiveCamera(VISTA.retrovisor.fov, VISTA.retrovisor.aspecto, 0.3, 900)
  private retroAlvo = new WebGLRenderTarget(VISTA.retrovisor.px, VISTA.retrovisor.px / VISTA.retrovisor.aspecto)
  private retroCena = new Scene()
  private retroCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private retroQuadro = 0
  private retroValido = false // a textura tem uma imagem recente (senão redesenha já)
  /** Peças paradas e pequenas do cenário (centro e raio no mundo), para o espelho pular as longe. */
  private miudos: { o: Object3D; x: number; y: number; z: number; r: number }[] = []
  private escondidos: Object3D[] = []
  private tela = new Vector2()
  private q = new Quaternion(); private qv = new Quaternion(); private eu = new Euler()
  private v3 = new Vector3()
  escala = 1     // resolução interna (cai sozinha se o quadro pesar)
  private pista: Pista
  private ceu: Mesh
  private def: CarroDef
  private rivais: Group[] = []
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
  /** O material da borda das vagas do jogador (pisca). */
  private destaqueVaga: MeshBasicMaterial | null = null
  /**
   * A pit lane (pit.ts): o asfalto na faixa de grama da reta dos boxes, a mureta entre as
   * linhas do limitador, as duas linhas brancas e o box amarelo onde o carro para.
   */
  private pitLane(s: Scene, p: Pista, pit: Pit, asfalto: MeshLambertMaterial | MeshPhongMaterial, vc: <M extends MeshLambertMaterial | MeshBasicMaterial | MeshPhongMaterial>(m: M) => M, doJogador: number, [muroA, muroB]: readonly [number, number], minhas: CoresMinhas) {
    const passo = p.comprimento / p.n, sDe = (i: number) => i * passo
    const no = (a: number, b: number) => (i: number) => entre(sDe(i), a, b)
    const L = pit.lado, fora = p.muro - 0.4
    // o mesmo tom do asfalto da pista (a textura sozinha, sem a cor por vértice, sai clara)
    const tom = TOM_ASFALTO
    s.add(new Mesh(faixa(p, L * p.meia, L * fora, 0.006, no(pit.entra, pit.sai), tom), asfalto))
    // borda branca da pit lane e linha tracejada da entrada e da saída (o caminho em diagonal)
    const branco = new MeshBasicMaterial({ color: COR.linha })
    s.add(new Mesh(faixa(p, L * (fora - 0.25), L * (fora - 0.05), 0.02, no(pit.entra, pit.sai)), branco))
    const tracejado = (a: number, b: number) => (i: number) => no(a, b)(i) && Math.floor(i / 3) % 2 === 0
    for (const [a, b] of [[pit.entra, pit.limita], [pit.funde, pit.sai]]) {
      const dentroDe = (i: number) => {
        // a borda da pit lane vem da beira da pista até a mureta (entrada) e volta (saída)
        const k = Math.max(0, Math.min(1, (sDe(i) - a) / (b - a)))
        return p.meia + (a === pit.entra ? k : 1 - k) * (pit.mureta - p.meia)
      }
      const geo = faixa(p, L * p.meia, L * (p.meia + 0.2), 0.022, tracejado(a, b))
      // puxa cada ponto da linha para a borda inclinada: a faixa sai reta e é deslocada por amostra
      const pos = geo.getAttribute("position")
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v), z = -pos.getZ(v)
        const pr = projetar(p, x, z, Math.round(a / passo)), alvo = dentroDe(pr.i) - p.meia
        const nx = -Math.sin(p.rumo[pr.i]) * L, ny = Math.cos(p.rumo[pr.i]) * L
        pos.setX(v, x + nx * alvo); pos.setZ(v, -(z + ny * alvo))
      }
      s.add(new Mesh(geo, branco))
    }
    // o recuo na frente das garagens: o chão de asfalto até as portas e o muro em diagonal nas pontas
    const recuo = (i: number) => recuoDo(pit, sDe(i)), noRecuo = (i: number) => recuo(i) > 0
    s.add(new Mesh(faixa(p, L * (fora - 0.05), (i) => L * (p.muro + recuo(i) + 0.3), 0.006, noRecuo, tom), asfalto))
    // (entre uma garagem e outra, no vão, o muro também)
    s.add(new Mesh(parede(p, (i) => L * (p.muro + recuo(i)), 0.9, (i) => (Math.floor(i / 8) % 2 ? muroA : muroB), (i) => noRecuo(i) && !naGaragem(pit, sDe(i))), vc(new MeshLambertMaterial({ side: DoubleSide }))))
    // linhas do limitador (de lado a lado da pit lane) e as garagens com as vagas (lote 4)
    for (const lin of [pit.limita, pit.libera]) s.add(new Mesh(faixa(p, L * pit.dentro, L * fora, 0.024, no(lin - 0.6, lin + 0.6)), branco))
    // a equipe de cada garagem e o fiscal da bandeirada (equipe3d.ts)
    this.equipe = new EquipeDoBox(p, pit, doJogador, s, minhas)
    this.bandeirada = new Bandeirada(p, pit)
    s.add(this.bandeirada.grupo)
    const garagens = montarGaragens(p, pit, doJogador, minhas)
    this.destaqueVaga = (garagens.userData.destaque as MeshBasicMaterial | undefined) ?? null
    s.add(garagens)
    // o muro do box: concreto com faixas vermelhas e brancas, do limitador até o fim da faixa de
    // aceleração, com a tela de proteção por cima, como nos autódromos (dono, 16/12: "separação
    // entre a pista e os boxes maior, para garantir que ninguém se bata")
    const concreto = vc(new MeshLambertMaterial({ side: DoubleSide })), trecho = no(pit.limita, pit.funde - 2)
    s.add(new Mesh(parede(p, L * (pit.mureta - PIT.meiaMureta), MURO_BOX.alto, (i) => (Math.floor(i / 4) % 2 ? 0xd92b2b : 0xeef0f2), trecho), concreto))
    s.add(new Mesh(parede(p, L * (pit.mureta + PIT.meiaMureta), MURO_BOX.alto, () => 0xc9cdd3, trecho), concreto))
    s.add(new Mesh(parede(p, L * pit.mureta, MURO_BOX.tela, () => 0x9aa1ab, trecho), new MeshBasicMaterial({ color: 0x9aa1ab, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false })))
    // os postes da tela, a cada 6 m
    const postes: BufferGeometry[] = []
    for (let i = 0; i < p.n; i += Math.max(1, Math.round(6 / passo))) {
      if (!trecho(i)) continue
      const q = pontoLateral(p, i, L * pit.mureta)
      postes.push(new BoxGeometry(0.08, MURO_BOX.tela, 0.08).translate(q.x, p.z[i] + MURO_BOX.tela / 2, -q.y))
    }
    if (postes.length) s.add(new Mesh(mergeGeometries(postes, false)!, new MeshLambertMaterial({ color: 0x5b6169 })))
  }

  /** Chuva ou neve: as rodas levantam água ou neve (spray) andando rápido. */
  private spray: readonly [number, number, number] | null = null
  /** "Vai chover": o asfalto e as poças que acompanham a pista molhada (null nos outros tempos). */
  private asfaltoQueMolha: MeshPhongMaterial | null = null
  private pocasQueMolham: Mesh | null = null
  private luzSol!: DirectionalLight
  private forcaSol = 0
  private naRodovia = false

  /**
   * Gráficos leves (opcoes.ts `Graficos`): no máximo 1 pixel por pixel de tela (o 1,5 de sempre
   * num celular de tela densa são 2,25 vezes os pixels) e um terço da torcida.
   */
  readonly leve: boolean
  private get tetoPixel() { return Math.min(window.devicePixelRatio || 1, this.leve ? 1 : 1.5) }

  constructor(canvas: HTMLCanvasElement, pista: Pista, def: CarroDef, visual: VisualCarro = VISUAL_PADRAO, clima: Clima = climaDe(), leve = false) {
    this.pista = pista
    this.def = def
    this.leve = leve
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    this.renderer.setPixelRatio(this.tetoPixel)
    // a hora e a névoa do lobby (hora.ts): só desenho, lidas ao montar a cena
    const s = this.scene, amb = ambienteDe(pista, lerHora(), lerNevoa(), clima)
    s.background = new Color(amb.horizonte)
    s.fog = new Fog(amb.horizonte, amb.neblina[0], amb.neblina[1])
    s.add(new HemisphereLight(amb.ceuLuz, amb.chaoLuz, amb.hemisferio), new AmbientLight(0xffffff, amb.ambiente))
    const sol = new DirectionalLight(amb.sol.cor, amb.sol.forca); sol.position.set(...amb.sol.pos); s.add(sol)
    this.luzSol = sol; this.forcaSol = amb.sol.forca
    this.sol = amb.sol.pos

    // chão, asfalto, linhas, zebras, muro
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    const neve = clima.tempo === "neve", chuva = clima.tempo === "chuva"
    // "Vai chover" (clima.ts): céu nublado, e a chuva, o asfalto molhado e as poças vêm e vão com a pista
    const muda = !!clima.muda
    const texChao = texDoChao(amb, clima)
    const grama = texChao(); grama.anisotropy = aniso
    // o que os carros refletem: o céu, os morros e o chão desta pista (reflexo.ts)
    const corChao = corMedia(grama, amb.sol.forca)
    definirReflexo({ zenite: amb.zenite, horizonte: amb.horizonte, morro: amb.morro, chao: escurecer(corChao, 0.7) })
    // com relevo, o terreno em volta acompanha a pista e o plano fica embaixo, no horizonte
    this.terreno = montarTerreno(pista, grama, amb.vales?.(pista) ?? [])
    // a neve devolve quase toda a luz: com o sol fraco do céu fechado ficava cinza-barro; um
    // brilho próprio (a mesma textura) a deixa branca sem apagar o relevo pintado
    const brilhoDaNeve = (m: MeshLambertMaterial) => { if (neve) { m.emissive.setHex(0x8a919b); m.emissiveMap = m.map } return m }
    // o plano ganha manchas grandes de pasto, roçado e lavoura (dono, 16/12: "o fundo fundo é
    // aquele verde plano eterno"): a cor por vértice escurece ou amarela a textura em talhões de
    // ~100 m, mais forte longe da pista (perto ela fica como era)
    const chao = new Mesh(new PlaneGeometry(6000, 6000, 90, 90), brilhoDaNeve(new MeshLambertMaterial({ map: grama, vertexColors: true })))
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
      s.add(this.terreno.malha)
    }
    // a faixa até o muro: com relevo, a grama anda junto com a pista (o terreno, de malha mais
    // grossa, fica um palmo abaixo e não fura o chão nos grampos); sem relevo ela é o plano, e
    // só a neve pede a faixa (a lama pisada da beira)
    if (this.terreno.malha || neve) {
      const tex = (neve ? texLamaDeNeve : texChao)(); tex.anisotropy = aniso; tex.repeat.set(1 / 24, 1 / 24)
      const mat = new MeshLambertMaterial({ map: tex })
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * pista.meia, lado * (pista.muro + 0.3), this.terreno.malha ? -0.01 : -0.008), mat))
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
    s.add(new Mesh(faixa(pista, -m, m, 0, undefined, TOM_ASFALTO), matAsfalto))
    if (chuva || neve || muda) this.pocas(s, pista, amb.horizonte, neve)
    if (neve) {
      const beira = new MeshBasicMaterial({ map: texBeiraDeNeve(), transparent: true, depthWrite: false, color: 0xe8edf2 })
      for (const lado of [-1, 1]) s.add(new Mesh(faixa(pista, lado * (m - 1.1), lado * (m + 0.02), 0.018), beira))
    }
    for (const lado of [-1, 1]) {
      s.add(new Mesh(faixa(pista, lado * (m - 0.35), lado * (m - 0.15), 0.01), new MeshBasicMaterial({ color: COR.linha })))
      // zebra nas curvas: por dentro e por fora, 3 m de cada cor
      const naCurva = (i: number) => Math.abs(pista.k[i]) > 1 / 400
      s.add(new Mesh(faixa(pista, lado * m, lado * (m + 1.1), 0.015, naCurva, (i) => (Math.floor(i / 3) % 2 ? COR.zebraA : COR.zebraB)), vc(new MeshLambertMaterial())))
      // caixa de brita por fora das curvas que a pista pede, do fim da zebra até o muro
      if (pista.brita.some((b) => b === lado)) {
        const brita = texBrita(); brita.anisotropy = aniso
        s.add(new Mesh(faixa(pista, lado * (m + 1.1), lado * (pista.muro - 0.2), 0.012, (i) => pista.brita[i] === lado), new MeshLambertMaterial({ map: brita })))
      }
      // área de escape asfaltada (pista.ts ESCAPE): asfalto do fim da zebra até o muro, com a faixa
      // azul colada na zebra e a vermelha logo depois, como nos circuitos de F1 de hoje
      if (pista.escape.some((e) => e === lado)) {
        const noEscape = (i: number) => pista.escape[i] === lado
        const z0 = m + 1.1, z1 = pista.muro - 0.2
        s.add(new Mesh(faixa(pista, lado * z0, lado * z1, 0.011, noEscape, TOM_ASFALTO), matAsfalto))
        const pinta = vc(new MeshLambertMaterial())
        const azul = Math.min(z1, z0 + ESCAPE_PINTURA.azul), vermelho = Math.min(z1, azul + ESCAPE_PINTURA.vermelho)
        s.add(new Mesh(faixa(pista, lado * z0, lado * azul, 0.013, noEscape, () => (neve ? 0x8fa6c4 : ESCAPE_PINTURA.corAzul)), pinta))
        if (vermelho > azul) s.add(new Mesh(faixa(pista, lado * azul, lado * vermelho, 0.013, noEscape, () => (neve ? 0xc49a9a : ESCAPE_PINTURA.corVermelho)), pinta))
      }
      const [muroA, muroB] = amb.muro ?? [COR.muro, COR.muroFaixa]
      // na frente das garagens (pit.ts) o muro dá lugar a elas (a física segue com ele: é a porta)
      const passo = pista.comprimento / pista.n
      const semMuro = pista.pit?.lado === lado ? (i: number) => !naFrenteDasGaragens(pista.pit, i * passo, lado, 0) : undefined
      s.add(new Mesh(parede(pista, lado * pista.muro, 0.9, (i) => (Math.floor(i / 8) % 2 ? muroA : muroB), semMuro), vc(new MeshLambertMaterial({ side: DoubleSide }))))
    }
    if (pista.pit) this.pitLane(s, pista, pista.pit, matAsfalto, vc, normalizarVisual(visual).equipe, amb.muro ?? [COR.muro, COR.muroFaixa], coresDe(normalizarVisual(visual)))
    // a reta de arrancada tem o desenho dela (cenario-arrancada.ts): sem o quadriculado, o pórtico e as placas de freada
    const naArrancada = pista.def.id === PISTA_ARRANCADA.id, naRodovia = pista.def.id === PISTA_RODOVIA.id
    if (naArrancada) this.arrancada = montarArrancada(s, pista)
    this.naRodovia = naRodovia
    if (naRodovia) this.pintarRodovia(s)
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
    for (const c of naArrancada || naRodovia ? [] : pista.curvas) {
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
    const cen = montarCenario(s, pista, this.terreno.altura, amb, corChao)
    this.ceu = cen.ceu; this.bandeiras = cen.bandeiras
    // placas no muro, arquibancadas nas curvas lentas, tendas e postos de fiscal (arredores.ts)
    // as garagens recuadas (pit.ts) ocupam o que era mato atrás do muro: ali não nasce nada
    const pit = pista.pit, fundoGaragens = portaDasGaragens(pista) + GARAGEM_3D.fundo + 4
    const naGaragem = (x: number, y: number) => { if (!pit) return false; const pr = projetar(pista, x, y); return naFrenteDasGaragens(pit, pr.s, pr.lado) && Math.abs(pr.lado) < fundoGaragens }
    const evitarCen = (x: number, y: number) => cen.evitar(x, y) || naGaragem(x, y)
    const arredor0 = montarArredores(s, pista, amb, this.terreno.altura, evitarCen)
    // paddock, estacionamentos, torres de TV, telões, roda-gigante e helicóptero (entorno3d.ts)
    this.entorno = naArrancada || naRodovia ? null : new Entorno(s, pista, amb, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor0(x, y), normalizarVisual(visual).equipe)
    // a capa de neve do muro e a TecPro só onde há muro (na frente das garagens não)
    const passoMuro = pista.comprimento / pista.n
    const temMuro = (i: number, lado: number) => pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passoMuro, lado, 0)
    // salsichas, TecPro, coluna de posições, direção de prova, centro médico e passarela (detalhes3d.ts)
    this.detalhes = naArrancada || naRodovia ? null
      : new Detalhes(s, pista, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor0(x, y) || (this.entorno?.ocupa(x, y) ?? false), temMuro, pista.def.id === "serra-longa")
    const arredor = (x: number, y: number) => arredor0(x, y) || (this.entorno?.ocupa(x, y) ?? false) || (this.detalhes?.ocupa(x, y) ?? false)
    // a estação: bonecos e montes de neve, folhas caídas, canteiros (estacao3d.ts)
    const daEstacao = montarEstacao(s, pista, clima, this.terreno.altura, (x, y) => evitarCen(x, y) || arredor(x, y), temMuro)
    const evitar = (x: number, y: number) => evitarCen(x, y) || arredor(x, y) || daEstacao(x, y)
    this.arvores(s, amb.arvores, amb.copa, evitar, amb.alcanceArvores, cen.manchas, amb.sol.pos, amb.arvore, amb.copas, neve)
    // a torcida de todas as arquibancadas e da grade: uma malha, animada no shader (torcida3d.ts)
    const assentos = assentosDaCena(s).filter((_, k) => !leve || k % 3 === 0)
    if (assentos.length) { this.torcida = new Torcida(assentos, pista, 31, clima); s.add(this.torcida.malha) }
    const queda = muda ? "chuva" : quedaDo(clima)
    if (queda) this.queda = new Precipitacao(s, queda, !!amb.escuro)
    this.spray = chuva || muda ? SPRAY.chuva : neve ? SPRAY.neve : null
    // sombras pintadas (estudo 05, passos 2 e 3): árvores, pneus e passarela numa malha só,
    // e a faixa escura ao pé do muro em outra (sem shadow map)
    const opac = opacidadeDaSombra(amb)
    if (cen.manchas.length) s.add(malhaDeManchas(cen.manchas, opac))
    const pe = new Mesh(peDoMuro(pista, Math.min(0.5, opac * 0.9)), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    pe.renderOrder = -1
    s.add(pe)
    if (!naArrancada && !naRodovia) { this.portico(s); this.paineis = new PaineisDeBandeira(this.pista); s.add(this.paineis.grupo) }
    // a tela de proteção em cima do muro (tela3d.ts), menos na frente das garagens
    if (!naArrancada && !naRodovia) {
      const passoTela = pista.comprimento / pista.n, L = pista.comprimento
      // a abertura do fiscal da bandeirada (equipe3d.ts): ele sobe no muro do lado oposto aos boxes
      const doFiscal = (i: number, lado: number) => !!pista.pit && lado === -pista.pit.lado && Math.abs(((i * passoTela + EQUIPE.antesDaLinha + L / 2) % L) - L / 2) < 2.5
      s.add(montarTela(pista, (i, lado) => (pista.pit?.lado !== lado || !naFrenteDasGaragens(pista.pit, i * passoTela, lado, 0)) && !doFiscal(i, lado), Math.min(8, this.renderer.capabilities.getMaxAnisotropy())))
    }

    // marcas de pneu (anel de quadriláteros, preenchido conforme o carro escorrega)
    this.marcas = new BufferGeometry()
    const pos = new Float32Array(MARCAS * 4 * 3)
    this.marcas.setAttribute("position", new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage))
    const idx: number[] = []
    for (let q = 0; q < MARCAS; q++) idx.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3)
    this.marcas.setIndex(idx)
    const mm = new Mesh(this.marcas, new MeshBasicMaterial({ color: COR.marca, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
    mm.frustumCulled = false
    mm.renderOrder = -1 // no chão, antes da sombra dos carros
    s.add(mm)

    this.montarLinha(def)
    this.montarFumaca(s)
    this.montarFaiscas(s)

    this.fantasma = montarCarro(def, VISUAL_PADRAO, "fantasma"); this.fantasma.visible = false
    this.carro = montarCarro(def, visual, "jogador")
    this.escuro = !!amb.escuro
    this.facho = fachoAlto(def, this.escuro); this.carro.add(this.facho)
    this.luzesSinais = new LuzesSinais(CARROS_COM_SINAL, haloDeFarol(), this.escuro); s.add(this.luzesSinais.grupo)
    if (amb.escuro) this.carro.add(farois(def)) // à noite, o facho dos faróis no chão (estudo 01, mais vida)
    vestirPiloto(this.carro, coresDoPiloto(lerPiloto(), coresDe(visual)))
    this.cockpit = montarCockpit(def); this.cockpit.visible = false
    ;(this.carro.userData.chassi as Group).add(this.cockpit)
    // na chuva e na neve, de dentro: as gotas (ou flocos) no vidro e o limpador (parabrisa3d.ts)
    const vidro = this.cockpit.userData.parabrisa as Vidro | null
    if ((chuva || neve || muda) && vidro) { this.parabrisa = new ParaBrisaMolhado(vidro, neve, !!amb.escuro); this.parabrisa.grupo.visible = true; this.cockpit.add(this.parabrisa.grupo) }
    // retrovisor: a imagem de trás num quadro preto, espelhada (o que está à esquerda fica à esquerda)
    this.retroAlvo.texture.colorSpace = SRGBColorSpace
    this.retroAlvo.texture.repeat.x = -1; this.retroAlvo.texture.offset.x = 1
    const bordaRetro = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ color: 0x0b0b0c }))
    const espelho = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: this.retroAlvo.texture })); espelho.position.z = -0.1
    bordaRetro.position.z = -0.5
    this.retroCena.add(bordaRetro, espelho)
    this.retroCena.userData.espelho = espelho
    this.acharMiudos()
    s.add(this.fantasma, this.carro)
  }

  /** Lista o cenário parado e pequeno (antes de entrarem carros, linha e partículas). */
  private acharMiudos() {
    const s = this.scene, esfera = new Sphere()
    s.updateMatrixWorld(true)
    s.traverse((o) => {
      const m = o as Mesh
      if (!m.isMesh || (o as InstancedMesh).isInstancedMesh || !o.frustumCulled || o === this.ceu || o === this.linhaMesh) return
      const g = m.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      esfera.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld)
      if (esfera.radius < VISTA.retrovisor.miudo) this.miudos.push({ o, x: esfera.center.x, y: esfera.center.y, z: esfera.center.z, r: esfera.radius })
    })
  }

  private montarLinha(def: CarroDef) {
    const p = this.pista, t = linhaGuardada(p), N = p.n
    this.linhaVel = perfilGuardado(t, def, LINHA.fator)
    const pos = new Float32Array(N * 2 * 3), idx: number[] = []
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N
      const dx = t.x[b] - t.x[a], dy = t.y[b] - t.y[a], l = Math.hypot(dx, dy) || 1
      const ox = -dy / l * LINHA.largura / 2, oy = dx / l * LINHA.largura / 2
      const h = p.z[i] + 0.035
      pos.set([t.x[i] + ox, h, -(t.y[i] + oy), t.x[i] - ox, h, -(t.y[i] - oy)], i * 6)
      const j = (i + 1) % N
      idx.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1)
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(pos, 3))
    this.linhaCor = new BufferAttribute(new Float32Array(N * 2 * 4), 4)
    this.linhaCor.setUsage(DynamicDrawUsage)
    g.setAttribute("color", this.linhaCor)
    g.setIndex(idx)
    this.linhaMesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    this.linhaMesh.frustumCulled = false
    this.linhaMesh.renderOrder = -1 // a sombra dos carros passa por cima da linha (estudo 05)
    this.scene.add(this.linhaMesh)
  }

  /** Pinta a linha à frente do carro (índice `i` da pista) pela velocidade atual. */
  private pintarLinha(c: Carro, i: number) {
    // na rodovia não há traçado: o caminho é a faixa, e a linha passaria por cima do trânsito
    const mostra = this.linhaVisivel && !this.emReplay && this.pista.def.id !== PISTA_RODOVIA.id
    this.linhaMesh.visible = mostra
    if (!mostra) return
    const N = this.pista.n, cor = this.linhaCor.array as Float32Array, v = velocidade(c)
    const aMax = aderencia(c.def, v), inc = this.pista.inclina
    cor.fill(0)
    for (let d = 2; d < LINHA.alcance; d++) {
      const j = (i + d) % N, vt = this.linhaVel[j]
      // freada que falta para chegar a `vt` em `d` metros, em fração do que o pneu dá
      // (morro abaixo o pneu freia menos; morro acima, mais)
      const precisa = v > vt ? (v * v - vt * vt) / (2 * d) / Math.max(1, aMax + G * inc[j]) : 0
      let r: number, gg: number, b: number
      if (precisa < LINHA.freadaBoa) { const f = precisa / LINHA.freadaBoa; r = 0.2 + 0.75 * f; gg = 0.85; b = 0.3 * (1 - f) }
      else if (precisa < LINHA.freadaLimite) { r = 0.98; gg = 0.8 - 0.5 * (precisa - LINHA.freadaBoa) / (LINHA.freadaLimite - LINHA.freadaBoa); b = 0.1 }
      else { r = 0.95; gg = 0.15; b = 0.12 }
      const alfa = (d < 8 ? d / 8 : 1) * (d > LINHA.some ? 1 - (d - LINHA.some) / (LINHA.alcance - LINHA.some) : 1) * 0.75
      // sem array novo por metro (era ~20% do lixo por quadro)
      const o = j * 8
      cor[o] = cor[o + 4] = r; cor[o + 1] = cor[o + 5] = gg; cor[o + 2] = cor[o + 6] = b; cor[o + 3] = cor[o + 7] = alfa
    }
    this.linhaCor.needsUpdate = true
  }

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

  private pocas(s: Scene, p: Pista, ceu: number, gelo: boolean) {
    const gs: BufferGeometry[] = [], o = new Object3D()
    for (const q of pocasDa(p)) {
      const n = Math.max(1, Math.round(q.comp / PASSO)), i = (q.i + Math.floor(n / 2)) % p.n
      const r = p.rumo[i], x = p.x[i] - Math.sin(r) * q.lado, y = p.y[i] + Math.cos(r) * q.lado
      o.position.set(x, p.z[i] + 0.022, -y); o.rotation.set(-Math.PI / 2, 0, r); o.updateMatrix()
      gs.push(new PlaneGeometry(q.comp, q.meia * 2.2).applyMatrix4(o.matrix))
    }
    if (!gs.length) return
    const cor = gelo ? 0xd5e6f2 : misturar(ceu, 0x1c222a, 0.5)
    const m = new Mesh(mergeGeometries(gs)!, new MeshBasicMaterial({ color: cor, map: texPoca(), transparent: true, opacity: gelo ? 0.6 : 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))
    m.renderOrder = -1
    this.pocasQueMolham = m
    s.add(m)
  }

  private arvores(s: Scene, N: number, corCopa: number, evitar: (x: number, y: number) => boolean, alcance: number, manchas: Mancha[], sol: readonly [number, number, number], forma: "pinheiro" | "palmeira" | "caatinga" = "pinheiro", copas: number[] = [], neve = false) {
    if (!N) return
    const luz = direcaoDaSombra(sol), chao = this.terreno.altura
    const p = this.pista, palmeira = forma === "palmeira", caatinga = forma === "caatinga"
    // palmeira: tronco fino de 7 m e copa de folhas abertas (um guarda-chuva baixo de 8 lados);
    // caatinga: tronco claro e torto de 2,6 m e copa baixa e larga, achatada (a árvore do sertão)
    const tronco = new InstancedMesh(palmeira ? new CylinderGeometry(0.16, 0.26, 7, 6) : caatinga ? new CylinderGeometry(0.11, 0.2, 2.6, 4, 1, true).rotateZ(0.12) : new CylinderGeometry(0.25, 0.35, 2.2, 6),
      new MeshLambertMaterial({ color: palmeira ? 0x8a6a48 : caatinga ? 0xb9ad98 : COR.tronco }), N)
    const copa = new InstancedMesh(palmeira ? new ConeGeometry(3.1, 1.5, 8).translate(0, -0.3, 0) : caatinga ? copaDaCaatinga() : new ConeGeometry(2.2, 6, 7),
      new MeshLambertMaterial({ color: corCopa, flatShading: palmeira || caatinga }), N)
    const [meioTronco, alturaCopa] = palmeira ? [3.5, 7.1] : caatinga ? [1.3, 3] : [1.1, 4.8]
    const corDaCopa = new Color()
    if (copas.length) (copa.material as MeshLambertMaterial).color.setHex(0xffffff)
    const o = new Object3D()
    let k = 0, semente = 7
    const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
    for (let t = 0; t < N * 4 && k < N; t++) {
      const i = Math.floor(rnd() * p.n), lado = (rnd() < 0.5 ? -1 : 1) * (p.muro + 6 + rnd() * alcance)
      const q = pontoLateral(p, i, lado)
      if (evitar(q.x, q.y)) continue
      // não plantar em cima de outro trecho da pista
      let livre = true
      for (let j = 0; j < p.n && livre; j += 4) if ((p.x[j] - q.x) ** 2 + (p.y[j] - q.y) ** 2 < (p.muro + 4) ** 2) livre = false
      if (!livre) continue
      const esc = 0.8 + rnd() * 0.6
      const h = this.terreno.altura(q.x, q.y) - 0.3 // um pouco enterrada: no morro o pé não fica no ar
      o.position.set(q.x, h + meioTronco * esc, -q.y); o.scale.setScalar(esc)
      if (palmeira || caatinga) o.rotation.set(0, rnd() * 6.3, 0) // a copa gira, as folhas não ficam todas iguais
      o.updateMatrix(); tronco.setMatrixAt(k, o.matrix)
      o.position.y = h + alturaCopa * esc; o.updateMatrix(); copa.setMatrixAt(k, o.matrix)
      // a estação pinta cada copa com uma cor da paleta, um pouco mais clara ou escura
      if (copas.length) copa.setColorAt(k, corDaCopa.setHex(copas[Math.floor(rnd() * copas.length)]).multiplyScalar(0.88 + rnd() * 0.24))
      // a sombra da copa no chão, para longe do sol, deitada conforme o terreno; se cair
      // perto da pista (em outra altura) encurta, para não flutuar sobre o asfalto
      // começa no tronco e se estica para longe do sol (com o sol baixo, até 8 m)
      let d = Math.min(8, alturaCopa * esc * luz.porMetro) / 2, cx = q.x, cy = q.y
      for (let tenta = 0; tenta < 3; tenta++, d *= 0.5) {
        cx = q.x + luz.dx * d; cy = q.y - luz.dz * d
        let longe = true
        for (let j = 0; j < p.n && longe; j += 6) if ((p.x[j] - cx) ** 2 + (p.y[j] - cy) ** 2 < (p.muro + 2) ** 2) longe = false
        if (longe) break
      }
      const e = 1.5, hx = chao(cx + e, cy) - chao(cx - e, cy), hy = chao(cx, cy + e) - chao(cx, cy - e)
      manchas.push({ x: cx, y: cy, z: chao(cx, cy) + 0.06, larg: 4.4 * esc + 2 * d, comp: 4 * esc, angulo: luz.angulo, normal: [-hx / (2 * e), 1, hy / (2 * e)] })
      k++
    }
    tronco.count = copa.count = k
    s.add(tronco, copa)
    // na neve: o pinheiro segue verde, com neve no alto e numa camada nos galhos do meio
    if (neve && !palmeira && !caatinga && k) {
      const capa = new InstancedMesh(mergeGeometries([
        new ConeGeometry(0.72, 1.95, 7).translate(0, 2.12, 0),
        new CylinderGeometry(1.05, 1.3, 0.5, 7, 1, true).translate(0, -0.05, 0),
        new CylinderGeometry(1.62, 1.9, 0.4, 7, 1, true).translate(0, -1.6, 0),
      ])!, new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, side: DoubleSide }), k)
      const mtx = new Matrix4()
      for (let q = 0; q < k; q++) { copa.getMatrixAt(q, mtx); capa.setMatrixAt(q, mtx) }
      s.add(capa)
    }
    // na neve a palmeira leva uma capa de neve por cima das folhas (um cone um pouco menor, com
    // a mesma inclinação, colado em cima da copa): a palmeira verde no meio do branco destoava
    if (neve && palmeira && k) {
      const capa = new InstancedMesh(new ConeGeometry(2.6, 1.258, 8, 1, true).translate(0, -0.119, 0), new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, flatShading: true }), k)
      const mtx = new Matrix4()
      for (let q = 0; q < k; q++) { copa.getMatrixAt(q, mtx); capa.setMatrixAt(q, mtx) }
      s.add(capa)
    }
  }

  /** Pórtico da largada sobre a linha: viga com o nome da pista e as cinco luzes. */
  private portico(s: Scene) {
    const p = this.pista, vao = 2 * p.muro + 2, g = new Group()
    const escuro = new MeshLambertMaterial({ color: 0x1f2937 })
    g.add(new Mesh(mergeGeometries([
      ...[-1, 1].map((l) => new BoxGeometry(0.8, 8.4, 0.8).translate(0, 4.2, l * vao / 2)),
      new BoxGeometry(1, 1.2, vao + 0.8).translate(0, 8.4, 0),
    ])!, escuro))
    const nome = rotulo(p.def.nome.toUpperCase())
    nome.scale.set(Math.min(vao * 0.6, 14) / 10, 0.6, 1)
    nome.position.set(-0.52, 8.4, 0); nome.rotation.y = -Math.PI / 2 // de frente para quem chega
    g.add(nome)
    // as luzes ficam abaixo da viga, viradas para o grid
    this.luzes = []
    for (let k = 0; k < 5; k++) {
      const caixa = new Mesh(new BoxGeometry(0.5, 1.3, 1.1), escuro)
      const z = (k - 2) * 1.35
      caixa.position.set(0, 7.1, z)
      const m = new MeshBasicMaterial({ color: 0x2a0a0a })
      const luz = new Mesh(new CircleGeometry(0.44, 18), m)
      luz.position.set(-0.26, 7.1, z); luz.rotation.y = -Math.PI / 2
      g.add(caixa, luz)
      this.luzes.push(m)
    }
    g.position.set(p.x[0], p.z[0], -p.y[0])
    g.rotation.y = p.rumo[0]
    s.add(g)
  }

  /**
   * As marcações da rodovia (trafego.ts): faixa dupla amarela no meio (a contramão do outro
   * lado), tracejado branco entre as duas faixas de cada mão e a linha da borda das faixas,
   * com o acostamento de fora. Na via expressa (mão única) o meio é tracejado branco também.
   */
  private pintarRodovia(s: Scene) {
    const p = this.pista, F = TRANSITO.faixas, borda = Math.abs(F[0]) + 1.75
    const branca = new MeshBasicMaterial({ color: COR.linha, polygonOffset: true, polygonOffsetFactor: -1 })
    const amarela = new MeshBasicMaterial({ color: 0xf2c230, polygonOffset: true, polygonOffsetFactor: -1 })
    const tracejado = (i: number) => i % 12 < 4
    const linhas: BufferGeometry[] = []
    for (const lado of [-1, 1]) {
      linhas.push(faixa(p, lado * (Math.abs(F[1]) + 1.75 - 0.08), lado * (Math.abs(F[1]) + 1.75 + 0.08), 0.012, tracejado))
      linhas.push(faixa(p, lado * (borda - 0.1), lado * (borda + 0.1), 0.012))
    }
    if (lerVia() === "expressa") linhas.push(faixa(p, -0.08, 0.08, 0.012, tracejado))
    else s.add(new Mesh(mergeGeometries([faixa(p, 0.08, 0.22, 0.012), faixa(p, -0.22, -0.08, 0.012)])!, amarela))
    s.add(new Mesh(mergeGeometries(linhas)!, branca))
    // o acostamento, um cinza mais claro que o asfalto das faixas
    s.add(new Mesh(mergeGeometries([faixa(p, borda + 0.1, p.meia - 0.35, 0.008), faixa(p, -(p.meia - 0.35), -(borda + 0.1), 0.008)])!,
      new MeshLambertMaterial({ color: 0x8a8d92, polygonOffset: true, polygonOffsetFactor: -1 })))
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

  luzesLargada(acesas: number) {
    this.luzes.forEach((m, k) => m.color.setHex(k < acesas ? 0xff2a1a : 0x2a0a0a))
  }

  /** A câmera do replay neste quadro (camera-replay.ts); null: a do jogo. */
  olharDe: Olhar | null = null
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
    for (const r of this.guinchos.values()) r.caminhao.visible = r.braco.visible = r.cabo.visible = false
  }

  sairDoReplay() {
    this.emReplay = false
    this.olharDe = null
    if (this.podio) this.podio.visible = true
    for (const r of this.guinchos.values()) r.caminhao.visible = r.braco.visible = r.cabo.visible = true
    this.corte(this.camRumo)
  }

  /** O carro saltou: a câmera corta para trás dele em vez de correr até lá. */
  corte(psi: number) {
    this.camPos.set(0, 0, 0)
    this.camRumo = psi
    this.ultimaRoda = [null, null, null, null]
  }

  alturaEm(x: number, y: number, dica: number) { return this.pista.plana ? 0 : alturaNaPista(this.pista, x, y, dica) }

  /** Desenha o quadro atual em outra resolução e o entrega ainda pintado (o navegador apaga a tela depois). */
  fotografar(w: number, h: number, usar: (gl: HTMLCanvasElement) => void) {
    const r = this.renderer, antes = r.getSize(new Vector2()), px = r.getPixelRatio(), aspecto = this.camera.aspect
    r.setPixelRatio(1); r.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    r.render(this.scene, this.camera)
    usar(r.domElement)
    r.setPixelRatio(px); r.setSize(antes.x, antes.y, false)
    this.camera.aspect = aspecto; this.camera.updateProjectionMatrix()
    r.render(this.scene, this.camera)
  }

  tamanho(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.renderer.setPixelRatio(this.tetoPixel * this.escala)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /**
   * Marcas de pneu (efeitos-carro.ts marcasDoPneu): a frente risca quando trava no freio, a
   * traseira quando patina ou escorrega. Ficam no asfalto até o anel de MARCAS dar a volta.
   */
  private marcar(c: Carro, i: number) {
    const z = this.pista.z[i] + 0.02
    const risca = marcasDoPneu(c)
    const pos = this.marcas.getAttribute("position") as BufferAttribute
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const W = c.def.largura / 2 - 0.15
    for (let k = 0; k < 4; k++) {
      const lado = k % 2 ? W : -W, frente = k >= 2, eixo = frente ? c.def.a : -c.def.b
      const x = c.x + cp * eixo - sp * lado, y = c.y + sp * eixo + cp * lado
      const ant = this.ultimaRoda[k]
      if (!(frente ? risca.frente : risca.tras)) { this.ultimaRoda[k] = null; continue }
      if (ant && (x - ant.x) ** 2 + (y - ant.y) ** 2 < 0.5) continue
      if (ant) {
        const dx = x - ant.x, dy = y - ant.y, l = Math.hypot(dx, dy) || 1
        const nx = -dy / l * 0.12, ny = dx / l * 0.12
        const q = this.marcaIdx++ % MARCAS, a = pos.array as Float32Array, o = q * 12
        a.set([ant.x + nx, ant.z, -(ant.y + ny), ant.x - nx, ant.z, -(ant.y - ny), x + nx, z, -(y + ny), x - nx, z, -(y - ny)], o)
        pos.needsUpdate = true
      }
      this.ultimaRoda[k] = { x, y, z }
    }
  }

  private montarFumaca(s: Scene) {
    const g = new BufferGeometry(), n = EMOCAO.fumaca
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    const cv = document.createElement("canvas"); cv.width = cv.height = 64
    const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    const mat = new PointsMaterial({ size: EMOCAO.fumacaTam, map: new CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })
    this.fumaca = new Points(g, mat)
    this.fumaca.frustumCulled = false
    s.add(this.fumaca)
  }

  private montarFaiscas(s: Scene) {
    const g = new BufferGeometry(), n = EMOCAO.faiscas
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage))
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))
    // `tam`: fração do tamanho em cada ponto (a pedrinha é menor que a faísca), no mesmo lote
    g.setAttribute("tam", new BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(DynamicDrawUsage))
    const mat = new PointsMaterial({ size: EMOCAO.faiscaTam, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }) // aditivo sumia contra a grama clara
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute float tam;\nvoid main() {").replace("gl_PointSize = size;", "gl_PointSize = size * tam;")
    }
    mat.customProgramCacheKey = () => "faisca-com-tamanho"
    this.faiscas = new Points(g, mat)
    this.faiscas.frustumCulled = false
    s.add(this.faiscas)
  }

  /** Faíscas no canto que encosta no muro: um jorro na batida e um fio contínuo raspando. */
  private soltarFaiscas(c: Carro, h: number, z: number) {
    const pos = this.faiscas.geometry.getAttribute("position") as BufferAttribute
    const cor = this.faiscas.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.faiscaVel, n = EMOCAO.faiscas
    const k = this.contatoMuro
    this.soltarDoChao(c, h, z, P, V)
    if (k) {
      this.faiscaSobra += this.raspa * EMOCAO.faiscaPorS * h + (this.batidaNova > 0 ? 8 + 60 * Math.sqrt(this.batidaNova) : 0)
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
      const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
      while (this.faiscaSobra >= 1) {
        this.faiscaSobra--
        const q = this.faiscaIdx++ % n
        P[q * 3] = k.x; P[q * 3 + 1] = z + 0.35 + Math.random() * 0.25; P[q * 3 + 2] = -k.y
        // quase na velocidade do carro (mais devagar elas ficavam atrás da câmera), e
        // espirram para cima e para os lados
        const u = 0.75 + Math.random() * 0.2
        V[q * 3] = gx * u + (Math.random() - 0.5) * 5; V[q * 3 + 1] = 1 + Math.random() * 3.5; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 5
        this.faiscaVida[q] = EMOCAO.faiscaVida * (0.5 + Math.random() * 0.5)
        this.marcarFaisca(q, 0)
      }
    } else this.faiscaSobra = 0
    this.batidaNova = 0
    for (let q = 0; q < n; q++) {
      const vida = this.faiscaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.faiscaVida[q] = vida - h
      V[q * 3 + 1] -= G * h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 2] += V[q * 3 + 2] * h
      const y = P[q * 3 + 1] + V[q * 3 + 1] * h
      if (this.faiscaTipo[q] === 1) {
        // a pedrinha quica no chão perdendo quase tudo e para rolando
        if (y < z + 0.03 && V[q * 3 + 1] < 0) { V[q * 3 + 1] *= -0.3; V[q * 3] *= 0.5; V[q * 3 + 2] *= 0.5 }
        P[q * 3 + 1] = Math.max(z + 0.03, y)
        const u = Math.min(1, vida / 0.25) // some no fim
        C[q * 4] = 0.42; C[q * 4 + 1] = 0.37; C[q * 4 + 2] = 0.3; C[q * 4 + 3] = u
        continue
      }
      P[q * 3 + 1] = Math.max(z + 0.02, y)
      const u = Math.min(1, Math.max(0, vida / EMOCAO.faiscaVida))
      if (this.faiscaTipo[q] === 2) { // titânio: amarela viva nascendo, laranja apagando, opaca até o fim
        C[q * 4] = 1; C[q * 4 + 1] = 0.45 + 0.45 * u; C[q * 4 + 2] = 0.05 + 0.35 * u * u; C[q * 4 + 3] = Math.sqrt(u)
        continue
      }
      C[q * 4] = 1; C[q * 4 + 1] = 0.55 + 0.4 * u; C[q * 4 + 2] = 0.15 + 0.5 * u * u; C[q * 4 + 3] = u
    }
    pos.needsUpdate = true; cor.needsUpdate = true
  }

  /**
   * O que sai do chão sob o carro, no lote das faíscas: a faísca da prancha do assoalho
   * (efeitos-carro.ts faiscaDoAssoalho), que nasce embaixo do meio do carro e fica para trás, e
   * as pedrinhas que as rodas de trás jogam na brita (pedrasDaBrita), que sobem, caem e quicam.
   */
  private soltarDoChao(c: Carro, h: number, z: number, P: Float32Array, V: Float32Array) {
    const n = EMOCAO.faiscas, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
    const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
    this.assoalhoSobra = this.assoalho > 0 ? this.assoalhoSobra + this.assoalho * EFEITOS.assoalho.porS * h : 0
    while (this.assoalhoSobra >= 1) {
      this.assoalhoSobra--
      // na ponta de trás da prancha, entre o meio e o eixo traseiro: de trás já se vê
      const q = this.faiscaIdx++ % n, f = -(0.4 + Math.random() * 0.7) * c.def.b, l = (Math.random() - 0.5) * c.def.largura * 0.6
      P[q * 3] = c.x + cp * f - sp * l; P[q * 3 + 1] = z + 0.06; P[q * 3 + 2] = -(c.y + sp * f + cp * l)
      // mais devagar que o carro: o rastro fica para trás e espirra baixo
      const u = 0.6 + Math.random() * 0.25
      V[q * 3] = gx * u + (Math.random() - 0.5) * 3; V[q * 3 + 1] = 0.4 + Math.random() * 1.6; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 3
      this.faiscaVida[q] = EMOCAO.faiscaVida * (0.7 + Math.random() * 0.5)
      this.marcarFaisca(q, 2)
    }
    this.pedraSobra = this.pedras > 0 ? this.pedraSobra + this.pedras * EFEITOS.brita.porS * h : 0
    const W = c.def.largura / 2 - 0.15
    while (this.pedraSobra >= 1) {
      this.pedraSobra--
      const q = this.faiscaIdx++ % n, lado = q % 2 ? W : -W
      P[q * 3] = c.x - cp * (c.def.b + 0.35) - sp * lado; P[q * 3 + 1] = z + 0.1; P[q * 3 + 2] = -(c.y - sp * (c.def.b + 0.35) + cp * lado)
      // o pneu as atira para trás e para o alto (no mundo, bem mais devagar que o carro)
      const u = 0.2 + Math.random() * 0.3
      V[q * 3] = gx * u + (Math.random() - 0.5) * 4; V[q * 3 + 1] = 1.5 + Math.random() * 3; V[q * 3 + 2] = -gy * u + (Math.random() - 0.5) * 4
      this.faiscaVida[q] = EMOCAO.pedraVida * (0.6 + Math.random() * 0.4)
      this.marcarFaisca(q, 1)
    }
  }

  /** O tipo e o tamanho do ponto `q` do lote das faíscas (a pedrinha é bem menor). */
  private marcarFaisca(q: number, tipo: 0 | 1 | 2) {
    this.faiscaTipo[q] = tipo
    const tam = this.faiscas.geometry.getAttribute("tam") as BufferAttribute
    ;(tam.array as Float32Array)[q] = tipo === 1 ? 0.3 + Math.random() * 0.15 : tipo === 2 ? 0.4 + Math.random() * 0.25 : 1
    tam.needsUpdate = true
  }

  /**
   * O escape quente (efeitos-carro.ts aquecerEscape): depois de giro alto, parado ou devagar, sai
   * um vapor fino e quase transparente da ponteira, que sobe e some (no grid, no box, na
   * largada). Usa as partículas da fumaça, com pouca opacidade (`fumacaAlfa`).
   */
  private vaporDoEscape(c: Carro, g: Group, h: number) {
    this.calor = aquecerEscape(this.calor, c.cambio.rpm, c.def.motor.rpmCorte, this.gas, velocidade(c), h)
    const taxa = vaporDoEscape(this.calor, velocidade(c))
    this.vaporSobra = taxa > 0 ? this.vaporSobra + taxa * h : 0
    if (this.vaporSobra < 1) return
    const chama = (g.userData.chamas as Mesh[] | undefined)?.[0]
    if (!chama) { this.vaporSobra = 0; return }
    chama.getWorldPosition(this.escapeMundo)
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const P = pos.array as Float32Array, V = this.fumacaVel, n = EMOCAO.fumaca
    while (this.vaporSobra >= 1) {
      this.vaporSobra--
      const q = this.fumacaIdx++ % n
      P[q * 3] = this.escapeMundo.x + (Math.random() - 0.5) * 0.2; P[q * 3 + 1] = this.escapeMundo.y + 0.1; P[q * 3 + 2] = this.escapeMundo.z + (Math.random() - 0.5) * 0.2
      V[q * 3] = (Math.random() - 0.5) * 0.4 + this.ar.x * 0.3; V[q * 3 + 1] = 0.5 + Math.random() * 0.5; V[q * 3 + 2] = (Math.random() - 0.5) * 0.4 - this.ar.y * 0.3
      this.fumacaVida[q] = EMOCAO.fumacaVida * 0.8
      this.fumacaTom.set([0.92, 0.93, 0.95], q * 3)
      this.fumacaAlfa[q] = 0.5 * (0.5 + 0.5 * this.calor)
    }
  }

  /** Fumaça das rodas de trás: nasce quando o pneu escorrega, sobe, espalha e some. */
  /**
   * O motor batido fumega (lote 3): com a frente amassada a partir de ~40%, ou o carro
   * destruído, sai fumaça escura do capô, mais grossa quanto pior. Usa as partículas da fumaça
   * dos pneus (soltarFumaca as anda e apaga).
   */
  private fumacaDoMotor(c: Carro, d: Dano, h: number, z: number) {
    const frente = ativo(d, "frente"), quebrado = destruido(d)
    const forca = quebrado ? 1 : Math.max(0, (frente - 0.4) / 0.6)
    if (forca <= 0) return
    let sobra = (this.fumegando.get(c) ?? 0) + forca * 26 * h
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const P = pos.array as Float32Array, V = this.fumacaVel, n = EMOCAO.fumaca
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), na = c.def.a + 0.5
    while (sobra >= 1) {
      sobra--
      const q = this.fumacaIdx++ % n
      P[q * 3] = c.x + cp * na + (Math.random() - 0.5) * 0.5; P[q * 3 + 1] = z + 0.9; P[q * 3 + 2] = -(c.y + sp * na) + (Math.random() - 0.5) * 0.5
      V[q * 3] = (Math.random() - 0.5) * 0.6; V[q * 3 + 1] = 1.2 + Math.random(); V[q * 3 + 2] = (Math.random() - 0.5) * 0.6
      this.fumacaVida[q] = EMOCAO.fumacaVida * 1.4
      this.fumacaTom.set(quebrado ? [0.22, 0.22, 0.24] : [0.42, 0.42, 0.44], q * 3)
      this.fumacaAlfa[q] = 1
    }
    this.fumegando.set(c, sobra)
  }
  /** Partícula que sobrou de cada carro fumegando (a fração de um quadro para o outro). */
  private fumegando = new WeakMap<Carro, number>()

  private soltarFumaca(c: Carro, h: number, z: number) {
    const pos = this.fumaca.geometry.getAttribute("position") as BufferAttribute
    const cor = this.fumaca.geometry.getAttribute("color") as BufferAttribute
    const P = pos.array as Float32Array, C = cor.array as Float32Array, V = this.fumacaVel, n = EMOCAO.fumaca
    const v = velocidade(c), b = Math.abs(escorrega(c))
    const forca = v < 3 ? 0 : Math.min(1, Math.max(0, b - 0.07) * 5 + (c.patinouR ? 0.7 : 0) + (c.travouF ? 0.4 : 0)) * (this.grama > 0.9 && !this.brita ? 0.3 : 1)
      + (this.brita > 0.4 && v > 3 ? Math.min(1, v / 15) : 0) // brita levanta poeira mesmo sem escorregar
    // na chuva e na neve as rodas levantam água (ou neve) andando rápido, mesmo sem escorregar
    const spray = this.spray && v > 14 ? Math.min(1, (v - 14) / 30) * (this.pista.tempo?.roteiro ? Math.min(1, this.pista.tempo.molhada * 1.5) : 1) : 0
    this.fumacaSobra += spray * 70 * h
    this.fumacaSobra += forca * 90 * h // partículas por segundo no máximo
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), W = c.def.largura / 2 - 0.15
    while (this.fumacaSobra >= 1) {
      this.fumacaSobra--
      const q = this.fumacaIdx++ % n, lado = this.fumacaIdx % 2 ? W : -W
      const x = c.x - cp * c.def.b - sp * lado, y = c.y - sp * c.def.b + cp * lado
      P[q * 3] = x; P[q * 3 + 1] = z + 0.3; P[q * 3 + 2] = -y
      // herda um pouco do carro e espalha
      const gx = (c.vx * cp - c.vy * sp) * 0.15, gy = (c.vx * sp + c.vy * cp) * 0.15
      V[q * 3] = gx + (Math.random() - 0.5) * 2; V[q * 3 + 1] = 0.8 + Math.random() * 0.8; V[q * 3 + 2] = -gy + (Math.random() - 0.5) * 2
      this.fumacaVida[q] = EMOCAO.fumacaVida
      const tom = this.brita > 0.4 ? [0.8, 0.7, 0.54] : this.spray && spray > forca ? this.spray : [0.85, 0.85, 0.85]
      this.fumacaTom.set(tom, q * 3)
      this.fumacaAlfa[q] = 1
    }
    for (let q = 0; q < n; q++) {
      const vida = this.fumacaVida[q]
      if (vida <= 0) { C[q * 4 + 3] = 0; continue }
      this.fumacaVida[q] = vida - h
      P[q * 3] += V[q * 3] * h; P[q * 3 + 1] += V[q * 3 + 1] * h; P[q * 3 + 2] += V[q * 3 + 2] * h
      V[q * 3] *= 1 - 1.5 * h; V[q * 3 + 2] *= 1 - 1.5 * h
      const u = vida / EMOCAO.fumacaVida
      C[q * 4] = this.fumacaTom[q * 3]; C[q * 4 + 1] = this.fumacaTom[q * 3 + 1]; C[q * 4 + 2] = this.fumacaTom[q * 3 + 2]; C[q * 4 + 3] = 0.55 * u * u * this.fumacaAlfa[q]
    }
    pos.needsUpdate = true; cor.needsUpdate = true
  }

  /**
   * O que o jogo conta do chão e da batida neste quadro (só para o desenho). `raspa` é a
   * velocidade ao longo do muro (m/s) e `muro` o ponto onde o carro encosta (faíscas).
   */
  sentir(zebra: number, grama: number, impacto: number, ar?: { x: number; y: number }, brita = 0, raspa = 0, muro: { x: number; y: number } | null = null,
    extra?: { assoalho: number; pedras: number; gas: number }) {
    this.zebra = zebra; this.grama = grama; this.brita = brita
    this.assoalho = extra?.assoalho ?? 0; this.pedras = extra?.pedras ?? 0; this.gas = extra?.gas ?? 0
    if (ar) this.ar = ar
    // tranco pelo quadrado da força (até 25 m/s): toque mal mexe, pancada sacode
    const b = forcaDaBatida(impacto)
    if (b > 0) this.tranco = Math.min(1, this.tranco + b)
    this.raspa = muro ? forcaDaRaspa(raspa) : 0
    this.contatoMuro = muro
    if (muro) this.batidaNova = Math.max(this.batidaNova, b)
  }

  /** Carro destruído → o caminhão do guincho que vem buscá-lo (guincho3d.ts). */
  private guinchos = new Map<Carro, RegGuincho>()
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

  /**
   * O guincho (lote 3): com o carro destruído, o caminhão vem por fora do muro, para ao lado e
   * o guindaste passa o carro por cima do muro até a prancha (guincho3d.ts). Tudo pelo relógio
   * do desenho; o jogo tira o carro da prova (jogo.ts). Devolve true com o carro já pendurado
   * (aí a fumaça para).
   */
  private guinchar(c: Carro, g: Group, i: number): boolean {
    let rec = this.guinchos.get(c)
    if (!c.dano || !destruido(c.dano)) {
      if (rec) { this.largarGuincho(rec); this.guinchos.delete(c); g.visible = true }
      return false
    }
    if (!rec) {
      const pr = projetar(this.pista, c.x, c.y, i)
      rec = { q: { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }, t0: this.tempo, caminhao: montarGuincho(), ...montarBraco(), giro: 0, rol: 0, rolV: 0, arf: 0, arfV: 0 }
      this.scene.add(rec.caminhao, rec.braco, rec.cabo)
      this.guinchos.set(c, rec)
    }
    // até o braço alcançar, o carro ainda pode estar rolando: o roteiro segue de onde ele está
    if (this.tempo - rec.t0 < GUINCHO_3D.alcanca && Math.hypot(c.x - rec.q.x, c.y - rec.q.y) < 50) {
      const pr = projetar(this.pista, c.x, c.y, rec.q.i)
      rec.q = { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }
    }
    const G = GUINCHO_3D, t = this.tempo - rec.t0, pose = poseDoGuincho(this.pista, rec.q, t), cam = rec.caminhao
    const dt = this.tempo - (rec.tAnt ?? this.tempo)
    // como ele anda agora (m/s de frente, esterço, m/s² de frente e de lado): rodas e molas
    let vel = 0, delta = 0, ax = 0, ay = 0
    if (t < G.para) {
      // chegando: o roteiro de tempo (vemDe·suave(t/para)), derivado à mão
      const u = t / G.para
      vel = G.vemDe * 6 * u * (1 - u) / G.para
      ax = G.vemDe * 6 * (1 - 2 * u) / (G.para * G.para)
    }
    // com o carro na prancha ele vai embora dirigindo (CaminhaoIndo: física e piloto de carro)
    if (t >= G.levanta + 1 && !pose.sumiu) {
      if (!rec.indo) {
        const parado = poseDoGuincho(this.pista, rec.q, G.levanta + 1)
        rec.indo = new CaminhaoIndo(this.pista, parado.x, parado.y, parado.psi, parado.i, (Math.sign(rec.q.lado) || 1) * (this.pista.muro + G.fora))
      } else rec.indo.andar(dt)
      const v = rec.indo.carro, cp = Math.cos(v.psi), sp = Math.sin(v.psi)
      pose.x = v.x; pose.y = v.y; pose.psi = v.psi; pose.i = rec.indo.proj.i
      pose.carro = { x: v.x - cp * G.carroAtras, y: v.y - sp * G.carroAtras, alt: G.prancha, psi: v.psi }
      vel = v.vx; delta = v.delta; ax = v.ax; ay = v.ay
    }
    rec.tAnt = this.tempo
    const h = Math.min(dt, 1 / 30), C = CAMINHAO
    rec.giro = (rec.giro - (vel / RAIO_RODA_GUINCHO) * h) % (Math.PI * 2)
    ;[rec.rol, rec.rolV] = mola(rec.rol, rec.rolV, porG(ay, C.rolagemPorG), C.mola, C.amortece, h)
    ;[rec.arf, rec.arfV] = mola(rec.arf, rec.arfV, porG(ax, C.arfagemPorG), C.mola, C.amortece, h)
    cam.visible = !pose.sumiu
    rec.braco.visible = rec.cabo.visible = pose.braco
    if (pose.sumiu) { g.visible = false; return true }
    this.assentar(cam, pose.x, pose.y, pose.psi, pose.i)
    posarGuincho(cam, rec.giro, delta, rec.rol, rec.arf)
    const base = cam.position.y, luz = cam.userData.giroflex as Mesh
    ;(luz.material as MeshLambertMaterial).emissiveIntensity = Math.floor(t * 3) % 2 ? 1.4 : 0.2
    // pendurado ou na prancha (o jogo pode já ter levado o rival guinchado para longe)
    if (pose.carro) {
      g.position.set(pose.carro.x, base + pose.carro.alt, -pose.carro.y)
      // na prancha ele balança junto com a carroceria (pendurado, o caminhão está parado)
      g.rotation.set(rec.rol, pose.carro.psi, rec.arf)
      g.visible = true
    }
    if (pose.braco) {
      // o braço sai do alto da coluna e estica até em cima do carro; o cabo desce até o teto
      const px = pose.x + Math.cos(pose.psi) * G.bracoFrente, py = pose.y + Math.sin(pose.psi) * G.bracoFrente, topo = base + G.bracoAlto
      const alvo = pose.carro ?? rec.q, estica = Math.min(1, Math.max(0.15, (t - G.para) / (G.alcanca - G.para)))
      const ax = px + (alvo.x - px) * estica, ay = py + (alvo.y - py) * estica
      rec.braco.position.set(px, topo, -py)
      rec.braco.rotation.set(0, Math.atan2(ay - py, ax - px), 0)
      rec.braco.scale.x = Math.max(0.3, Math.hypot(ax - px, ay - py))
      rec.cabo.position.set(ax, topo, -ay)
      rec.cabo.scale.y = Math.max(0.1, topo - (g.position.y + 1.3))
    }
    return !!pose.carro
  }

  /** A câmera do guincho: do lado de dentro da pista, um pouco atrás, mirando entre o carro e o caminhão. */
  private olharGuincho(r: { q: Quebra; caminhao: Group }, g: Group, h: number): number {
    const q = r.q, cp = Math.cos(q.psi), sp = Math.sin(q.psi), dentro = -(Math.sign(q.lado) || 1) * 9
    const alvo = this.alvoCam.set(q.x - cp * 14 - sp * dentro, g.position.y + 5, -(q.y - sp * 14 + cp * dentro))
    this.camPos.lerp(alvo, Math.min(1, h * 1.5))
    this.camera.position.copy(this.camPos)
    const cam = r.caminhao.visible ? r.caminhao.position : g.position
    this.camera.lookAt((g.position.x + cam.x) / 2, g.position.y + 1.2, (g.position.z + cam.z) / 2)
    return 62
  }

  private largarGuincho(r: { caminhao: Group; braco: Mesh; cabo: Mesh }) {
    this.scene.remove(r.caminhao, r.braco, r.cabo)
    soltar(r.caminhao); soltar(r.braco); soltar(r.cabo)
  }

  /**
   * Monta (ou desmonta, com lista vazia) os carros dos rivais. Na sala ao vivo cada um vem com o
   * próprio carro (`def`) e a própria receita (`visual`). O nome fica no HUD (`etiquetasRivais`),
   * que não custa chamada de desenho.
   */
  montarRivais(quais: { nome: string; pintura: number; def?: CarroDef; visual?: VisualCarro; piloto?: VisualPiloto }[]) {
    // corrida nova: os caminhões de antes vão embora
    for (const r of this.guinchos.values()) this.largarGuincho(r)
    this.guinchos.clear()
    // cada carro tem os próprios materiais e texturas (modelo.ts), então solta tudo
    for (const g of this.rivais) { this.scene.remove(g); soltar(g) }
    if (this.brilhoRivais) { this.scene.remove(this.brilhoRivais.pontos); soltar(this.brilhoRivais.pontos); this.brilhoRivais = null }
    this.defRivais = quais.map((q) => q.def ?? this.def)
    this.rivais = quais.map((q, k) => {
      const g = montarCarro(this.defRivais[k], q.visual ?? { ...VISUAL_PADRAO, pintura: q.pintura }, "rival")
      sumirPerto(g)
      // o amigo da sala com o macacão dele (traje.ts); os rivais ficam com o de fábrica
      if (q.piloto) vestirPiloto(g, coresDoPiloto(q.piloto, coresDe(q.visual ?? { ...VISUAL_PADRAO, pintura: q.pintura })))
      if (this.escuro) { const f = farois(this.defRivais[k], false); g.userData.facho = f; g.add(f) }
      this.scene.add(g)
      return g
    })
    if (this.escuro && quais.length) { this.brilhoRivais = new BrilhoRivais(quais.length); this.scene.add(this.brilhoRivais.pontos) }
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
    g.userData.giro = (g.userData.giro ?? 0) - (c.vx / (g.userData.raioRoda as number)) * (1 / 60)
    posarRodas(g, 0, g.userData.giro, undefined)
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
      if (c.dano && (this.emReplay || !this.guinchar(c, g, is[k] ?? 0))) this.fumacaDoMotor(c, c.dano, h, g.position.y)
      g.userData.giro = (g.userData.giro ?? 0) - (c.vx / (g.userData.raioRoda as number)) * h
      posarRodas(g, rodaNaTela(c), g.userData.giro, c.dano, this.equipe?.rodasDe(k))
      esquentarFreios(g, c, h)
      const ch = g.userData.chassi as Group
      ch.rotation.x = porG(c.ay, SUSPENSAO.rolagemPorG)
      ch.rotation.z = porG(c.ax, SUSPENSAO.arfagemPorG)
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

  limparMarcas() {
    ;(this.marcas.getAttribute("position").array as Float32Array).fill(0)
    this.marcas.getAttribute("position").needsUpdate = true
    this.ultimaRoda = [null, null, null, null]
  }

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
  /**
   * Põe um ponto da sombra (Three) no chão: além do muro ele para no pé do muro (fora, o
   * terreno é mais baixo e a mancha flutuaria); a altura é a de `alturaNaPista`.
   */
  private chao = (v: Vector3) => {
    const p = this.pista, pr = projetar(p, v.x, -v.z, this.dicaChao), lim = p.muro - 0.05
    if (Math.abs(pr.lado) > lim) {
      const puxa = Math.sign(pr.lado) * lim - pr.lado // para a esquerda (física) é (-sen, cos); no Three, (-sen, -cos)
      v.x -= Math.sin(pr.rumo) * puxa; v.z -= Math.cos(pr.rumo) * puxa
    }
    v.y = p.plana ? 0 : alturaNaPista(p, v.x, -v.z, pr.i)
  }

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
    this.pintarLinha(c, i)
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
    if (this.equipe) g.position.y += this.equipe.ergueDe(-1) // no macaco do box (equipe3d.ts)
    if (this.arrancada) posarParaquedas(g, c, this.tempo)
    const h = Math.min(dt, 1 / 30)
    // dano (dano.ts): a lataria amassa e o motor batido solta fumaça
    amassarCarro(g, this.equipe ? this.equipe.danoNaTela(-1, c.dano) : c.dano)
    if (c.dano && (this.emReplay || !this.guinchar(c, g, i))) this.fumacaDoMotor(c, c.dano, h, g.position.y)
    // rodas: as da frente esterçam, todas giram com a velocidade
    this.giroRoda -= (c.vx / (g.userData.raioRoda as number)) * h
    posarRodas(g, this.volanteNaMao !== null ? c.delta : rodaNaTela(c), this.giroRoda, c.dano, this.equipe?.rodasDe(-1))
    esquentarFreios(g, c, h)
    // carroceria: rola para fora da curva e mergulha na freada, numa mola que passa um
    // pouco do ponto (é aí que a inércia aparece). Esquerda da física é -z no Three.
    const ch = g.userData.chassi as Group
    const S = SUSPENSAO
    ;[this.rol, this.rolV] = mola(this.rol, this.rolV, porG(c.ay, S.rolagemPorG), S.mola, S.amortece, h)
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
    this.chama = Math.max(0, this.chama - h)
    for (const m of (g.userData.chamas as Mesh[] | undefined) ?? []) {
      m.visible = this.chama > 0 && Math.random() < 0.75
      if (m.visible) m.scale.set(0.5 + Math.random() * 1.1, 0.8 + Math.random() * 0.4, 0.8 + Math.random() * 0.4)
    }
    if (!this.emReplay) this.vaporDoEscape(c, g, h)
    this.fantasma.visible = !!fantasma
    if (fantasma) {
      this.dicaFantasma = projetar(p, fantasma.x, fantasma.y, this.dicaFantasma).i
      this.assentar(this.fantasma, fantasma.x, fantasma.y, fantasma.psi, this.dicaFantasma)
      this.fantasma.position.y += 0.01
    } else this.dicaFantasma = -1
    if (!this.emReplay) this.marcar(c, i)
    this.soltarFumaca(c, h, p.z[i])
    this.soltarFaiscas(c, h, p.z[i])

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
    // a borda das vagas do jogador pisca (garagens3d.ts)
    if (this.destaqueVaga) this.destaqueVaga.opacity = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(this.tempo * 4))
    this.tranco = Math.max(0, this.tranco - h * 3)
    const kmh = v * 3.6, rapido = Math.min(1, kmh / 120)
    const amp = this.calma ? 0 : EMOCAO.tremorVel * kmh / 100 + rapido * (EMOCAO.tremorZebra * this.zebra + EMOCAO.tremorGrama * this.grama) + EMOCAO.tremorBatida * this.tranco * 6 + EMOCAO.tremorRaspa * this.raspa
    const t = this.tempo
    this.camera.position.y += amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 37.3) * 0.4)
    this.camera.position.x += amp * 0.5 * Math.sin(t * 47.1)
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
    if (!this.calma) this.camera.rotateZ(capo ? -this.rol : Math.max(-0.06, Math.min(0.06, this.ayS / 9.81 * EMOCAO.inclina)))
    const abre = this.calma ? 0 : Math.min(EMOCAO.fovMax, kmh * EMOCAO.fovPorKmh)
    let fov = EMOCAO.fovBase + abre + (capo ? CAPO.fovExtra : 0)
    this.cockpit.visible = dentro && !vista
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
      fov = VISTA.dentro.fov + abre * 0.6
    }
    // guinchado: a câmera sai do carro e mostra o resgate de fora (a da física ficava olhando a
    // pista vazia enquanto o guindaste levava o carro: dono, 09/12)
    const resgate = this.guinchos.get(c)
    if (resgate && !vista) {
      fov = this.olharGuincho(resgate, g, h)
      this.cockpit.visible = false
      this.verPorFora(true)
    }
    // dentro do carro o teto fica a ~8 cm do olho: com o corte de 30 cm da câmera ele sumia e o
    // interior piscava (dono, 09/12: "vendo o teto transparente"). Lá dentro o corte é a 8 cm
    const perto = this.cockpit.visible ? 0.08 : 0.3
    if (Math.abs(this.camera.fov - fov) > 0.05 || this.camera.near !== perto) { this.camera.fov = fov; this.camera.near = perto; this.camera.updateProjectionMatrix() }
    if (this.podio && !this.emReplay) this.olharPodio(h)
    if (this.olharDe) this.porOlhar(this.olharDe)
    // bandeiras: apontam para onde o ar vai, esticam com a força e tremulam
    const fa = Math.hypot(this.ar.x, this.ar.y), ang = Math.atan2(this.ar.y, this.ar.x)
    this.bandeiras.forEach((b, k) => {
      b.rotation.y = ang + 0.12 * Math.sin(this.tempo * (3 + fa * 0.6) + k)
      b.rotation.x = 0.25 * Math.sin(this.tempo * (5 + fa) + k * 2)
      b.scale.set(0.35 + 0.65 * Math.min(1, fa / 8), 1, 1)
      b.rotation.z = -(1 - Math.min(1, fa / 6)) * 1.1 // vento fraco: o pano cai
    })
    this.entorno?.quadro(this.tempo, c.x, c.y)
    this.ceu.position.copy(this.camera.position) // o céu acompanha: nunca se chega perto dele
    // no túnel (rodovia) não bate sol nem chove
    const coberto = this.naRodovia ? noTunel(this.pista.comprimento * i / this.pista.n) : 0
    this.luzSol.intensity = this.forcaSol * (1 - 0.7 * coberto)
    const tp = this.pista.tempo, cai = tp?.cai ?? 1
    if (this.queda) {
      this.queda.atualizar(h, this.camera.position, this.ar, tp?.forca ?? 0.5, cai)
      this.queda.obj.visible = coberto < 1 && cai > 0
    }
    if (this.parabrisa && this.cockpit.visible) this.parabrisa.atualizar(h, tp?.forca ?? 0.5, coberto > 0.5, cai)
    if (tp?.roteiro) this.molharAsfalto(tp.molhada)
    // só na câmera de trás do carro: quem cola na traseira não tapa a vista
    const deTras = !capo && !dentro && !vista && !resgate && !this.podio && !this.olharDe
    ligarSomePerto(deTras ? this.camera.position.distanceTo(g.position) : null, this.camera, this.renderer.domElement.width)
    this.renderer.render(this.scene, this.camera)
    ligarSomePerto(null)
    if (this.retrovisorLigado && !vista && !this.podio && !this.emReplay && !this.olharDe) this.desenharRetrovisor(c, i)
    else this.retroValido = false
  }

  /** De dentro a lataria e o piloto somem; no carro aberto a lataria fica: é ela que se vê do banco. */
  private verPorFora(fora: boolean) {
    const aberto = !!(this.cockpit.userData.cabine as Cabine).aberto
    for (const m of this.carro.userData.carroceria as Mesh[]) m.visible = fora || aberto
    mostrarPiloto(this.carro, fora)
  }

  private porOlhar(o: Olhar) {
    // de fora (replay ou espectador), o carro do jogador aparece inteiro, mesmo com a câmera de dentro escolhida
    if (this.cockpit.visible) { this.cockpit.visible = false; this.verPorFora(true) }
    this.camera.position.set(o.de[0], o.de[2], -o.de[1])
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(o.para[0], o.para[2], -o.para[1])
    if (this.camera.fov !== o.fov || this.camera.near !== 0.3) { this.camera.fov = o.fov; this.camera.near = 0.3; this.camera.updateProjectionMatrix() }
  }

  /**
   * Retrovisor: uma câmera no teto olhando para trás desenha numa textura pequena, e a
   * textura vai espelhada num quadro no alto da tela. O próprio carro some nessa vista
   * (senão a asa e o teto tapavam tudo).
   */
  private desenharRetrovisor(c: Carro, i: number) {
    const R = VISTA.retrovisor, r = this.renderer, p = this.pista
    // a cena de trás só a cada `cada` quadros; no outro o quadro mostra a imagem anterior
    if (!this.retroValido || ++this.retroQuadro >= R.cada) {
      this.retroQuadro = 0
      this.retroValido = true
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z0 = p.z[i]
      this.retro.position.set(c.x - cp * 0.3, z0 + R.alto, -(c.y - sp * 0.3))
      // mira 40 m atrás, na altura da pista de lá (na descida o espelho não olha para o céu)
      const j = (i - Math.round(40 / PASSO) + p.n * 4) % p.n
      this.retro.lookAt(c.x - cp * 40, p.z[j] + 0.8, -(c.y - sp * 40))
      const e = this.escondidos, cam = this.retro.position
      for (const m of this.miudos) {
        if (m.o.visible && Math.hypot(m.x - cam.x, m.y - cam.y, m.z - cam.z) - m.r > R.longe) { m.o.visible = false; e.push(m.o) }
      }
      this.carro.visible = false
      r.setRenderTarget(this.retroAlvo)
      r.render(this.scene, this.retro)
      r.setRenderTarget(null)
      this.carro.visible = true
      for (const o of e) o.visible = true
      e.length = 0
    }
    // o quadro: centrado no alto, `largura` da tela, na proporção do espelho
    const tela = r.getSize(this.tela)
    const w = Math.round(tela.x * R.largura), h = Math.round(w / R.aspecto)
    const x = Math.round((tela.x - w) / 2), y = Math.round(tela.y * (1 - R.topo)) - h
    ;(this.retroCena.userData.espelho as Mesh).scale.set(1 - (2 * R.borda) / w, 1 - (2 * R.borda) / h, 1)
    const auto = r.autoClear
    r.autoClear = false
    r.setViewport(x, y, w, h)
    r.clearDepth()
    r.render(this.retroCena, this.retroCam)
    r.setViewport(0, 0, tela.x, tela.y)
    r.autoClear = auto
  }

  /**
   * Pódio (lote 4): monta os três primeiros na reta, 40 m depois da largada, de frente para
   * quem vem pela pista, e esconde os carros da corrida. A câmera passa a balançar na frente
   * dele (`olharPodio`) até `esconderPodio`.
   */
  mostrarPodio(top: readonly NoPodio[]) {
    this.esconderPodio()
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
    animarPodio(g, this.podioT)
    this.carro.visible = false; this.fantasma.visible = false; this.cockpit.visible = false; this.linhaMesh.visible = false
    this.verPorFora(true)
    for (const r of this.rivais) r.visible = false
    const a = c.balanco * Math.sin(this.podioT * c.vel)
    // um pouco mais longe no começo: a câmera chega perto do pódio nos primeiros segundos
    const d = c.dist + 10 * Math.exp(-this.podioT * 0.8)
    this.camera.position.set(Math.sin(a) * d, c.alto, Math.cos(a) * d).applyMatrix4(g.matrixWorld)
    this.camPos.copy(this.camera.position)
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(this.v3.set(0, g.userData.centro as number, 0).applyMatrix4(g.matrixWorld))
  }

  destruir() {
    this.parabrisa?.destruir()
    soltar(this.scene)
    this.retroAlvo.dispose()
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
function copaDaCaatinga(): BufferGeometry {
  return mergeGeometries([
    new IcosahedronGeometry(1.7, 0).scale(1.5, 0.55, 1.2).translate(0.2, 0, 0.1),
    new IcosahedronGeometry(1.3, 0).scale(1.1, 0.55, 1).translate(-1.1, 0.3, -0.5),
  ])!
}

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
