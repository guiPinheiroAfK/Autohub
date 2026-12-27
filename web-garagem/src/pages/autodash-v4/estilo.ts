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

// ── a língua da abertura (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da abertura"),
// e depois, no mesmo dia, "parecem meio extravagantes, com muito roxo": o lobby fica no vidro grafite
// quase preto por cima da rua, texto branco e cinza, e UM acento só (o ciano do traço dos letreiros),
// fino, na escolhida e no foco. O neon forte fica para o CORRER e o nome do carro (o do filme).
// O resto do jogo (a sala, a garagem) segue com os de cima.

/** As duas cores do neon do filme (Abertura.tsx): o traço ciano (o acento do lobby) e o brilho rosa (só o CORRER e o nome). */
export const NEON = { ciano: "#22e2ff", rosa: "#ff3fbf" } as const

/** O anel de foco do lobby: ciano, grosso, sempre visível sobre a rua escura. */
export const FOCO_NEON = "outline-none focus-visible:ring-2 focus-visible:ring-[#22e2ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090a0d]"

/** Painel de vidro grafite (as opções, os cartões): a rua aparece borrada por trás, sem cor própria. */
export const PAINEL_NEON =
  "border border-white/10! bg-[#0f1013]/80 shadow-[0_8px_28px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-md"

/** Um cartão de vidro que se escolhe (os eventos, a carreira): grafite, a borda clareia no hover. */
export const CARTAO_VIDRO =
  "border border-white/10! bg-[#0f1013]/80 backdrop-blur-md transition hover:border-white/25! hover:bg-[#15161a]/85"

/** A escolhida no lobby (o Seletor, a pista, o carro): a borda fina em ciano e um véu leve dele, texto branco. */
export const ESCOLHIDA_NEON = "bg-[#22e2ff]/10 text-white ring-1 ring-inset ring-[#22e2ff]/60"

/** Secundário do lobby (Novidades): vidro grafite com a borda clara, sem brilho. */
export const BOTAO_VIDRO =
  "inline-flex items-center gap-2 rounded-xl border border-white/15! bg-[#121317]/85 px-5 py-3 font-display font-bold tracking-wide text-white/90 backdrop-blur-md outline-none transition " +
  "hover:border-white/30! hover:bg-[#1a1b20]/90 hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090a0d]"

/**
 * O botão principal do lobby (o CORRER, o único neon forte da tela): vidro escuro, borda de neon rosa
 * que brilha, e o texto branco com o brilho rosa dos letreiros do filme. Contraste alto (branco sobre
 * quase preto) e o foco em ciano, por fora do brilho.
 */
export const BOTAO_NEON =
  "inline-flex items-center gap-2 rounded-xl border-2 border-[#ff3fbf]! bg-gradient-to-b from-[#1c1218]/95 to-[#0e0c10]/95 px-5 py-3 font-display font-bold tracking-wide text-white outline-none transition " +
  "shadow-[0_0_18px_rgba(255,63,191,0.4),inset_0_0_20px_rgba(255,63,191,0.14)] [text-shadow:0_0_12px_rgba(255,63,191,0.8)] " +
  "hover:-translate-y-px hover:border-[#ff7ad6]! hover:shadow-[0_0_30px_rgba(255,63,191,0.65),inset_0_0_24px_rgba(255,63,191,0.22)] active:translate-y-0 " +
  "focus-visible:ring-4 focus-visible:ring-[#22e2ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090a0d] disabled:pointer-events-none disabled:opacity-50"

/**
 * Dentro do lobby (o provedor em Lobby.tsx) o Seletor marca a escolhida com o ciano fino e o foco em
 * ciano. A sala, a garagem, a copa e a pausa seguem no vermelho de sempre (sem o provedor).
 */
export const SeletorNeon = createContext(false)

/** O traço ciano com brilho que abre o letreiro (o mesmo do nome dos carros no filme). */
export const TRACO_CIANO = "h-[3px] w-16 bg-[#22e2ff] shadow-[0_0_12px_#22e2ff]"
