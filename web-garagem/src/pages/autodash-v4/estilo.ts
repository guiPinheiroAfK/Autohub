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
