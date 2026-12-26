// AutoDash V4 — os rivais da carreira com nome e cara (dono, 24/12: "suba o nível do carreira").
// Cada um é um dos pilotos que já correm (rivais.ts RIVAIS, pelo nome da etiqueta): o jeito de
// guiar dele (disputa.ts `Jeito`: agressão, erro, constância) vira a personalidade escrita aqui,
// então "freia tarde" na tela é o mesmo piloto que freia tarde na pista. Cada um tem um carro por
// classe (o duelo põe ele nesse carro), a cor da equipe dele e uma frase. O arquirrival é o que
// mais chegou na sua frente na temporada.
import type { Carreira, Placar } from "./carreira"
import type { Classe } from "./carros"
import { EU } from "./corrida"
import type { Estilo } from "./disputa"
import { RIVAIS, VISUAIS_RIVAIS } from "./rivais"
import { EQUIPES } from "./visual"

export type Personalidade = "agressivo" | "limpo" | "imprevisível" | "freia tarde" | "cauteloso" | "metódico" | "kamikaze"

export interface Persona {
  /** O nome da etiqueta na pista (RIVAIS). */
  id: string
  nome: string
  apelido: string
  personalidade: Personalidade
  /**
   * Como ele joga na pista quando os rivais não são "educados" (estudo 22; disputa.ts REPERTORIO): o
   * mesmo `estilo` do jeito dele em RIVAIS. Limpo deixa espaço; duro espreme, mergulha e encosta no
   * vácuo; sujo faz zigue-zague e freada de teste; kamikaze arrisca e erra mais.
   */
  estilo: Estilo
  /** O carro dele em cada classe (carros.ts). */
  carros: Record<Classe, string>
  frase: string
  /** O que ele manda quando te ganha e quando perde (a caixa de mensagens). */
  ganhou: readonly string[]
  perdeu: readonly string[]
}

/** O que cada personalidade quer dizer na pista (a ficha do rival). */
export const JEITO_DA_PERSONALIDADE: Record<Personalidade, string> = {
  agressivo: "ataca de longe e fecha a porta na defesa",
  limpo: "quase não erra e deixa espaço na disputa",
  imprevisível: "rápido num dia, na brita no outro",
  "freia tarde": "mergulha por dentro na freada",
  cauteloso: "cede a posição em vez de arriscar",
  metódico: "volta após volta no mesmo tempo",
  kamikaze: "tenta por dentro mesmo sem espaço",
}

// pela ordem de RIVAIS; a personalidade segue o jeito de lá (agressão, erro e constância)
export const PERSONAS: readonly Persona[] = [
  {
    id: "ROCHA", nome: "Rafa Rocha", apelido: "Rochedo", personalidade: "agressivo", estilo: "sujo", carros: { rua: "raijin", gt: "carcara", prototipo: "estrela" },
    frase: "Na reta eu te deixo passar. Na curva, nunca.",
    ganhou: ["Viu o meu escape de perto? Acostuma.", "Mais uma. Você freia como quem pede licença."],
    perdeu: ["Sorte de principiante. Semana que vem a conversa é outra.", "Gostei. Agora eu sei que tenho que andar sério."],
  },
  {
    id: "VIDAL", nome: "Bia Vidal", apelido: "Relógio", personalidade: "limpo", estilo: "limpo", carros: { rua: "hayate", gt: "cangaceiro", prototipo: "zenite" },
    frase: "Quem não erra não precisa ser o mais rápido.",
    ganhou: ["Corrida limpa. Você errou duas vezes na mesma curva, revê o vídeo.", "Boa disputa. Ganhei na constância."],
    perdeu: ["Mereceu. Foi a corrida mais limpa que você fez.", "Parabéns. Me passou sem encostar, isso eu respeito."],
  },
  {
    id: "KATO", nome: "Kenji Kato", apelido: "Faísca", personalidade: "imprevisível", estilo: "duro", carros: { rua: "kitsune", gt: "brasa", prototipo: "estrela" },
    frase: "Hoje eu ganho ou hoje eu bato. Vamos descobrir.",
    ganhou: ["Hoje foi dia de ganhar! Amanhã, quem sabe.", "Nem eu sabia que ia dar. Deu!"],
    perdeu: ["Fui pra brita de novo. A culpa é da brita.", "Você teve sorte que eu rodei. Ou eu tive azar."],
  },
  {
    id: "BRAGA", nome: "Duda Braga", apelido: "Freio de Mão", personalidade: "freia tarde", estilo: "duro", carros: { rua: "taifu", gt: "sucuarana", prototipo: "zenite" },
    frase: "Freio é para quem tem medo do muro.",
    ganhou: ["Te passei no fim da reta, de novo. Você ainda freia no 100?", "Mergulhei por dentro e você nem viu."],
    perdeu: ["Freei tarde demais. Acontece com quem tenta.", "Me pegou na saída. Fica esperto na entrada da próxima."],
  },
  {
    id: "NUNES", nome: "Caio Nunes", apelido: "Paciência", personalidade: "cauteloso", estilo: "limpo", carros: { rua: "tropeiro", gt: "tormenta", prototipo: "estrela" },
    frase: "Chegar inteiro já é meio caminho.",
    ganhou: ["Chegou com o carro amassado? O meu está novinho.", "Esperei você errar. Não demorou."],
    perdeu: ["Deixei passar. Não valia o risco.", "Prefiro o segundo lugar ao guincho."],
  },
  {
    id: "IKEDA", nome: "Yumi Ikeda", apelido: "Cronômetro", personalidade: "metódico", estilo: "limpo", carros: { rua: "hayate", gt: "cangaceiro", prototipo: "zenite" },
    frase: "Eu sei o meu tempo de cada volta antes de largar.",
    ganhou: ["Cinco voltas, cinco tempos iguais. É assim que se ganha.", "A planilha dizia que eu ganhava. A planilha acertou."],
    perdeu: ["Você fez uma volta que não estava na minha planilha.", "Vou refazer as contas. Você mudou o ritmo."],
  },
  {
    id: "SOUZA", nome: "Léo Souza", apelido: "Trator", personalidade: "agressivo", estilo: "sujo", carros: { rua: "oni", gt: "carcara", prototipo: "estrela" },
    frase: "Encostar faz parte. Chorar não.",
    ganhou: ["Encostei? Encostei. Ganhei? Ganhei.", "Abre espaço na próxima que é mais barato."],
    perdeu: ["Me fechou bonito. Na próxima eu fecho você.", "Tá, você foi melhor. Hoje."],
  },
  {
    id: "MORI", nome: "Sora Mori", apelido: "Mergulho", personalidade: "freia tarde", estilo: "duro", carros: { rua: "kitsune", gt: "brasa", prototipo: "zenite" },
    frase: "A curva começa onde os outros já frearam.",
    ganhou: ["Mergulhei no grampo e você abriu a porta.", "A tangência era minha. A vitória também."],
    perdeu: ["Passei do ponto de freada. Vou voltar mais tarde ainda.", "Você fechou o meu mergulho. Respeito."],
  },
  {
    id: "PRADO", nome: "Gui Prado", apelido: "Kamikaze", personalidade: "kamikaze", estilo: "kamikaze", carros: { rua: "raijin", gt: "tormenta", prototipo: "estrela" },
    frase: "Se tem um espaço, eu vou. Se não tem, eu faço.",
    ganhou: ["Falei que ia passar. Passei.", "Você deixou meio carro de espaço. Meio carro me basta."],
    perdeu: ["Acho que eu bati em você. Desculpa. Não muito.", "O muro chegou antes da vitória."],
  },
  {
    id: "LIMA", nome: "Nina Lima", apelido: "Calma", personalidade: "cauteloso", estilo: "limpo", carros: { rua: "tropeiro", gt: "sucuarana", prototipo: "zenite" },
    frase: "Quem chega por último no pódio também sobe.",
    ganhou: ["Sem pressa e sem batida. Funcionou.", "Você brigou com todo mundo. Eu só andei."],
    perdeu: ["Boa prova. Eu vou com calma até o fim do ano.", "Parabéns, sem ressentimento."],
  },
  {
    id: "TANAKA", nome: "Hiro Tanaka", apelido: "Tufão", personalidade: "imprevisível", estilo: "kamikaze", carros: { rua: "taifu", gt: "brasa", prototipo: "estrela" },
    frase: "Nem eu sei por onde eu vou entrar na curva.",
    ganhou: ["Saí de lado e ganhei. Planejado. Claro.", "Eu disse que hoje era o meu dia? Era."],
    perdeu: ["Rodei sozinho. Você só estava lá.", "Na próxima eu fico na pista. Prometo nada."],
  },
]

export const personaDe = (id: string): Persona | undefined => PERSONAS.find((p) => p.id === id)

/** O que cada estilo faz na pista (a ficha do rival, estudo 22). */
export const JEITO_DO_ESTILO: Record<Estilo, string> = {
  limpo: "deixa espaço e defende com uma mudança de linha",
  duro: "espreme na saída, mergulha na freada e encosta no vácuo",
  sujo: "fecha em zigue-zague e pode frear na sua frente",
  kamikaze: "mergulha de longe, mesmo quando não cabe",
}

/** A cor da equipe do rival (a mesma da pintura dele na pista: rivais.ts VISUAIS_RIVAIS). */
export function corDoRival(id: string): number {
  const k = RIVAIS.findIndex((r) => r.nome === id), e = EQUIPES[VISUAIS_RIVAIS[k]?.equipe ?? -1]
  return e ? e.corpo : 0x888888
}
export const equipeDoRival = (id: string): string | null => EQUIPES[VISUAIS_RIVAIS[RIVAIS.findIndex((r) => r.nome === id)]?.equipe ?? -1]?.nome ?? null

/**
 * Conta uma corrida no placar contra cada rival: quem chegou na sua frente "ganhou de você".
 * Quem abandonou fica atrás de quem chegou (a ordem já vem assim: corrida.ts resultado).
 */
export function contarPlacar(placar: Record<string, Placar>, ordem: readonly { nome: string; fora: boolean }[]): Record<string, Placar> {
  const eu = ordem.findIndex((x) => x.nome === EU)
  if (eu < 0) return placar
  const novo = { ...placar }
  ordem.forEach((x, i) => {
    if (x.nome === EU || !personaDe(x.nome)) return
    const p = novo[x.nome] ?? { ganhou: 0, perdeu: 0 }
    novo[x.nome] = i < eu ? { ...p, ganhou: p.ganhou + 1 } : { ...p, perdeu: p.perdeu + 1 }
  })
  return novo
}

/** Vitórias dele sobre você para virar arquirrival. */
export const MIN_ARQUI = 2

/**
 * O arquirrival: quem mais chegou na sua frente na temporada (ao menos `MIN_ARQUI` vezes). Empate:
 * quem perdeu menos para você; depois, a ordem de RIVAIS.
 */
export function arquirrival(c: Pick<Carreira, "placar">): string | null {
  let melhor: string | null = null, g = MIN_ARQUI - 1, p = Infinity
  for (const r of RIVAIS) {
    const x = c.placar[r.nome]
    if (!x || !personaDe(r.nome)) continue
    if (x.ganhou > g || (x.ganhou === g && x.ganhou >= MIN_ARQUI && x.perdeu < p)) { melhor = r.nome; g = x.ganhou; p = x.perdeu }
  }
  return melhor
}

/** O carro do rival na classe do jogador (o duelo e a aposta põem ele nesse carro). */
export const carroDoRival = (id: string, classe: Classe): string | undefined => personaDe(id)?.carros[classe]
