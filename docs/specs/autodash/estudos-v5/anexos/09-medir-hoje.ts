import { CARRO_TESTE as D, HZ, novoCarro, velocidade, deriva, type Comando } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/carro"
import { PISTA_TESTE, PISTA_SERRA, montarPista, projetar } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/pista"
import { novoMundo, passoMundo } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/mundo"
import { colidir, novosRivais, passoRivais } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/rivais"
import { lerTeclas, novoControle, AJUDAS_PADRAO } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/controle"
const p = montarPista(PISTA_TESTE)
const R = 180 / Math.PI, kmh = (v: number) => (v * 3.6).toFixed(0)
// reta mais longa
let i0 = 0, best = 0, run = 0
for (let i = 0; i < p.n; i++) { run = p.k[i] === 0 ? run + 1 : 0; if (run > best) { best = run; i0 = i - run + 1 } }
console.log("muro a", p.muro, "m; limite do centro", p.muro - D.largura / 2, "reta amostras", best, "i0", i0)

function muro(ang: number, v: number, teclas: { gas: boolean; esq?: boolean; dir?: boolean }) {
  const w = novoMundo(p, D)
  const h = p.rumo[i0 + 10], a = ang / R
  const lim = p.muro - D.largura / 2
  // um pouco antes de tocar, lado esquerdo
  const lado = lim - 0.05
  const c = w.carro
  c.x = p.x[i0 + 10] - Math.sin(h) * lado; c.y = p.y[i0 + 10] + Math.cos(h) * lado
  c.psi = h + a; c.vx = v; c.cambio.marcha = 4
  w.proj = projetar(p, c.x, c.y, i0 + 10)
  const ct = novoControle()
  let t0 = -1, contatos = 0, vnMax = 0, primeiro = "", frames = 0, fr = 0, nariz = 0
  const marcas: string[] = []
  for (let q = 0; q < 4 * HZ; q++) {
    const cmd = lerTeclas(ct, { gas: teclas.gas, freio: false, esq: !!teclas.esq, dir: !!teclas.dir, mao: false }, c, AJUDAS_PADRAO, 1 / HZ)
    const va = velocidade(c)
    w.impacto = 0
    passoMundo(w, cmd)
    if (w.impacto > 0) {
      contatos++; vnMax = Math.max(vnMax, w.impacto)
      if (t0 < 0) { t0 = q; primeiro = `1o toque: ${kmh(va)}->${kmh(velocidade(c))} vn=${w.impacto.toFixed(1)}`; nariz = Math.abs(w.proj.lado) + Math.abs(Math.sin(c.psi - w.proj.rumo)) * 2.2 + Math.abs(Math.cos(c.psi - w.proj.rumo)) * 0.95 - p.muro }
    }
    fr = Math.max(fr, w.impacto); if (q % 4 === 3) { if (fr > 1) frames++; fr = 0 }
    if (t0 >= 0 && [0.1, 0.25, 0.5, 1, 2].some((s) => q - t0 === Math.round(s * HZ))) marcas.push(`${((q - t0) / HZ).toFixed(2)}s:${kmh(velocidade(c))}km/h rumo${(Math.atan2(Math.sin(c.psi - w.proj.rumo), Math.cos(c.psi - w.proj.rumo)) * R).toFixed(0)}° lado${w.proj.lado.toFixed(1)}`)
  }
  console.log(`ang ${ang}° ${kmh(v)}km/h gas=${teclas.gas}${teclas.dir ? " virando p/ fora do muro" : ""}${teclas.esq ? " virando contra o muro" : ""} | ${primeiro} | passos com contato ${contatos}, quadros com som ${frames}, vnMax ${vnMax.toFixed(1)}, bico além do muro ${nariz.toFixed(2)}m | ${marcas.join("; ")}`)
}
for (const a of [2, 5, 10, 20, 30, 45, 60, 90]) muro(a, 150 / 3.6, { gas: true })
console.log("--- sem gas")
for (const a of [5, 30, 90]) muro(a, 150 / 3.6, { gas: false })
console.log("--- volante")
muro(5, 150 / 3.6, { gas: true, dir: true }); muro(5, 150 / 3.6, { gas: true, esq: true }); muro(30, 150 / 3.6, { gas: true, dir: true })

console.log("=== carro x carro")
function par(nome: string, a: ReturnType<typeof novoCarro>, b: ReturnType<typeof novoCarro>) {
  const sup = { mu: 1, rolamento: 0.12 }
  const cts = [novoControle(), novoControle()]
  const v0 = [velocidade(a), velocidade(b)]
  let hits = 0, vnMax = 0, t0 = -1, first = "", max = [0, 0]
  const { passoCarro } = carroMod
  for (let q = 0; q < 3 * HZ; q++) {
    ;[a, b].forEach((c, k) => passoCarro(c, lerTeclas(cts[k], { gas: true, freio: false, esq: false, dir: false, mao: false }, c, AJUDAS_PADRAO, 1 / HZ), sup))
    const vn = colidir(a, b)
    if (vn > 0) { hits++; vnMax = Math.max(vnMax, vn); if (t0 < 0) { t0 = q; first = `a ${kmh(v0[0])}->${kmh(velocidade(a))} r=${(a.r * R).toFixed(0)}°/s; b ${kmh(v0[1])}->${kmh(velocidade(b))} r=${(b.r * R).toFixed(0)}°/s` } }
    if (t0 >= 0) [a, b].forEach((c, k) => max[k] = Math.max(max[k], Math.abs(deriva(c)) * R))
  }
  console.log(`${nome} | toques ${hits} vnMax ${vnMax.toFixed(1)} | ${first} | deriva max a ${max[0].toFixed(0)}° b ${max[1].toFixed(0)}° | rumo final a ${(a.psi * R).toFixed(0)}° b ${(b.psi * R).toFixed(0)}° | v final ${kmh(velocidade(a))}/${kmh(velocidade(b))}`)
}
import * as carroMod from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/carro"
const mk = (x: number, y: number, psi: number, v: number) => { const c = novoCarro(D, x, y, psi); c.vx = v / 3.6; c.cambio.marcha = 4; return c }
par("traseira alinhada 170 x 150", mk(0, 0, 0, 170), mk(5, 0, 0, 150))
par("traseira alinhada 200 x 150", mk(0, 0, 0, 200), mk(6, 0, 0, 150))
par("traseira meio carro de lado (0,9 m) 170 x 150", mk(0, 0, 0, 170), mk(5, 0.9, 0, 150))
par("PIT: bico no quarto traseiro, a fecha 3° 150x150", mk(-1.6, -2.1, 3 / R, 150), mk(0, 0, 0, 150))
par("PIT: a fecha 8° 150x150", mk(-1.6, -2.1, 8 / R, 150), mk(0, 0, 0, 150))
par("raspão lado a lado 2° 150x150", mk(0, -2.2, 2 / R, 150), mk(0, 0, 0, 150))
par("lado a lado 8°", mk(0, -2.6, 8 / R, 150), mk(0, 0, 0, 150))
par("T 100 km/h em parado", mk(0, -6, Math.PI / 2, 100), mk(0, 0, 0, 0))
par("frontal 150 x 150", mk(-5, 0, 0, 150), mk(5, 0, Math.PI, 150))
// forma da caixa: meia-largura efetiva ao longo do carro contra um círculo igual
for (const x of [-2.4, -1.2, -0.6, 0, 0.6, 1.2]) {
  let y = 4
  while (y > 0) { const a = novoCarro(D, x - 1.2, y, 0), b = novoCarro(D, 0, 0, 0); a.vy = -0.001; const ay = a.y; colidir(a, b); if (a.y !== ay) break; y -= 0.005 }
  console.log("forma: círculo da frente de A em x=", x, "toca B com distância lateral", y.toFixed(2))
}

console.log("=== corrida 4 carros (jogador = piloto a 0,9)")
for (const def of [PISTA_TESTE, PISTA_SERRA]) {
  const q = montarPista(def)
  const rs = novosRivais(q, D)
  const eu = novosRivais(q, D, [{ nome: "EU", fator: 0.9, pintura: 0, adiante: 40 }] as any)
  const todos = [...eu, ...rs]
  const vns: number[] = []; let muros = 0
  for (let n = 0; n < 300 * HZ; n++) {
    passoRivais(todos, q, null, 1 / HZ)
    for (let i = 0; i < 4; i++) { if (todos[i].impacto > 0) { muros++; todos[i].impacto = 0 } for (let j = i + 1; j < 4; j++) { const v = colidir(todos[i].carro, todos[j].carro); if (v > 0) vns.push(v) } }
  }
  vns.sort((a, b) => a - b)
  console.log(def.id, "300 s: contatos com impulso", vns.length, "mediana vn", vns[vns.length >> 1]?.toFixed(1), "max", vns.at(-1)?.toFixed(1), ">3m/s", vns.filter((v) => v > 3).length, "passos no muro", muros)
}
const a = mk(0, 0, 0, 100), b = mk(30, 0, 0, 100), c2 = mk(0, 0, 0, 100), d2 = mk(3, 0.5, 0, 100)
let t = performance.now(); for (let i = 0; i < 1e6; i++) colidir(a, b); const longe = performance.now() - t
t = performance.now(); for (let i = 0; i < 1e6; i++) { c2.x = 0; d2.x = 3; colidir(c2, d2) } const perto = performance.now() - t
console.log("custo colidir ns: longe", longe.toFixed(1), "perto", perto.toFixed(1))
