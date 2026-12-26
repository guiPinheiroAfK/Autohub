// AutoDash V4 — as marcas inventadas de cada carro (dono, 26/12: "nem o símbolo da marca
// fictícia existe e muito menos uma identidade"). Nenhuma marca de verdade: nome, letra e
// desenho próprios, como no GTA. Cada família de carros é de uma fábrica:
//
// - KAGURA (Japão): RAIJIN e KITSUNE, os esportivos de tração traseira e o biturbo integral;
// - TAKANE (Japão): TAIFU, o cupê longo de seis em linha;
// - SHIDEN (Japão): HAYATE e ONI, os turbo integrais de rali;
// - LUME (Brasil): FAÍSCA, o hatch leve;
// - PIONEIRA (Brasil): TROPEIRO e VAQUEIRO, o sedã de seis canecos e a picape;
// - BRAVIO (Brasil): CARCARÁ e TORMENTA, os muscle cars de V8;
// - ÍGNEA (Brasil): SUÇUARANA e BRASA, os GTs de giro alto;
// - MANDACARU (Brasil): CANGACEIRO, o GT de motor traseiro;
// - CÉLERE (Brasil): ZÊNITE e ESTRELA, os protótipos.
//
// O emblema é desenhado num canvas (forma, enfeite e letra), sem imagem de fora: a cabine
// (cabine3d.ts) o põe no miolo do volante e no painel, e os instrumentos (painel3d.ts) no mostrador.

export type FormaEmblema = "anel" | "oval" | "losango" | "escudo" | "delta" | "ferradura" | "hexagono" | "circulo"
export type EnfeiteEmblema = "lamina" | "asas" | "raio" | "chama" | "listras" | "estrela" | "nenhum"

export interface Marca {
  id: string
  /** O nome por extenso (o letreiro do painel) e a letra do emblema. */
  nome: string
  letra: string
  forma: FormaEmblema
  enfeite: EnfeiteEmblema
  /** Fundo do emblema, a borda (o cromado) e a letra. */
  fundo: string
  borda: string
  cor: string
  /** De onde é a fábrica (o jeito do letreiro). */
  pais: "jp" | "br"
}

export const MARCAS: Record<string, Marca> = {
  kagura: { id: "kagura", nome: "KAGURA", letra: "K", forma: "anel", enfeite: "lamina", fundo: "#14161b", borda: "#d5d9e0", cor: "#e11d2a", pais: "jp" },
  takane: { id: "takane", nome: "TAKANE", letra: "T", forma: "oval", enfeite: "asas", fundo: "#0d1b33", borda: "#d4d8de", cor: "#f8fafc", pais: "jp" },
  shiden: { id: "shiden", nome: "SHIDEN", letra: "S", forma: "losango", enfeite: "raio", fundo: "#0b3a8c", borda: "#e5e7eb", cor: "#facc15", pais: "jp" },
  lume: { id: "lume", nome: "LUME", letra: "L", forma: "circulo", enfeite: "estrela", fundo: "#15803d", borda: "#f1f5f9", cor: "#ffffff", pais: "br" },
  pioneira: { id: "pioneira", nome: "PIONEIRA", letra: "P", forma: "ferradura", enfeite: "estrela", fundo: "#1f2937", borda: "#d6d3d1", cor: "#fbbf24", pais: "br" },
  bravio: { id: "bravio", nome: "BRAVIO", letra: "B", forma: "escudo", enfeite: "listras", fundo: "#15171b", borda: "#c0c4cc", cor: "#dc2626", pais: "br" },
  ignea: { id: "ignea", nome: "ÍGNEA", letra: "Í", forma: "escudo", enfeite: "chama", fundo: "#7a0d12", borda: "#e5b81c", cor: "#fef3c7", pais: "br" },
  mandacaru: { id: "mandacaru", nome: "MANDACARU", letra: "M", forma: "hexagono", enfeite: "listras", fundo: "#2a2622", borda: "#d4a373", cor: "#e9d9a8", pais: "br" },
  celere: { id: "celere", nome: "CÉLERE", letra: "C", forma: "delta", enfeite: "nenhum", fundo: "#0e0f12", borda: "#38bdf8", cor: "#f8fafc", pais: "br" },
}

/** A fábrica de cada carro (pelo id de CARROS/GARAGEM). */
export const MARCA_DO_CARRO: Record<string, string> = {
  raijin: "kagura", kitsune: "kagura", taifu: "takane", hayate: "shiden", oni: "shiden",
  faisca: "lume", tropeiro: "pioneira", vaqueiro: "pioneira", carcara: "bravio", tormenta: "bravio",
  sucuarana: "ignea", brasa: "ignea", cangaceiro: "mandacaru", zenite: "celere", estrela: "celere",
}

/** A marca do carro `id` (o carro de teste e os desconhecidos: a KAGURA). */
export const marcaDe = (id: string | undefined): Marca => MARCAS[(id && MARCA_DO_CARRO[id]) || "kagura"]

/** O contorno da forma, em volta de (cx, cy) com raio r (só o caminho: quem chama pinta). */
function contorno(x: CanvasRenderingContext2D, f: FormaEmblema, cx: number, cy: number, r: number) {
  x.beginPath()
  switch (f) {
    case "oval": x.ellipse(cx, cy, r, r * 0.66, 0, 0, Math.PI * 2); break
    case "losango": x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.8, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r * 0.8, cy); x.closePath(); break
    case "escudo":
      x.moveTo(cx - r * 0.8, cy - r * 0.85); x.lineTo(cx + r * 0.8, cy - r * 0.85); x.lineTo(cx + r * 0.8, cy - r * 0.1)
      x.quadraticCurveTo(cx + r * 0.75, cy + r * 0.6, cx, cy + r); x.quadraticCurveTo(cx - r * 0.75, cy + r * 0.6, cx - r * 0.8, cy - r * 0.1); x.closePath(); break
    case "delta": x.moveTo(cx, cy - r * 0.95); x.lineTo(cx + r * 0.95, cy + r * 0.75); x.lineTo(cx - r * 0.95, cy + r * 0.75); x.closePath(); break
    case "hexagono": for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) } x.closePath(); break
    default: x.arc(cx, cy, r, 0, Math.PI * 2)
  }
}

/** Uma estrela de `n` pontas. */
function estrela(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, n = 5) {
  x.beginPath()
  for (let k = 0; k < 2 * n; k++) { const a = -Math.PI / 2 + (k * Math.PI) / n, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) }
  x.closePath(); x.fill()
}

/**
 * Desenha o emblema da marca em volta de (cx, cy), com raio r (px): a forma com o fundo e a
 * borda cromada, o enfeite e a letra. Fora da forma o canvas fica como estava (transparente no
 * atlas da cabine: o material corta o que não é emblema).
 */
export function desenharEmblema(x: CanvasRenderingContext2D, m: Marca, cx: number, cy: number, r: number) {
  x.save()
  const lw = Math.max(1.5, r * 0.12)
  if (m.forma === "ferradura") {
    // a ferradura aberta embaixo, em volta de um disco com a letra
    x.fillStyle = m.fundo; x.beginPath(); x.arc(cx, cy, r * 0.7, 0, Math.PI * 2); x.fill()
    x.strokeStyle = m.borda; x.lineWidth = r * 0.22; x.lineCap = "round"
    x.beginPath(); x.arc(cx, cy, r * 0.86, Math.PI * 0.72, Math.PI * 2.28); x.stroke()
    x.fillStyle = m.fundo
    for (let k = 0; k < 6; k++) { const a = Math.PI * (0.85 + k * 0.26); x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, r * 0.04, 0, Math.PI * 2); x.fill() }
  } else {
    contorno(x, m.forma, cx, cy, r)
    x.fillStyle = m.fundo; x.fill()
    x.strokeStyle = m.borda; x.lineWidth = lw; x.stroke()
    if (m.forma === "anel") { contorno(x, "circulo", cx, cy, r * 0.74); x.lineWidth = lw * 0.5; x.stroke() }
  }
  // o enfeite, por baixo da letra, recortado na forma
  x.save()
  contorno(x, m.forma === "ferradura" ? "circulo" : m.forma, cx, cy, m.forma === "ferradura" ? r * 0.7 : r - lw / 2); x.clip()
  x.fillStyle = m.borda; x.strokeStyle = m.borda
  switch (m.enfeite) {
    case "lamina": x.fillRect(cx - r, cy - r * 0.07, 2 * r, r * 0.14); break
    case "asas":
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        x.beginPath(); x.moveTo(cx + s * r * 0.22, cy - r * 0.12 + k * r * 0.13); x.lineTo(cx + s * r * (0.95 - k * 0.15), cy - r * 0.3 + k * r * 0.13)
        x.lineTo(cx + s * r * (0.9 - k * 0.15), cy - r * 0.2 + k * r * 0.13); x.closePath(); x.fill()
      }
      break
    case "raio":
      x.globalAlpha = 0.55
      x.beginPath(); x.moveTo(cx + r * 0.2, cy - r); x.lineTo(cx - r * 0.35, cy + r * 0.08); x.lineTo(cx + r * 0.05, cy + r * 0.08)
      x.lineTo(cx - r * 0.2, cy + r); x.lineTo(cx + r * 0.45, cy - r * 0.12); x.lineTo(cx + r * 0.05, cy - r * 0.12); x.closePath(); x.fill(); break
    case "chama":
      x.fillStyle = "#f59e0b"; x.globalAlpha = 0.85
      x.beginPath(); x.moveTo(cx, cy + r * 0.75)
      x.bezierCurveTo(cx - r * 0.7, cy + r * 0.4, cx - r * 0.2, cy - r * 0.2, cx - r * 0.1, cy - r * 0.8)
      x.bezierCurveTo(cx + r * 0.15, cy - r * 0.35, cx + r * 0.65, cy - r * 0.1, cx, cy + r * 0.75); x.fill(); break
    case "listras": x.globalAlpha = 0.6; for (const dx of [-0.42, 0.42]) x.fillRect(cx + dx * r - r * 0.07, cy - r, r * 0.14, 2 * r); break
    case "estrela": x.globalAlpha = 0.5; estrela(x, cx, cy - r * 0.02, r * 0.62); break
  }
  x.restore()
  // a letra, com um contorno escuro para ler em cima do enfeite
  const corpo = m.forma === "delta" ? r * 0.9 : m.forma === "oval" ? r * 0.95 : r * 1.05
  x.font = `900 ${Math.round(corpo)}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"
  const ly = cy + (m.forma === "delta" ? r * 0.2 : m.forma === "escudo" ? -r * 0.02 : 0) + corpo * 0.04
  x.lineWidth = Math.max(1, r * 0.08); x.strokeStyle = m.fundo; x.strokeText(m.letra, cx, ly)
  x.fillStyle = m.cor; x.fillText(m.letra, cx, ly)
  x.restore()
}

/**
 * O letreiro da marca (o friso do porta-luvas e o painel): fundo escuro, o emblema à esquerda,
 * o nome da marca em letras de cromo e, embaixo, o do carro. Em (x0, y0), w × h px.
 */
export function desenharLetreiro(x: CanvasRenderingContext2D, m: Marca, modelo: string, x0: number, y0: number, w: number, h: number, fundo = "#0b0c0f") {
  x.save()
  x.fillStyle = fundo; x.fillRect(x0, y0, w, h)
  const r = h * 0.38
  desenharEmblema(x, m, x0 + h * 0.5, y0 + h / 2, r)
  const cromo = x.createLinearGradient?.(0, y0, 0, y0 + h)
  if (cromo) { cromo.addColorStop(0, "#f8fafc"); cromo.addColorStop(0.55, "#9ca3af"); cromo.addColorStop(1, "#e5e7eb") }
  x.fillStyle = cromo ?? "#e5e7eb"; x.textAlign = "left"; x.textBaseline = "middle"
  // as japonesas em itálico largo, as brasileiras retas
  x.font = `${m.pais === "jp" ? "italic " : ""}900 ${Math.round(h * 0.42)}px system-ui, sans-serif`
  x.fillText(m.nome, x0 + h * 1.05, y0 + h * 0.4, w - h * 1.2)
  x.fillStyle = m.borda; x.font = `600 ${Math.round(h * 0.2)}px system-ui, sans-serif`
  x.fillText(modelo, x0 + h * 1.07, y0 + h * 0.78, w - h * 1.2)
  x.restore()
}
