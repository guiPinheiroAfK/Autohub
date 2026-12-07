// AutoDash V4 — laboratório de acertos: o mesmo carro com três caráteres, para o dono
// escolher jogando (ESTUDO-CURVA-V4.md). O raio da curva no limite só muda com a
// aderência; o resto muda o jeito: se o carro anda "no trilho" ou aponta o nariz para
// dentro. Cada acerto tem `id` próprio, então recordes, fantasma e telemetria ficam
// separados.
import { CARRO_TESTE, type CarroDef } from "./carro"

export interface Acerto { id: string; nome: string; resumo: string; def: CarroDef }

export const ACERTOS: Acerto[] = [
  {
    id: "atual", nome: "Atual",
    resumo: "56% do peso na frente: estável, sai de frente no limite",
    def: CARRO_TESTE,
  },
  {
    // motor atrás, como o 911 do vídeo: mesmo raio, mas a traseira trabalha (uso 0,84
    // contra 0,74 a 120 km/h) e no Gancho o nariz entra uns 20° e vira 4 m antes
    id: "traseira", nome: "Motor atrás",
    resumo: "42% do peso na frente: o nariz entra na curva, a traseira mexe",
    def: { ...CARRO_TESTE, id: "proto-gt-traseira", a: 1.5, b: 1.1, equilibrio: 1.1 },
  },
  {
    // pneu 1,8: a mesma curva fecha ~10% (R160 109 → 98 m). Sem o círculo de atrito na
    // assistida o carro roda 50° freando e virando; com ele, 4°
    id: "aderente", nome: "Aderência alta",
    resumo: "pneu mais grudento: fecha ~10% mais a curva; freando vira um pouco menos",
    def: { ...CARRO_TESTE, id: "proto-gt-aderente", mu: 1.8, circuloNaAssistida: true },
  },
  {
    // os dois juntos: o dono gostou da aderência alta e perguntou do motor atrás
    id: "traseira-aderente", nome: "Motor atrás + aderência",
    resumo: "pneu grudento com o peso atrás: fecha a curva e o nariz entra",
    def: { ...CARRO_TESTE, id: "proto-gt-traseira-aderente", a: 1.5, b: 1.1, equilibrio: 1.1, mu: 1.8, circuloNaAssistida: true },
  },
]

/**
 * O acerto preferido do laboratório (05/12: o mais rápido e regular nas voltas do dono). Foi
 * a física do CARCARÁ até 07/12, quando ele virou muscle car (carros.ts); segue como o carro
 * de reserva do online.
 */
export const ACERTO_PADRAO = ACERTOS.find((a) => a.id === "traseira-aderente")!
