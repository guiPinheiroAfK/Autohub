// AutoDash V4 — o resgate em cena (saiu do render3d.ts, 22/12): carro destruído chama o caminhão
// do guincho, que vem por fora do muro, ergue o carro com o guindaste e vai embora com ele na
// prancha. As peças e o roteiro são do guincho3d.ts; aqui, quem está sendo guinchado e quando.
import type { Group, Mesh, MeshLambertMaterial, Scene } from "three"
import type { Carro } from "./carro"
import { destruido } from "./dano"
import { CAMINHAO, CaminhaoIndo, GUINCHO_3D, type Quebra, RAIO_RODA_GUINCHO, montarBraco, montarGuincho, posarGuincho, poseDoGuincho } from "./guincho3d"
import { type Pista, projetar } from "./pista"
import { soltar } from "./soltar"
import { mola, porG } from "./suspensao3d"

/** Um guincho em cena: o roteiro, as peças e o estado das rodas e das molas da carroceria. */
export interface RegGuincho {
  q: Quebra; t0: number; caminhao: Group; braco: Mesh; cabo: Mesh; indo?: CaminhaoIndo; tAnt?: number
  giro: number; rol: number; rolV: number; arf: number; arfV: number
}

/** Assenta um grupo no chão da pista (Cena3D.assentar). */
type Assentar = (g: Group, x: number, y: number, psi: number, i: number) => void

export class Resgates {
  private guinchos = new Map<Carro, RegGuincho>()
  private scene: Scene
  private pista: Pista
  private assentar: Assentar

  constructor(scene: Scene, pista: Pista, assentar: Assentar) {
    this.scene = scene; this.pista = pista; this.assentar = assentar
  }

  /** O resgate do carro, se ele está sendo guinchado (a câmera do jogador sai e mostra). */
  de(c: Carro) { return this.guinchos.get(c) }

  /** No replay os caminhões somem (e voltam na saída). */
  mostrar(sim: boolean) { for (const r of this.guinchos.values()) r.caminhao.visible = r.braco.visible = r.cabo.visible = sim }

  /** Corrida nova: os caminhões de antes vão embora. */
  largarTodos() {
    for (const r of this.guinchos.values()) this.largar(r)
    this.guinchos.clear()
  }

  /**
   * O guincho (lote 3): com o carro destruído, o caminhão vem por fora do muro, para ao lado e
   * o guindaste passa o carro por cima do muro até a prancha (guincho3d.ts). Tudo pelo relógio
   * do desenho; o jogo tira o carro da prova (jogo.ts). Devolve true com o carro já pendurado
   * (aí a fumaça para).
   */
  guinchar(c: Carro, g: Group, i: number, tempo: number): boolean {
    let rec = this.guinchos.get(c)
    if (!c.dano || !destruido(c.dano)) {
      if (rec) { this.largar(rec); this.guinchos.delete(c); g.visible = true }
      return false
    }
    if (!rec) {
      const pr = projetar(this.pista, c.x, c.y, i)
      rec = { q: { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }, t0: tempo, caminhao: montarGuincho(), ...montarBraco(), giro: 0, rol: 0, rolV: 0, arf: 0, arfV: 0 }
      this.scene.add(rec.caminhao, rec.braco, rec.cabo)
      this.guinchos.set(c, rec)
    }
    // até o braço alcançar, o carro ainda pode estar rolando: o roteiro segue de onde ele está
    if (tempo - rec.t0 < GUINCHO_3D.alcanca && Math.hypot(c.x - rec.q.x, c.y - rec.q.y) < 50) {
      const pr = projetar(this.pista, c.x, c.y, rec.q.i)
      rec.q = { x: c.x, y: c.y, psi: c.psi, i: pr.i, s: pr.s, lado: pr.lado }
    }
    const G = GUINCHO_3D, t = tempo - rec.t0, pose = poseDoGuincho(this.pista, rec.q, t), cam = rec.caminhao
    const dt = tempo - (rec.tAnt ?? tempo)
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
    rec.tAnt = tempo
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

  private largar(r: { caminhao: Group; braco: Mesh; cabo: Mesh }) {
    this.scene.remove(r.caminhao, r.braco, r.cabo)
    soltar(r.caminhao); soltar(r.braco); soltar(r.cabo)
  }
}
