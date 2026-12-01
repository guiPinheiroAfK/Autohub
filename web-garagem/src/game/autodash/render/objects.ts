// AutoDash — render/objects.ts. Extraído de engine.ts (refactor sem mudança de comportamento).
import { haloElipse } from "./gradientes"
import { AutoDashEngine, type Pickup, PU_NITRO, PU_SHIELD, type Obstacle, type RoadSign } from "../engine"
import { shade, clamp } from "../math"
import { CARS, type CarCustom, PAINTS } from "../data"
import { drawPlayerCar, rr } from "./primitives"
import { type Traffic, KINDS } from "../traffic/types"
import { desenharPlacaEvento, desenharObstaculoEvento } from "./eventos"
import { drawPregos, drawPlacaPolicia, drawViaturaAtravessada } from "./policia"
import { drawCena } from "./cena"

export function drawPickup(eng: AutoDashEngine, p: Pickup, x: number, y: number, w: number, amb: number) {
  if (w < 2.5) return
  const ctx = eng.ctx
  const r = w * (1 + Math.sin(p.pulse) * 0.12)
  const c = p.type === PU_NITRO ? "#38bdf8" : p.type === PU_SHIELD ? "#60a5fa" : "#fde047"
  const cy = y - r * 1.4
  const halo = ctx.createRadialGradient(x, cy, 2, x, cy, r * 2.4)
  halo.addColorStop(0, c + "66")
  halo.addColorStop(1, c + "00")
  ctx.fillStyle = halo
  ctx.beginPath(); ctx.arc(x, cy, r * 2.4, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = shade("#0f172a", Math.max(0.6, amb))
  ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = c
  ctx.lineWidth = Math.max(1.5, r * 0.14)
  ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = c
  if (p.type === PU_NITRO) {
    ctx.beginPath()
    ctx.moveTo(x + r * 0.18, cy - r * 0.55)
    ctx.lineTo(x - r * 0.42, cy + r * 0.12)
    ctx.lineTo(x - r * 0.05, cy + r * 0.12)
    ctx.lineTo(x - r * 0.18, cy + r * 0.55)
    ctx.lineTo(x + r * 0.42, cy - r * 0.12)
    ctx.lineTo(x + r * 0.05, cy - r * 0.12)
    ctx.closePath(); ctx.fill()
  } else if (p.type === PU_SHIELD) {
    ctx.beginPath()
    ctx.moveTo(x, cy - r * 0.5)
    ctx.lineTo(x + r * 0.45, cy - r * 0.25)
    ctx.lineTo(x + r * 0.45, cy + r * 0.1)
    ctx.lineTo(x, cy + r * 0.55)
    ctx.lineTo(x - r * 0.45, cy + r * 0.1)
    ctx.lineTo(x - r * 0.45, cy - r * 0.25)
    ctx.closePath(); ctx.fill()
  } else {
    ctx.font = `bold ${Math.max(8, r * 0.9)}px 'Space Grotesk', 'Segoe UI', sans-serif`
    ctx.textAlign = "center"
    ctx.fillText("2X", x, cy + r * 0.32)
    ctx.textAlign = "left"
  }
}

export function drawGhost(eng: AutoDashEngine, x: number, y: number, w: number, amb: number) {
  if (w < 24) return
  const ctx = eng.ctx
  // no contrarrelógio o fantasma é o seu carro em azul claro; no duelo, o do rival
  const solo = eng.contrarrelogio && eng.mode === "race"
  const d = solo ? null : eng.duel
  const opp = solo ? { car: eng.cfg.carIdx, paint: eng.cfg.customs[eng.cfg.carIdx].paint + 1 } : d?.opp
  const spec = CARS[clamp(Math.floor(opp?.car ?? 0), 0, CARS.length - 1)]
  const custom: CarCustom = {
    paint: clamp(Math.floor(opp?.paint ?? 0), 0, PAINTS.length - 1),
    stripe: 0, neon: 0, wheel: 0, motor: "",
    wing: spec.body === "muscle" || spec.body === "ninja" ? 1 : 2,
  }
  ctx.save()
  ctx.globalAlpha = 0.55
  // o fantasma do contrarrelógio anda colado em você: nunca desenhado maior que o seu carro
  const escala = solo ? Math.min(w / 640, 0.92) : w / 640
  drawPlayerCar(ctx, x, y, spec, custom, 0, false, amb, false, escala)
  ctx.restore()
  const carW = spec.width * escala * 640
  if (carW > 34 && (d || solo)) {
    ctx.fillStyle = "rgba(56,189,248,0.95)"
    ctx.font = `bold ${solo ? Math.min(15, Math.max(9, carW * 0.1)) : Math.max(9, carW * 0.14)}px 'Space Grotesk', sans-serif`
    ctx.textAlign = "center"
    ctx.fillText(d ? d.oppName || "RIVAL" : "FANTASMA", x, y - carW * 0.72)
    ctx.textAlign = "left"
  }
}

export function drawObstacle(eng: AutoDashEngine, o: Obstacle, x: number, y: number, w: number, amb: number) {
  if (w < 2) return
  if (drawCena(eng, o, x, y, w, amb)) return // cenografia dos eventos (render/cena.ts, Fase 8.3)
  if (desenharObstaculoEvento(eng, o, x, y, w, amb)) return // seta da obra e óleo (render/eventos.ts)
  const ctx = eng.ctx
  if (o.kind === "pregos") { drawPregos(ctx, x, y, w, amb); return }
  if (o.kind === "cone") {
    const h = w * 1.5
    ctx.fillStyle = "rgba(0,0,0,0.3)"
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.7, w * 0.16, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = shade("#f97316", amb)
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w * 0.55, y); ctx.lineTo(x - w * 0.55, y); ctx.closePath(); ctx.fill()
    ctx.fillStyle = shade("#f8fafc", amb)
    ctx.fillRect(x - w * 0.3, y - h * 0.48, w * 0.6, h * 0.16)
  } else {
    // cavalete zebrado vermelho/branco com pernas
    const h = w * 0.32
    ctx.fillStyle = "rgba(0,0,0,0.3)"
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, w * 0.07, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = shade("#475569", amb)
    ctx.fillRect(x - w * 0.42, y - h * 1.5, w * 0.06, h * 1.5)
    ctx.fillRect(x + w * 0.36, y - h * 1.5, w * 0.06, h * 1.5)
    const by = y - h * 2.0
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = shade(i % 2 === 0 ? "#ef4444" : "#f8fafc", amb)
      ctx.fillRect(x - w / 2 + (w / 6) * i, by, w / 6 + 1, h)
    }
    // lâmpada piscando em cima do cavalete (Fase 8.3): lê de longe à noite
    if (Math.floor(performance.now() / 400) % 2 === 0) {
      const lr = Math.max(1.5, w * 0.05)
      ctx.fillStyle = "#fbbf24"
      ctx.beginPath(); ctx.arc(x - w * 0.4, by - lr, lr, 0, Math.PI * 2); ctx.fill()
      if (amb < 0.75 && w > 8) {
        ctx.fillStyle = "rgba(251,191,36,0.22)"
        ctx.beginPath(); ctx.arc(x - w * 0.4, by - lr, lr * 4, 0, Math.PI * 2); ctx.fill()
      }
    }
  }
}

export function drawRoadSign(eng: AutoDashEngine, sign: RoadSign, x: number, y: number, w: number, amb: number) {
  if (w < 3) return
  const ctx = eng.ctx
  const poleH = w * 2.8, r = w * 0.95
  ctx.fillStyle = shade("#64748b", amb)
  ctx.fillRect(x - w * 0.06, y - poleH, w * 0.12, poleH)
  const cy = y - poleH - r * 0.4
  if (sign.type === "limit90" || sign.type === "limit60") {
    // placa de limite: círculo branco, anel vermelho, número
    ctx.fillStyle = shade("#f8fafc", amb)
    ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = shade("#dc2626", amb)
    ctx.lineWidth = Math.max(1.5, r * 0.26)
    ctx.beginPath(); ctx.arc(x, cy, r * 0.82, 0, Math.PI * 2); ctx.stroke()
    if (r > 6) {
      ctx.fillStyle = "#0f172a"
      ctx.font = `bold ${Math.max(7, Math.round(r * 0.85))}px 'Space Grotesk', 'Segoe UI', sans-serif`
      ctx.textAlign = "center"
      ctx.fillText(sign.type === "limit90" ? "90" : "60", x, cy + r * 0.32)
      ctx.textAlign = "left"
    }
  } else if (sign.type === "works") {
    // OBRAS: losango laranja com um cone desenhado (aviso de obstáculo)
    ctx.fillStyle = shade("#f97316", amb)
    ctx.beginPath()
    ctx.moveTo(x, cy - r * 1.05); ctx.lineTo(x + r * 1.05, cy)
    ctx.lineTo(x, cy + r * 1.05); ctx.lineTo(x - r * 1.05, cy)
    ctx.closePath(); ctx.fill()
    if (r > 5) {
      ctx.fillStyle = "#0f172a"
      ctx.beginPath()
      ctx.moveTo(x, cy - r * 0.5); ctx.lineTo(x + r * 0.38, cy + r * 0.42)
      ctx.lineTo(x - r * 0.38, cy + r * 0.42); ctx.closePath(); ctx.fill()
    }
  } else if (sign.type === "merge") {
    // ENTRADA/ACESSO: losango amarelo com duas setas convergindo
    ctx.fillStyle = shade("#fbbf24", amb)
    ctx.beginPath()
    ctx.moveTo(x, cy - r * 1.05); ctx.lineTo(x + r * 1.05, cy)
    ctx.lineTo(x, cy + r * 1.05); ctx.lineTo(x - r * 1.05, cy)
    ctx.closePath(); ctx.fill()
    if (r > 5) {
      ctx.strokeStyle = "#0f172a"
      ctx.lineWidth = Math.max(1.2, r * 0.16)
      ctx.beginPath()
      ctx.moveTo(x - r * 0.1, cy + r * 0.5); ctx.lineTo(x - r * 0.1, cy - r * 0.5)
      ctx.moveTo(x + r * 0.52, cy + r * 0.5); ctx.lineTo(x + r * 0.05, cy - r * 0.1)
      ctx.stroke()
    }
  } else if (sign.type === "atalho") {
    // ATALHO: placa verde retangular com seta apontando para o lado do ramal
    const pw = r * 2.6, ph = r * 1.5
    ctx.fillStyle = shade("#15803d", Math.max(0.55, amb))
    ctx.fillRect(x - pw / 2, cy - ph / 2, pw, ph)
    ctx.strokeStyle = shade("#f8fafc", Math.max(0.6, amb))
    ctx.lineWidth = Math.max(1, r * 0.1)
    ctx.strokeRect(x - pw / 2, cy - ph / 2, pw, ph)
    if (r > 5) {
      const d = sign.lado ?? 1
      ctx.beginPath()
      ctx.moveTo(x - d * pw * 0.3, cy); ctx.lineTo(x + d * pw * 0.3, cy)
      ctx.moveTo(x + d * pw * 0.12, cy - ph * 0.26); ctx.lineTo(x + d * pw * 0.3, cy)
      ctx.lineTo(x + d * pw * 0.12, cy + ph * 0.26)
      ctx.stroke()
    }
  } else if (sign.type === "policia") {
    drawPlacaPolicia(ctx, x, cy, r, amb)
  } else if (sign.type === "bridgewarn") {
    // aviso de ponte: losango amarelo com o vão desenhado
    ctx.fillStyle = shade("#fbbf24", amb)
    ctx.beginPath()
    ctx.moveTo(x, cy - r * 1.05); ctx.lineTo(x + r * 1.05, cy)
    ctx.lineTo(x, cy + r * 1.05); ctx.lineTo(x - r * 1.05, cy)
    ctx.closePath(); ctx.fill()
    if (r > 5) {
      ctx.fillStyle = "#0f172a"
      ctx.fillRect(x - r * 0.55, cy - r * 0.06, r * 1.1, r * 0.14) // tabuleiro
      ctx.fillRect(x - r * 0.38, cy + r * 0.08, r * 0.1, r * 0.3)  // pilares
      ctx.fillRect(x + r * 0.28, cy + r * 0.08, r * 0.1, r * 0.3)
    }
  } else if (desenharPlacaEvento(eng, sign, x, cy, r, amb)) {
    // placas dos eventos da Fase 5 (render/eventos.ts)
  } else {
    // mão dupla/contramão: proibido (círculo vermelho, barra branca)
    ctx.fillStyle = shade("#dc2626", amb)
    ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = shade("#f8fafc", amb)
    ctx.fillRect(x - r * 0.62, cy - r * 0.17, r * 1.24, r * 0.34)
  }
  // plaquinha extra embaixo (ex.: extensão do trecho — "2 km")
  if (sign.label && r > 5) {
    const lw = r * 1.9, lh = r * 0.72
    ctx.fillStyle = shade("#f8fafc", amb)
    ctx.fillRect(x - lw / 2, cy + r * 1.12, lw, lh)
    ctx.fillStyle = "#0f172a"
    ctx.font = `bold ${Math.max(6, Math.round(lh * 0.72))}px 'Space Grotesk', 'Segoe UI', sans-serif`
    ctx.textAlign = "center"
    ctx.fillText(sign.label, x, cy + r * 1.12 + lh * 0.76)
    ctx.textAlign = "left"
  }
}

/** O que diz de longe quem é: placa de táxi, aerofólio de crew, portas de van e prancha na praia. */
function desenharPerfil(ctx: CanvasRenderingContext2D, t: Traffic, x: number, bx: number, by: number, w: number, h: number, amb: number) {
  const luz = Math.max(0.5, amb)
  if (t.perfil === "taxi") {
    ctx.fillStyle = "#fff7cf" // luminoso aceso no teto
    rr(ctx, x - w * 0.16, by - h * 0.13, w * 0.32, h * 0.14, w * 0.03)
    ctx.fillStyle = "#111827"
    for (let i = 0; i < 6; i++) ctx.fillRect(bx + w * (0.08 + i * 0.14), by + h * 0.5 + (i % 2) * h * 0.05, w * 0.07, h * 0.05)
    if (w > 34) {
      ctx.font = `bold ${Math.round(h * 0.1)}px 'Space Grotesk', sans-serif`
      ctx.textAlign = "center"; ctx.fillText("TÁXI", x, by - h * 0.03); ctx.textAlign = "left"
    }
  } else if (t.perfil === "crew") {
    ctx.fillStyle = shade("#27272a", luz) // asa alta
    ctx.fillRect(bx + w * 0.16, by - h * 0.02, w * 0.05, h * 0.18); ctx.fillRect(bx + w * 0.79, by - h * 0.02, w * 0.05, h * 0.18)
    rr(ctx, bx + w * 0.04, by - h * 0.09, w * 0.92, h * 0.09, w * 0.03)
    ctx.fillStyle = "#e6213a"; ctx.fillRect(bx + w * 0.1, by + h * 0.55, w * 0.8, Math.max(1, h * 0.04))
  } else if (t.perfil === "van") {
    ctx.fillStyle = shade("#0f172a", luz) // fresta das portas e maçanetas
    ctx.fillRect(x - Math.max(0.5, w * 0.008), by + h * 0.42, Math.max(1, w * 0.016), h * 0.34)
    ctx.fillRect(x - w * 0.1, by + h * 0.56, w * 0.06, h * 0.03); ctx.fillRect(x + w * 0.04, by + h * 0.56, w * 0.06, h * 0.03)
    if (Math.floor(t.z / 977) % 2 === 0) { // prancha no teto
      ctx.fillStyle = shade(Math.floor(t.z / 977) % 4 === 0 ? "#2ec4b6" : "#f6c945", luz)
      rr(ctx, bx - w * 0.04, by - h * 0.1, w * 1.08, h * 0.08, h * 0.04)
    }
  } else if (t.perfil === "kei") {
    ctx.fillStyle = shade("#e5e7eb", luz) // teto claro de duas cores
    rr(ctx, bx + w * 0.06, by, w * 0.88, h * 0.09, w * 0.06)
  }
}

export function drawTraffic(eng: AutoDashEngine, t: Traffic, x: number, y: number, w: number, amb: number) {
  // viatura atravessada do bloqueio (Fase 6, E10): o giroflex aparece mesmo longe
  if (t.kind === "roadblock") { drawViaturaAtravessada(eng.ctx, x, y, w, w * KINDS.roadblock.h, amb); return }
  if (w < 2) return
  const ctx = eng.ctx
  const k = KINDS[t.kind]
  // o perfil muda a altura do desenho (a colisão é a do tipo)
  const h = w * k.h * (t.perfil === "van" ? 1.34 : t.perfil === "kei" ? 1.16 : t.perfil === "crew" ? 0.9 : 1)
  if (t.perfil === "crew" && w > 6) { // carro de crew: neon por baixo
    const cor = Math.abs(Math.floor(t.cruzeiro ?? t.speed)) % 2 ? "#19e3ff" : "#ff2e88"
    haloElipse(ctx, `crew${cor}`, x, y + h * 0.04, w * 0.9, w * 0.3, w * 0.1, w * 0.9, [[0, `${cor}cc`], [1, `${cor}00`]])
  }
  const body = shade(t.color, amb * 0.95)
  const dark = shade(t.color, amb * 0.55)

  ctx.fillStyle = "rgba(0,0,0,0.35)"
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.62, w * 0.10, 0, 0, Math.PI * 2); ctx.fill()

  // NEON sob o carro (rivais da corrida têm accent) — a lavada colorida no
  // asfalto é a assinatura visual de racha noturno
  if (t.accent && w > 6) {
    const g = ctx.createRadialGradient(x, y + h * 0.05, w * 0.1, x, y + h * 0.05, w * 0.95)
    g.addColorStop(0, t.accent + "cc")
    g.addColorStop(0.5, t.accent + "55")
    g.addColorStop(1, t.accent + "00")
    ctx.fillStyle = g
    ctx.beginPath(); ctx.ellipse(x, y + h * 0.05, w * 0.95, w * 0.34, 0, 0, Math.PI * 2); ctx.fill()
  }

  const bx = x - w / 2, by = y - h
  ctx.fillStyle = body
  rr(ctx, bx, by, w, h * 0.96, w * 0.14)
  if (w > 9) { // verniz só em quem está perto o bastante pra valer
    const gl = ctx.createLinearGradient(0, by, 0, by + h)
    gl.addColorStop(0, "rgba(255,255,255,0.22)")
    gl.addColorStop(0.4, "rgba(255,255,255,0.03)")
    gl.addColorStop(1, "rgba(0,0,0,0.18)")
    ctx.fillStyle = gl
    rr(ctx, bx, by, w, h * 0.96, w * 0.14)
  }
  ctx.fillStyle = dark
  // vidro traseiro
  rr(ctx, bx + w * 0.14, by + h * 0.10, w * 0.72, h * 0.30, w * 0.08)
  if (t.kind === "bus") {
    ctx.fillStyle = shade("#0f172a", Math.max(0.6, amb))
    rr(ctx, bx + w * 0.10, by + h * 0.08, w * 0.80, h * 0.22, w * 0.05)
  }
  if (t.kind === "truck") {
    ctx.strokeStyle = dark
    ctx.lineWidth = Math.max(1, w * 0.02)
    ctx.strokeRect(bx + w * 0.08, by + h * 0.12, w * 0.84, h * 0.62)
    ctx.beginPath(); ctx.moveTo(x, by + h * 0.12); ctx.lineTo(x, by + h * 0.74); ctx.stroke()
  }
  if (t.perfil && w > 10) desenharPerfil(ctx, t, x, bx, by, w, h, amb)
  if (t.kind === "moto") {
    ctx.fillStyle = shade("#111827", Math.max(0.5, amb))
    ctx.beginPath(); ctx.arc(x, by + h * 0.28, w * 0.34, 0, Math.PI * 2); ctx.fill() // capacete
  }
  if (t.role === "police") {
    // faixa branca na lateral + giroflex no teto alternando vermelho/azul
    ctx.fillStyle = `rgba(241,245,249,${0.55 + amb * 0.35})`
    rr(ctx, bx, by + h * 0.52, w, h * 0.16, 0)
    const barW = w * 0.62, barH = Math.max(2, h * 0.13)
    const barX = x - barW / 2, barY = by - barH * 0.7
    ctx.fillStyle = shade("#0f172a", Math.max(0.5, amb))
    rr(ctx, barX, barY, barW, barH, barH * 0.35)
    // pisca em fases opostas: metade vermelha, metade azul, alternando
    const on = Math.floor(performance.now() / 110) % 2 === 0
    const L = on ? "#ef4444" : "#1e293b", R = on ? "#1e293b" : "#3b82f6"
    ctx.fillStyle = L; rr(ctx, barX, barY, barW / 2, barH, barH * 0.35)
    ctx.fillStyle = R; rr(ctx, barX + barW / 2, barY, barW / 2, barH, barH * 0.35)
    // halo: à noite o giroflex lava a pista em volta
    if (w > 5) {
      const glow = ctx.createRadialGradient(x, barY, barH * 0.4, x, barY, w * 1.15)
      const c = on ? "239,68,68" : "59,130,246"
      glow.addColorStop(0, `rgba(${c},${0.22 + (1 - amb) * 0.4})`)
      glow.addColorStop(1, `rgba(${c},0)`)
      ctx.fillStyle = glow
      ctx.beginPath(); ctx.ellipse(x, barY, w * 1.15, w * 0.62, 0, 0, Math.PI * 2); ctx.fill()
    }
  }
  // lanternas (contramão vem DE FRENTE: farol branco, não lanterna vermelha)
  const tail = t.role === "oncoming"
      ? (amb < 0.62 ? "#fff7cf" : shade("#e8e4c9", amb + 0.25))
      : (amb < 0.62 ? "#ff3b30" : shade("#c81e1e", amb + 0.25))
  ctx.fillStyle = tail
  const th = Math.max(2, h * 0.07)
  rr(ctx, bx + w * 0.06, y - th * 2.2, w * 0.22, th, th / 2)
  rr(ctx, bx + w * 0.72, y - th * 2.2, w * 0.22, th, th / 2)
  if (amb < 0.62) {
    ctx.fillStyle = "rgba(255,60,48,0.25)"
    ctx.beginPath(); ctx.ellipse(x, y - th * 1.6, w * 0.55, th * 2, 0, 0, Math.PI * 2); ctx.fill()
    // light trails: lanternas riscando a noite quando você fecha rápido
    const rel = Math.max(0, eng.speed - t.speed)
    const len = Math.min(w * 1.6, rel * w * 0.012)
    if (len > 3 && w > 6) {
      const trail = ctx.createLinearGradient(0, y - th * 2.2, 0, y - th * 2.2 + len)
      trail.addColorStop(0, "rgba(255,60,48,0.32)")
      trail.addColorStop(1, "rgba(255,60,48,0)")
      ctx.fillStyle = trail
      ctx.fillRect(bx + w * 0.06, y - th * 2.2, w * 0.22, len)
      ctx.fillRect(bx + w * 0.72, y - th * 2.2, w * 0.22, len)
    }
  }
  // RIVAL da corrida: faixa colorida no teto (mesma cor do minimapa) + nome
  // em cima. Sem isso todos os carros da pista são iguais e não dá pra saber
  // quem você está ultrapassando.
  if (t.accent) {
    ctx.fillStyle = t.accent
    rr(ctx, bx + w * 0.2, by + h * 0.04, w * 0.6, Math.max(1.5, h * 0.13), w * 0.05)
    if (w > 26 && t.label) {
      const fs = Math.max(9, Math.min(15, w * 0.17))
      ctx.font = `bold ${fs}px 'Space Grotesk', 'Segoe UI', sans-serif`
      ctx.textAlign = "center"
      const tw = ctx.measureText(t.label).width
      ctx.fillStyle = "rgba(8,13,26,0.6)"
      rr(ctx, x - tw / 2 - 5, by - fs * 1.75, tw + 10, fs * 1.35, 4)
      ctx.fillStyle = t.accent
      ctx.fillText(t.label, x, by - fs * 0.72)
      ctx.textAlign = "left"
    }
  }
  // luz de freio (o rival "olhando" antes de fechar): lanternas fortes
  if (t.freioT && t.freioT > 0) {
    ctx.fillStyle = "#ff1a1a"
    const fh = Math.max(2, h * 0.1)
    rr(ctx, bx + w * 0.04, y - fh * 2, w * 0.26, fh, fh / 2)
    rr(ctx, bx + w * 0.70, y - fh * 2, w * 0.26, fh, fh / 2)
  }
  // giroflex âmbar no teto (batedor do comboio, guincho) e a faixa escrita na traseira
  if (t.giroflexAmbar) {
    const aceso = Math.floor(performance.now() / 180) % 2 === 0
    ctx.fillStyle = aceso ? "#fbbf24" : "#92400e"
    rr(ctx, x - w * 0.16, by - h * 0.1, w * 0.32, h * 0.1, h * 0.03)
    if (aceso && amb < 0.8 && w > 6) {
      ctx.fillStyle = "rgba(251,191,36,0.25)"
      ctx.beginPath(); ctx.ellipse(x, by - h * 0.05, w * 0.7, h * 0.35, 0, 0, Math.PI * 2); ctx.fill()
    }
  }
  if (t.placa && w > 10) {
    const ph = h * 0.16
    ctx.fillStyle = "#facc15"
    ctx.fillRect(x - w * 0.42, y - h * 0.5, w * 0.84, ph)
    ctx.fillStyle = "#0f172a"
    // a letra cabe na faixa: o tamanho sai da largura do texto, não só da altura
    let fs = Math.max(6, Math.round(ph * 0.72))
    ctx.font = `bold ${fs}px 'Space Grotesk', 'Segoe UI', sans-serif`
    const tw = ctx.measureText(t.placa).width
    if (tw > w * 0.78) { fs = Math.max(5, Math.floor(fs * (w * 0.78) / tw)); ctx.font = `bold ${fs}px 'Space Grotesk', 'Segoe UI', sans-serif` }
    ctx.textAlign = "center"; ctx.fillText(t.placa, x, y - h * 0.5 + ph * 0.5 + fs * 0.36); ctx.textAlign = "left"
  }
  // pisca-alerta: as duas setas juntas
  if (t.alerta && Math.floor(performance.now() / 250) % 2 === 0) {
    ctx.fillStyle = "#FFC23D"
    const rs = Math.max(2, w * 0.07)
    ctx.beginPath(); ctx.arc(x - w * 0.52, y - h * 0.28, rs, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(x + w * 0.52, y - h * 0.28, rs, 0, Math.PI * 2); ctx.fill()
  }
  // batido: fumaça subindo do capô (três baforadas em fases diferentes)
  if (t.batido && w > 5) {
    const ph = performance.now() / 1400 + t.z * 0.0007
    for (let i = 0; i < 3; i++) {
      const u = (ph + i / 3) % 1
      ctx.fillStyle = `rgba(70,70,76,${0.45 * (1 - u)})`
      ctx.beginPath()
      ctx.ellipse(x + Math.sin(u * 5 + i) * w * 0.12, by - u * h * 1.3, w * (0.14 + u * 0.2), w * (0.1 + u * 0.14), 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // seta
  if (t.blinkT > 0 && Math.floor(t.blinkT * 6) % 2 === 0) {
    ctx.fillStyle = "#fb923c"
    const side = t.targetOffset > t.offset ? 1 : -1
    ctx.beginPath(); ctx.arc(x + side * w * 0.52, y - h * 0.28, Math.max(2, w * 0.06), 0, Math.PI * 2); ctx.fill()
  }
  // alerta de colisão: triângulo vermelho piscando em cima do veículo
  if (t === eng.collWarn && Math.floor(performance.now() / 170) % 2 === 0) {
    const ty = y - h - Math.max(10, w * 0.4)
    const s = Math.max(7, w * 0.22)
    ctx.fillStyle = "#ef4444"
    ctx.beginPath()
    ctx.moveTo(x, ty - s); ctx.lineTo(x + s * 0.9, ty + s * 0.6); ctx.lineTo(x - s * 0.9, ty + s * 0.6)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = "#fff"
    ctx.font = `bold ${s * 1.1}px 'Space Grotesk', 'Segoe UI', sans-serif`
    ctx.textAlign = "center"
    ctx.fillText("!", x, ty + s * 0.45)
    ctx.textAlign = "left"
  }
}
