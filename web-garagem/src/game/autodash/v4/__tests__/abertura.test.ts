// A abertura de Shibuya (estudo 22, frente 3): o roteiro dura o que o dono pediu (30 a 45 s; em
// 26/12, "pode até ser mais longa e com mais drift pesado": de 55 a 75 s), as
// tomadas emendam, os quatro JDM correm de verdade (a física e a disputa dos rivais) sem bater
// nem parar, juntos no quadro, e cada câmera baixa fica do lado de dentro do muro, perto de quem
// ela filma. A marca de "já viu" só abre a abertura sozinha uma vez.
import { describe, expect, it } from "vitest"
import {
  Abertura, CHAVE_ABERTURA, DURACAO, ELENCO, HEROI, ROTEIRO, TITULO_EM, brilhoDoTitulo, espalhamento, jaViuAbertura, marcarAberturaVista, montarElenco, motorDoElenco,
  novaMemoria, olharDaTomada, passoElenco, tomadaEm, visualDoElenco,
} from "../abertura"
import { HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { PISTA_SHIBUYA, montarPista, projetar } from "../pista"
import type { Cena3D } from "../render3d"
import { MOTORES_V4 } from "../som"
import { OuvidoDaCamera } from "../som-de-fora"
import { PRONTOS, normalizarVisual } from "../visual"

const memoria = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }

describe("abertura: o roteiro", () => {
  it("dura de 55 a 75 s, com as tomadas de filme pedidas (as do drift e as de dentro também), e o nome do jogo no fim", () => {
    expect(DURACAO).toBeGreaterThanOrEqual(55)
    expect(DURACAO).toBeLessThanOrEqual(75)
    expect(ROTEIRO.map((t) => t.tipo)).toEqual(expect.arrayContaining(["cidade", "rasante", "parachoque", "travelling", "roda", "escape", "grua", "pneu", "volante", "cambio", "reta", "tandem", "porta", "topo", "apice", "fumaca"]))
    // o suspense abre o filme: o pneu primeiro, nenhum carro inteiro antes dele
    expect(ROTEIRO[0].tipo).toBe("pneu")
    expect(ROTEIRO.at(-1)!.tipo).toBe("grua")
    expect(brilhoDoTitulo(0)).toBe(0)
    expect(brilhoDoTitulo(DURACAO - 0.01)).toBe(1)
    const ini = DURACAO - ROTEIRO.at(-1)!.dura
    expect(brilhoDoTitulo(ini + ROTEIRO.at(-1)!.dura * TITULO_EM * 0.9)).toBe(0)
  })
  it("as tomadas emendam: cada instante tem uma, na ordem, e o fim fica na última", () => {
    let antes = 0
    for (let t = 0; t < DURACAO; t += 0.05) {
      const { k, u } = tomadaEm(t)
      expect(k).toBeGreaterThanOrEqual(antes)
      expect(u).toBeGreaterThanOrEqual(0); expect(u).toBeLessThanOrEqual(1)
      antes = k
    }
    expect(antes).toBe(ROTEIRO.length - 1)
    expect(tomadaEm(DURACAO + 5).k).toBe(ROTEIRO.length - 1)
    // cada carro do elenco tem o letreiro dele em alguma tomada
    for (let k = 0; k < ELENCO.length; k++) expect(ROTEIRO.some((t) => t.letreiro && t.alvo === k), ELENCO[k].nome).toBe(true)
  })
  it("o elenco: quatro JDM, cada um com o visual pronto da garagem (widebody, neon, rodas grandes) e o motor dele", () => {
    expect(ELENCO.map((e) => e.id).sort()).toEqual(["kitsune", "oni", "raijin", "taifu"])
    for (let k = 0; k < ELENCO.length; k++) {
      const v = visualDoElenco(k)
      expect(PRONTOS.some((p) => p.nome === ELENCO[k].pronto), ELENCO[k].pronto).toBe(true)
      expect(normalizarVisual(v)).toEqual(v)
      expect(v.neon ?? 0).toBeGreaterThan(0)
      expect(v.tamanhoAro ?? 0).toBeGreaterThan(0)
      expect(v.kit === 2 || (v.alargador ?? 0) >= 3).toBe(true)
      expect(CARROS.find((c) => c.id === ELENCO[k].id)!.classe).toBe(CARROS.find((c) => c.id === "taifu")!.classe)
      expect(MOTORES_V4).toContain(motorDoElenco(k))
    }
    // as pinturas diferentes: de longe se sabe quem é quem
    expect(new Set(ELENCO.map((_, k) => visualDoElenco(k).pintura)).size).toBe(4)
  })
})

describe("abertura: a corrida e as câmeras", () => {
  it("os quatro correm o filme inteiro sem bater no muro, sair, parar nem se espalhar; as câmeras baixas ficam dentro do muro", () => {
    const p = montarPista(PISTA_SHIBUYA), rs = montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = [], m = novaMemoria()
    let espMax = 0, marchaAntes = cs[HEROI].cambio.marcha, reduziuNoEscape = false
    const vistos = new Set<number>()
    for (let q = 0; q < DURACAO * HZ; q++) {
      passoElenco(rs, p, longe, cs)
      const t = (q + 1) / HZ, { tomada, k, u } = tomadaEm(t)
      if (tomada.tipo === "escape" && cs[HEROI].cambio.marcha < marchaAntes) reduziuNoEscape = true
      marchaAntes = cs[HEROI].cambio.marcha
      if (q % 6) continue
      espMax = Math.max(espMax, espalhamento(p, rs))
      const o = olharDaTomada(tomada, k, u, p, cs, rs.map((r) => r.proj.i), m, 6 / HZ)
      for (const x of [...o.de, ...o.para, o.fov]) expect(Number.isFinite(x)).toBe(true)
      expect(o.fov).toBeGreaterThan(9); expect(o.fov).toBeLessThan(90)
      const alvo = cs[tomada.alvo], d = Math.hypot(o.de[0] - alvo.x, o.de[1] - alvo.y)
      if (o.de[2] < 5) {
        // a câmera baixa: dentro do muro, e perto de quem filma (a rasante, a de TV e a grua esperam o carro chegar)
        expect(Math.abs(projetar(p, o.de[0], o.de[1], rs[tomada.alvo].proj.i).lado), `${tomada.tipo} em ${t.toFixed(2)} s`).toBeLessThanOrEqual(p.muro - 0.25)
        // (e as fixas do drift e da reta longa, que veem os carros chegar de longe)
        const espera = ["rasante", "tv", "grua", "reta", "tandem", "apice"].includes(tomada.tipo)
        expect(d, `${tomada.tipo} em ${t.toFixed(2)} s`).toBeLessThan(espera ? 160 : 20)
      }
      // de dentro (volante, câmbio; dono, 26/12: "gostaria de ver os caras trocarem de marcha"): no
      // olho do piloto, o cockpit desenhado (render3d usa o olho de verdade; o daqui fica perto dele)
      const deDentro = tomada.tipo === "volante" || tomada.tipo === "cambio"
      expect(!!o.cabine, `${tomada.tipo} em ${t.toFixed(2)} s`).toBe(deDentro)
      if (deDentro) { expect(d, `${tomada.tipo} em ${t.toFixed(2)} s`).toBeLessThan(1); expect(tomada.alvo).toBe(HEROI) }
      vistos.add(k)
    }
    expect(vistos.size).toBe(ROTEIRO.length)
    for (const r of rs) {
      expect(r.muros, r.nome).toBe(0)
      expect(r.saidas, r.nome).toBe(0)
      expect(r.resgates, r.nome).toBe(0)
      expect(r.guinchado, r.nome).toBeFalsy()
      expect(velocidade(r.carro) * 3.6, r.nome).toBeGreaterThan(40)
    }
    // o pelotão junto o bastante para as tomadas de dois e de trem. Com o filme na música (26/12), o
    // RAIJIN e o ONI esperam para chutar no tempo dele no Cruzamento enquanto o tandem sai da
    // Ladeira, e o pelotão abre até ~145 m logo antes (e ~170 m no fim, na saída da Estação, com a
    // grua já no alto); nas curvas de trem eles estão colados (abertura-drift.test.ts)
    expect(espMax).toBeLessThan(180)
    // e na tomada do escape o herói reduz para a Curva do Trilho (é aí que a chama estoura)
    expect(reduziuNoEscape).toBe(true)
  }, 30_000)
  it("a mesma semente dá o mesmo filme (a abertura é sempre igual)", () => {
    const p = montarPista(PISTA_SHIBUYA)
    const fim = () => {
      const rs = montarElenco(p), cs = rs.map((r) => r.carro), longe: number[] = []
      for (let q = 0; q < 10 * HZ; q++) passoElenco(rs, p, longe, cs)
      return cs.map((c) => [c.x.toFixed(6), c.y.toFixed(6)].join(",")).join(" ")
    }
    expect(fim()).toBe(fim())
  })
})

describe("abertura: na cena", () => {
  it("cada quadro põe a câmera da tomada, desenha o herói como o carro do jogador e os outros três como rivais", () => {
    const visto = { olhares: 0, heroi: 0, rivais: [] as number[], tipos: new Set<string>() }
    const cena = {
      olharDe: null as unknown, camera: null,
      sentir() {}, desenhar() { visto.heroi++ }, desenharRivais(cs: unknown[]) { visto.rivais.push(cs.length) }, tamanho() {}, encerrar() {},
    }
    const a = Abertura.naCena(cena as unknown as Cena3D, montarPista(PISTA_SHIBUYA), new OuvidoDaCamera())
    let q = a.quadro(0), quadros = 0
    while (!q.fim && quadros < 3000) {
      q = a.quadro(1 / 30); quadros++
      if (cena.olharDe) visto.olhares++
      visto.tipos.add(q.tomada.tipo)
    }
    expect(q.fim).toBe(true)
    expect(Math.abs(quadros / 30 - DURACAO)).toBeLessThan(0.1)
    expect(visto.olhares).toBe(quadros)
    expect(visto.heroi).toBe(quadros + 1)
    expect(new Set(visto.rivais)).toEqual(new Set([3]))
    expect(visto.tipos.size).toBe(new Set(ROTEIRO.map((t) => t.tipo)).size)
    expect(q.titulo).toBe(1)
    // num quadro de 1 s (aparelho travado) o filme anda só 1/15 s: não pula tomada
    const b = Abertura.naCena(cena as unknown as Cena3D, montarPista(PISTA_SHIBUYA), new OuvidoDaCamera())
    expect(b.quadro(1).t).toBeCloseTo(1 / 15, 6)
  }, 30_000)
})

describe("abertura: sem tremer (dono, 26/12: \"o carro roxo fica tremendo na animação\")", () => {
  it("a 144 quadros/s o herói anda por igual na tela e a câmera de lado vai junto, sem saltos de 1 m", () => {
    const desenhado: { x: number; y: number }[] = [], olhares: { de: number[]; tipo: string }[] = []
    const cena = {
      olharDe: null as unknown as { de: number[] }, camera: null,
      sentir() {}, desenhar(c: { x: number; y: number }) { desenhado.push({ x: c.x, y: c.y }) }, desenharRivais() {}, tamanho() {}, encerrar() {},
    }
    const a = Abertura.naCena(cena as unknown as Cena3D, montarPista(PISTA_SHIBUYA), new OuvidoDaCamera())
    let q = a.quadro(0)
    while (!q.fim) { q = a.quadro(1 / 144); olhares.push({ de: [...cena.olharDe.de], tipo: q.tomada.tipo }) }
    const passos: number[] = [], rel: number[] = []
    for (let k = 2; k < desenhado.length; k++) {
      const o = olhares[k - 1], o0 = olhares[k - 2]
      if (o.tipo !== o0.tipo) continue
      passos.push(Math.hypot(desenhado[k].x - desenhado[k - 1].x, desenhado[k].y - desenhado[k - 1].y))
      if (o.tipo === "travelling") {
        // o carro visto da câmera: quanto muda de um quadro para o outro
        const ax = desenhado[k].x - o.de[0], ay = desenhado[k].y - o.de[1], bx = desenhado[k - 1].x - o0.de[0], by = desenhado[k - 1].y - o0.de[1]
        rel.push(Math.hypot(ax - bx, ay - by))
      }
    }
    // o passo do herói de um quadro para o seguinte quase não muda (antes alternava 1 e 2 passos de física)
    for (let k = 1; k < passos.length; k++) expect(Math.abs(passos[k] - passos[k - 1])).toBeLessThan(0.03)
    expect(rel.length).toBeGreaterThan(500)
    expect(Math.max(...rel)).toBeLessThan(0.08)
  }, 30_000)
})

describe("abertura: só abre sozinha uma vez", () => {
  it("sem a marca, não viu; depois de ver, a marca fica (prefixo autodash_v4_)", () => {
    const a = memoria()
    expect(CHAVE_ABERTURA.startsWith("autodash_v4_")).toBe(true)
    expect(jaViuAbertura(a)).toBe(false)
    marcarAberturaVista(a)
    expect(jaViuAbertura(a)).toBe(true)
    // sem armazém (navegação privada bloqueada): não insiste a cada visita
    expect(jaViuAbertura(null)).toBe(true)
  })
})
