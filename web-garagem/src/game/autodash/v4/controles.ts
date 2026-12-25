// AutoDash V4 — controles personalizados (dono, 07/12: "deixar o player alterar os controles
// com controle personalizado"). As ações de dirigir (gás, freio, volante, freio de mão,
// embreagem e marchas) aceitam até duas teclas e um botão do controle cada. As outras teclas do
// jogo (câmera, resgate…) ficam fixas; uma tecla de dirigir em cima de uma delas manda nela.
// Sem desenho: o lobby edita, o jogo e o HUD só leem.

/** Os sinais do carro (sinais.ts): mudam de tecla e de botão como os comandos de dirigir. */
export type AcaoSinal = "buzina" | "farol" | "alerta" | "setaEsq" | "setaDir"
export type AcaoControle = "gas" | "freio" | "esq" | "dir" | "mao" | "embreagem" | "sobe" | "reduz" | "hibrido" | "drs" | "nitro" | AcaoSinal

export const ACOES_SINAL: readonly AcaoSinal[] = ["buzina", "farol", "alerta", "setaEsq", "setaDir"]
export const ACOES: readonly AcaoControle[] = ["gas", "freio", "esq", "dir", "mao", "embreagem", "sobe", "reduz", "hibrido", "drs", "nitro", ...ACOES_SINAL]
export const ehSinal = (a: AcaoControle): a is AcaoSinal => (ACOES_SINAL as readonly string[]).includes(a)

export const NOME_ACAO: Record<AcaoControle, string> = {
  gas: "Acelerar", freio: "Frear (parado, segure para a ré)", esq: "Virar à esquerda", dir: "Virar à direita",
  mao: "Freio de mão", embreagem: "Embreagem", sobe: "Subir marcha", reduz: "Reduzir marcha",
  hibrido: "Híbrido (segure: motor elétrico)", drs: "DRS (abre a asa na zona, quando liberado)",
  nitro: "Nitro (segure, pé no fundo: só com a garrafa)",
  buzina: "Buzina", farol: "Piscar farol", alerta: "Pisca-alerta", setaEsq: "Seta à esquerda", setaDir: "Seta à direita",
}

export interface Controles {
  /** Até duas teclas por ação, em `KeyboardEvent.key` minúsculo (" " é o Espaço). */
  teclas: Record<AcaoControle, string[]>
  /** Botão do controle (índice do mapeamento "standard"), ou null. O volante é sempre o analógico. */
  botoes: Record<AcaoControle, number | null>
}

export const CONTROLES_PADRAO: Controles = {
  teclas: {
    gas: ["w", "arrowup"], freio: ["s", "arrowdown"], esq: ["a", "arrowleft"], dir: ["d", "arrowright"],
    mao: ["shift"], embreagem: [" "], sobe: ["e"], reduz: ["q"], hibrido: ["7"], drs: ["8"],
    // o nitro (24/12): letras e números já têm função; o "/" fica do lado das setas. No
    // controle todos os botões já são de alguém: o jogador escolhe em Controles
    nitro: ["/"],
    buzina: ["h"], farol: ["f"], setaEsq: [","], setaDir: ["."], alerta: [";"],
  },
  botoes: { gas: 7, freio: 6, esq: 14, dir: 15, mao: 0, embreagem: 1, sobe: 5, reduz: 4, hibrido: 2, drs: 11, nitro: null, buzina: 10, farol: 12, alerta: 13, setaEsq: null, setaDir: null },
}

/**
 * Teclas que não podem dirigir: pausa, recomeçar e olhar para trás, e os modificadores do
 * navegador (com Ctrl, gás no W vira Ctrl+W e fecha a aba: dono, 07/12).
 */
export const RESERVADAS: Record<string, string> = {
  escape: "pausa", p: "pausa", enter: "recomeça", tab: "olhar para trás",
  control: "Ctrl + W fecha a aba do navegador", meta: "atalhos do sistema", alt: "atalhos do navegador", f5: "recarrega a página", f8: "vitrine das animações",
}

/** As outras teclas do jogo: uma tecla de dirigir em cima delas tira a função (o editor avisa). */
export const TECLAS_DO_JOGO: Record<string, string> = {
  r: "voltar para a pista", c: "câmera", g: "fantasma", t: "controle de tração", b: "ABS", k: "direção assistida",
  m: "som", n: "carro", v: "pintura", i: "painel de teclas", l: "linha de corrida",
  j: "telemetria", o: "modo", x: "pista", u: "acerto", y: "baixar voltas", z: "câmbio automático",
  "1": "retrovisor", "2": "desafio", "3": "piloto de teste (tutorial e drift)",
  "4": "pneu da próxima parada", "5": "aceitar o box", "6": "só pneus ou arrumar tudo no box", "9": "fps", "0": "ajuda",
}

const copia = (c: Controles): Controles => ({
  teclas: Object.fromEntries(ACOES.map((a) => [a, [...c.teclas[a]]])) as Controles["teclas"],
  botoes: { ...c.botoes },
})

/** Os controles salvos, completados com o padrão (o que não vale fica no padrão). */
export function lerControles(txt: string | null): Controles {
  const c = copia(CONTROLES_PADRAO)
  try {
    const s = JSON.parse(txt ?? "null") as Partial<Controles> | null
    if (!s || typeof s !== "object") return c
    // ação que nasceu depois do salvo (os sinais, 12/12): o padrão dela só entra se a tecla e o
    // botão ainda estão livres, para não tomar o que o jogador já tinha escolhido
    const teclasDele = new Set(ACOES.flatMap((a) => s.teclas?.[a] ?? [])), botoesDele = new Set(ACOES.map((a) => s.botoes?.[a]))
    for (const a of ACOES) {
      if (!s.teclas?.[a]) c.teclas[a] = c.teclas[a].filter((k) => !teclasDele.has(k))
      if (s.botoes?.[a] === undefined && botoesDele.has(c.botoes[a])) c.botoes[a] = null
      const t = s.teclas?.[a]
      if (Array.isArray(t)) c.teclas[a] = t.filter((k): k is string => typeof k === "string" && k.length > 0 && !(k in RESERVADAS)).slice(0, 2)
      const b = s.botoes?.[a]
      if (b === null || (Number.isInteger(b) && (b as number) >= 0 && (b as number) < 32)) c.botoes[a] = b as number | null
    }
  } catch { /* salvo estragado: padrão */ }
  return c
}

/** Tecla → ação de dirigir. */
export function mapaTeclas(c: Controles): Record<string, AcaoControle> {
  const m: Record<string, AcaoControle> = {}
  for (const a of ACOES) for (const k of c.teclas[a]) m[k] = a
  return m
}

/**
 * Põe `tecla` na vaga `vaga` (0 ou 1) da ação. Quem já usava a tecla perde ela. Devolve null se
 * a tecla é reservada.
 */
export function atribuirTecla(c: Controles, acao: AcaoControle, vaga: 0 | 1, tecla: string): Controles | null {
  const k = tecla.toLowerCase()
  if (!k || k in RESERVADAS) return null
  const n = copia(c)
  for (const a of ACOES) n.teclas[a] = n.teclas[a].filter((x) => x !== k)
  const t = n.teclas[acao]
  if (vaga < t.length) t[vaga] = k
  else t.push(k)
  n.teclas[acao] = t.slice(0, 2)
  return n
}

export function limparTecla(c: Controles, acao: AcaoControle, vaga: 0 | 1): Controles {
  const n = copia(c)
  n.teclas[acao] = n.teclas[acao].filter((_, i) => i !== vaga)
  return n
}

/** Põe o botão na ação; quem já usava o botão fica com o botão antigo desta (troca). */
export function atribuirBotao(c: Controles, acao: AcaoControle, botao: number | null): Controles {
  const n = copia(c), antigo = n.botoes[acao]
  if (botao !== null) for (const a of ACOES) if (a !== acao && n.botoes[a] === botao) n.botoes[a] = antigo
  n.botoes[acao] = botao
  return n
}

/** Teclas de dirigir que tiram a função de outra tecla do jogo (o editor mostra). */
export function sombras(c: Controles): { tecla: string; funcao: string }[] {
  return ACOES.flatMap((a) => c.teclas[a]).filter((k) => k in TECLAS_DO_JOGO).map((k) => ({ tecla: k, funcao: TECLAS_DO_JOGO[k] }))
}

/** Os botões fixos do controle (gamepad.ts, BOTAO_FIXO): pôr uma ação de dirigir neles tira a função. */
export const BOTOES_DO_JOGO: Record<number, string> = { 9: "pausa", 3: "voltar para a pista", 2: "câmera", 8: "recomeça" }

/** Botões de dirigir em cima de um botão fixo (o editor avisa, como nas teclas). */
export function sombrasBotoes(c: Controles): { botao: number; funcao: string }[] {
  return ACOES.flatMap((a) => c.botoes[a] === null || !(c.botoes[a]! in BOTOES_DO_JOGO) ? [] : [{ botao: c.botoes[a]!, funcao: BOTOES_DO_JOGO[c.botoes[a]!] }])
}

const NOMES_TECLA: Record<string, string> = {
  " ": "Espaço", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→", shift: "Shift",
  backspace: "Backspace", capslock: "Caps Lock", delete: "Del", insert: "Ins", home: "Home", end: "End",
  pageup: "PgUp", pagedown: "PgDn", contextmenu: "Menu",
}

export function nomeTecla(k: string): string {
  return NOMES_TECLA[k] ?? (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1))
}

/** As teclas da ação para mostrar ("W / ↑"), ou "—". */
export const rotuloAcao = (c: Controles, a: AcaoControle) => c.teclas[a].length ? c.teclas[a].map(nomeTecla).join(" / ") : "—"

/** Nome do botão no mapeamento "standard" (Xbox / PlayStation). */
export const NOME_BOTAO: readonly string[] = [
  "A / ✕", "B / ○", "X / □", "Y / △", "LB / L1", "RB / R1", "LT / L2", "RT / R2", "Back / Share", "Start / Options",
  "L3", "R3", "Cruz ↑", "Cruz ↓", "Cruz ←", "Cruz →", "Guia",
]
export const nomeBotao = (b: number | null) => b === null ? "—" : NOME_BOTAO[b] ?? `Botão ${b}`
