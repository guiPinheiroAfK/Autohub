// AutoDash — IAs do tráfego (padrão strategy).
// Cada Driver decide o movimento de UM veículo por frame a partir de uma
// WorldView read-only. São stateless (todo estado mora no objeto Traffic), então
// uma instância só é compartilhada por todos os veículos do mesmo papel — ver
// DRIVERS no fim do arquivo.
//
// O engine cuida do que é interação com o jogador (colisão, pontuação, render,
// reciclagem); o Driver cuida só de dirigir: seguir, ceder, ultrapassar, perseguir.

import { KMH2UPS, DRAW_DIST, SEG_LEN } from "../data"
import { KINDS, type Traffic, type TrafficRole, type WorldView } from "./types"
import { RACHA } from "../world/racha"
import { fatorTroca, INTENSIDADE } from "./intensidade"
import { FECHA_Z, faixasDoCivil, indiceFaixa } from "./faixas"
import { FISICA, PERFIL, derrapar, enxergar, freioNecessario, motorista, passoVelocidade, velSegura } from "./fisica"

// E1 — caminhão trocando de faixa (Fase 5)
export const CAMINHAO = {
  chance: 0.0015,  // por quadro, por caminhão (~1 troca a cada 11 s a 60 fps)
  setaS: 1.6,      // seta antes de sair (sai com 0,3 restante: 1,3 s de leitura)
  leituraS: 1.2,   // janela mínima até o jogador chegar na traseira
  ensaio: 0.05,    // quanto puxa pro lado antes de ir
}

// Civil e o jogador (Fase 8.1): antes o civil só via os outros carros e chegava na
// sua traseira com você parado ou lento na faixa dele.
export const CIVIL = {
  olhaJogador: 12000, // u: até onde o civil enxerga o jogador na faixa (a 110 km/h contra você parado precisa de ~11 mil)
  freio: 75,          // km/h por s: freio planejado atrás do jogador
  folga: 160,         // u: além dos corpos, para onde ele para atrás de você
  presoFolga: 900,    // u: perto assim e bem abaixo do cruzeiro = preso atrás de você
  buzinaS: 1.5,       // s preso antes de buzinar e tentar passar
  luzFreio: 8,        // km/h abaixo do cruzeiro: acende a luz de freio
}

// Faixa fechada à frente (blitz, obra, carro batido, pedras da serra). Playtest 17/11:
// "os carros vão em linha reta e do nada param na blitz": o civil só via o carro da
// frente e parava atrás da viatura parada para sempre. Agora ele enxerga o
// bloqueio de longe, sai da faixa cedo e, sem vaga, freia a tempo e espera.
export const BLOQUEIO = {
  olha: 40000,   // u: até onde enxerga um bloqueio na faixa (~3 s a 100 km/h, com a troca de faixa)
  margem: 0.02,  // folga lateral além dos corpos
}

// Mão dupla: o civil que ficou na esquerda espera vaga, mas não para de vez.
export const MD = { esperaMaxS: 2.5, sumirLonge: 15000 }

function clamp(v: number, lo: number, hi: number) { return v < lo ? lo : v > hi ? hi : v }

export abstract class Driver {
  /**
   * Dirige o veículo por um frame: decide faixa/velocidade, aplica o movimento
   * lateral e avança no Z. Retorna a velocidade momentânea (km/h) — o engine usa
   * pra pontuar o "quase" (near-miss).
   */
  abstract drive(self: Traffic, world: WorldView, dt: number): number

  /**
   * O jogador como "carro da frente" na faixa de `self` (ou na faixa para onde ele
   * vai), até `range` u à frente. Nunca na tela de atração. É um Traffic de mentira
   * só para as contas de distância e velocidade.
   */
  protected jogadorNaFrente(self: Traffic, world: WorldView, range: number): Traffic | null {
    if (world.demo) return null
    if (Math.abs(world.playerX - self.offset) >= 0.32 && Math.abs(world.playerX - self.targetOffset) >= 0.32) return null
    const d = world.wrapDz(world.playerZ, self.z)
    if (d <= 0 || d >= range) return null
    return {
      z: world.playerZ, offset: world.playerX, targetOffset: world.playerX, speed: world.playerSpeed,
      vReal: world.playerSpeed, kind: "car", role: "civilian", color: "", blinkT: 0, prevD: 0,
    }
  }

  /**
   * Com `self` em `lane`, as 4 faixas ficariam ocupadas num raio de 900 u? (conta
   * a faixa atual e a de destino dos outros). Usado para não fechar a pista.
   */
  protected fechariaTudo(self: Traffic, world: WorldView, lane: number, atras = FECHA_Z): boolean {
    const ocupadas = new Set<number>([indiceFaixa(lane)])
    for (const o of world.traffic) {
      if (o === self || o.parked || o.role === "police") continue
      const dz = world.wrapDz(o.z, self.z)
      if (dz > FECHA_Z || dz < -atras) continue
      ocupadas.add(indiceFaixa(o.offset))
      ocupadas.add(indiceFaixa(o.targetOffset))
    }
    return faixasDoCivil(!!world.maoDupla?.(self.z)).every(f => ocupadas.has(f))
  }

  /** Verdadeiro se `lane` está livre num raio Z de `clearZ` (olha faixa atual E destino dos outros). */
  protected laneFree(self: Traffic, world: WorldView, lane: number, clearZ: number): boolean {
    for (const o of world.traffic) {
      if (o === self) continue
      const dz = Math.abs(world.wrapDz(o.z, self.z))
      if (dz < clearZ && (Math.abs(o.offset - lane) < 0.3 || Math.abs(o.targetOffset - lane) < 0.3)) return false
    }
    return true
  }

  /**
   * Cabe em `lane` sem virar batida? Olha a VELOCIDADE de quem fica na frente (não dá
   * para entrar a 124 km/h logo atrás de um ônibus a 90) e de quem vem atrás (não
   * dá para cortar quem não consegue frear). `emergencia`: vale o freio máximo, não o de conforto.
   */
  protected cabeNaFaixa(self: Traffic, world: WorldView, lane: number, emergencia = false): boolean {
    const vS = self.vReal ?? self.speed
    const eu = PERFIL[self.kind]
    for (const o of world.traffic) {
      if (o === self) continue
      if (Math.abs(o.offset - lane) >= 0.3 && Math.abs(o.targetOffset - lane) >= 0.3) continue
      const dz = world.wrapDz(o.z, self.z)
      const sep = (KINDS[self.kind].len + KINDS[o.kind].len) / 2 + FISICA.colado
      const vO = o.parked ? 0 : (o.vReal ?? o.speed)
      if (dz > 0) {
        if (freioNecessario(vS, vO, dz - sep) > (emergencia ? eu.freioMax * 0.8 : eu.freioConforto)) return false
      } else {
        const po = PERFIL[o.kind]
        if (freioNecessario(vO, vS, -dz - sep) > (emergencia ? po.freioMax * 0.8 : po.freioConforto)) return false
      }
    }
    return true
  }

  /**
   * Tenta trocar de faixa pro primeiro lado livre em `sides` (offsets relativos,
   * ex.: [-0.5, 0.5]). Respeita as bordas da pista. Se `checkPlayer`, também
   * evita cortar o jogador dentro de `playerClearZ`. Retorna true se marcou a troca.
   */
  protected tryLaneChange(
    self: Traffic, world: WorldView, sides: number[],
    clearZ: number, blink: number, checkPlayer: boolean, playerClearZ = 0, forcado = false, emergencia = false,
  ): boolean {
    for (const side of sides) {
      const lane = self.offset + side
      if (lane < -0.9 || lane > 0.9) continue
      // mão dupla: a esquerda é contramão, civil nenhum entra lá
      if (lane < 0 && lane < self.offset && self.role === "civilian" && world.maoDupla?.(self.z)) continue
      if (!this.laneFree(self, world, lane, clearZ)) continue
      // civil: tem que caber a velocidade (não entra colado num mais lento nem corta quem vem atrás)
      if (self.role === "civilian" && !this.cabeNaFaixa(self, world, lane, emergencia || forcado)) continue // (sair da contramão é obrigatório: vale o freio máximo)
      // nunca entrar na última faixa livre: o trânsito não vira parede
      // (sair da esquerda da mão dupla é obrigatório: não vale a regra da última faixa)
      if (!forcado && this.fechariaTudo(self, world, lane)) continue
      // não entrar na faixa do jogador se isso significa cortar na frente dele
      // (janela grande à frente = playerClearZ) ou raspar logo atrás (curta)
      if (checkPlayer && !world.demo && Math.abs(world.playerX - lane) < 0.3) {
        const pd = world.wrapDz(self.z, world.playerZ) // >0: carro à frente do jogador
        if (pd > -600 && pd < playerClearZ) continue
      }
      self.targetOffset = lane
      self.blinkT = blink
      return true
    }
    return false
  }

  /**
   * Bloqueio parado mais perto à frente na faixa `lane`: veículo estacionado ou
   * obstáculo sólido (cone, cavalete, pedra) que o corpo do carro encostaria.
   */
  protected bloqueio(self: Traffic, world: WorldView, lane: number, olha = BLOQUEIO.olha): { d: number; len: number } | null {
    const w = KINDS[self.kind].w
    let best: { d: number; len: number } | null = null
    const ve = (z: number, offset: number, ow: number, len: number) => {
      const d = world.wrapDz(z, self.z)
      if (d <= 0 || d > olha || (best && d >= best.d)) return
      if (Math.abs(offset - lane) < (w + ow) / 2 + BLOQUEIO.margem) best = { d, len }
    }
    for (const o of world.traffic) if (o !== self && o.parked && o.role !== "oncoming") ve(o.z, o.offset, KINDS[o.kind].w, KINDS[o.kind].len)
    for (const o of world.obstaculos ?? []) if (!o.dead && (o.kind === "cone" || o.kind === "barrier")) ve(o.z, o.offset, o.w, o.len)
    return best
  }

  /** Lado (±0,5) da faixa livre mais perto de `self`, ou 0 se não há (ou se já está numa). */
  protected rumoFaixaLivre(self: Traffic, world: WorldView): number {
    let melhor = Infinity, rumo = 0
    for (const lane of [-0.75, -0.25, 0.25, 0.75]) {
      if (lane < 0 && world.maoDupla?.(self.z)) continue
      if (this.bloqueio(self, world, lane)) continue
      const dist = Math.abs(lane - self.offset)
      if (dist < 0.05 || dist >= melhor) continue
      melhor = dist; rumo = Math.sign(lane - self.offset) * 0.5
    }
    return rumo
  }

  /**
   * Aplica o movimento já decidido: consome a seta, interpola o offset até o
   * targetOffset (abortando se alguém surgiu no caminho) e avança no Z.
   */
  protected applyMovement(self: Traffic, world: WorldView, spd: number, dt: number) {
    if (self.blinkT > 0) self.blinkT -= dt
    if (self.targetOffset !== self.offset && self.blinkT <= 0.3) {
      // aborta a troca se alguém surgiu na faixa destino enquanto se movia —
      // incluindo O JOGADOR (senão o carro finaliza o merge em cima de você)
      let blocked = false
      for (const o of world.traffic) {
        if (o === self) continue
        const dz = Math.abs(world.wrapDz(o.z, self.z))
        if (dz < 500 && Math.abs(o.offset - self.targetOffset) < 0.25) { blocked = true; break }
      }
      if (!blocked && !world.demo && self.role !== "police") {
        const pDz = Math.abs(world.wrapDz(world.playerZ, self.z))
        if (pDz < 800 && Math.abs(world.playerX - self.targetOffset) < 0.3) blocked = true
      }
      if (blocked) {
        self.targetOffset = self.offset
      } else {
        const taxa = self.evasivaT && self.evasivaT > 0 ? FISICA.desvioTaxa : 0.45 // desvio de emergência: bem mais rápido
        const step = taxa * dt * Math.sign(self.targetOffset - self.offset)
        if (Math.abs(self.targetOffset - self.offset) <= Math.abs(step)) self.offset = self.targetOffset
        else self.offset += step
      }
    }
    self.z = ((self.z + spd * KMH2UPS * dt) % world.trackLen + world.trackLen) % world.trackLen
  }

  /** Veículo mais próximo à frente na mesma faixa (dentro de `range` unidades Z). */
  protected nearestAhead(self: Traffic, world: WorldView, range = 1500): Traffic | null {
    let best: Traffic | null = null
    for (const o of world.traffic) {
      if (o === self) continue
      const d = world.wrapDz(o.z, self.z)
      if (d > 0 && d < range && Math.abs(o.offset - self.offset) < 0.32) {
        if (!best || d < world.wrapDz(best.z, self.z)) best = o
      }
    }
    return best
  }

  /**
   * Trava anti-sobreposição: colado no `ahead`, nunca anda mais rápido que ele
   * (o gap não fecha, um não entra no outro). Muito colado, freia pra reabrir.
   * É isso que impede QUALQUER driver — inclusive a polícia — de atravessar carros.
   */
  protected antiOverlap(self: Traffic, world: WorldView, ahead: Traffic | null, spd: number): number {
    if (!ahead) return spd
    const gap = world.wrapDz(ahead.z, self.z)
    const safe = (KINDS[self.kind].len + KINDS[ahead.kind].len) / 2 + 80
    // a velocidade que o da frente ANDA (civil freando anda abaixo do cruzeiro)
    const vF = Math.min(ahead.speed, ahead.vReal ?? ahead.speed)
    if (gap < safe) spd = Math.min(spd, vF)
    // muito colado: freia FORTE e cedo — em frenagem coletiva (blitz/radar) o
    // da frente desacelera abaixo do próprio cruise e o de trás entrava nele
    if (gap < safe * 0.75) spd = Math.min(spd, Math.max(0, vF - 35))
    if (gap < safe * 0.45) spd = Math.min(spd, Math.max(0, vF - 70))
    return spd
  }
}

/**
 * Trânsito comum. Segue o carro da frente sem bater, cede ao farol alto, tenta
 * ultrapassar quem está lento e sai da frente de quem vem colado atrás — sempre
 * checando os outros carros E o jogador antes de mudar de faixa.
 * Motos são civis mais agressivos (trocam de faixa mais cedo e aceitam gaps
 * menores), mas ainda respeitam todo mundo.
 */
export class CivilianDriver extends Driver {
  /**
   * Desvio de emergência: o freio não basta, então puxa para a faixa livre ao lado
   * (sem esperar a seta) e bem mais rápido que uma troca normal. Sem faixa livre,
   * só resta frear — e torcer.
   */
  private desviar(self: Traffic, world: WorldView): boolean {
    if (self.evasivaT && self.evasivaT > 0) return true
    if (self.targetOffset !== self.offset) {
      // já estava saindo da faixa (troca calma): corta a seta e acelera a troca
      self.evasivaT = FISICA.desvioS
      self.blinkT = Math.min(self.blinkT, 0.3)
      self.freioT = Math.max(self.freioT ?? 0, 0.4)
      return true
    }
    if (self.blinkT > 0) return false
    const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
    if (!this.tryLaneChange(self, world, sides, 450, 0.3, true, 1200, false, true)) return false
    self.evasivaT = FISICA.desvioS
    self.freioT = Math.max(self.freioT ?? 0, 0.4)
    return true
  }

  drive(self: Traffic, world: WorldView, dt: number): number {
    // bateu: só escorrega até parar (depois vira obstáculo parado)
    if (self.batida) return derrapar(self, dt, world.trackLen)
    motorista(self)
    const perfil = PERFIL[self.kind]
    const vAtual = self.vReal ?? self.speed
    self.vReal = vAtual
    // freio planejado para parar atrás de bloqueio/jogador: o que o carro realmente consegue
    const bPlano = Math.min(CIVIL.freio, perfil.freioMax * 0.85)
    if (self.evasivaT && self.evasivaT > 0) self.evasivaT -= dt

    // distração (olhando o celular): não enxerga o carro da frente por um instante. Só
    // longe da janela que o jogador lê — uma batida surgindo na sua cara não é justa.
    if (self.distraidoT && self.distraidoT > 0) self.distraidoT -= dt
    else if (!world.demo && (self.kind === "car" || self.kind === "moto") && !self.blinkT) {
      const dJog = world.wrapDz(self.z, world.playerZ)
      if ((dJog > FISICA.distraiLongeDe || dJog < -3000)
          && Math.random() < FISICA.distraiPorS * (0.5 + 1.5 * (world.intensidade ?? 0)) * dt) {
        self.distraidoT = FISICA.distraidoS[0] + Math.random() * (FISICA.distraidoS[1] - FISICA.distraidoS[0])
      }
    }
    const distraido = !!self.distraidoT && self.distraidoT > 0

    // cedeu ao farol alto: tenta abrir caminho pro lado do jogador
    if (self.yieldT && self.yieldT > 0) {
      self.yieldT -= dt
      if (self.targetOffset === self.offset) {
        const comply = self.kind === "car" || self.kind === "moto" || Math.random() < 0.02
        if (comply) {
          const sides = world.playerX > self.offset ? [-0.5, 0.5] : [0.5, -0.5]
          if (this.tryLaneChange(self, world, sides, 1100, 0.6, false)) self.yieldT = 0
        }
      }
    }

    // mão dupla: quem ainda está nas faixas da esquerda vai para a direita, uma faixa por
    // vez, com seta (nada de teleporte nem de sair correndo no último segundo). Sem vaga,
    // segura a velocidade e tenta de novo no quadro seguinte.
    let seguraMaoDupla = false
    if (world.maoDupla?.(self.z) && self.targetOffset < 0.05) {
      seguraMaoDupla = true
      if (self.blinkT <= 0 && self.targetOffset === self.offset) this.tryLaneChange(self, world, [0.5], 900, 0.6, true, 2200, true)
      // sem vaga por muito tempo: não fica parado na cara de todo mundo; longe do jogador sai de cena
      self.esperaMD = (self.esperaMD ?? 0) + dt
      if (self.esperaMD > MD.esperaMaxS && Math.abs(world.wrapDz(self.z, world.playerZ)) > MD.sumirLonge) self.dead = true
    } else self.esperaMD = 0

    // faixa fechada à frente (blitz, obra, carro batido, pedras): sai dela cedo, uma
    // faixa por vez, e sem vaga freia a tempo (mais abaixo) e espera abrir
    // (vale a faixa onde está E a de destino: no meio da troca o corpo ainda ocupa a de origem)
    let bloq = distraido ? null : this.bloqueio(self, world, self.targetOffset)
    if (!distraido && self.targetOffset !== self.offset) {
      const aqui = this.bloqueio(self, world, self.offset)
      if (aqui && (!bloq || aqui.d < bloq.d)) bloq = aqui
    }
    if (bloq && self.blinkT <= 0 && self.targetOffset === self.offset) {
      const rumo = this.rumoFaixaLivre(self, world)
      if (rumo) this.tryLaneChange(self, world, [rumo], 700, 0.7, true, 2500)
    }

    // carro à frente na faixa (freia) e quem vem colado atrás mais rápido (sai da frente)
    let ahead: Traffic | null = null
    let beside: Traffic | null = null
    for (const o of world.traffic) {
      if (o === self || o.parked) continue // estacionado é bloqueio (acima), não carro andando
      const d = world.wrapDz(o.z, self.z)
      if (d > 0 && d < FISICA.olha && Math.abs(o.offset - self.offset) < 0.32) {
        if (!ahead || d < world.wrapDz(ahead.z, self.z)) ahead = o
      } else if (d < 0 && d > -600 && Math.abs(o.offset - self.offset) < 0.32 && (o.vReal ?? o.speed) > vAtual) {
        beside = o
      }
    }

    // velocidade DESEJADA (alvo): o carro só chega nela dentro do que o motor e o freio permitem
    let spd = self.speed
    const vVisto = enxergar(self, distraido ? null : ahead, dt)
    if (ahead && vVisto !== null) {
      const gap = world.wrapDz(ahead.z, self.z) - (KINDS[self.kind].len + KINDS[ahead.kind].len) / 2
      // segue o da frente a uma distância que cresce com a velocidade e com o gosto do motorista
      const desejada = FISICA.colado + (self.headway ?? 0.15) * vAtual * KMH2UPS
      spd = Math.min(spd, velSegura(vVisto, gap - desejada, perfil.freioConforto))
      const fecha = vAtual - vVisto
      // quando o freio de conforto não dá mais: desvia (e freia o que der)
      if (fecha > 8 && freioNecessario(vAtual, vVisto, gap - FISICA.colado) > perfil.freioConforto * 1.15) this.desviar(self, world)
      // alcançando um mais lento (≈ 2,5 s até chegar): considera ultrapassar
      if (vVisto < self.speed - 3 && gap < Math.max(1500, fecha * KMH2UPS * 2.5)) {
        const moto = self.kind === "moto"
        // moto puxa ultrapassagem mais cedo; o trânsito bravo troca mais de faixa
        const changeProb = (moto ? 0.04 : 0.02) * fatorTroca(world.intensidade ?? 0) * (self.perfil === "crew" ? 1.6 : 1)
        if (self.blinkT <= 0 && self.targetOffset === self.offset && (self.kind === "car" || moto) && Math.random() < changeProb) {
          const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
          // clearZ menor = moto costura mais entre carros; player clearance alto = não corta na sua frente
          this.tryLaneChange(self, world, sides, moto ? 700 : 1100, 0.8, true, moto ? 3000 : 2500)
        }
      }
    }
    // E1 (Fase 5): caminhão às vezes troca de faixa sozinho, com seta longa
    // (≥ 1,2 s de leitura antes de sair) e sem entrar na faixa do jogador se ele
    // chegaria na traseira em menos de 1,2 s. Só fora da tela de atração.
    if (self.kind === "truck" && !world.demo && self.blinkT <= 0 && self.targetOffset === self.offset
        && Math.random() < CAMINHAO.chance) {
      const fecha = Math.max(0, world.playerSpeed - self.speed) * KMH2UPS
      const janela = Math.max(1500, fecha * CAMINHAO.leituraS)
      const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
      this.tryLaneChange(self, world, sides, 1300, CAMINHAO.setaS, true, janela)
    }
    // "ensaio": nos 0,4 s antes de sair, o caminhão já puxa 0,05 pro lado
    if (self.kind === "truck" && self.targetOffset !== self.offset && self.blinkT > 0.3 && self.blinkT <= 0.7) {
      self.offset += Math.sign(self.targetOffset - self.offset) * (CAMINHAO.ensaio / 0.4) * dt
    }
    // alguém colado atrás e mais rápido na mesma faixa: tenta liberar (sem cortar o jogador)
    if (beside && self.blinkT <= 0 && self.targetOffset === self.offset && Math.random() < 0.015) {
      const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
      this.tryLaneChange(self, world, sides, 900, 0.6, true, 2500)
    }

    if (seguraMaoDupla) {
      // ainda na esquerda e a mão dupla vem aí: para antes do começo dela (nunca entra na contramão)
      const ini = world.inicioMaoDupla?.(self.z)
      if (ini != null) spd = Math.min(spd, Math.sqrt(2 * bPlano * Math.max(0, ini - KINDS[self.kind].len / 2 - CIVIL.folga) / KMH2UPS))
      else spd = Math.min(spd, Math.max(40, self.speed * 0.7))
    }
    if (bloq) {
      const folga = bloq.d - (KINDS[self.kind].len + bloq.len) / 2 - CIVIL.folga
      spd = Math.min(spd, Math.sqrt(2 * bPlano * Math.max(0, folga) / KMH2UPS))
      // o bloqueio surgiu perto demais (carro que acabou de bater): desvia, o freio não alcança
      if (freioNecessario(vAtual, 0, folga) > perfil.freioConforto * 1.2) this.desviar(self, world)
    }

    // o jogador na faixa, à frente: freia a tempo (v² = v_jogador² + 2·a·folga) e
    // para atrás dele. Preso atrás de você: buzina e tenta passar pela faixa livre.
    const eu = this.jogadorNaFrente(self, world, CIVIL.olhaJogador)
    if (eu) {
      const folga = world.wrapDz(eu.z, self.z) - (KINDS[self.kind].len + KINDS.car.len) / 2 - CIVIL.folga
      spd = Math.min(spd, velSegura(eu.speed, folga, bPlano))
      if (folga < CIVIL.presoFolga && spd < self.speed * 0.6) self.presoT = (self.presoT ?? 0) + dt
      else self.presoT = 0
      if ((self.presoT ?? 0) > CIVIL.buzinaS) {
        world.buzinar?.(self)
        self.presoT = -2 // espera 2 s antes de buzinar de novo
        if (self.blinkT <= 0 && self.targetOffset === self.offset) {
          const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
          this.tryLaneChange(self, world, sides, 900, 0.6, true, 0)
        }
      }
      if (freioNecessario(vAtual, eu.speed, folga) > perfil.freioConforto * 1.2) this.desviar(self, world)
    } else self.presoT = 0

    // chegando ao lado de um grupo que, com ele, fecharia as 4 faixas: segura
    // atrás do mais lento do grupo (o trânsito não vira parede)
    // (a parede se desfaz LONGE do jogador: na janela que ele lê só segura quem chega por trás do
    // grupo, senão o trânsito que ele vê parece frear do nada)
    const dVisao = world.wrapDz(self.z, world.playerZ)
    const naJanela = dVisao > -2000 && dVisao < 6500
    if (!world.demo && this.fechariaTudo(self, world, self.offset, naJanela ? 1500 : FECHA_Z)) {
      let lento = Infinity, atras = false
      for (const o of world.traffic) {
        if (o === self || o.parked) continue
        const d = world.wrapDz(o.z, self.z)
        if (d > 0 && d < 3000) { atras = true; lento = Math.min(lento, o.vReal ?? o.speed) }
      }
      // (no máximo 40% mais devagar, e de forma gradual: antes, com um carro parado à frente, o
      // `lento - 12` zerava e até virava marcha a ré, e o trânsito inteiro "parava do nada")
      if (atras && lento < Infinity) spd = Math.min(spd, Math.max(lento - 12, self.speed * 0.6))
    }
    // trânsito pesado: freada de vez em quando, com luz de freio (dá para ler e desviar).
    // Nunca colado na sua frente. Alivia uns 30% — não zera: com inércia, quem vem atrás
    // é que sente (e precisa estar atento).
    const k = world.intensidade ?? 0
    if (k > 0.5 && self.kind === "car" && !world.demo && !(self.sustoT && self.sustoT > 0)
        && Math.random() < INTENSIDADE.freadaPorS * (k - 0.5) * 2 * dt) {
      const dJog = world.wrapDz(self.z, world.playerZ)
      if (dJog > 3000 || dJog < 0 || Math.abs(world.playerX - self.offset) > 0.4) self.sustoT = 1.2
    }
    if (self.sustoT && self.sustoT > 0) { self.sustoT -= dt; spd = Math.min(spd, self.speed * 0.7) }

    // dinâmica: acelera e freia no limite do carro (nada de a velocidade sumir no mesmo quadro)
    const vNovo = passoVelocidade(vAtual, Math.max(0, spd), dt, perfil)
    // luz de freio: freando de verdade, ou bem abaixo do cruzeiro (trânsito ou você na frente)
    if (self.freioT && self.freioT > 0) self.freioT -= dt
    if (vNovo < vAtual - 8 * dt || spd < self.speed - CIVIL.luzFreio) self.freioT = Math.max(self.freioT ?? 0, 0.15)
    self.vReal = vNovo
    this.applyMovement(self, world, vNovo, dt)
    return vNovo
  }
}

/**
 * IA da polícia — persegue o jogador colando na faixa dele. Diferente do civil:
 * mira ATIVAMENTE no jogador e aceita gaps curtos. Mas — crucial — respeita o
 * trânsito (antiOverlap): tem que frear e contornar carros igual você, então dá
 * pra despistar enfiando no meio do movimento. O teto de velocidade fica ABAIXO
 * do top speed dos carros, então em reta limpa o jogador abre distância; a
 * viatura só te alcança quando você freia (curva/trânsito).
 * ESQUELETO / ponto de extensão: o evento completo (empurrar pra fora, estado
 * "preso" que encerra a run, timer de 2 min) entra junto com a feature.
 */
export class PoliceDriver extends Driver {
  // teto de velocidade — abaixo do top dos carros de propósito: o jogador é mais
  // rápido no limpo e escapa; a polícia depende do trânsito frear ele
  private static readonly TOP = 215
  // arrancada FRACA (km/h por segundo): acompanha nos primeiros segundos, mas
  // quando o jogador segue acelerando ela não recupera. Freia bem mais rápido.
  private static readonly ACCEL = 55
  private static readonly DECEL = 170
  // distância em Z abaixo da qual a viatura NÃO entra na faixa do jogador
  private static readonly CLOSE = 1500
  // freio planejado atrás do trânsito (km/h por segundo, abaixo do DECEL: folga)
  private static readonly FREIO_TRANSITO = 120
  // até onde ela olha o trânsito à frente (u): a 205 contra 60 km/h ela precisa
  // de ~11500 u para frear; olhando só 1500 ela atravessava os carros (playtest 15/11).
  // Precisa ver ANTES de passar da curva de freio: acima dela o freio não alcança.
  private static readonly OLHA = 13000

  /** Mais próximo à frente na faixa dela OU na faixa para onde está indo. */
  private frente(self: Traffic, world: WorldView): Traffic | null {
    let best: Traffic | null = null, bd = Infinity
    for (const o of world.traffic) {
      if (o === self || (o.parked && !o.batido)) continue // o batido parado é corpo na pista: ela contorna
      const d = world.wrapDz(o.z, self.z)
      if (d <= 0 || d >= PoliceDriver.OLHA || d >= bd) continue
      if (Math.abs(o.offset - self.offset) < 0.32 || Math.abs(o.offset - self.targetOffset) < 0.32) { best = o; bd = d }
    }
    return best
  }

  /** Mais rápido que ela pode andar em `lane` e ainda frear atrás de quem está lá (−1: ocupada do lado). */
  private vNaFaixa(self: Traffic, world: WorldView, lane: number): number {
    let v = Infinity
    for (const o of world.traffic) {
      if (o === self) continue
      if (Math.abs(o.offset - lane) >= 0.32 && Math.abs(o.targetOffset - lane) >= 0.32) continue
      const d = world.wrapDz(o.z, self.z)
      if (Math.abs(d) < 700) return -1
      if (d > 0 && d < PoliceDriver.OLHA) v = Math.min(v, this.vAtras(self, o, d))
    }
    return v
  }

  /** v² = va² folga + 2·a·d: a mais rápida que ainda para na traseira de `o` a `d` u. */
  private vAtras(self: Traffic, o: Traffic, d: number): number {
    const folga = d - (KINDS[self.kind].len + KINDS[o.kind].len) / 2 - 320 // para a ~1 carro de distância
    return Math.max(0, o.speed) + Math.sqrt(2 * PoliceDriver.FREIO_TRANSITO * Math.max(0, folga) / KMH2UPS)
  }

  drive(self: Traffic, world: WorldView, dt: number): number {
    const gap = world.wrapDz(self.z, world.playerZ) // >0: viatura à frente do jogador
    const ahead = this.frente(self, world)

    // REGRA DE OURO: a viatura só entra na faixa do jogador quando está LONGE em
    // Z. Colada, ela segura a linha — senão o movimento lateral vira um "pulo"
    // em cima de você, impossível de desviar. Ela ameaça fechando a distância,
    // não teleportando de lado.
    const canEnterPlayerLane = Math.abs(gap) > PoliceDriver.CLOSE

    if (self.blinkT <= 0 && self.targetOffset === self.offset) {
      let want: number | null = null
      if (ahead && ahead.speed < self.speed - 10) {
        // trânsito travando ELA (não o jogador): contorna pro lado livre
        // só vai para a faixa que deixa andar mais rápido COM folga para frear
        // (antes: livre por 800 u, e a 200 contra 90 km/h ela entrava na traseira)
        const aqui = this.vAtras(self, ahead, world.wrapDz(ahead.z, self.z))
        for (const side of Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]) {
          const lane = self.offset + side
          if (lane < -0.9 || lane > 0.9) continue
          const v = this.vNaFaixa(self, world, lane)
          if (v < 0 || v < Math.min(self.speed, aqui + 15)) continue
          if (!canEnterPlayerLane && Math.abs(world.playerX - lane) < 0.3) continue
          want = lane; break
        }
      } else if (canEnterPlayerLane && Math.abs(self.offset - world.playerX) > 0.1) {
        // aproximação de longe: alinha na faixa do jogador pra fechar o cerco
        const dir = Math.sign(world.playerX - self.offset)
        const lane = clamp(self.offset + dir * 0.5, -0.75, 0.75)
        if (this.laneFree(self, world, lane, 300)) want = lane
      }
      // blink > 0.3 dá um instante de seta antes de sair da faixa (telegrafa o
      // movimento em vez de pular de lado no mesmo frame)
      if (want !== null) { self.targetOffset = want; self.blinkT = 0.55 }
    }

    // Alvo de velocidade. TOP é teto ABSOLUTO em todos os casos: é ele que
    // garante que quem corre mais que 215 simplesmente vai embora — sem isso
    // vira rubber-band e a fuga fica impossível.
    const atras = -gap // >0 quando a viatura está atrás de você
    // teto e arrancada vêm da estrela (world/policia.ts); sem eles, os de sempre
    const TOP = self.top ?? PoliceDriver.TOP
    const ACCEL = self.accel ?? PoliceDriver.ACCEL
    // marcos da perseguição, por entidade:
    // engaged = já te ACERTOU um encostão · wasAhead/beaten = você a ultrapassou
    // (limiares folgados: durante o encostão o gap oscila em ±150 e disparava
    // wasAhead/beaten espúrios — a viatura "desistia" no meio da prensada)
    // Engajar só no CONTATO (backoffT é setado pelo engine no encostão), não por
    // proximidade: chegar perto e não conseguir bater não conta — ela insiste
    // na caçada até acertar você pelo menos uma vez.
    if (self.backoffT && self.backoffT > 0) self.engaged = true
    if (gap > 400) self.wasAhead = true
    if (self.wasAhead && atras > 400) self.beaten = true

    let target: number
    if (self.beaten) {
      // JÁ FOI ULTRAPASSADA: desiste de vez e recua até o despiste limpar.
      target = Math.min(TOP, Math.max(0, world.playerSpeed - 40))
    } else if (gap > 300) {
      // bem à FRENTE de você: alivia e deixa você passar — o lugar dela é
      // atrás/do lado, nunca de parede na frente
      target = Math.min(TOP, Math.max(0, world.playerSpeed - 25))
    } else if (self.engaged) {
      // JÁ COLOU UMA VEZ: daqui em diante é a REGRA DA VELOCIDADE, sem mola.
      // Ela corre no próprio limite, constante. Você mais rápido = vai deixando
      // pra trás, linear. A folga proporcional que existia aqui era uma mola
      // (longe acelera, perto afrouxa, contato recua) — a "gangorra" relatada.
      target = TOP
    } else if (gap > 0) {
      // passou do seu lado sem encostar: deixa você voltar à frente. Antes mirava
      // a sua velocidade + 4 e ficava parada um pouco à sua frente (playtest 15/11)
      target = Math.min(TOP, Math.max(0, world.playerSpeed - 15))
    } else {
      // primeira aproximação por trás: vem com tudo, folga encolhendo com a
      // distância pra chegar desacelerando e encostar em vez de passar reto
      target = Math.min(TOP, world.playerSpeed + clamp(atras / 60, 4, 85))
    }
    // acabou de dar um encostão: RECUA e abre distância antes de voltar pra cima.
    // Sem isso ela fica moendo o jogador em loop assim que o cooldown expira.
    // Único ponto onde a velocidade do jogador entra, e de propósito: é um
    // desengate deliberado e curto, não perseguição.
    if (self.backoffT && self.backoffT > 0) {
      self.backoffT -= dt
      target = Math.min(target, Math.max(0, world.playerSpeed - 35))
    }
    // respeita o trânsito: não mira acelerar pra dentro de um carro
    target = this.antiOverlap(self, world, ahead, target)
    // e freia A TEMPO: a mais rápida que dá para ainda parar na traseira do
    // carro da frente com FREIO_TRANSITO (v² = va² folga + 2·a·d). Sem isso ela
    // chegava a 100 km/h de diferença e só via o carro a 300 u: passava por dentro.
    if (ahead) target = Math.min(target, this.vAtras(self, ahead, world.wrapDz(ahead.z, self.z)))
    // ACELERAÇÃO LIMITADA: rampa self.speed até o alvo — é isso que faz ela não
    // grudar. Ela persegue o alvo, mas a arrancada fraca deixa o jogador abrir gap.
    const dv = target - self.speed
    self.speed += clamp(dv, -PoliceDriver.DECEL * dt, ACCEL * dt)
    this.applyMovement(self, world, self.speed, dt)
    return self.speed
  }
}

/**
 * Contramão: vem no sentido oposto (speed negativa), reto na faixa dele.
 * Sem troca de faixa nem freio — o perigo é justamente a velocidade de
 * fechamento; quem desvia é você.
 */
export class OncomingDriver extends Driver {
  drive(self: Traffic, world: WorldView, dt: number): number {
    self.z = ((self.z + self.speed * KMH2UPS * dt) % world.trackLen + world.trackLen) % world.trackLen
    return self.speed
  }
}

/**
 * Desafiante do racha (Fase 5). No convite encosta do seu lado e acompanha;
 * valendo, corre no ritmo dele, ultrapassa o trânsito e FECHA A PORTA (E7):
 * com você até ~8 carros atrás numa faixa vizinha, ele "olha" (luz de freio e
 * balanço) e 0,5 s depois vai para a faixa onde você ESTAVA. A reação atrasada
 * é de propósito: a finta funciona. Nunca entra em cima de você — a trava de
 * `applyMovement` aborta a troca com você colado na faixa destino.
 */
export class RachaDriver extends Driver {
  // números do E7 na tabela do racha (world/racha.ts)
  private static readonly PERTO = RACHA.pertoZ
  private static readonly OLHAR = RACHA.olharS
  private static readonly FECHA_CADA = RACHA.fechaCadaS
  private static readonly BALANCO = RACHA.balanco

  static centro(x: number): number {
    return clamp(Math.round((x - 0.25) / 0.5) * 0.5 + 0.25, -0.75, 0.75)
  }

  /**
   * Carro mais perto à frente na faixa dele OU na faixa para onde está indo
   * (no meio da troca ele já ocupa as duas). Enxerga longe: a 300 km/h contra
   * um carro a 100, frear a tempo pede uns 9000 de pista.
   */
  private frente(self: Traffic, world: WorldView): Traffic | null {
    let best: Traffic | null = null, bd = Infinity
    for (const o of world.traffic) {
      if (o === self) continue
      const d = world.wrapDz(o.z, self.z)
      if (d <= 0 || d >= RACHA.olhaFrente || d >= bd) continue
      if (Math.abs(o.offset - self.offset) < 0.32 || Math.abs(o.offset - self.targetOffset) < 0.32) { best = o; bd = d }
    }
    return best
  }

  /** Velocidade máxima para ainda conseguir frear até o carro da frente (freio planejado). */
  static freiaAte(gap: number, seguro: number, vFrente: number): number {
    const s = Math.max(0, gap - seguro)
    return vFrente + Math.sqrt(2 * RACHA.freioPlano * s / KMH2UPS)
  }

  /** Máxima numa curva: as fechadas pedem alívio (como pedem pro jogador). */
  static naCurva(vMax: number, curva: number): number {
    const k = 1 - RACHA.curvaPorUnid * Math.max(0, Math.abs(curva) - RACHA.curvaLivre)
    return vMax * Math.max(RACHA.curvaPiso, k)
  }

  /** Arrancada que perde fôlego perto da máxima. */
  static arrancada(acel: number, v: number, vMax: number): number {
    return acel * clamp((vMax - v) / (RACHA.folegoFrac * vMax), RACHA.folegoMin, 1)
  }

  /**
   * Fora de vista o jogo não tem trânsito em volta dele (a pista dele fica
   * vazia): ali ele anda no ritmo de quem costura, não na máxima. Antes andava
   * na máxima o tempo todo e abria mais de 1 km.
   */
  static foraDeVista(rel: number): boolean {
    return rel > RACHA.foraFrente * DRAW_DIST * SEG_LEN || rel < -RACHA.foraAtras * SEG_LEN
  }

  drive(self: Traffic, world: WorldView, dt: number): number {
    const r = self.racha
    if (!r) { this.applyMovement(self, world, self.speed, dt); return self.speed }
    if (self.freioT && self.freioT > 0) self.freioT -= dt
    if (r.fechaT > 0) r.fechaT -= dt
    const gap = world.wrapDz(self.z, world.playerZ) // >0: rival à frente do jogador
    const ahead = this.frente(self, world)

    let alvo: number
    if (r.fase === "convite") {
      // encosta do lado, um tico à frente (o jogador vê o pisca-alerta)
      alvo = world.playerSpeed + clamp((300 - gap) / 30, -45, 45)
    } else {
      // curva fechada logo à frente: alivia (olha onde ele está e um pouco adiante)
      const c = world.curvaEm ? Math.max(Math.abs(world.curvaEm(self.z)), Math.abs(world.curvaEm(self.z + 8 * SEG_LEN))) : 0
      alvo = RachaDriver.naCurva(r.vMax, c)
      if (RachaDriver.foraDeVista(gap)) alvo = Math.min(alvo, r.vMax * RACHA.ritmoForaDeVista)
    }

    if (r.fase === "corrida" && r.olharT > 0) {
      // olhando: balança na direção do jogador e volta; depois fecha
      r.olharT -= dt
      const p = 1 - Math.max(0, r.olharT) / RachaDriver.OLHAR
      const dir = Math.sign(world.playerX - r.base) || 1
      self.offset = r.base + dir * RachaDriver.BALANCO * Math.sin(Math.PI * p)
      self.targetOffset = self.offset
      if (r.olharT <= 0) {
        self.offset = r.base; self.targetOffset = r.base
        if (r.alvoFaixa !== null && this.laneFree(self, world, r.alvoFaixa, 700)) {
          self.targetOffset = r.alvoFaixa
          self.blinkT = 0.32 // quase sem seta: é uma fechada
        }
        r.alvoFaixa = null
      }
    } else if (self.blinkT <= 0 && self.targetOffset === self.offset) {
      const dx = Math.abs(world.playerX - self.offset)
      const c = RachaDriver.centro(self.offset)
      if (Math.abs(c - self.offset) > 0.02) {
        // troca abortada no meio deixa o carro entre faixas: antes de qualquer
        // outra coisa volta pro centro da mais perto ou, ocupada, da outra
        // (antes ficava montado na divisa e o trânsito passava raspando nele)
        const outra = RachaDriver.centro(c + (self.offset > c ? 0.5 : -0.5))
        if (this.laneFree(self, world, c, 500)) self.targetOffset = c
        else if (outra !== c && this.laneFree(self, world, outra, 500)) self.targetOffset = outra
      } else if (r.fase === "corrida" && r.fechaT <= 0 && gap > 300 && gap < RachaDriver.PERTO && dx > 0.3 && dx < 0.8
          && Math.random() < r.fecha * dt * 2) {
        // E7: olha antes de fechar
        r.olharT = RachaDriver.OLHAR
        r.fechaT = RachaDriver.FECHA_CADA
        r.base = self.offset
        r.alvoFaixa = RachaDriver.centro(world.playerX)
        self.freioT = 0.3
      } else if (ahead && ahead.speed < alvo - 10
          && world.wrapDz(ahead.z, self.z) < Math.max(1500, (self.speed - ahead.speed) * KMH2UPS * RACHA.ultrapassaS)) {
        // trânsito lento na frente: contorna cedo (sem cortar o jogador de perto);
        // sem faixa livre, segue atrás freando (freiaAte e antiOverlap, abaixo)
        const sides = Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]
        this.tryLaneChange(self, world, sides, 900, 0.5, true, 700)
      }
      // a troca sempre mira o centro de uma faixa (nunca "offset + 0,5" a partir do meio)
      if (self.targetOffset !== self.offset) self.targetOffset = RachaDriver.centro(self.targetOffset)
    }

    let freio: number = RACHA.freio
    if (ahead) {
      // freia a tempo: antes só freava já colado, a 170 km/h/s, e vindo 150 km/h
      // mais rápido que o trânsito atravessava o carro da frente
      // (o carro da frente já pode ter andado neste quadro e ele ainda não: a
      // 250 km/h o passo do quadro é quase um carro inteiro, então desconta)
      // A velocidade do da frente é a que ele ANDOU (vReal): o civil que freia
      // atrás de alguém anda abaixo do `speed` dele (o cruzeiro)
      const seguro = (KINDS[self.kind].len + KINDS[ahead.kind].len) / 2 + 80
      const passo = self.speed * KMH2UPS * dt
      const folga = world.wrapDz(ahead.z, self.z) - passo
      const vFrente = Math.min(ahead.speed, ahead.vReal ?? ahead.speed)
      alvo = Math.min(alvo, RachaDriver.freiaAte(folga, seguro, vFrente))
      // alguém entrou colado na frente (civil trocando de faixa): freio de pânico
      if (folga < seguro && self.speed > vFrente) freio = RACHA.freioPanico
    }
    alvo = this.antiOverlap(self, world, ahead, alvo)
    const dv = alvo - self.speed
    // freando forte: acende a luz de freio (dá pra ler que ele pegou trânsito)
    if (dv < -RACHA.freioLuz * dt) self.freioT = Math.max(self.freioT ?? 0, 0.25)
    self.speed += clamp(dv, -freio * dt, RachaDriver.arrancada(r.acel, self.speed, r.vMax) * dt)
    this.applyMovement(self, world, self.speed, dt)
    return self.speed
  }
}

/**
 * Comboio (E6): segue reto no ritmo do grupo. Quem decide a troca de faixa (a
 * fresta andando) é world/comboio.ts; aqui só a trava de não entrar em ninguém.
 */
export class ComboioDriver extends Driver {
  drive(self: Traffic, world: WorldView, dt: number): number {
    const frente = this.nearestAhead(self, world)
    const eu = this.jogadorNaFrente(self, world, CIVIL.olhaJogador)
    let spd = self.speed
    if (eu) {
      const folga = world.wrapDz(eu.z, self.z) - (KINDS[self.kind].len + KINDS.car.len) / 2 - CIVIL.folga
      spd = Math.min(spd, Math.max(0, eu.speed) + Math.sqrt(2 * CIVIL.freio * Math.max(0, folga) / KMH2UPS))
    }
    spd = this.antiOverlap(self, world, eu && (!frente || world.wrapDz(eu.z, self.z) < world.wrapDz(frente.z, self.z)) ? eu : frente, spd)
    this.applyMovement(self, world, spd, dt)
    return spd
  }
}

// Registro papel -> IA. Instâncias únicas compartilhadas (drivers são stateless).
export const DRIVERS: Record<TrafficRole, Driver> = {
  civilian: new CivilianDriver(),
  police: new PoliceDriver(),
  oncoming: new OncomingDriver(),
  racha: new RachaDriver(),
  comboio: new ComboioDriver(),
}
