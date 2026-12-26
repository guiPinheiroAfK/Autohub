// AutoDash V4 — o estado do carro no HUD (estudo 22, dono 26/12: "Batidas do carro. Quero sentir
// que o carro tenha mais componentes"): freio, motor e chassi numa coluna pequena à esquerda do
// carrinho do dano (hud-pneus.ts), cada um com a barra do que resta e a cor dele. Só com o dano
// ligado (a regra que faz as peças gastarem, dano.ts). Pisca na batida, como o tranco da câmera.
import { type Carro } from "./carro"
import { DE_FABRICA, FREIO_GASTO, fatorDaPastilha, fatorDoCalor, fatorDoMotor, motorQuebrou, pastilhaGasta, totalDano } from "./dano"
import { noCanto } from "./hud-zoom"

const COR = { bom: "#22c55e", aviso: "#facc15", ruim: "#ef4444", quente: "#fb923c", fundo: "rgba(17,24,39,.85)", texto: "#e5e7eb" }

/** Uma linha do estado: o nome, o que resta (0..1) e o aviso curto (null: nenhum). */
export interface LinhaEstado { nome: string; resta: number; aviso: string | null; cor: string }

const corDo = (resta: number) => (resta >= 0.85 ? COR.bom : resta >= 0.6 ? COR.aviso : COR.ruim)

/**
 * As três linhas do carro agora (sem dano: nenhuma). Freio: a força que sobra (pastilha × disco
 * quente); motor: a força que o gasto deixa; chassi: o inverso da média do dano das zonas.
 */
export function estadoDoCarro(c: Carro): LinhaEstado[] {
  const d = c.dano
  if (!d) return []
  const dur = c.def.durabilidade ?? DE_FABRICA
  const pastilha = fatorDaPastilha(d), calor = fatorDoCalor(d, dur.fading), freio = pastilha * calor
  const quente = (d.disco ?? FREIO_GASTO.ar) > dur.fading
  const motor = motorQuebrou(d) ? 0 : fatorDoMotor(d), chassi = 1 - totalDano(d)
  return [
    { nome: "FREIO", resta: freio, cor: quente && calor < 0.97 ? COR.quente : corDo(freio),
      aviso: pastilhaGasta(d) && pastilha < 0.9 ? "PASTILHA" : quente && calor < 0.97 ? "QUENTE" : null },
    { nome: "MOTOR", resta: motor, cor: corDo(motor), aviso: motor === 0 ? "QUEBROU" : motor < 0.95 ? "GASTO" : null },
    { nome: "CHASSI", resta: chassi, cor: corDo(chassi),
      aviso: (d.lataria ?? 1) > 1.05 ? "FRÁGIL" : (d.lataria ?? 1) < 0.95 ? "GAIOLA" : null },
  ]
}

/**
 * Desenha o estado no quadro de 540 linhas (o mesmo dos outros HUDs), crescendo do mesmo canto que
 * o pneu no celular deitado (`zoom`, hud-zoom.ts).
 */
export function desenharEstado(x: CanvasRenderingContext2D, W: number, H: number, c: Carro, zoom?: number) {
  const linhas = estadoDoCarro(c)
  if (!linhas.length) return
  const s = H / 540, L = W / s, cy = 262
  // à esquerda do carrinho do dano (hud-pneus.ts: o carrinho em L − 128, o pneu em L − 54)
  const x0 = L - 236, larg = 58, alto = 4, passo = 15, y0 = cy - passo
  const golpe = c.dano?.golpe ?? 0
  x.save(); x.scale(s, s); noCanto(x, L, cy, zoom)
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  x.textBaseline = "middle"; x.font = "bold 9px system-ui"
  linhas.forEach((l, k) => {
    const y = y0 + k * passo
    x.textAlign = "left"; x.fillStyle = COR.texto
    x.fillText(l.nome, x0, y - 4)
    x.textAlign = "right"; x.fillStyle = l.aviso ? l.cor : COR.texto
    x.fillText(l.aviso ?? `${Math.round(l.resta * 100)}%`, x0 + larg + 34, y - 4)
    x.shadowBlur = 0
    x.fillStyle = COR.fundo; x.fillRect(x0, y + 1, larg + 34, alto)
    x.fillStyle = l.cor; x.fillRect(x0, y + 1, (larg + 34) * Math.max(0, Math.min(1, l.resta)), alto)
    x.shadowBlur = 6
  })
  // a batida: a coluna pisca em vermelho pela força do tranco (dano.ts `golpe`, some em ~0,4 s)
  if (golpe > 0.05) {
    x.shadowBlur = 0; x.globalAlpha = Math.min(0.6, golpe)
    x.strokeStyle = COR.ruim; x.lineWidth = 2
    x.strokeRect(x0 - 4, y0 - 12, larg + 42, passo * 3 + 6)
    x.globalAlpha = 1
  }
  x.restore()
}
