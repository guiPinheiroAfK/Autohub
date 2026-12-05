// AutoDash V4 — pista como geometria (ADR 0016). Tudo em metros e radianos.
//
// A pista é uma linha central em planta escrita como retas e arcos de raio real.
// Duas retas têm comprimento livre: `montarPista` calcula os dois para a volta
// fechar exatamente, então quem desenha o traçado só cuida das curvas.
// A linha é amostrada a cada PASSO metros; física, cronômetro e desenho leem as amostras.

export const PASSO = 1 // m entre amostras
const BRITA_ANTES = 25, BRITA_DEPOIS = 45 // m de caixa de brita antes e depois da curva

export type Peca =
  | { tipo: "reta"; m: number; livre?: boolean; nome?: string }
  | { tipo: "arco"; raio: number; graus: number; nome?: string } // graus > 0 vira à esquerda

export interface PistaDef {
  id: string
  nome: string
  largura: number      // m de asfalto
  grama: number        // m de grama de cada lado até o muro
  pecas: Peca[]
  /** Curvas com caixa de brita por fora (onde quem erra a freada vai parar). */
  britas?: string[]
  /** Clima e cenário (`cenario.ts`); sem ele, o dia claro do Autódromo de Teste. */
  ambiente?: "dia" | "serra"
}

export interface Curva { nome: string; ini: number; fim: number; raio: number; lado: 1 | -1 }
export interface Trecho { nome: string; ini: number; fim: number } // reta com nome, em amostras

export interface Pista {
  def: PistaDef
  n: number            // amostras
  comprimento: number  // m
  x: Float64Array; y: Float64Array
  rumo: Float64Array   // direção da linha central (rad)
  k: Float64Array      // curvatura com sinal (1/m, > 0 à esquerda)
  curvas: Curva[]      // em ordem, com o índice da amostra de entrada e de saída
  retas: Trecho[]      // as retas com nome (o cenário usa)
  brita: Int8Array     // lado da caixa de brita em cada amostra (+1 esquerda, -1 direita, 0 sem)
  meia: number         // meia-largura do asfalto
  muro: number         // distância lateral do muro
}

/** O traçado do protótipo: seis curvas de tipos diferentes, cerca de 2 km. */
export const PISTA_TESTE: PistaDef = {
  id: "proto-1",
  nome: "Autódromo de Teste",
  largura: 12,
  grama: 9,
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta dos Boxes" },
    { tipo: "arco", raio: 20, graus: 180, nome: "Grampo" },
    { tipo: "reta", m: 230 },
    { tipo: "arco", raio: 160, graus: -45, nome: "Curvão" },
    { tipo: "reta", m: 110 },
    { tipo: "arco", raio: 32, graus: 55, nome: "Chicane" },
    { tipo: "reta", m: 14 },
    { tipo: "arco", raio: 32, graus: -55 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta Oposta" },
    { tipo: "arco", raio: 95, graus: 60, nome: "Caracol" },   // raio que fecha:
    { tipo: "arco", raio: 42, graus: 60 },                    // entra rápido, aperta no fim
    { tipo: "reta", m: 160 },
    { tipo: "arco", raio: 55, graus: 90, nome: "Curva do Lago" },
    { tipo: "reta", m: 120 },
    { tipo: "arco", raio: 320, graus: 15, nome: "Tangente" },  // de pé no fundo, se fizer a linha
  ],
}

/**
 * A segunda pista: rápida, de reta longa. A Reta Principal (~600 m) acaba num gancho
 * fechado (freada do máximo ao mínimo), a diagonal tem uma chicane no meio, a Curvona é
 * de pé embaixo se a linha for boa, e os esses e a dupla pedem ritmo para voltar.
 *
 * Depois das voltas do dono (05/12): a chicane era dois arcos de 30 m a 45°, e com a
 * largura da pista dava para passar quase reto (127–155 km/h). Agora são dois arcos de
 * 18 m a 65°: nem usando a pista toda, até a grama, passa de ~90 km/h. A Curva da Ponte
 * (60 → 90 m) e a Dupla (70 → 95 m) ficaram mais abertas: curvas longas para andar lado
 * a lado e se sentir no controle, e a Dupla solta o carro mais rápido na Reta Principal
 * (vácuo até o Gancho).
 */
export const PISTA_SERRA: PistaDef = {
  id: "serra",
  nome: "Circuito da Serra",
  largura: 12,
  grama: 9,
  britas: ["Gancho", "Chicane do Mirante", "Curva da Ponte"],
  ambiente: "serra",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta Principal" },
    { tipo: "arco", raio: 18, graus: 120, nome: "Gancho" },
    { tipo: "reta", m: 170 },
    { tipo: "arco", raio: 18, graus: -65, nome: "Chicane do Mirante" },
    { tipo: "reta", m: 8 },
    { tipo: "arco", raio: 18, graus: 65 },
    { tipo: "reta", m: 170 },
    { tipo: "arco", raio: 220, graus: 100, nome: "Curvona" },
    { tipo: "arco", raio: 45, graus: -40, nome: "Esquina" },
    { tipo: "reta", m: 60 },
    { tipo: "arco", raio: 90, graus: 90, nome: "Curva da Ponte" },
    { tipo: "reta", m: 40 },
    { tipo: "arco", raio: 140, graus: -30, nome: "Esses" },
    { tipo: "arco", raio: 140, graus: 30 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Rio" },
    { tipo: "arco", raio: 95, graus: 50, nome: "Dupla" },
    { tipo: "reta", m: 30 },
    { tipo: "arco", raio: 95, graus: 40 },
    { tipo: "reta", m: 80 }, // o grid fica numa reta (o carro nasce 40 m antes da linha)
  ],
}

/** As pistas do protótipo, na ordem da tecla X. */
export const PISTAS: PistaDef[] = [PISTA_TESTE, PISTA_SERRA]

/** Percorre as peças com as retas livres em `livres` metros. Devolve as amostras e o erro de fechamento. */
function percorrer(def: PistaDef, livres: number[]) {
  const xs: number[] = [], ys: number[] = [], rumos: number[] = [], ks: number[] = []
  const marcas: { i: number; peca: Peca }[] = []
  let x = 0, y = 0, h = 0, l = 0
  for (const p of def.pecas) {
    marcas.push({ i: xs.length, peca: p })
    const m = p.tipo === "reta" ? (p.livre ? livres[l++] : p.m) : p.raio * Math.abs(p.graus) * Math.PI / 180
    const k = p.tipo === "arco" ? Math.sign(p.graus) / p.raio : 0
    // amostra a peça em passos de até PASSO metros, sem perder o resto
    const passos = Math.max(1, Math.round(m / PASSO)), ds = m / passos
    for (let s = 0; s < passos; s++) {
      xs.push(x); ys.push(y); rumos.push(h); ks.push(k)
      if (k === 0) { x += Math.cos(h) * ds; y += Math.sin(h) * ds }
      else {
        const h2 = h + k * ds
        x += (Math.sin(h2) - Math.sin(h)) / k; y += (Math.cos(h) - Math.cos(h2)) / k
        h = h2
      }
    }
  }
  return { xs, ys, rumos, ks, marcas, fim: { x, y, h } }
}

/** Fecha a volta com as duas retas livres e amostra a linha central. */
export function montarPista(def: PistaDef): Pista {
  const livres = def.pecas.filter((p) => p.tipo === "reta" && p.livre)
  if (livres.length !== 2) throw new Error(`pista ${def.id}: precisa de exatamente duas retas livres`)
  const giro = def.pecas.reduce((s, p) => s + (p.tipo === "arco" ? p.graus : 0), 0)
  if (Math.abs(Math.abs(giro) - 360) > 1e-6) throw new Error(`pista ${def.id}: as curvas somam ${giro}°, e não ±360°`)
  // o fim é linear nas duas retas livres: fim(L) = fim(0) + L1·u1 + L2·u2
  const zero = percorrer(def, [0, 0]).fim
  const u = [1, 0].map((_, j) => {
    const a = percorrer(def, j === 0 ? [1, 0] : [0, 1]).fim
    return { x: a.x - zero.x, y: a.y - zero.y }
  })
  const det = u[0].x * u[1].y - u[1].x * u[0].y
  if (Math.abs(det) < 1e-6) throw new Error(`pista ${def.id}: as retas livres são paralelas`)
  const L1 = (-zero.x * u[1].y + u[1].x * zero.y) / det
  const L2 = (-u[0].x * zero.y + zero.x * u[0].y) / det
  if (L1 < 20 || L2 < 20) throw new Error(`pista ${def.id}: retas livres curtas demais (${L1.toFixed(0)} e ${L2.toFixed(0)} m)`)
  const r = percorrer(def, [L1, L2])

  const n = r.xs.length
  const curvas: Curva[] = []
  for (let j = 0; j < r.marcas.length; j++) {
    const { i, peca } = r.marcas[j]
    if (peca.tipo !== "arco") continue
    const fim = (j + 1 < r.marcas.length ? r.marcas[j + 1].i : n) - 1
    const ant = curvas[curvas.length - 1]
    // arcos seguidos para o mesmo lado são uma curva só (o caracol), com o nome do primeiro
    if (ant && !peca.nome && ant.fim === i - 1 && ant.lado === Math.sign(peca.graus)) { ant.fim = fim; ant.raio = Math.min(ant.raio, peca.raio); continue }
    curvas.push({ nome: peca.nome ?? `${ant?.nome ?? "Curva"} (saída)`, ini: i, fim, raio: peca.raio, lado: Math.sign(peca.graus) as 1 | -1 })
  }
  const retas: Trecho[] = []
  r.marcas.forEach(({ i, peca }, j) => {
    if (peca.tipo === "reta" && peca.nome) retas.push({ nome: peca.nome, ini: i, fim: (j + 1 < r.marcas.length ? r.marcas[j + 1].i : n) - 1 })
  })
  // brita por fora da curva, da freada até bem depois da saída (quem passa reto ou abre demais)
  const brita = new Int8Array(n)
  for (const nome of def.britas ?? []) {
    const c = curvas.find((q) => q.nome === nome)
    if (!c) throw new Error(`pista ${def.id}: brita numa curva que não existe (${nome})`)
    for (let i = c.ini - BRITA_ANTES; i <= c.fim + BRITA_DEPOIS; i++) brita[(i + n) % n] = -c.lado
  }
  return {
    def, n, comprimento: n * PASSO === 0 ? 0 : r.xs.reduce((s, _, k) => s + Math.hypot(r.xs[(k + 1) % n] - r.xs[k], r.ys[(k + 1) % n] - r.ys[k]), 0),
    x: Float64Array.from(r.xs), y: Float64Array.from(r.ys), rumo: Float64Array.from(r.rumos), k: Float64Array.from(r.ks),
    curvas, retas, brita, meia: def.largura / 2, muro: def.largura / 2 + def.grama,
  }
}

export interface Projecao { i: number; s: number; lado: number; rumo: number }

/**
 * Onde o ponto (px, py) está na pista: amostra mais próxima, distância ao longo da
 * volta (s) e distância lateral com sinal (> 0 à esquerda). `dica` é a amostra do
 * quadro anterior: a busca é local, então custa pouco.
 */
export function projetar(p: Pista, px: number, py: number, dica = -1): Projecao {
  let melhor = 0, d2 = Infinity
  if (dica < 0) {
    for (let i = 0; i < p.n; i++) { const d = (p.x[i] - px) ** 2 + (p.y[i] - py) ** 2; if (d < d2) { d2 = d; melhor = i } }
  } else {
    for (let o = -40; o <= 40; o++) {
      const i = (dica + o + p.n) % p.n
      const d = (p.x[i] - px) ** 2 + (p.y[i] - py) ** 2
      if (d < d2) { d2 = d; melhor = i }
    }
  }
  const i = melhor, h = p.rumo[i]
  const dx = px - p.x[i], dy = py - p.y[i]
  const ao = dx * Math.cos(h) + dy * Math.sin(h)    // à frente da amostra
  const lado = -dx * Math.sin(h) + dy * Math.cos(h) // à esquerda da linha
  // dentro de um arco o rumo gira; a projeção pela tangente basta a 1 m de passo
  return { i, s: (i * PASSO + ao + p.comprimento) % p.comprimento, lado, rumo: h }
}

/** Ponto da linha central deslocado `lado` metros para a esquerda, na amostra i. */
export function pontoLateral(p: Pista, i: number, lado: number) {
  const j = ((i % p.n) + p.n) % p.n, h = p.rumo[j]
  return { x: p.x[j] - Math.sin(h) * lado, y: p.y[j] + Math.cos(h) * lado }
}
