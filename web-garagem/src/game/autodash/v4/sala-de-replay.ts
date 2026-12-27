// O replay aberto: toca a fita (replay.ts) na cena do jogo, com as câmeras de camera-replay.ts, e
// tira a foto. A página (Replay.tsx) manda; o jogo chama `quadro` no lugar do desenho dele.
import { type Barreira, temPneus } from "./bordas"
import { OuvidoDaCamera } from "./som-de-fora"
import { type CameraReplay, type Heli, ORBITA, type Orbita, ajustarOrbita, cameraDeTv, cameraDoAlto, cameraLivre } from "./camera-replay"
import type { Pista } from "./pista"
import type { Cena3D } from "./render3d"
import type { Replay } from "./replay"
import { pisca } from "./sinais"
import type { SomMotor } from "./som"
import { type CarroTransito, TIPOS_VEICULO } from "./trafego"
import type { Policia } from "./policia"

export const VELOCIDADES = [0.25, 0.5, 1] as const
export const FILTROS = [
  { id: "nenhum", nome: "Normal", css: "none" },
  { id: "vivo", nome: "Vivo", css: "saturate(1.45) contrast(1.08)" },
  { id: "quente", nome: "Fim de tarde", css: "sepia(.35) saturate(1.5) hue-rotate(8deg) brightness(1.03)" },
  { id: "frio", nome: "Frio", css: "saturate(.8) hue-rotate(12deg) contrast(1.06)" },
  { id: "pb", nome: "Preto e branco", css: "grayscale(1) contrast(1.15)" },
] as const
export type Filtro = (typeof FILTROS)[number]["id"]
export const FOTO = { largura: 1920, altura: 1080 }

export interface EstadoReplay { t: number; dura: number; tocando: boolean; vel: number; camera: CameraReplay; orbita: Orbita }

/** Quem está na fita, na ordem em que o jogo gravou: o jogador, os rivais, o trânsito e as viaturas. */
export interface Elenco { rivais: number; transito: readonly CarroTransito[]; policia: Policia | null }

/** O tipo, a cor e a troca de faixa de um veículo do trânsito num número só, e de volta. */
export const guardarVeiculo = (v: CarroTransito) => TIPOS_VEICULO.indexOf(v.tipo) + 8 * (v.cor + 64 * (v.faixa + 8 * (v.troca && v.troca.resta > 0 ? v.troca.de + 1 : 0)))
function lerVeiculo(x: number, v: CarroTransito) {
  v.tipo = TIPOS_VEICULO[x % 8] ?? "carro"
  v.cor = Math.floor(x / 8) % 64
  v.faixa = Math.floor(x / 512) % 8
  const de = Math.floor(x / 4096)
  v.troca = de > 0 ? { de: de - 1, resta: 1 } : null
}

export class SalaDeReplay {
  tocando = true
  vel: number = 1
  camera: CameraReplay = "tv"
  orbita: Orbita = { ...ORBITA }
  private transito: CarroTransito[]
  private policia: Policia | null
  private modoAntes: number

  private fita: Replay
  private cena: Cena3D
  private ouvido = new OuvidoDaCamera()
  private pista: Pista
  private elenco: Elenco
  private som: SomMotor | null

  constructor(fita: Replay, cena: Cena3D, pista: Pista, elenco: Elenco, som: SomMotor | null) {
    this.fita = fita; this.cena = cena; this.pista = pista; this.elenco = elenco; this.som = som
    this.modoAntes = cena.modoCamera
    const ini = 1 + elenco.rivais
    this.transito = elenco.transito.map((v, k) => ({ ...v, carro: fita.bonecos[ini + k], proj: { ...v.proj } }))
    this.policia = elenco.policia && { ...elenco.policia, viaturas: elenco.policia.viaturas.map((v, k) => ({ ...v, carro: fita.bonecos[ini + this.transito.length + k], proj: { ...v.proj } })) }
    cena.entrarNoReplay()
    cena.corte(fita.bonecos[0].psi)
  }

  get estado(): EstadoReplay { return { t: this.fita.t, dura: this.fita.dura, tocando: this.tocando, vel: this.vel, camera: this.camera, orbita: this.orbita } }

  irPara(t: number) { if (this.fita.ir(t)) { this.cena.corte(this.fita.bonecos[0].psi); this.heli.r = NaN } }
  mudarCamera(c: CameraReplay) { this.camera = c; this.cena.corte(this.fita.bonecos[0].psi); this.heli.r = NaN }
  /** O helicóptero (camera-replay.ts): o rumo e a altura dele seguem suaves entre os quadros. */
  private heli: Heli = { r: NaN, z: 0 }
  girar(m: Partial<Orbita>) { this.orbita = ajustarOrbita(this.orbita, m) }

  /** Um quadro: anda a fita e desenha. No fim ela volta ao começo, como replay de TV. */
  quadro(dt: number) {
    const f = this.fita, passo = this.tocando ? Math.min(dt, 0.1) * this.vel : 0
    if (passo > 0) this.irPara(f.t + passo >= f.dura ? 0 : f.t + passo)
    // a fita (30 Hz) repete o quadro da batida em dois ou mais quadros da tela: a batida conta uma
    // vez só (o som em camadas e as peças da pancada não podem sair dobrados)
    const amb = f.ambiente, nova = passo > 0 && amb.impacto > 0 && amb.impacto !== this.impactoVisto
    this.impactoVisto = amb.impacto
    this.impacto = nova ? amb.impacto : 0
    this.desenhar(passo)
    const eu = f.bonecos[0], a = f.ambiente
    // o ouvido na câmera do replay (som-de-fora.ts): na de TV o carro passa por ela
    if (this.som) { this.ouvido.daCamera(this.cena.camera, dt); this.som.ouvir(this.ouvido.de(eu)) }
    this.som?.atualizar(eu, { gas: this.tocando ? f.marcas[0].gas : 0, zebra: passo ? a.zebra : 0, grama: passo ? a.grama : 0, brita: passo ? a.brita : 0, impacto: this.impacto, raspa: passo ? a.raspa : 0, ar: passo ? Math.hypot(eu.vx, eu.vy) : 0, parado: !this.tocando, barreira: this.barreira })
    this.som?.rival(null)
    this.som?.sirene(null)
  }

  /** O impacto deste quadro (só no primeiro quadro da tela que mostra a batida), o último visto e no que bateu. */
  private impacto = 0
  private impactoVisto = 0
  private barreira: Barreira = "concreto"

  private desenhar(h: number) {
    const f = this.fita, c = this.cena, a = f.ambiente, eu = f.bonecos[0], m = f.marcas, n = 1 + this.elenco.rivais
    c.sinais.jogador = { ...m[0], buzina: false }
    c.sinais.rivais = m.slice(1, n).map((x) => ({ ...x, buzina: false }))
    c.sinais.aceso = pisca(f.t)
    c.luzesLargada(a.luzes)
    if (f.arvore) c.arvoreArrancada(f.arvore)
    c.desenharRivais(f.bonecos.slice(1, n), h, m.slice(1, n).map((x) => x.i))
    c.jogadorEmS = (m[0].i / this.pista.n) * this.pista.comprimento
    if (this.transito.length) {
      this.transito.forEach((v, k) => { const x = m[n + k]; v.ativo = x.ativo; v.freando = x.freando; v.proj.i = x.i; v.farolT = x.farol ? 1 : 0; v.alertaT = x.alerta ? 1 : 0; lerVeiculo(x.extra, v) })
      this.policia?.viaturas.forEach((v, k) => { const x = m[n + this.transito.length + k]; v.ativa = x.ativo; v.freando = x.freando; v.proj.i = x.i })
      if (this.policia) this.policia.cacando = a.cacando
      c.desenharTrafego(this.transito, h, c.bloqueiosNaTela, this.policia)
    }
    c.sentir(a.zebra, a.grama + a.brita, h ? this.impacto : 0, a.ar, a.brita, h ? a.raspa : 0, h ? a.contato : null)
    // no que bateu (o som): pelo lado do contato na amostra do jogador
    if (this.impacto > 0 && a.contato) {
      const p = this.pista, j = m[0].i, hr = p.rumo[j], lado = (a.contato.x - p.x[j]) * -Math.sin(hr) + (a.contato.y - p.y[j]) * Math.cos(hr)
      this.barreira = temPneus(p, j, Math.sign(lado)) ? "pneus" : "concreto"
    }
    const alvo = { x: eu.x, y: eu.y, z: c.alturaEm(eu.x, eu.y, m[0].i), psi: eu.psi, i: m[0].i }
    c.modoCamera = this.camera === "capo" ? 1 : 0
    c.olharDe = this.camera === "tv" ? cameraDeTv(this.pista, alvo)
      : this.camera === "alto" ? cameraDoAlto(this.pista, alvo, this.heli, h)
      : this.camera === "livre" ? cameraLivre(alvo, this.orbita, (x, y) => c.alturaEm(x, y, m[0].i)) : null
    c.desenhar(eu, m[0].freando, null, h, m[0].i)
  }

  /** A imagem deste instante em 1920×1080, com o filtro e a assinatura do jogo, ou null se o navegador não deixar. */
  async fotografar(filtro: Filtro, legenda: string): Promise<Blob | null> {
    const tela = document.createElement("canvas")
    tela.width = FOTO.largura; tela.height = FOTO.altura
    const x = tela.getContext("2d")
    if (!x) return null
    const css = FILTROS.find((f) => f.id === filtro)?.css ?? "none"
    if ("filter" in x) x.filter = css
    this.cena.fotografar(FOTO.largura, FOTO.altura, (gl) => x.drawImage(gl, 0, 0, FOTO.largura, FOTO.altura))
    if ("filter" in x) x.filter = "none"
    x.textBaseline = "alphabetic"; x.shadowColor = "rgba(0,0,0,.65)"; x.shadowBlur = 10; x.fillStyle = "#fff"
    x.font = "italic 900 34px system-ui"; x.textAlign = "left"; x.fillText("AutoDash 3D", 44, FOTO.altura - 44)
    x.font = "600 22px system-ui"; x.textAlign = "right"; x.fillText(legenda, FOTO.largura - 44, FOTO.altura - 46)
    return new Promise((ok) => tela.toBlob(ok, "image/png"))
  }

  fechar() {
    this.cena.modoCamera = this.modoAntes
    this.cena.sairDoReplay()
  }
}
