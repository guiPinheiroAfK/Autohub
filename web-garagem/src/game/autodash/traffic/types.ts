// AutoDash — domínio do tráfego (tipos + constantes).
// Separado do engine pra que as IAs (ver ./driver.ts) e o render compartilhem
// o mesmo vocabulário sem depender da classe gigante do motor.

import { type Perfil } from "./perfis"

export type TrafficKind = "car" | "moto" | "truck" | "bus" | "police" | "roadblock"

// Papel do veículo: define QUAL IA dirige ele (ver DRIVERS em ./driver.ts).
//  - civilian: trânsito comum, respeita os outros e o jogador
//  - police:   perseguição — agressivo de propósito
//  - oncoming: contramão — vem no sentido oposto, reto na faixa (speed negativa)
//  - racha:    desafiante do convite de racha (Fase 5, modes/racha.ts)
//  - comboio:  membro de um comboio com fresta (Fase 5, world/comboio.ts)
export type TrafficRole = "civilian" | "police" | "oncoming" | "racha" | "comboio"

// Estado do desafiante do racha (a IA é stateless: o estado mora no veículo).
export interface RivalRacha {
  fase: "convite" | "corrida" | "saindo"
  vMax: number             // km/h
  acel: number             // km/h por segundo
  fecha: number            // 0..1, vontade de fechar a porta (E7)
  fechaT: number           // s até poder fechar de novo
  olharT: number           // s restantes do "olhar" antes de fechar
  alvoFaixa: number | null // faixa do jogador vista quando decidiu fechar
  base: number             // faixa onde estava ao começar a olhar (balanço volta pra ela)
}

// w = meia-largura na fração da pista (-1..1) · len = comprimento em unidades Z
// h = altura visual (sprite) · spd = faixa de velocidade de cruzeiro [min, max] km/h
export const KINDS: Record<TrafficKind, { w: number; len: number; h: number; spd: [number, number] }> = {
  car:    { w: 0.28, len: 260, h: 0.80, spd: [85, 125] },
  moto:   { w: 0.12, len: 190, h: 1.25, spd: [115, 150] },
  truck:  { w: 0.34, len: 540, h: 1.55, spd: [66, 88] },
  bus:    { w: 0.33, len: 470, h: 1.45, spd: [76, 95] },
  police: { w: 0.22, len: 230, h: 0.82, spd: [200, 240] }, // menor e ágil (só via spawnPoliceChase)
  roadblock: { w: 0.40, len: 200, h: 0.62, spd: [0, 0] },  // viatura atravessada do bloqueio (world/policia.ts, E10)
}

export const TRAFFIC_COLORS = ["#64748b", "#0ea5e9", "#84cc16", "#ec4899", "#eab308", "#e2e8f0", "#7c3aed", "#b45309"]

export interface Traffic {
  z: number
  offset: number       // faixa atual (-1..1, fração da meia-pista)
  targetOffset: number // faixa desejada; a IA interpola offset -> targetOffset
  speed: number        // velocidade de cruzeiro (km/h)
  kind: TrafficKind
  role: TrafficRole
  color: string
  blinkT: number       // >0: seta ligada antes/durante a troca de faixa
  prevD: number        // distância Z ao jogador no frame anterior (near-miss)
  dead?: boolean       // marcado pra remoção (ex.: destruído pelo escudo)
  yieldT?: number      // >0: levou farol alto, tenta abrir caminho
  backoffT?: number    // >0: viatura acabou de dar encostão, alivia e abre distância
  wasAhead?: boolean   // viatura já esteve à frente do jogador (pra detectar a ultrapassagem)
  beaten?: boolean     // jogador a ultrapassou: desiste da caçada e recua até o despiste
  engaged?: boolean    // já colou no jogador uma vez: daqui em diante é física pura (sem mola)
  parked?: boolean     // estacionado (blitz): sem IA, sem reciclagem, colisão normal
  label?: string       // nome exibido em cima do carro (rivais do modo corrida)
  accent?: string      // cor de destaque do rival (teto/faixa), pra distinguir na pista
  alerta?: boolean     // pisca-alerta ligado (convite de racha, carro batido)
  freioT?: number      // >0: luz de freio acesa (o rival "olhando" antes de fechar)
  racha?: RivalRacha   // só no desafiante do racha
  vReal?: number       // km/h que andou de fato no último quadro (o civil freando anda abaixo de `speed`)
  esperaMD?: number    // civil: s esperando vaga para sair da esquerda da mão dupla (passou de MD.esperaMaxS e longe de você: sai de cena)
  presoT?: number      // civil: s parado atrás do jogador (passa de CIVIL.buzinaS: buzina e tenta passar)
  viaduto?: "sobe" | "entra" // civil usando o elevado do viaduto (world/zones.ts, Fase 8.6)
  giroflexAmbar?: boolean // batedor do comboio, guincho (Fase 8.3)
  placa?: string       // faixa escrita na traseira (o último caminhão do comboio: "CARGA LONGA")
  posto?: string       // id do posto onde este carro está abastecendo (world/posto.ts)
  saindoPosto?: boolean // terminou de abastecer: sai pelo pátio e entra na pista
  ang?: number         // derrapagem do desenho (rival do touge)
  sustoT?: number      // s de freada brusca (trânsito pesado, traffic/intensidade.ts)
  tocaia?: boolean     // viatura parada embaixo do viaduto: sai atrás de você quando você passa
  top?: number         // viatura: teto de velocidade (km/h) da estrela atual (world/policia.ts)
  accel?: number       // viatura: arrancada (km/h/s) da estrela atual
  // --- motorista civil realista (traffic/fisica.ts) ---
  reacao?: number      // civil: s de atraso para perceber que o da frente freou
  headway?: number     // civil: s de distância que ele gosta de manter (uns colam, outros abrem)
  vistoV?: number      // civil: velocidade do da frente COMO ELE ENXERGA (atrasada pela reação)
  vistoDe?: Traffic    // de quem é o vistoV (trocou o carro da frente: recomeça)
  distraidoT?: number  // civil: s olhando o celular — não enxerga o carro da frente
  evasivaT?: number    // civil: s de desvio de emergência (a troca de faixa é bem mais rápida)
  batida?: Batida      // veículo batido, derrapando até parar (depois vira parked + alerta)
  batido?: boolean     // já bateu: fica na pista com pisca-alerta, soltando fumaça
  // --- perfil do motorista (traffic/perfis.ts) ---
  perfil?: Perfil
  paraT?: number       // táxi/ônibus: s restantes parado no ponto
  proximaT?: number    // s até a próxima parada
  cruzeiro?: number    // cruzeiro guardado enquanto está parando
}

/** Estado de um veículo que acabou de bater e ainda desliza (traffic/fisica.ts). */
export interface Batida {
  t: number           // s desde o impacto
  lado: number        // -1 | 1: para onde a traseira gira e o carro escorrega
  alvoOffset: number  // onde ele termina na pista
  alvoAng: number     // inclinação final do desenho (rad/0,5)
}

// Visão read-only do mundo que uma IA precisa pra decidir. O engine constrói
// isso a cada frame e passa pro driver — a IA nunca toca no motor direto.
export interface WorldView {
  traffic: Traffic[]
  playerX: number      // faixa do jogador (-1..1)
  playerZ: number
  playerSpeed: number  // km/h — a polícia usa pra "grudar" (pace) no jogador
  trackLen: number
  demo: boolean        // tela de atração (menu): ignora o jogador
  // menor distância com sinal entre dois pontos Z (trata o loop da pista)
  wrapDz(a: number, b: number): number
  obstaculos?: readonly { z: number; offset: number; kind: string; w: number; len: number; dead?: boolean }[] // cones, cavaletes e pedras na pista
  inicioMaoDupla?(z: number): number | null // distância até o começo da mão dupla à frente (null: não há perto)
  maoDupla?(z: number): boolean // z está numa mão dupla (ou logo antes): a esquerda é contramão
  curvaEm?(z: number): number // curvatura da pista em z (o desafiante do racha alivia nas fechadas)
  buzinar?(self: Traffic): void // civil preso atrás do jogador (o engine limita a frequência)
  intensidade?: number // 0..1: como o trânsito está bravo (traffic/intensidade.ts)
}
