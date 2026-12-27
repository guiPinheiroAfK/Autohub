// AutoDash V4 — a carreira como modo história (estudo 22, frente 4; dono, 26/12: "fazer o modo
// carreira lembrar um modo história"). Sete capítulos costurados nas temporadas que já existem:
// a chegada na cidade sem nada, a primeira equipe pequena (Garagem 41), o rival principal (Rafa
// "Rochedo" Rocha, o ROCHA da pista, sujo), o mentor (Tião Ferraz), a traição (a Dani leva a equipe
// para o patrocinador do Rocha) e o final à noite em Shibuya.
// Cada capítulo tem uma prova-chave (um evento a mais no calendário da temporada em que você está,
// carreira-temporada.ts), um objetivo além de ganhar e as cenas: a que abre o capítulo, a da largada
// e a reação depois, que muda com o objetivo cumprido ou não. Os rivais ficam mais brutos com a
// história: educados no começo, duros no meio, sujos no fim (disputa.ts JeitoDosRivais).
// O save sem história (de antes do estudo 22) entra no capítulo do progresso dele, com uma cena de
// "até aqui". Conta pura, como o resto da carreira.
import type { Carreira, Ganho } from "./carreira"
import { somar } from "./carreira"
import type { Classe } from "./carros"
import { CARROS } from "./carros"
import { EU } from "./corrida"
import type { JeitoDosRivais } from "./disputa"
import type { Nivel } from "./ritmo"
import type { Prova } from "./prova"
import { carroDoRival, personaDe } from "./carreira-rivais"
import type { EventoCarreira, TipoEvento } from "./carreira-temporada"
import { nivelDe } from "./carreira-temporada"

// ---------- quem aparece ----------

export type Quem = "voce" | "tiao" | "dani" | "rocha" | "marta"

/** Como desenhar o retrato (pages/autodash-v4/carreira/Retrato.tsx). O "voce" usa o traje do jogador. */
export interface Personagem {
  id: Quem
  nome: string
  papel: string
  /** Macacão ou jaqueta, a faixa dela, a pele e o cabelo. */
  roupa: number
  faixa: number
  pele: number
  cabelo: number
  penteado: "curto" | "preso" | "bone" | "espetado" | "coque"
  bigode?: boolean
  oculos?: boolean
}

/** O rival principal: o ROCHA da pista (rivais.ts), estilo sujo. */
export const RIVAL_DA_HISTORIA = "ROCHA"
/** O patrocinador do Rocha, a equipe para onde a Dani vai (inventado). */
export const RAIO_NEGRO = "Raio Negro"

export const PERSONAGENS: Record<Quem, Personagem> = {
  voce: { id: "voce", nome: "Você", papel: "piloto", roupa: 0xd11a2a, faixa: 0x111111, pele: 0xf6c49c, cabelo: 0x2a1d15, penteado: "bone" },
  tiao: { id: "tiao", nome: "Tião Ferraz", papel: "ex-piloto, dono da oficina no Porto", roupa: 0x31465e, faixa: 0xd8a23a, pele: 0xa26a44, cabelo: 0xcfcfcf, penteado: "bone", bigode: true },
  dani: { id: "dani", nome: "Dani Sato", papel: "chefe da Garagem 41", roupa: 0xff7a1a, faixa: 0x1a1a1a, pele: 0xe8a985, cabelo: 0x16110e, penteado: "coque" },
  rocha: { id: "rocha", nome: "Rafa \"Rochedo\" Rocha", papel: `piloto da ${RAIO_NEGRO}, joga sujo`, roupa: 0x141414, faixa: 0xd11a2a, pele: 0xc89068, cabelo: 0x0e0b09, penteado: "espetado", oculos: true },
  marta: { id: "marta", nome: "Marta Quintela", papel: "a sua empresária", roupa: 0x5b2a86, faixa: 0xf4f4f4, pele: 0x704630, cabelo: 0x1c1410, penteado: "preso" },
}

// ---------- os capítulos ----------

export type Objetivo =
  | { tipo: "podio" }
  | { tipo: "vitoria" }
  | { tipo: "frente"; rival: string }
  | { tipo: "limpa" }
  | { tipo: "freioRua"; podio: boolean }

export interface Capitulo {
  n: number
  titulo: string
  /** Uma linha do que acontece (o mapa dos capítulos). */
  sinopse: string
  /** O nível de reputação que abre a prova-chave (segue o calendário: a história anda junto com a temporada). */
  nivelMin: number
  /** Como os rivais jogam em toda prova da carreira enquanto você está neste capítulo. */
  rivais: JeitoDosRivais
  objetivo: Objetivo
  /** R$ pelo objetivo cumprido (uma vez). */
  recompensa: number
  /** A prova-chave: um evento a mais no calendário, com os tipos que o jogo já corre. */
  prova: { nome: string; tipo: TipoEvento; pista: string; voltas: 3 | 5 | 8; quantos: 3 | 5 | 7; premio: number; semana: number; nitro?: boolean }
  /** Só o final: sem vencer, a história não fecha (a prova volta para outra tentativa). */
  final?: boolean
}

export const CAPITULOS: readonly Capitulo[] = [
  {
    n: 1, titulo: "Chegada", sinopse: "Uma mochila, um capacete e o sofá da oficina do Tião, na Rua do Porto.", nivelMin: 1, rivais: "educados",
    objetivo: { tipo: "podio" }, recompensa: 3000,
    prova: { nome: "Racha no Porto", tipo: "unica", pista: "porto", voltas: 3, quantos: 3, premio: 2500, semana: 1.5 },
  },
  {
    n: 2, titulo: "Garagem 41", sinopse: "A Dani Sato tem um galpão, dois mecânicos e nenhum piloto.", nivelMin: 1, rivais: "educados",
    objetivo: { tipo: "frente", rival: RIVAL_DA_HISTORIA }, recompensa: 4000,
    prova: { nome: "Teste da Garagem 41", tipo: "unica", pista: "litoral-longo", voltas: 5, quantos: 5, premio: 4000, semana: 2.5 },
  },
  {
    n: 3, titulo: "O Rochedo", sinopse: "O Rocha chama para um duelo. Ele não quer corrida, quer plateia.", nivelMin: 2, rivais: "duros",
    objetivo: { tipo: "limpa" }, recompensa: 6000,
    prova: { nome: "Duelo com o Rochedo", tipo: "duelo", pista: "planalto", voltas: 3, quantos: 3, premio: 5000, semana: 5.5 },
  },
  {
    n: 4, titulo: "Nome na cidade", sinopse: "A noite do Centro, com TV. Quem ganha lá muda de galpão.", nivelMin: 3, rivais: "duros",
    objetivo: { tipo: "vitoria" }, recompensa: 8000,
    prova: { nome: "Especial da Noite no Centro", tipo: "noite", pista: "centro", voltas: 5, quantos: 5, premio: 7000, semana: 8.5, nitro: true },
  },
  {
    n: 5, titulo: "A traição", sinopse: `A Dani leva a equipe para a ${RAIO_NEGRO}, do Rocha. Sobrou o freio de rua.`, nivelMin: 4, rivais: "sujos",
    objetivo: { tipo: "freioRua", podio: true }, recompensa: 10000,
    prova: { nome: "Último Sai no Internacional", tipo: "eliminacao", pista: "internacional", voltas: 5, quantos: 5, premio: 8000, semana: 9.8 },
  },
  {
    n: 6, titulo: "Volta por cima", sinopse: "Oito voltas na Serra, parada obrigatória, e o Tião apertando os pneus.", nivelMin: 5, rivais: "sujos",
    objetivo: { tipo: "frente", rival: RIVAL_DA_HISTORIA }, recompensa: 12000,
    prova: { nome: "Resistência da Serra", tipo: "resistencia", pista: "serra-longa", voltas: 8, quantos: 5, premio: 11000, semana: 11.5 },
  },
  {
    n: 7, titulo: "Shibuya", sinopse: "Tóquio, à noite, no meio do cruzamento. O convite do Rocha é armadilha.", nivelMin: 6, rivais: "sujos",
    objetivo: { tipo: "vitoria" }, recompensa: 25000, final: true,
    prova: { nome: "Noite de Shibuya", tipo: "unica", pista: "shibuya", voltas: 5, quantos: 7, premio: 20000, semana: 12.8 },
  },
]
/** O capítulo depois do último: a história acabou. */
export const FIM_DA_HISTORIA = CAPITULOS.length + 1

export const capituloDe = (n: number): Capitulo | null => CAPITULOS[n - 1] ?? null

export function textoDoObjetivo(o: Objetivo): string {
  const nome = (id: string) => personaDe(id)?.nome.split(" ").slice(-1)[0] ?? id
  switch (o.tipo) {
    case "podio": return "Termine no pódio"
    case "vitoria": return "Vença"
    case "frente": return `Termine na frente do ${nome(o.rival)}`
    case "limpa": return "Chegue sem bater (ele vai tentar)"
    case "freioRua": return o.podio ? "Pódio com o freio de rua" : "Vença com o freio de rua"
  }
}

// ---------- as cenas ----------

export interface Fala { quem: Quem; texto: string }
export interface Cena { id: string; titulo: string; lugar: string; falas: readonly Fala[]; /** Fundo: noite de neon (Shibuya) ou a cidade. */ neon?: boolean }

const f = (quem: Quem, texto: string): Fala => ({ quem, texto })

/**
 * As cenas de cada capítulo: `abre` quando ele começa, `largada` antes da prova-chave, `ok` e
 * `nao` depois dela (o objetivo cumprido ou não; no final, vencer ou não). Curtas: 3 a 6 falas.
 */
export const CENAS: Record<string, Cena> = {
  "c1-abre": { id: "c1-abre", titulo: "Chegada", lugar: "Rua do Porto, noite", falas: [
    f("tiao", "Mochila, capacete e cara de quem dormiu no ônibus. Veio correr ou veio olhar?"),
    f("voce", "Correr. Só preciso de um carro e de uma chance."),
    f("tiao", "Carro a concessionária vende. Chance ninguém vende, mas hoje tem racha aqui no Porto."),
    f("marta", "Marta Quintela, empresária. Eu cuido do dinheiro e dos contatos. Você cuida de não amassar nada."),
    f("tiao", "Pode dormir no sofá da oficina. O café é ruim, mas é de graça."),
  ] },
  "c1-largada": { id: "c1-largada", titulo: "Racha no Porto", lugar: "Rua do Porto, noite", falas: [
    f("tiao", "Três voltas. Perto do cais o asfalto é liso, tira o pé antes."),
    f("tiao", "Ninguém aqui te conhece. Ótimo: ninguém vai te esperar."),
    f("marta", "Se der pódio, eu já sei para quem ligar."),
  ] },
  "c1-ok": { id: "c1-ok", titulo: "Chegada", lugar: "Rua do Porto, depois do racha", falas: [
    f("rocha", "Ei, interior. Quem te deixou sair da garagem do velho?"),
    f("voce", "Eu mesmo."),
    f("rocha", "Rafa Rocha. Grava o nome, porque a cidade inteira já gravou."),
    f("tiao", "Esse aí ganha tudo desde moleque. Nunca do jeito bonito."),
  ] },
  "c1-nao": { id: "c1-nao", titulo: "Chegada", lugar: "Rua do Porto, depois do racha", falas: [
    f("rocha", "Bem-vindo ao Porto. Aqui a gente chega na frente ou chega de guincho."),
    f("voce", "Foi a primeira. Vai ter outras."),
    f("rocha", "Rafa Rocha. Vai treinando o nome, você vai ouvir muito."),
    f("tiao", "Esquece ele. Olha o tempo das voltas: melhorou em todas."),
  ] },

  "c2-abre": { id: "c2-abre", titulo: "Garagem 41", lugar: "Galpão da Garagem 41", falas: [
    f("dani", "Dani Sato, Garagem 41. Vi o racha. Você freia feio, mas acelera bonito."),
    f("dani", "Tenho um galpão, dois mecânicos e um patrocinador de pneu. Falta piloto."),
    f("marta", "Contrato de um ano. O prêmio é seu; o galpão e as peças, dela."),
    f("tiao", "Vai. Mas lê o que assina. Quem sorri muito no primeiro dia..."),
    f("dani", "O senhor não sorri nunca, seu Tião?"),
    f("tiao", "Só no último."),
  ] },
  "c2-largada": { id: "c2-largada", titulo: "Teste da Garagem 41", lugar: "Litoral, grade de largada", falas: [
    f("dani", "Teste da equipe. O Rocha está na grade. Quero ver você na frente dele."),
    f("rocha", "Equipe nova? Que fofo. Vou passar pertinho pra ver a pintura."),
    f("tiao", "Ele vai te fechar na primeira freada. Deixa. São cinco voltas."),
  ] },
  "c2-ok": { id: "c2-ok", titulo: "Garagem 41", lugar: "Box da Garagem 41", falas: [
    f("dani", "NA FRENTE DO ROCHA! Já estou ligando pro patrocinador."),
    f("rocha", "Sorte. Na próxima você não vê nem a minha traseira."),
    f("tiao", "Ele sentiu. Quando o Rocha começa a falar, é porque perdeu o sono."),
  ] },
  "c2-nao": { id: "c2-nao", titulo: "Garagem 41", lugar: "Box da Garagem 41", falas: [
    f("rocha", "Diz pra sua chefe que a pintura ficou bonita. Vi pelo retrovisor."),
    f("dani", "Tudo bem, a gente está aprendendo. Mas aprende rápido, tá?"),
    f("tiao", "Ele te fechou duas vezes na freada. Da próxima, não fica do lado de dentro."),
  ] },

  "c3-abre": { id: "c3-abre", titulo: "O Rochedo", lugar: "Oficina do Tião", falas: [
    f("marta", "O Rocha pediu um duelo. Só vocês dois, três voltas. A imprensa já sabe."),
    f("tiao", "Ele não pediu duelo. Pediu plateia."),
    f("rocha", "Sem equipe, sem desculpa. Se der medo, manda a Dani assinar a desistência."),
    f("voce", "Pode marcar."),
  ] },
  "c3-largada": { id: "c3-largada", titulo: "Duelo com o Rochedo", lugar: "Planalto, só dois carros na grade", falas: [
    f("tiao", "Ele vai encostar, frear na sua frente e te espremer no muro. É o jeito dele."),
    f("tiao", "O seu trabalho é chegar inteiro. Carro inteiro ganha a corrida de amanhã também."),
    f("rocha", "A pole é minha. Aproveita a vista da minha asa."),
  ] },
  "c3-ok": { id: "c3-ok", titulo: "O Rochedo", lugar: "Planalto, depois do duelo", falas: [
    f("rocha", "Você não morde a isca. Irritante."),
    f("tiao", "Ele tentou te tirar três vezes e você nem trocou a cor do para-choque."),
    f("dani", `A ${RAIO_NEGRO} ligou perguntando de você. A ${RAIO_NEGRO}. O patrocinador do Rocha.`),
  ] },
  "c3-nao": { id: "c3-nao", titulo: "O Rochedo", lugar: "Planalto, depois do duelo", falas: [
    f("rocha", "Encostei? É duelo, filho. Ninguém te prometeu carinho."),
    f("tiao", "Ele te tirou do sério e depois te tirou da linha. Nessa ordem."),
    f("dani", `A ${RAIO_NEGRO} ligou mesmo assim. Disse que gostou da briga.`),
  ] },

  "c4-abre": { id: "c4-abre", titulo: "Nome na cidade", lugar: "Galpão da Garagem 41", falas: [
    f("marta", "O seu nome saiu no jornal. Pequeno, embaixo do Rocha, mas saiu."),
    f("dani", "A noite do Centro é a corrida que todo mundo assiste. Ganha lá e a gente muda de galpão."),
    f("tiao", "No Centro, de noite, o muro parece mais longe do que está. Não está."),
  ] },
  "c4-largada": { id: "c4-largada", titulo: "Especial da Noite no Centro", lugar: "Centro, noite, com TV", falas: [
    f("dani", "Nitro liberado. Usa na saída, nunca na entrada da curva."),
    f("rocha", "Hoje tem TV. Sorri quando eu te passar."),
    f("tiao", "Esquece a câmera. Olha o ponto de freada."),
  ] },
  "c4-ok": { id: "c4-ok", titulo: "Nome na cidade", lugar: "Centro, pódio", falas: [
    f("marta", "Vitória no Centro. O meu telefone está quente."),
    f("rocha", "Aproveita a manchete. Manchete dura uma semana."),
    f("dani", "A gente precisa conversar. Coisa boa. Eu acho."),
  ] },
  "c4-nao": { id: "c4-nao", titulo: "Nome na cidade", lugar: "Centro, depois da bandeirada", falas: [
    f("marta", "Não foi a vitória, mas o público gostou de você. Isso também vende."),
    f("rocha", "O Centro é a minha casa. Visita é bem-vinda, desde que vá embora."),
    f("dani", "A gente precisa conversar. Amanhã, no galpão."),
  ] },

  "c5-abre": { id: "c5-abre", titulo: "A traição", lugar: "Galpão da Garagem 41, quase vazio", falas: [
    f("dani", `A ${RAIO_NEGRO} me ofereceu a equipe oficial. Galpão novo, túnel de vento, tudo.`),
    f("dani", "Só que o piloto deles é o Rocha. E eles quiseram as peças de corrida e o acerto do seu carro."),
    f("voce", "Você vendeu o meu carro pra ele?"),
    f("dani", "Vendi o meu futuro. O seu acerto foi junto. Não é pessoal."),
    f("rocha", "É sim. Bem-vindo ao profissional."),
    f("tiao", "Volta pra oficina. Ainda tenho um freio de rua e uma panela de café."),
  ] },
  "c5-largada": { id: "c5-largada", titulo: "Último Sai no Internacional", lugar: "Internacional, grade de largada", falas: [
    f("tiao", "O freio bom foi embora com a Dani. O de rua esquenta rápido: freia antes e sai mais forte."),
    f("tiao", "A cada volta, o último vai pra casa. Não seja o último."),
    f("rocha", "Voltou pra garagem do velho? Começou onde terminou."),
  ] },
  "c5-ok": { id: "c5-ok", titulo: "A traição", lugar: "Internacional, pódio", falas: [
    f("tiao", "Pódio com freio de rua. Agora você sabe: o piloto vem antes da peça."),
    f("rocha", "Carro velho, piloto teimoso. Estou começando a não gostar de você."),
    f("marta", `Já tem patrocinador querendo o que a ${RAIO_NEGRO} largou: você.`),
  ] },
  "c5-nao": { id: "c5-nao", titulo: "A traição", lugar: "Internacional, depois da prova", falas: [
    f("rocha", "Sem a Dani você é só mais um carro perdido na pista."),
    f("tiao", "O freio esquentou e você brigou com ele. Freio de rua não aceita briga, aceita jeito."),
    f("marta", "Respira. Ainda tem contrato na mesa e temporada pela frente."),
  ] },

  "c6-abre": { id: "c6-abre", titulo: "Volta por cima", lugar: "Oficina do Tião", falas: [
    f("marta", `Resistência da Serra. Oito voltas, parada obrigatória, e a ${RAIO_NEGRO} inteira lá.`),
    f("tiao", "Corri essa prova em noventa e oito. Perdi no box, por uma porca mal apertada."),
    f("tiao", "Desta vez quem aperta a porca sou eu."),
    f("dani", "Sem ressentimento, tá? Que ganhe o melhor carro."),
    f("voce", "Que ganhe o melhor piloto."),
  ] },
  "c6-largada": { id: "c6-largada", titulo: "Resistência da Serra", lugar: "Serra, grade de largada", falas: [
    f("tiao", "Entra no box quando o pneu pedir, não quando o Rocha entrar."),
    f("rocha", "Oito voltas é muito tempo pra você errar. Eu espero."),
    f("dani", "Boa sorte. De verdade."),
  ] },
  "c6-ok": { id: "c6-ok", titulo: "Volta por cima", lugar: "Serra, parque fechado", falas: [
    f("rocha", "Tá bom. Você quer revanche? Eu quero plateia de verdade."),
    f("rocha", `Shibuya. Tóquio, à noite, no meio do cruzamento. Convite da ${RAIO_NEGRO}. Se tiver coragem.`),
    f("tiao", "É armadilha. Claro que é. Vamos."),
  ] },
  "c6-nao": { id: "c6-nao", titulo: "Volta por cima", lugar: "Serra, parque fechado", falas: [
    f("rocha", "Na Serra eu sou rei. Mas já cansei de ganhar de você aqui."),
    f("rocha", `Shibuya. Tóquio, à noite. Convite da ${RAIO_NEGRO}. Lá eu te tiro de vez.`),
    f("tiao", "É armadilha. Mas é a corrida que você veio buscar."),
  ] },

  "c7-abre": { id: "c7-abre", titulo: "Shibuya", lugar: "Tóquio, o cruzamento à noite", neon: true, falas: [
    f("marta", "Doze horas de voo, fuso trocado, e você ainda corre hoje."),
    f("tiao", "Olha esse cruzamento. Tem mais luz aqui do que no Porto inteiro."),
    f("dani", "A equipe mandou eu dizer que o Rocha está com o carro mais rápido da grade."),
    f("dani", "E eu vim dizer que a Esquina da Estação engana. Freia na pilastra, não na placa."),
    f("voce", "Por que me ajudar agora?"),
    f("dani", "Porque eu também quero ver ele perder."),
  ] },
  "c7-largada": { id: "c7-largada", titulo: "Noite de Shibuya", lugar: "Shibuya, grade de largada", neon: true, falas: [
    f("rocha", "Rua, neon e muro dos dois lados. Aqui não tem área de escape, novato."),
    f("tiao", "Ele vai fazer de tudo. Você só precisa de uma coisa: chegar primeiro."),
    f("marta", "Meio mundo está olhando. Sem pressão."),
  ] },
  "c7-ok": { id: "c7-ok", titulo: "Shibuya", lugar: "Shibuya, pódio", neon: true, falas: [
    f("rocha", "... Boa corrida."),
    f("rocha", "Não se acostuma. Eu volto."),
    f("dani", `A ${RAIO_NEGRO} quer falar com você. Eu disse que você ia dizer não.`),
    f("marta", "Campeão em Shibuya. Hoje eu não atendo ninguém."),
    f("tiao", "Chegou de ônibus com uma mochila e vai embora do pódio em Tóquio. Toma o café, que esse é bom."),
  ] },
  "c7-nao": { id: "c7-nao", titulo: "Shibuya", lugar: "Shibuya, depois da bandeirada", neon: true, falas: [
    f("rocha", "Shibuya é minha. Pode tirar foto do pódio, aí de baixo."),
    f("tiao", "Revanche. O avião espera; a gente não."),
    f("marta", "Remarquei o voo. Mais uma noite em Tóquio."),
  ] },
}

/** O "até aqui" de quem chega com o save de antes da história, até o capítulo `n` (sem ele). */
export function cenaResumo(n: number): Cena {
  const l: Fala[] = [f("tiao", "Você chegou no Porto sem nada e ganhou a cidade no braço.")]
  if (n > 2) l.push(f("marta", "A Garagem 41 da Dani te contratou, e o Rocha virou a sombra no seu retrovisor."))
  if (n > 3) l.push(f("rocha", "Aquele duelo no Planalto? Ainda não acabou."))
  if (n > 5) l.push(f("tiao", `A Dani levou a equipe pra ${RAIO_NEGRO}. A gente recomeçou daqui, com o freio de rua.`))
  if (n > 6) l.push(f("marta", "Agora é o convite do Rocha. Tóquio."))
  if (n <= 2) l.push(f("marta", "A cidade já ouviu falar de você. Agora tem que ver."))
  l.push(f("voce", "Então vamos."))
  return { id: `resumo-${n}`, titulo: "Até aqui", lugar: "A sua história até agora", falas: l }
}

/** A cena pelo id (as de tabela e o resumo). */
export function cenaPorId(id: string): Cena | null {
  if (id.startsWith("resumo-")) return cenaResumo(Number(id.slice(7)) || 2)
  return CENAS[id] ?? null
}

// ---------- o estado ----------

export interface Historia {
  /** O capítulo em curso (1 a 7); `FIM_DA_HISTORIA` quando acabou. */
  capitulo: number
  /** Tentativas da prova-chave neste capítulo (só o final repete: muda o id do evento). */
  tentativa: number
  /** As cenas que ainda vão aparecer, na ordem. */
  fila: string[]
  /** As que já apareceram (dá para rever). */
  vistas: string[]
  /** O objetivo de cada capítulo: cumprido (true) ou não (false); sem chave, ainda não correu. */
  objetivos: Record<string, boolean>
}

/**
 * A história de quem não tem: a carreira nova começa no capítulo 1; o save de antes (com corrida
 * feita) entra no capítulo do progresso. A Copa Estreia terminada tira do capítulo 1; dali, o
 * nível diz onde está (o mesmo nível que abre a prova-chave de cada capítulo).
 */
export function historiaDoProgresso(c: Carreira): Historia {
  const nivel = nivelDe(c.xp), correu = c.melhor.estreia !== undefined || c.historico.length > 0
  let n = 1
  if (correu) for (const cap of CAPITULOS) if (cap.n > 1 && nivel >= cap.nivelMin) n = cap.n
  return { capitulo: n, tentativa: 0, fila: n > 1 ? [`resumo-${n}`, `c${n}-abre`] : ["c1-abre"], vistas: [], objetivos: {} }
}

export const historiaDe = (c: Carreira): Historia => c.historia ?? historiaDoProgresso(c)
/** Grava a história na carreira (a derivada passa a valer: o nível subir depois não pula capítulo). */
export const comHistoria = (c: Carreira): Carreira => (c.historia ? c : { ...c, historia: historiaDoProgresso(c) })

/** Os rivais da carreira jogam conforme o capítulo (o fim continua sujo). */
export function jeitoDaCarreira(c: Carreira): JeitoDosRivais {
  return capituloDe(Math.min(historiaDe(c).capitulo, CAPITULOS.length))!.rivais
}

/** A primeira cena que ainda não apareceu (null: nenhuma). */
export function cenaPendente(c: Carreira): Cena | null {
  for (const id of historiaDe(c).fila) { const x = cenaPorId(id); if (x) return x }
  return null
}

/** A cena apareceu (ou foi pulada): sai da fila e vai para as vistas. */
export function verCena(c: Carreira, id: string): Carreira {
  const h = historiaDe(c)
  return { ...c, historia: { ...h, fila: h.fila.filter((x) => x !== id), vistas: h.vistas.includes(id) ? h.vistas : [...h.vistas, id] } }
}

/** A cena antes da prova-chave, se ainda não foi vista (null: larga direto). */
export function cenaDaLargada(c: Carreira, ev: EventoCarreira): Cena | null {
  if (!ev.historia) return null
  const id = `c${ev.historia}-largada`
  return historiaDe(c).vistas.includes(id) ? null : cenaPorId(id)
}

// ---------- a prova-chave ----------

/** O id do evento do capítulo: muda com a temporada (o calendário zera) e com a tentativa do final. */
export const idDaHistoria = (c: Carreira, h: Historia) => `h${h.capitulo}-t${c.temporada}-${h.tentativa}`

/** A prova-chave do capítulo em curso, com a dificuldade da temporada (null: a história acabou). */
export function eventoDaHistoria(c: Carreira, d: { nivel: Nivel; folga: number; premio: number }): EventoCarreira | null {
  const h = historiaDe(c), cap = capituloDe(h.capitulo)
  if (!cap) return null
  const p = cap.prova
  return {
    id: idDaHistoria(c, h), tipo: p.tipo, nome: p.nome, semana: p.semana, nivelMin: cap.nivelMin, pista: p.pista, tempo: "seco",
    voltas: p.voltas, nivel: d.nivel, quantos: p.quantos, nitro: !!p.nitro, premio: Math.round(p.premio * d.premio), inscricao: 0,
    folga: d.folga, opcional: true, historia: cap.n, ...(p.tipo === "duelo" ? { rival: RIVAL_DA_HISTORIA } : {}),
  }
}

/**
 * A prova da história com a cara dela: o título do capítulo, o objetivo na linha, o Rocha na pole
 * e cada rival com nome no carro dele da sua classe (carreira-rivais.ts: o estilo de cada um já vai
 * com o jeito dele em RIVAIS).
 */
export function vestirProva(ev: EventoCarreira, p: Prova): Prova {
  const cap = ev.historia ? capituloDe(ev.historia) : null
  if (!cap) return p
  const classe: Classe = CARROS.find((x) => x.id === p.carro)?.classe ?? "rua"
  let grade = p.grade
  // a grade da carreira sempre tem o Rocha (é o primeiro de RIVAIS): na história ele larga na pole
  if (grade?.includes(RIVAL_DA_HISTORIA)) grade = [RIVAL_DA_HISTORIA, ...grade.filter((x) => x !== RIVAL_DA_HISTORIA)]
  const carros: Record<string, string> = { ...(p.carrosRivais ?? {}) }
  for (const nome of grade ?? []) { const x = carroDoRival(nome, classe); if (x) carros[nome] = x }
  return {
    ...p, titulo: `Capítulo ${cap.n} · ${cap.titulo}`, linha: `${ev.nome} · objetivo: ${textoDoObjetivo(cap.objetivo)}`,
    ...(grade ? { grade } : {}), ...(Object.keys(carros).length ? { carrosRivais: carros } : {}),
  }
}

// ---------- o resultado ----------

/** O que a prova-chave precisa saber para o objetivo (carreira-eventos.ts registrarCorrida monta). */
export interface ResultadoHistoria {
  pos: number
  fora: boolean
  /** A chegada (quem abandonou no fim). */
  ordem: readonly { nome: string; fora: boolean }[]
  /** Sem penalidade e sem dano que conte (o mesmo critério da prova limpa da reputação). */
  limpa: boolean
  /** O freio do carro era o de rua (preparacao.ts, grupo freio no 0). */
  freioRua: boolean
}

export function cumpriu(o: Objetivo, r: ResultadoHistoria): boolean {
  if (r.fora) return false
  switch (o.tipo) {
    case "podio": return r.pos <= 3
    case "vitoria": return r.pos === 1
    case "limpa": return r.limpa
    case "freioRua": return r.freioRua && (o.podio ? r.pos <= 3 : r.pos === 1)
    case "frente": {
      const eu = r.ordem.findIndex((x) => x.nome === EU), ele = r.ordem.findIndex((x) => x.nome === o.rival)
      return eu >= 0 && (ele < 0 || ele > eu)
    }
  }
}

/**
 * A prova-chave do capítulo acabou: o objetivo paga (uma vez), a reação do rival entra na fila e o
 * capítulo seguinte abre. O final só fecha vencendo; perdendo, a prova volta como outra tentativa.
 */
export function fecharCapitulo(c: Carreira, ev: EventoCarreira, r: ResultadoHistoria, ganhos: Ganho[]): Carreira {
  const h = historiaDe(c), cap = capituloDe(h.capitulo)
  if (!cap || ev.historia !== cap.n || ev.id !== idDaHistoria(c, h)) return c
  const ok = cumpriu(cap.objetivo, r)
  let n = c
  if (ok && !h.objetivos[cap.n]) {
    const g = { oque: `Capítulo ${cap.n}: ${textoDoObjetivo(cap.objetivo)}`, quanto: cap.recompensa }
    ganhos.push(g); n = somar(n, g)
  }
  const objetivos = { ...h.objetivos, [cap.n]: ok || !!h.objetivos[cap.n] }
  if (cap.final && !ok) return { ...n, historia: { ...h, objetivos, tentativa: h.tentativa + 1, fila: [...h.fila, `c${cap.n}-nao`] } }
  const proximo = cap.n + 1, fila = [...h.fila, `c${cap.n}-${ok ? "ok" : "nao"}`, ...(capituloDe(proximo) ? [`c${proximo}-abre`] : [])]
  return { ...n, historia: { ...h, capitulo: proximo, tentativa: 0, objetivos, fila } }
}

/** Para o mapa: cada capítulo com o seu estado. */
export function mapaDaHistoria(c: Carreira): { cap: Capitulo; estado: "feito" | "agora" | "depois"; objetivo: boolean | null }[] {
  const h = historiaDe(c)
  return CAPITULOS.map((cap) => ({
    cap, estado: cap.n < h.capitulo ? "feito" : cap.n === h.capitulo ? "agora" : "depois",
    objetivo: h.objetivos[cap.n] ?? null,
  }))
}

/** Valida a história gravada (carreira.ts migrar). null: estragada ou ausente, e ela é refeita pelo progresso. */
export function lerHistoria(v: unknown): Historia | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const strs = (x: unknown) => (Array.isArray(x) ? (x as unknown[]).filter((s): s is string => typeof s === "string") : null)
  const fila = strs(o.fila), vistas = strs(o.vistas)
  if (typeof o.capitulo !== "number" || !Number.isInteger(o.capitulo) || o.capitulo < 1 || o.capitulo > FIM_DA_HISTORIA || !fila || !vistas) return null
  const objetivos = o.objetivos && typeof o.objetivos === "object" ? Object.fromEntries(Object.entries(o.objetivos as Record<string, unknown>).filter(([, b]) => typeof b === "boolean")) as Record<string, boolean> : {}
  return { capitulo: o.capitulo, tentativa: typeof o.tentativa === "number" && o.tentativa >= 0 ? Math.floor(o.tentativa) : 0, fila, vistas, objetivos }
}
