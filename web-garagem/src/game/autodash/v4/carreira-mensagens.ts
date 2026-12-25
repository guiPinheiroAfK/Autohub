// AutoDash V4 — a caixa de mensagens da carreira (dono, 24/12: "suba o nível do carreira"): o
// empresário, o patrocinador, o engenheiro e o arquirrival escrevem entre as provas. As mensagens
// são escritas aqui, a partir do que aconteceu; quem decide quando mandar é carreira-eventos.ts.
import type { Carreira, Mensagem, Remetente } from "./carreira"
import { CARREIRA } from "./carreira"
import { hashSemente } from "./disputa"
import { personaDe } from "./carreira-rivais"

/** O empresário da carreira (inventado). */
export const EMPRESARIO = "Marta Quintela"

/** Põe uma mensagem nova no alto da caixa (a mais velha sai quando enche). */
export function escrever(c: Carreira, de: Remetente, nome: string, titulo: string, texto: string): Carreira {
  const m: Mensagem = { id: c.seq, de, nome, titulo, texto, lida: false, temporada: c.temporada }
  return { ...c, seq: c.seq + 1, caixa: [m, ...c.caixa].slice(0, CARREIRA.caixa) }
}

export const naoLidas = (c: Carreira) => c.caixa.filter((m) => !m.lida).length
export const lerMensagem = (c: Carreira, id: number): Carreira => ({ ...c, caixa: c.caixa.map((m) => (m.id === id ? { ...m, lida: true } : m)) })
export const lerTodas = (c: Carreira): Carreira => ({ ...c, caixa: c.caixa.map((m) => (m.lida ? m : { ...m, lida: true })) })

const umaDe = <T>(c: Carreira, chave: string, lista: readonly T[]): T => lista[hashSemente(c.seq, c.temporada, chave) % lista.length]

/** O empresário comenta a prova (posição entre `de`; null fora de corrida). */
export function comentarioDoEmpresario(c: Carreira, evento: string, pos: number | null, de: number): Carreira {
  const texto = pos === null ? umaDe(c, "fora", ["Prova feita. Agora é olhar o calendário e escolher a próxima.", "Deu para ver o que falta no carro. A oficina está aberta."])
    : pos === 1 ? umaDe(c, "v", ["Vitória! O telefone não para de tocar. Continua assim que os patrocinadores aparecem.", "Que corrida. Os jornais da cidade já ligaram."])
      : pos <= 3 ? umaDe(c, "p", ["Pódio é dinheiro e é nome. Bom trabalho.", "Champanhe no pódio. Na próxima, o degrau do meio."])
        : pos <= Math.ceil(de / 2) ? umaDe(c, "m", ["Corrida honesta. Dá para mais com o carro certo.", "No meio do pelotão não aparece na TV. Vamos subir."])
          : umaDe(c, "r", ["Dia difícil. Revê onde perdeu tempo e vamos para a próxima.", "Acontece. O importante é o carro inteiro e a cabeça no lugar."])
  return escrever(c, "empresario", EMPRESARIO, evento, texto)
}

/** O rival que ganhou ou perdeu de você escreve (o arquirrival com mais vontade). */
export function provocacao(c: Carreira, rival: string, ganhou: boolean, arqui: boolean): Carreira {
  const p = personaDe(rival)
  if (!p) return c
  const frase = umaDe(c, rival, ganhou ? p.ganhou : p.perdeu)
  return escrever(c, arqui ? "arqui" : "rival", `${p.nome} "${p.apelido}"`, arqui ? (ganhou ? "Do seu arquirrival" : "O arquirrival não gostou") : ganhou ? "Recado de um rival" : "Um rival escreveu", frase)
}

/** O rival virou o seu arquirrival. */
export function novoArqui(c: Carreira, rival: string): Carreira {
  const p = personaDe(rival)
  if (!p) return c
  return escrever(c, "arqui", `${p.nome} "${p.apelido}"`, "Agora é pessoal",
    `${p.frase} Já cheguei na sua frente mais vezes que qualquer um. No fim do ano, se tiver coragem, a gente aposta o carro.`)
}
