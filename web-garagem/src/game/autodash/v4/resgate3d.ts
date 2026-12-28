// AutoDash V4 — o resgate em cena (saiu do render3d.ts, 22/12; refeito em 24/12, dono: "o guincho
// tem que seguir a vida real"). Carro destruído chama o caminhão plataforma (guincho3d.ts), que
// vem pela faixa de serviço, entra pelo portão, encosta de ré, puxa o carro com o cabo, amarra e
// leva para o posto (posto-guincho3d.ts). Aqui: quem está sendo guinchado e quando, as peças na
// cena, a câmera de TV do resgate e o que o som e o HUD precisam saber.
import { Euler, type Group, type InstancedMesh, Matrix4, type Mesh, type PerspectiveCamera, type Scene, Vector3 } from "three"
import { AMBIENTES } from "./ambiente"
import { type Carro, type CarroDef, velocidade } from "./carro"
import { destruido } from "./dano"
import { CAMINHAO, type CarroNoCaminhao, type FaseDoSocorro, PLATAFORMA, RAIO_RODA_GUINCHO, type Quebra, Socorro, montarAjudantes, montarCaminhao, planejar, posarCaminhao, soltarCaminhao } from "./guincho3d"
import { posarRodas } from "./modelo"
import { type Pista, projetar } from "./pista"
import { type PortoesNaCena, type PostoNaCena, type Rede, SOCORRO, montarFaixa, montarPortoes, montarPosto, noPosto, rumoParaDentro } from "./posto-guincho3d"
import { mola, porG } from "./suspensao3d"

/** Um guincho em cena: o resgate, as peças e o estado das rodas e das molas da carroceria. */
export interface RegGuincho {
  /** O resgate (null nos primeiros instantes, com o carro ainda rolando). */
  soc: Socorro | null
  q: Quebra; t0: number; tAnt: number; def: CarroDef; caminhao: Group; operador: Mesh; cabo: Mesh; cintas: InstancedMesh
  giro: number; rol: number; rolV: number; arf: number; arfV: number
  /** Para onde a câmera olha (suavizado) e se ela já está no lugar. */
  olho: Vector3; olhando: boolean
}

/** O guincho no HUD (hud-guincho.ts): a fase e, vindo, os s até ele chegar. */
export interface GuinchoNaTela { fase: "caminho" | "carregando" | "levando" | "posto"; faltam: number }

/** Um caminhão para o som (som-guincho.ts): onde está e o que faz. `id` não se repete. */
export interface SomDoGuincho {
  id: number; x: number; y: number; rpm: number; carga: number
  re: boolean; guincho: boolean; hidraulica: boolean; batidas: number; porta: boolean
}

/** Assenta um grupo no chão da pista (Cena3D.assentar). */
type Assentar = (g: Group, x: number, y: number, psi: number, i: number) => void

export interface OpcoesDoResgate { rede: Rede; escuro: boolean; alt: (x: number, y: number) => number }

const _m = new Matrix4(), _m2 = new Matrix4(), _e = new Euler(0, 0, 0, "YZX"), _v = new Vector3(), _v2 = new Vector3(), _v3 = new Vector3(), _um = new Vector3(1, 1, 1), _zero = new Vector3(0, 0, 0)
const EIXO_X = new Vector3(1, 0, 0)

export class Resgates {
  private guinchos = new Map<Carro, RegGuincho>()
  /** Caminhões cujo carro já não precisa deles (consertado): terminam de sair e somem. */
  private vazios: RegGuincho[] = []
  private scene: Scene
  private pista: Pista
  private assentar: Assentar
  private rede: Rede | null
  private escuro: boolean
  private alt: (x: number, y: number) => number
  private portoes: PortoesNaCena | null = null
  private posto: PostoNaCena | null = null
  private sonsDoQuadro: SomDoGuincho[] = []
  private proximoId = 1
  private ids = new WeakMap<RegGuincho, number>()
  private tempo = 0
  private _todos: RegGuincho[] = []

  /** Os guinchos com carro e os vazios (a lista é reusada: um quadro só). */
  private todos(): RegGuincho[] {
    const l = this._todos
    l.length = 0
    for (const r of this.guinchos.values()) l.push(r)
    for (const r of this.vazios) l.push(r)
    return l
  }

  constructor(scene: Scene, pista: Pista, assentar: Assentar, op?: OpcoesDoResgate) {
    this.scene = scene; this.pista = pista; this.assentar = assentar
    this.rede = op?.rede ?? null; this.escuro = op?.escuro ?? false; this.alt = op?.alt ?? (() => 0)
    const r = this.rede
    if (!r) return
    // a faixa de terra só onde há portão e posto (nos circuitos; na arrancada e na rodovia ele vem pela pista)
    if (r.portoes.length || r.posto) scene.add(montarFaixa(pista, r, this.alt))
    if (r.portoes.length) {
      const amb = AMBIENTES[pista.def.ambiente ?? "dia"]
      this.portoes = montarPortoes(pista, r, amb.portaoBaixo && amb.muro ? { cor: amb.muro[0] } : undefined); scene.add(this.portoes.grupo)
    }
    if (r.posto) {
      this.posto = montarPosto(r.posto, this.escuro)
      scene.add(this.posto.grupo)
      // o segundo caminhão, parado no pátio na frente da outra baia, de frente para a pista
      const q = r.posto, g = montarCaminhao(this.escuro), w = noPosto(q, q.reserva, SOCORRO.galpao.patio - CAMINHAO.frente - 0.6)
      g.position.set(w.x, q.alto, -w.y)
      g.rotation.y = rumoParaDentro(q) + Math.PI
      posarCaminhao(g, { giro: 0, esterco: 0, rol: 0, arf: 0, plataforma: 0, motorista: false, tempo: 0, giroflex: false, pisca: 0, freio: false, re: false, farol: false })
      scene.add(g)
    }
  }

  /** O resgate do carro, se ele está sendo guinchado (a câmera do jogador sai e mostra). */
  de(c: Carro) { return this.guinchos.get(c) }

  /** No replay os caminhões somem (e voltam na saída). */
  mostrar(sim: boolean) {
    for (const r of this.todos()) {
      r.caminhao.visible = sim && !!r.soc && r.soc.fase !== "fim"
      if (!sim) r.operador.visible = r.cabo.visible = r.cintas.visible = false
    }
  }

  /** Corrida nova: os caminhões de antes vão embora; portões e porta fecham. */
  largarTodos() {
    for (const r of this.guinchos.values()) this.largar(r)
    for (const r of this.vazios) this.largar(r)
    this.guinchos.clear(); this.vazios = []
    this.quadro(this.tempo)
  }

  /**
   * O guincho do carro destruído neste quadro: anda o resgate e põe o caminhão, o carro (puxado
   * ou na plataforma), o operador, o cabo e as cintas no lugar. Chamado depois de `posarRodas`
   * (as rodas do carro puxado rolam aqui). Devolve true com o carro já nas mãos do guincho (aí
   * a fumaça para).
   */
  guinchar(c: Carro, g: Group, i: number, tempo: number): boolean {
    let rec = this.guinchos.get(c)
    if (!c.dano || !destruido(c.dano)) {
      if (rec) { this.guinchos.delete(c); this.desistir(rec); g.visible = true }
      return false
    }
    if (!this.rede) return false
    if (!rec) {
      const pr = projetar(this.pista, c.x, c.y, i)
      const ajud = montarAjudantes()
      rec = {
        soc: null, q: { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }, t0: tempo, tAnt: 0, def: c.def, caminhao: montarCaminhao(this.escuro), ...ajud,
        giro: 0, rol: 0, rolV: 0, arf: 0, arfV: 0, olho: new Vector3(c.x, 0, -c.y), olhando: false,
      }
      rec.caminhao.visible = false; rec.operador.visible = rec.cabo.visible = rec.cintas.visible = false
      this.scene.add(rec.caminhao, rec.operador, rec.cabo, rec.cintas)
      this.guinchos.set(c, rec)
    }
    const t = tempo - rec.t0
    // o plano sai com o carro parado (ou depois de 4 s): antes ele ainda pode estar rolando
    if (!rec.soc) {
      const pr = projetar(this.pista, c.x, c.y, rec.q.i)
      rec.q = { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }
      if (velocidade(c) > 0.4 && t < 4) return false
      const soc = new Socorro(this.pista, this.rede, planejar(this.pista, this.rede, rec.q, c.def, t), c.def)
      soc.rolInicial = c.capota?.fi ?? 0
      soc.passo(t)
      rec.soc = soc
      rec.caminhao.visible = true
    }
    this.andar(rec, t)
    const s = rec.soc!
    if (s.fase === "fim") { g.visible = false; return true }
    if (s.carro) { this.porCarro(rec, s.carro, g, c); g.visible = true }
    return !!s.carro
  }

  /**
   * Uma vez por quadro, depois dos carros: os caminhões vazios seguem saindo, e os portões e a
   * porta do galpão abrem o tanto que o caminhão mais perto pede.
   */
  quadro(tempo: number) {
    this.tempo = tempo
    for (const r of this.vazios) this.andar(r, tempo - r.t0)
    for (let k = this.vazios.length - 1; k >= 0; k--) {
      const r = this.vazios[k]
      if (!r.soc || r.soc.fase === "fim") { this.largar(r); this.vazios.splice(k, 1) }
    }
    const todos = this.todos()
    if (this.portoes && this.rede) for (let k = 0; k < this.rede.portoes.length; k++) {
      let u = 0
      for (const r of todos) u = Math.max(u, r.soc?.portoes.get(k) ?? 0)
      this.portoes.abrir(k, u)
    }
    if (this.posto) {
      let u = 0
      for (const r of todos) u = Math.max(u, r.soc?.porta ?? 0)
      this.posto.abrir(u)
    }
  }

  /** Os caminhões para o som neste quadro (os objetos são reusados: leia na hora). */
  sons(): SomDoGuincho[] {
    const lista = this.sonsDoQuadro
    let n = 0
    for (const r of this.todos()) {
      const s = r.soc
      if (!s || s.fase === "fim" || !r.caminhao.visible) continue
      let id = this.ids.get(r)
      if (!id) { id = this.proximoId++; this.ids.set(r, id) }
      const o = lista[n] ?? (lista[n] = { id: 0, x: 0, y: 0, rpm: 0, carga: 0, re: false, guincho: false, hidraulica: false, batidas: 0, porta: false })
      o.id = id; o.x = s.caminhao.x; o.y = s.caminhao.y; o.rpm = s.fase === "dentro" ? 0 : s.rpm; o.carga = s.carga
      o.re = s.deRe; o.guincho = s.guinchando; o.hidraulica = s.hidraulica; o.batidas = s.batidas; o.porta = s.porta > 0 && s.porta < 1
      s.batidas = 0
      n++
    }
    lista.length = n
    return lista
  }

  /** O guincho do carro no HUD (null: o carro não está sendo guinchado). */
  naTela(c: Carro): GuinchoNaTela | null {
    const r = this.guinchos.get(c), s = r?.soc
    if (!r) return null
    if (!s) return { fase: "caminho", faltam: Math.max(0, 15 - (this.tempo - r.t0)) }
    const f: FaseDoSocorro = s.fase
    if (f === "vindo") return { fase: "caminho", faltam: s.faltaChegar() }
    if (f === "dentro" || f === "fim") return { fase: "posto", faltam: 0 }
    if (f === "saindo" || f === "posto" || s.cintas > 0) return { fase: "levando", faltam: 0 }
    return { fase: "carregando", faltam: 0 }
  }

  /**
   * A câmera do resgate, como na transmissão (dono, 24/12: no print a câmera ficava dentro da tela
   * de proteção): parada do lado de dentro do muro, longe do caminho do caminhão (guincho3d.ts
   * `cameraDoPlano`), virando para acompanhar e fechando o zoom no que importa. Depois do corte,
   * no pátio do posto, de frente para a porta. Devolve o campo de visão.
   */
  filmar(r: RegGuincho, cam: PerspectiveCamera, h: number): number {
    const s = r.soc, q = r.q, posto = this.rede?.posto
    // o alvo: o carro e o caminhão (vindo de longe, mais o caminhão), ou só o caminhão saindo
    let ax = q.x, ay = q.y, az = 0.8, espalha = 4
    if (s) {
      const c = s.caminhao, d = Math.hypot(c.x - q.x, c.y - q.y)
      if (s.fase === "vindo" || s.fase === "re" || s.fase === "carrega") {
        const w = Math.min(0.7, Math.max(0.4, d / 90))
        ax = q.x + (c.x - q.x) * w; ay = q.y + (c.y - q.y) * w; espalha = Math.min(40, d * 0.55 + 4); az = 1.3
      } else { ax = c.x; ay = c.y; espalha = 6; az = 1.6 }
    }
    const noPosto2 = !!s && !!posto && (s.fase === "posto" || s.fase === "dentro" || s.fase === "fim")
    let px: number, py: number, pz: number
    if (noPosto2 && posto) {
      const w = noPosto(posto, posto.dirX * 10, 5.2)
      px = w.x; py = w.y; pz = posto.alto + 4.3
      if (s!.fase !== "posto") { const pt = noPosto(posto, posto.trabalho, SOCORRO.galpao.patio); ax = pt.x; ay = pt.y; az = posto.alto + 2.4; espalha = 7 }
    } else { px = s?.plano.camera.x ?? q.x; py = s?.plano.camera.y ?? q.y; pz = s?.plano.camera.z ?? this.pista.z[q.i] + 4.6 }
    if (!noPosto2) az += this.pista.z[q.i]
    _v.set(ax, az, -ay)
    if (!r.olhando || s?.cortou) { r.olho.copy(_v); r.olhando = true } else r.olho.lerp(_v, Math.min(1, h * 2.2))
    cam.position.set(px, pz, -py)
    cam.lookAt(r.olho)
    const dist = cam.position.distanceTo(r.olho)
    return Math.max(24, Math.min(60, (2 * Math.atan((espalha / 2 + 5) / Math.max(1, dist)) * 180) / Math.PI))
  }

  /** Anda o resgate e posa o caminhão e os ajudantes. */
  private andar(r: RegGuincho, t: number) {
    const s = r.soc
    if (!s) return
    s.passo(t)
    const cam = r.caminhao, c = s.caminhao, p = this.pista
    if (s.fase === "fim") { cam.visible = false; r.operador.visible = r.cabo.visible = r.cintas.visible = false; return }
    // dentro do muro, o chão da pista; fora, o do terreno (a faixa e o posto)
    if (Math.abs(s.proj.lado) < p.muro + 0.5) this.assentar(cam, c.x, c.y, c.psi, s.proj.i)
    else {
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), h0 = this.alt(c.x, c.y)
      const frente = this.alt(c.x + cp * 3, c.y + sp * 3) - this.alt(c.x - cp * 3, c.y - sp * 3)
      const lado = this.alt(c.x - sp * 1.2, c.y + cp * 1.2) - this.alt(c.x + sp * 1.2, c.y - cp * 1.2)
      cam.rotation.order = "YZX"
      cam.position.set(c.x, h0, -c.y)
      cam.rotation.set(Math.atan(lado / 2.4), c.psi, Math.atan(frente / 6))
    }
    const h = Math.min(1 / 30, Math.max(0, t - r.tAnt)), C = CAMINHAO
    r.tAnt = t
    r.giro = (r.giro - (c.vx / RAIO_RODA_GUINCHO) * h) % (Math.PI * 2)
    ;[r.rol, r.rolV] = mola(r.rol, r.rolV, porG(c.ay, C.rolagemPorG), C.mola, C.amortece, h)
    ;[r.arf, r.arfV] = mola(r.arf, r.arfV, porG(c.ax, C.arfagemPorG), C.mola, C.amortece, h)
    const trabalhando = s.fase !== "dentro"
    posarCaminhao(cam, {
      giro: r.giro, esterco: c.delta, rol: r.rol, arf: r.arf, plataforma: s.plataforma, motorista: !s.operador, tempo: t,
      giroflex: trabalhando, pisca: s.pisca, freio: s.freando, re: c.cambio.re, farol: this.escuro,
    })
    cam.updateMatrixWorld(true)
    // o operador, de pé ao lado do caminhão (balança um pouco andando)
    const op = s.operador
    r.operador.visible = !!op
    if (op) {
      this.doCaminhao(cam, op.x, Math.abs(Math.sin(op.passo * 2.6)) * 0.04, op.w, _v)
      r.operador.position.copy(_v)
      r.operador.rotation.set(0, c.psi + op.rumo, Math.sin(op.passo * 2.6) * 0.05)
    }
    // o cabo: do tambor do guincho até o gancho
    r.cabo.visible = !!s.cabo
    if (s.cabo) {
      this.doCaminhao(cam, s.cabo.x, s.cabo.h, 0, _v)
      this.doCaminhao(cam, s.cabo.ate.x, s.cabo.ate.h, s.cabo.ate.w, _v2)
      const d = _v3.copy(_v2).sub(_v), comp = d.length()
      r.cabo.position.copy(_v)
      r.cabo.quaternion.setFromUnitVectors(EIXO_X, d.normalize())
      r.cabo.scale.set(Math.max(0.05, comp), 1, 1)
    }
    r.cintas.visible = s.cintas > 0
  }

  /** Um ponto do quadro do caminhão (x para a frente, h para cima, w para a esquerda) na cena. */
  private doCaminhao(cam: Group, x: number, h: number, w: number, fora: Vector3) {
    return fora.set(x, h, -w).applyMatrix4(cam.matrixWorld)
  }

  /** O carro no quadro do caminhão (puxado na rampa ou na plataforma) e as cintas nas rodas. */
  private porCarro(r: RegGuincho, k: CarroNoCaminhao, g: Group, c: Carro) {
    const cam = r.caminhao, s = r.soc!
    if (k.noPiso) {
      // na plataforma: o quadro dela (balança com a carroceria e desce e sobe com ela)
      const pl = cam.userData.plataforma as Mesh
      pl.updateMatrixWorld(true)
      _m.makeTranslation(PLATAFORMA.carga, PLATAFORMA.piso, 0).multiply(_m2.makeRotationY(k.rumo))
      _m.premultiply(pl.matrixWorld)
    } else {
      _m.makeRotationFromEuler(_e.set(k.rol, k.rumo, k.arf, "YZX")).setPosition(k.x, k.h, -k.w)
      _m.premultiply(cam.matrixWorld)
    }
    _m.decompose(g.position, g.quaternion, _v)
    g.rotation.setFromQuaternion(g.quaternion, "YZX")
    g.updateMatrixWorld(true)
    // as rodas rolam com o que o carro andou (o bico ou a traseira vai na frente)
    const raio = (g.userData.raioRoda as number) || 0.32
    if (g.userData.pivos) posarRodas(g, 0, (s.plano.peloBico ? -1 : 1) * k.rolou / raio, c.dano)
    // as cintas: uma em cada roda, por fora, na ordem em que o operador passa
    if (s.cintas > 0) {
      const a = r.def.a, b = r.def.b, l = r.def.largura / 2 + 0.03
      const lado = -s.plano.lado // o de dentro primeiro (o operador)
      const rodas = [[-b, lado], [a, lado], [-b, -lado], [a, -lado]]
      for (let j = 0; j < 4; j++) {
        const [x, ld] = rodas[j]
        _v.set(x, 0, -ld * l).applyMatrix4(g.matrixWorld)
        _m2.compose(_v, g.quaternion, j < s.cintas ? _um : _zero)
        r.cintas.setMatrixAt(j, _m2)
      }
      r.cintas.instanceMatrix.needsUpdate = true
    }
  }

  /** O carro saiu (consertado): o caminhão termina o que fazia e vai embora vazio. */
  private desistir(r: RegGuincho) {
    if (!r.soc || r.soc.fase === "fim") { this.largar(r); return }
    r.soc.soltar()
    r.cabo.visible = r.cintas.visible = false
    this.vazios.push(r)
  }

  private largar(r: RegGuincho) {
    this.scene.remove(r.caminhao, r.operador, r.cabo, r.cintas)
    soltarCaminhao(r.caminhao)
    r.cintas.dispose()
  }
}
