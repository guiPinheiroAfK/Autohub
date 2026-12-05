import { CARRO_TESTE as D, HZ, velocidade } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/carro"
import { PISTA_TESTE, montarPista, projetar } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/pista"
import { novoMundo, passoMundo } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/mundo"
import { lerTeclas, novoControle, AJUDAS_PADRAO } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/controle"
const p = montarPista(PISTA_TESTE)
const w = novoMundo(p, D), c = w.carro, i = 10, h = p.rumo[i], lado = p.muro - 1
c.x = p.x[i] - Math.sin(h) * lado; c.y = p.y[i] + Math.cos(h) * lado; c.psi = h + 5 / 57.3; c.vx = 150 / 3.6; c.cambio.marcha = 4; w.proj = projetar(p, c.x, c.y, i)
const ct = novoControle()
for (let q = 0; q <= 12 * HZ; q++) {
  const fora = q > 2 * HZ // depois de 2 s, vira para sair do muro com o gás
  passoMundo(w, lerTeclas(ct, { gas: true, freio: false, mao: false, esq: false, dir: fora }, c, AJUDAS_PADRAO, 1 / HZ))
  if (q % (2 * HZ) === 0) console.log(`t=${q / HZ}s v=${(velocidade(c) * 3.6).toFixed(1)} km/h rumo ${((c.psi - w.proj.rumo) * 57.3).toFixed(0)}° lado ${w.proj.lado.toFixed(2)}`)
}
