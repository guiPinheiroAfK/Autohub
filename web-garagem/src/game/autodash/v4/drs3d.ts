// AutoDash V4 — a zona de DRS pintada (dono, 17/12: "comparando com F1, o que faz falta na
// estética?"). Só o desenho, como nas pistas de F1 de hoje: na reta mais comprida, a linha branca
// de ativação atravessando o asfalto, "DRS" pintado no chão logo depois e a placa de cada lado.
// A física não muda (o jogo não tem asa móvel).
import { BoxGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from "three"
import { type Pista, pontoLateral } from "./pista"

export const DRS = {
  /** Reta mínima (m) para ter zona: menos que isso não dá para abrir a asa. */
  minimo: 300,
  /** A linha fica tantos metros depois da saída da curva. */
  depois: 60,
  /** Curvatura abaixo da qual a pista conta como reta (1/m). */
  reta: 1 / 400,
  /** A grade de largada (atrás da linha de chegada): a linha não cai em cima dela. */
  grade: 110,
}

/** O começo e o fim (amostras) da reta mais comprida da pista, ou null se nenhuma passa do mínimo. */
export function retaDoDRS(p: Pista): { ini: number; fim: number } | null {
  const n = p.n, reta = (i: number) => Math.abs(p.k[(i + n) % n]) < DRS.reta
  // começa a contar numa curva, para a reta que passa pela amostra 0 não ficar partida em duas
  let k0 = 0
  while (k0 < n && reta(k0)) k0++
  if (k0 === n) return null
  let melhor: { ini: number; fim: number } | null = null, ini = -1
  for (let k = k0 + 1; k <= k0 + n; k++) {
    if (reta(k) && ini < 0) ini = k
    if (!reta(k) && ini >= 0) {
      if (k - ini >= DRS.minimo && (!melhor || k - ini > melhor.fim - melhor.ini)) melhor = { ini, fim: k - 1 }
      ini = -1
    }
  }
  return melhor
}

/** Onde cai a linha de ativação (amostra), fora da grade de largada. */
export function linhaDoDRS(p: Pista): number | null {
  const r = retaDoDRS(p)
  if (!r) return null
  let i = (r.ini + DRS.depois) % p.n
  if (i > p.n - DRS.grade || i < 5) i = Math.max(15, (r.ini + DRS.depois + DRS.grade) % p.n)
  return i
}

function textoNoChao(): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = 256; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#f1f1f1"; x.font = "bold 84px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText("DRS", 128, 52)
  return new CanvasTexture(cv)
}

function textoDaPlaca(): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = 128; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 96)
  x.fillStyle = "#16a34a"; x.fillRect(0, 70, 128, 26)
  x.strokeStyle = "#111"; x.lineWidth = 6; x.strokeRect(3, 3, 122, 90)
  x.fillStyle = "#111"; x.font = "bold 50px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText("DRS", 64, 38)
  return new CanvasTexture(cv)
}

/** A linha, o "DRS" no chão e as duas placas; null se a pista não tem reta para isso. */
export function zonaDeDRS(p: Pista): Group | null {
  const i = linhaDoDRS(p)
  if (i === null) return null
  const g = new Group(), r = p.rumo[i], larg = p.def.largura
  const noChao = (geo: PlaneGeometry, j: number, y: number) => {
    const q = pontoLateral(p, j, 0)
    return geo.rotateX(-Math.PI / 2).rotateZ(Math.atan(p.inclina[j])).rotateY(r).translate(q.x, p.z[j] + y, -q.y)
  }
  // a linha de ativação, de zebra a zebra
  g.add(new Mesh(noChao(new PlaneGeometry(0.3, larg), i, 0.023), new MeshBasicMaterial({ color: 0xf1f1f1 })))
  // "DRS" no chão, de pé para quem chega, um pouco depois da linha
  const j = (i + 6) % p.n
  const letras = noChao(new PlaneGeometry(larg * 0.55, 4).rotateZ(-Math.PI / 2), j, 0.024)
  g.add(new Mesh(letras, new MeshBasicMaterial({ map: textoNoChao(), transparent: true, depthWrite: false })))
  // a placa de cada lado, num poste, antes do muro
  const tex = textoDaPlaca(), poste = new MeshLambertMaterial({ color: 0x3a3d42 })
  for (const lado of [-1, 1]) {
    const q = pontoLateral(p, i, lado * Math.min(p.meia + 2.6, p.muro - 0.8))
    const pl = new Mesh(new PlaneGeometry(1.4, 1.05), new MeshBasicMaterial({ map: tex, side: DoubleSide }))
    pl.position.set(q.x, p.z[i] + 1.6, -q.y); pl.rotation.y = r - Math.PI / 2
    const pe = new Mesh(new BoxGeometry(0.08, 1.1, 0.08), poste)
    pe.position.set(q.x, p.z[i] + 0.55, -q.y)
    g.add(pl, pe)
  }
  return g
}
