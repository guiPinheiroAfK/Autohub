import { createContext } from "react"
// Os botões do lobby (dono, 10/12: "funciona, dá para entender, mas não estão bonitos"). Um
// lugar só, para o lobby, a sala e a garagem falarem a mesma língua.

/** Secundário (Garagem, Como jogar, Copiar, Sair...): placa com contorno que acende no hover. */
export const BOTAO_LEVE =
  "inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface-2 px-3 py-1.5 text-[13px] font-medium text-foreground/85 shadow-sm outline-none transition " +
  "hover:-translate-y-px hover:border-red-500/50 hover:text-foreground hover:shadow-md hover:shadow-red-950/30 active:translate-y-0 focus-visible:ring-2 focus-visible:ring-red-500 disabled:pointer-events-none disabled:opacity-50"

/** Principal (Criar sala, Entrar, Iniciar): vermelho com brilho em cima. */
export const BOTAO_FORTE =
  "inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-red-500 to-red-700 px-5 py-3 font-display font-bold tracking-wide text-white shadow-lg shadow-red-950/40 outline-none transition " +
  "hover:-translate-y-px hover:from-red-400 hover:to-red-600 hover:shadow-red-900/50 active:translate-y-0 focus-visible:ring-4 focus-visible:ring-red-400 disabled:pointer-events-none disabled:opacity-50 disabled:saturate-50"

// ── a língua da abertura (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da abertura"):
// o lobby fala o neon do filme de Shibuya. O ciano do traço dos letreiros, o rosa do brilho dos nomes
// e o vidro escuro por cima da rua. O resto do jogo (a sala, a garagem) segue com os de cima.

/** As duas cores do neon do filme (Abertura.tsx): o traço ciano e o brilho rosa. */
export const NEON = { ciano: "#22e2ff", rosa: "#ff3fbf" } as const

/** O anel de foco do lobby: ciano, grosso, sempre visível sobre a rua escura. */
export const FOCO_NEON = "outline-none focus-visible:ring-2 focus-visible:ring-[#22e2ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0718]"

/** Painel de vidro escuro com a borda de neon fraca (as opções, os cartões): a rua aparece borrada por trás. */
export const PAINEL_NEON =
  "border border-[#22e2ff]/20! bg-[#0d0a18]/80 shadow-[0_0_24px_rgba(34,226,255,0.06),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md"

/**
 * O botão principal do lobby (CORRER, o tour): vidro escuro, borda de neon rosa que brilha, e o texto
 * branco com o brilho rosa dos letreiros do filme. Contraste alto (branco sobre quase preto) e o foco
 * em ciano, por fora do brilho.
 */
export const BOTAO_NEON =
  "inline-flex items-center gap-2 rounded-xl border-2 border-[#ff3fbf]! bg-gradient-to-b from-[#2a0b2e]/95 to-[#12081c]/95 px-5 py-3 font-display font-bold tracking-wide text-white outline-none transition " +
  "shadow-[0_0_18px_rgba(255,63,191,0.45),inset_0_0_22px_rgba(255,63,191,0.18)] [text-shadow:0_0_12px_rgba(255,63,191,0.85)] " +
  "hover:-translate-y-px hover:border-[#ff7ad6]! hover:shadow-[0_0_30px_rgba(255,63,191,0.7),inset_0_0_26px_rgba(255,63,191,0.26)] active:translate-y-0 " +
  "focus-visible:ring-4 focus-visible:ring-[#22e2ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0718] disabled:pointer-events-none disabled:opacity-50"

/**
 * Dentro do lobby (o provedor em Lobby.tsx) o Seletor acende a escolhida em rosa e o foco em ciano.
 * A sala, a garagem e a copa seguem no vermelho de sempre (sem o provedor).
 */
export const SeletorNeon = createContext(false)

/** O traço ciano com brilho que abre o letreiro (o mesmo do nome dos carros no filme). */
export const TRACO_CIANO = "h-[3px] w-16 bg-[#22e2ff] shadow-[0_0_12px_#22e2ff]"
