// AutoDash V4 — o carro que se despedaça (dono, 28/12: "legal bater o carro, joga coisas pra fora;
// acho que poderíamos fazer o carro meio que despedaçar também"). Só desenho: a física do dano não
// muda (dano.ts), e o carro segue com as quatro rodas na conta.
//
// O que sai do próprio carro, como peça de verdade (a malha dele, não uma lasca):
// - a asa de trás (a do jogador, que é um grupo à parte; a do rival vai junto da lataria): com a
//   traseira muito batida ela voa, quica e fica no chão. No box a traseira é consertada e o carro
//   volta com asa;
// - uma roda, quando o carro é destruído (dano.ts `destruido`): a mais torta sai rolando, e a
//   lataria solta mais um monte de lascas (destrocos3d.ts).
// Cada peça solta é uma malha que divide a geometria e o material do carro (nada novo na placa),
// com no máximo `PEDACOS.max` no chão: a mais velha dá lugar à nova.
import { Group, type InstancedMesh, Matrix4, Mesh, type Object3D, Quaternion, Vector3 } from "three"
import { type Dano, type ZonaDano, destruido } from "./dano"

export const PEDACOS = {
  /** Peças soltas no chão ao mesmo tempo. */
  max: 8,
  /** s que a peça fica no chão antes de sumir. */
  fica: 14,
  /** A traseira (como o amassado mede: a raiz do dano, a cicatriz pela metade) em que a asa voa. */
  asa: 0.7,
  /** Restituição e atrito no quique, e abaixo de que m/s a peça para. */
  quica: 0.3, atrito: 0.55, para: 0.4,
  /** m/s do tranco para cima e para fora quando solta, e o giro (rad/s). */
  sobe: 3.5, fora: 3, giro: 9,
}

const G = 9.81

/** A zona como o amassado vê (amassado.ts): a raiz do dano, a cicatriz do box pela metade. */
const zona = (d: Dano, z: ZonaDano) => Math.sqrt(Math.max(0, d[z] - 0.5 * (d.resto?.[z] ?? 0)))

interface Solta { o: Object3D; v: Vector3; w: Vector3; t: number; raio: number; parada: boolean }
/** O que já saiu de um carro (fica no userData dele). */
interface Soltos { asa: boolean; roda: number }

const _m = new Matrix4(), _eixo = new Vector3(), _dq = new Quaternion()

export class Pedacos {
  readonly grupo = new Group()
  private soltas: Solta[] = []
  private semente = 7

  private sorte() { this.semente = (this.semente * 16807) % 2147483647; return this.semente / 2147483647 }

  /**
   * Olha o dano do carro `g` (depois de `posarRodas`) e solta o que quebrou; o que o box consertou
   * volta. `vx`, `vz`: a velocidade do carro (Three). Devolve verdadeiro no quadro em que o carro
   * morreu (quem chama solta a chuva de lascas).
   */
  carro(g: Group, d: Dano | undefined, vx: number, vz: number) {
    const s = (g.userData.soltos ??= { asa: false, roda: -1 }) as Soltos
    // a asa: só o grupo à parte (a do jogador)
    const asa = g.userData.asa as Group | undefined
    if (asa) {
      const quer = !!d && (zona(d, "traseira") >= PEDACOS.asa || destruido(d))
      if (quer && !s.asa) this.soltar(asa, vx, vz, 0.6)
      s.asa = quer
      asa.visible = !quer
    }
    // a roda: a mais torta, quando o carro morre
    const morto = !!d && destruido(d)
    let acabou = false
    if (morto && s.roda < 0) {
      acabou = true
      const rodas = d.rodas ?? [0, 0, 0, 0]
      let k = 0
      for (let i = 1; i < 4; i++) if ((rodas[i] ?? 0) > (rodas[k] ?? 0)) k = i
      const malha = g.userData.malhaRodas as InstancedMesh | undefined
      if (malha) {
        g.updateWorldMatrix(true, false); malha.getMatrixAt(k, _m); _m.premultiply(malha.matrixWorld)
        const r = new Mesh(malha.geometry, malha.material)
        _m.decompose(r.position, r.quaternion, r.scale)
        this.guardar(r, vx, vz, (g.userData.raioRoda as number | undefined) ?? 0.32, k % 2 ? 1 : -1)
      }
      s.roda = k
    } else if (!morto) s.roda = -1
    // a roda que saiu fica sem desenho no carro (posarRodas a põe de novo a cada quadro)
    if (s.roda >= 0) {
      const malha = g.userData.malhaRodas as InstancedMesh | undefined
      if (malha) { malha.setMatrixAt(s.roda, _m.makeScale(0, 0, 0)); malha.instanceMatrix.needsUpdate = true }
    }
    return acabou
  }

  /** Solta uma cópia de `o` (que divide geometria e material) no lugar dele no mundo. */
  private soltar(o: Object3D, vx: number, vz: number, raio: number) {
    o.updateWorldMatrix(true, false)
    const c = o.clone()
    c.visible = true
    o.matrixWorld.decompose(c.position, c.quaternion, c.scale)
    this.guardar(c, vx, vz, raio, this.sorte() < 0.5 ? -1 : 1)
  }

  private guardar(o: Object3D, vx: number, vz: number, raio: number, lado: number) {
    if (this.soltas.length >= PEDACOS.max) { const v = this.soltas.shift()!; this.grupo.remove(v.o) }
    const P = PEDACOS, ang = Math.atan2(vz, vx) + lado * Math.PI / 2
    const v = new Vector3(vx * 0.8 + Math.cos(ang) * P.fora * (0.5 + this.sorte()), P.sobe * (0.7 + 0.6 * this.sorte()), vz * 0.8 + Math.sin(ang) * P.fora * (0.5 + this.sorte()))
    const w = new Vector3(this.sorte() - 0.5, this.sorte() - 0.5, this.sorte() - 0.5).normalize().multiplyScalar(P.giro * (0.5 + this.sorte()))
    o.matrixAutoUpdate = true
    this.grupo.add(o)
    this.soltas.push({ o, v, w, t: 0, raio, parada: false })
  }

  /** Um quadro: a gravidade, o giro, o quique no chão e o tempo no chão. */
  quadro(h: number, chao: (x: number, z: number) => number) {
    if (h <= 0 || !this.soltas.length) return
    const P = PEDACOS
    for (let k = this.soltas.length - 1; k >= 0; k--) {
      const s = this.soltas[k], o = s.o
      s.t += h
      if (s.t > P.fica) { this.grupo.remove(o); this.soltas.splice(k, 1); continue }
      if (s.parada) continue
      s.v.y -= G * h
      o.position.addScaledVector(s.v, h)
      const giro = s.w.length()
      if (giro > 1e-4) { _dq.setFromAxisAngle(_eixo.copy(s.w).divideScalar(giro), giro * h); o.quaternion.premultiply(_dq) }
      const y0 = chao(o.position.x, o.position.z) + s.raio * 0.5
      if (o.position.y < y0) {
        o.position.y = y0
        if (s.v.y < 0) s.v.y = -s.v.y * P.quica
        s.v.x *= 1 - P.atrito; s.v.z *= 1 - P.atrito; s.w.multiplyScalar(0.6)
        if (Math.hypot(s.v.x, s.v.y, s.v.z) < P.para) { s.parada = true; s.v.set(0, 0, 0) }
      }
    }
  }

  /** Corrida nova, rebobinar: tira tudo do chão. */
  limpar() {
    for (const s of this.soltas) this.grupo.remove(s.o)
    this.soltas.length = 0
  }
}

