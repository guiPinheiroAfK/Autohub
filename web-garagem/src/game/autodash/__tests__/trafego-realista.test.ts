// Playtest 23/11: "do nada os NPCs freiam, só param com tudo, muito irreal" e "precisam
// tentar desviar, poder bater, e a gente analisa o que acontece se baterem".
// Aqui: inércia (a velocidade não some no mesmo quadro), desvio de emergência e batida.
import { describe, it, expect } from "vitest"
import { runScenario } from "./harness"
import { CivilianDriver } from "../traffic/driver"
import { FISICA, PERFIL, derrapar, resolverBatidas } from "../traffic/fisica"
import { KINDS, type Traffic, type WorldView } from "../traffic/types"
import { KMH2UPS } from "../data"
import { INTENSIDADE } from "../traffic/intensidade"
import { PLAYER_Z } from "../engine"

const LEN = 1_000_000
const wrapDz = (a: number, b: number) => { let d = (a - b) % LEN; if (d > LEN / 2) d -= LEN; if (d < -LEN / 2) d += LEN; return d }
const mundo = (traffic: Traffic[], extra: Partial<WorldView> = {}): WorldView => ({
  traffic, playerX: 0.75, playerZ: -500_000, playerSpeed: 100, trackLen: LEN, demo: true, wrapDz, ...extra,
})
const veiculo = (z: number, offset: number, speed: number, extra: Partial<Traffic> = {}): Traffic =>
  ({ z, offset, targetOffset: offset, speed, vReal: speed, kind: "car", role: "civilian", color: "#fff", blinkT: 0, prevD: 0, ...extra })
const ctx = { wrapDz, trackLen: LEN, maxBatidos: FISICA.maxBatidos }

describe("civil com inércia", () => {
  it("o da frente freia forte: quem vem atrás desacelera aos poucos, nunca de uma vez", () => {
    const frente = veiculo(30_000, 0.25, 100, { reacao: 0.4, headway: 0.15 })
    const atras = veiculo(20_000, 0.25, 100, { reacao: 0.4, headway: 0.15 })
    const d = new CivilianDriver(), dt = 1 / 60
    let maxQueda = 0, vAnt = 100, vMin = 100
    for (let i = 0; i < 60 * 12; i++) {
      // o da frente reduz a 30 km/h e fica lá (rampa realista)
      frente.vReal = Math.max(30, (frente.vReal ?? 100) - 60 * dt); frente.speed = frente.vReal
      frente.z += frente.vReal * KMH2UPS * dt
      const w = mundo([frente, atras])
      const v = d.drive(atras, w, dt)
      maxQueda = Math.max(maxQueda, (vAnt - v) / dt)
      vAnt = v; vMin = Math.min(vMin, v)
      const gap = frente.z - atras.z - (KINDS.car.len + KINDS.car.len) / 2
      if (Math.abs(atras.offset - frente.offset) < 0.25) expect(gap, `entrou no da frente no quadro ${i}`).toBeGreaterThan(0)
    }
    expect(maxQueda, "a velocidade caiu de um golpe").toBeLessThanOrEqual(PERFIL.car.freioMax + 1)
    expect(vMin, "tem que acabar acompanhando o da frente, não parado").toBeGreaterThan(25)
  })

  it("retoma o cruzeiro aos poucos depois de frear (acelera no limite do motor)", () => {
    const c = veiculo(0, 0.25, 110, { vReal: 40 })
    const d = new CivilianDriver(), dt = 1 / 60
    d.drive(c, mundo([c]), dt)
    expect((c.vReal ?? 0) - 40).toBeLessThanOrEqual(PERFIL.car.acel * dt + 1e-9)
  })

  it("caminhão freia pior que o carro", () => {
    expect(PERFIL.truck.freioMax).toBeLessThan(PERFIL.car.freioMax)
    expect(PERFIL.truck.acel).toBeLessThan(PERFIL.car.acel)
  })
})

describe("desvio de emergência", () => {
  it("carro parado na faixa, longe demais para frear com conforto: desvia para a faixa livre e passa sem bater", () => {
    const batido = veiculo(8_000, 0.25, 0, { parked: true, batido: true, alerta: true })
    let desviou = 0, bateu = 0
    for (const semente of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const c = veiculo(0, 0.25, 110, { reacao: 0.4, headway: 0.15 })
      const parado = { ...batido }
      const d = new CivilianDriver(), dt = 1 / 60
      const Matematica = Math.random
      let s = semente * 9301
      Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      try {
        let trocou = false
        for (let i = 0; i < 60 * 6; i++) {
          d.drive(c, mundo([c, parado]), dt)
          if (c.targetOffset !== 0.25) trocou = true
          const dz = wrapDz(parado.z, c.z)
          if (dz > 0 && dz < (KINDS.car.len * 2) / 2 && Math.abs(c.offset - parado.offset) < 0.25) { bateu++; break }
        }
        if (trocou) desviou++
      } finally { Math.random = Matematica }
    }
    expect(desviou, "tem que tentar desviar").toBe(8)
    expect(bateu, "bateu mesmo com a faixa livre ao lado").toBe(0)
  })

  it("sem faixa livre ao lado: só freia, e pode bater — não atravessa", () => {
    const c = veiculo(0, 0.25, 110, { reacao: 0.4, headway: 0.15 })
    const parado = veiculo(5_000, 0.25, 0, { parked: true })
    // as outras faixas ocupadas ao lado (a esquerda inclusive)
    const vizinhos = [-0.75, -0.25, 0.75].flatMap(o => [-3000, 0, 3000, 6000].map(z => veiculo(z, o, 110)))
    const trafego = [c, parado, ...vizinhos]
    const d = new CivilianDriver(), dt = 1 / 60
    let batidos = 0
    for (let i = 0; i < 60 * 8; i++) {
      d.drive(c, mundo(trafego), dt)
      for (const v of vizinhos) v.z += 110 * KMH2UPS * dt
      resolverBatidas(trafego, ctx)
      if (c.batido) { batidos++; break }
    }
    // freando forte (o estado final é de quem parou ou de quem bateu, mas nunca de quem atravessou)
    const dz = wrapDz(parado.z, c.z)
    expect(dz, "atravessou o carro parado").toBeGreaterThanOrEqual((KINDS.car.len * 2) / 2 - 1)
    expect(batidos === 1 || (c.vReal ?? 0) < 1).toBe(true)
  })
})

describe("batida entre civis", () => {
  it("o de trás bem mais rápido bate: os dois ficam batidos, escorregam, param e viram obstáculo com pisca-alerta", () => {
    const frente = veiculo(10_000, 0.25, 60)
    const tras = veiculo(10_000 - KINDS.car.len + 40, 0.25, 120)
    const t = [tras, frente]
    resolverBatidas(t, ctx)
    expect(tras.batido && frente.batido, "os dois batem").toBe(true)
    // a velocidade comum sai da conservação do momento (mesma massa: média)
    expect(tras.vReal).toBeCloseTo(90, 5)
    expect(frente.vReal).toBeCloseTo(90, 5)
    // corpos separados: ninguém atravessa ninguém
    expect(wrapDz(frente.z, tras.z)).toBeGreaterThanOrEqual(KINDS.car.len - 1e-6)
    // escorrega, gira e para
    let quadros = 0
    while (!tras.parked && quadros++ < 60 * 10) derrapar(tras, 1 / 60, LEN)
    expect(tras.parked, "tem que parar").toBe(true)
    expect(tras.alerta).toBe(true)
    expect(tras.vReal).toBe(0)
    expect(Math.abs(tras.ang ?? 0), "gira").toBeGreaterThan(0.2)
    expect(Math.abs(tras.offset), "continua na pista").toBeLessThanOrEqual(0.92)
    expect(quadros / 60, "escorrega por um tempo, não para no ato").toBeGreaterThan(0.8)
  })

  it("encostão leve é só um toque: ninguém fica batido", () => {
    const frente = veiculo(10_000, 0.25, 100)
    const tras = veiculo(10_000 - KINDS.car.len + 40, 0.25, 104)
    resolverBatidas([tras, frente], ctx)
    expect(tras.batido ?? false).toBe(false)
    expect(frente.batido ?? false).toBe(false)
    expect(tras.vReal).toBeLessThan(104) // ainda divide a velocidade
  })

  it("carro em cima de caminhão: o carro se arrebenta, o caminhão segue", () => {
    const caminhao = veiculo(10_000, 0.25, 70, { kind: "truck" })
    const carro = veiculo(10_000 - (KINDS.car.len + KINDS.truck.len) / 2 + 40, 0.25, 110)
    resolverBatidas([carro, caminhao], ctx)
    expect(carro.batido).toBe(true)
    expect(caminhao.batido ?? false).toBe(false)
    expect(caminhao.vReal!).toBeGreaterThan(70) // empurrado um pouco, mas mais pesado
    expect(caminhao.vReal!).toBeLessThan(80)
  })

  it("bater num carro parado na pista: só o que bateu se estraga, o parado fica onde está", () => {
    const parado = veiculo(10_000, 0.25, 0, { parked: true })
    const carro = veiculo(10_000 - KINDS.car.len + 40, 0.25, 90)
    const z0 = parado.z
    resolverBatidas([carro, parado], ctx)
    expect(carro.batido).toBe(true)
    expect(carro.vReal).toBe(0)
    expect(parado.z).toBe(z0)
    expect(parado.batido ?? false).toBe(false)
  })

  it("no máximo N batidos ao mesmo tempo: acima disso vira toque (a pista não vira ferro-velho)", () => {
    const todos: Traffic[] = []
    for (let i = 0; i < 6; i++) {
      const z = 10_000 + i * 50_000
      todos.push(veiculo(z, 0.25, 50), veiculo(z - KINDS.car.len + 40, 0.25, 120))
    }
    resolverBatidas(todos, ctx)
    expect(todos.filter(t => t.batido).length).toBeLessThanOrEqual(FISICA.maxBatidos)
    // e mesmo assim ninguém se sobrepõe
    for (let i = 0; i < 6; i++) expect(wrapDz(todos[i * 2].z, todos[i * 2 + 1].z)).toBeGreaterThanOrEqual(KINDS.car.len - 1e-6)
  })

  it("quem está atrás mais devagar (ou do mesmo ritmo) não bate: troca de faixa raspando só convive", () => {
    const a = veiculo(10_000, 0.25, 100), b = veiculo(10_000 - 100, 0.4, 100)
    resolverBatidas([a, b], ctx)
    expect(a.batido ?? false).toBe(false)
    expect(b.batido ?? false).toBe(false)
  })
})

const LARGADA = (i: number, api: { tap(k: string): void; down(k: string): void }) => {
  if (i === 10) api.tap("Enter")
  if (i >= 12 && i <= 16) api.tap("TESTE"[i - 12])
  if (i === 18) api.tap("Enter")
  if (i === 25) api.tap("Enter")
  if (i === 27) api.down("w")
}

describe("trânsito do solo com a física nova", () => {
  for (const [rotulo, pontos, minutos] of [["calmo", 0, 2], ["caótico", INTENSIDADE.pontosMax, 3]] as const) {
    it(`${rotulo}: ninguém perde velocidade de um golpe, quem bate fica na pista e os corpos não se sobrepõem`, async () => {
      let maxDecel = 0, quadros = 0, sobrepostos = 0, vistoBatido = 0, vistoParado = 0
      const ult = new Map<object, number>()
      await runScenario(60 * 60 * minutos, 91, LARGADA, (i, eng) => {
        if (i === 0) eng.render = () => {}
        eng.immuneT = 10; eng.combustivel = 1; eng.eventTimer = 1e9; eng.rachaT = 1e9
        eng.score = pontos
        if (i < 60) return
        eng.speed = Math.max(eng.speed, 150); eng.playerX = 0.25
        quadros++
        const civis = (eng.traffic as Traffic[]).filter(t => t.role === "civilian" && !t.parked)
        for (const t of civis) {
          const v = t.vReal ?? t.speed
          const antes = ult.get(t)
          // encostar em outro corpo é contato (o momento se reparte): a medida é do freio, não da batida
          const emContato = (eng.traffic as Traffic[]).some(o => o !== t && Math.abs(wrapDz(o.z, t.z)) <= (KINDS[o.kind].len + KINDS[t.kind].len) / 2 + 60
            && Math.abs(o.offset - t.offset) < (KINDS[o.kind].w + KINDS[t.kind].w) / 2)
          if (antes !== undefined && !t.batido && !emContato && (antes - v) * 60 > maxDecel) {
            maxDecel = (antes - v) * 60
            const perto = (eng.traffic as Traffic[]).filter(o => o !== t && Math.abs(wrapDz(o.z, t.z)) < 1500).map(o => `${o.role}/${o.kind}/p${o.parked ? 1 : 0}/b${o.batido ? 1 : 0} dz=${Math.round(wrapDz(o.z, t.z))} dx=${(o.offset - t.offset).toFixed(2)} v=${Math.round(o.vReal ?? o.speed)}`)
            ;(globalThis as any).__pior = { i, kind: t.kind, antes: Math.round(antes), v: Math.round(v), spd: Math.round(t.speed), blink: t.blinkT, perto }
          }
          ult.set(t, v)
        }
        const todos = eng.traffic as Traffic[]
        for (let a = 0; a < todos.length; a++) for (let b = a + 1; b < todos.length; b++) {
          const x = todos[a], y = todos[b]
          if (x.role === "oncoming" || y.role === "oncoming" || x.viaduto || y.viaduto || x.posto || y.posto) continue
          const dz = Math.abs(wrapDz(x.z, y.z))
          if (dz < (KINDS[x.kind].len + KINDS[y.kind].len) / 2 - 5 && Math.abs(x.offset - y.offset) < (KINDS[x.kind].w + KINDS[y.kind].w) / 2 * 0.5
              && x.role === "civilian" && y.role === "civilian" && !x.batida && !y.batida) sobrepostos++
        }
        if (todos.some(t => t.batido)) vistoBatido++
        if (todos.some(t => t.batido && t.parked && t.alerta)) vistoParado++
      })
      console.log("PIOR", JSON.stringify((globalThis as any).__pior))
      console.log("TRAFEGO-REALISTA", rotulo, { maxDecel: Math.round(maxDecel), quadros, sobrepostos, vistoBatido, vistoParado })
      // 90 km/h/s é o limite físico do carro; um civil pode passar disso só na batida em si
      expect(maxDecel, "alguém perdeu velocidade de uma vez").toBeLessThanOrEqual(PERFIL.car.freioMax * 1.15)
      expect(sobrepostos / quadros, "corpos sobrepostos").toBeLessThan(0.01)
      void PLAYER_Z
    }, 240_000)
  }
})
