// AutoDash V4 — textos em placas no mundo (nomes de curva e metros para a freada).
import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry } from "three"

/** Faixa de texto (nome da pista no pórtico). */
export function rotulo(texto: string): Mesh {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#111827"; x.fillRect(0, 0, 512, 96)
  x.fillStyle = "#f8fafc"; x.font = "bold 52px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, 256, 50, 490)
  return new Mesh(new PlaneGeometry(10, 1.9), new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
}

/** Placa de distância (150, 100, 50) antes de uma curva. */
export function placa(texto: string): Mesh {
  const cv = document.createElement("canvas")
  cv.width = 128; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = "#fff"; x.fillRect(0, 0, 128, 96)
  x.strokeStyle = "#111"; x.lineWidth = 8; x.strokeRect(4, 4, 120, 88)
  x.fillStyle = "#111"; x.font = "bold 56px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, 64, 52)
  const m = new Mesh(new PlaneGeometry(1.6, 1.2), new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
  return m
}
