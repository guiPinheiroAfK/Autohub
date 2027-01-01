// A aba Gráficos: um cartão por nível com o que ele liga, tirado da tabela (graficos.ts `NIVEIS`).
import { type KeyboardEvent } from "react"
import { Check, Minus } from "lucide-react"
import { NIVEIS, NOME_NIVEL, type ConfigGrafica, type EscolhaGrafico, type NivelGrafico, nivelDe } from "@/game/autodash/v4/graficos"
import { FAIXA_RETRO, type Opcoes, QPS_RETRO } from "@/game/autodash/v4/opcoes"
import { cn } from "@/lib/utils"
import { useAcento } from "./acento"
import type { EstiloReflexo } from "@/game/autodash/v4/espelho3d"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import { Chave, Faixa, Linha } from "./comum"

const ESCOLHAS: readonly EscolhaGrafico[] = ["auto", "baixo", "medio", "alto"]
const FRASE: Record<EscolhaGrafico, string> = {
  auto: "O jogo escolhe pelo aparelho.",
  baixo: "O mais leve: liso em qualquer celular.",
  medio: "Cor de cinema e reflexos.",
  alto: "Tudo ligado, para PC com boa placa.",
}
const RECURSOS: { nome: string; tem: (c: ConfigGrafica) => boolean }[] = [
  { nome: "Sombras reais", tem: (c) => c.sombras },
  { nome: "Reflexos do cenário", tem: (c) => c.reflexoPx > 0 },
  { nome: "Pós-processo e cor", tem: (c) => c.posProcesso },
  { nome: "Desfoque de velocidade", tem: (c) => c.borrao },
  { nome: "Torcida completa", tem: (c) => c.torcida >= 1 },
  { nome: "Retrovisor", tem: (c) => c.retrovisor },
]

interface Props {
  o: Opcoes
  aoMudar: (m: Partial<Opcoes>) => void
  toque: boolean
  pausa: boolean
  /** O nível que está valendo na corrida (pausa). */
  nivel?: NivelGrafico
  fps?: number | null
  baixou?: boolean
}

export function AbaGraficos({ o, aoMudar, toque, pausa, nivel, fps, baixou }: Props) {
  const a = useAcento()
  const agora = o.graficos === "auto" ? nivel ?? nivelDe(o, toque) : o.graficos
  // no toque o retrovisor começa desligado em todos os níveis (jogo.ts `retrovisorDoNivel`)
  const recursos = toque ? RECURSOS.filter((r) => r.nome !== "Retrovisor") : RECURSOS
  const tecla = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const i = ESCOLHAS.indexOf(o.graficos) + (e.key === "ArrowRight" ? 1 : -1)
    aoMudar({ graficos: ESCOLHAS[(i + ESCOLHAS.length) % ESCOLHAS.length] })
  }
  return (
    <div className="flex flex-col gap-3">
      {pausa && (
        <p className="text-[12px] text-muted-foreground">
          FPS agora: <b className="tabular-nums text-foreground">{fps ?? "—"}</b>
          {baixou && <span> · o automático baixou o nível para manter o jogo liso</span>}
        </p>
      )}
      <div
        role="radiogroup" aria-label="Gráficos" tabIndex={0} data-linha onKeyDown={tecla}
        className={cn("grid grid-cols-2 gap-2 rounded-xl sm:grid-cols-4", a.foco)}
      >
        {ESCOLHAS.map((g) => {
          const c = NIVEIS[g === "auto" ? agora : g], ativa = o.graficos === g
          return (
            <button
              key={g} type="button" role="radio" aria-checked={ativa} tabIndex={-1} onClick={() => aoMudar({ graficos: g })}
              className={cn("flex flex-col items-stretch justify-start rounded-xl p-2.5 text-left transition", ativa ? a.escolhida : "bg-white/[0.04] ring-1 ring-inset ring-white/10 hover:bg-white/[0.07]")}
            >
              <span className="font-display text-[14px] font-bold text-foreground">{g === "auto" ? "Automático" : NOME_NIVEL[g]}</span>
              {g === "auto" && <span className="text-[11px] font-semibold" style={{ color: a.neon ? "#22e2ff" : "#f87171" }}>Agora: {NOME_NIVEL[o.graficos === "auto" ? agora : nivelDe({ graficos: "auto" }, toque)]}</span>}
              <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{FRASE[g]}</span>
              <span className="mt-2 flex flex-col gap-0.5 border-t border-white/10 pt-2">
                {recursos.map((r) => {
                  const sim = r.tem(c)
                  return (
                    <span key={r.nome} className={cn("flex items-start gap-1 text-[11px] leading-tight", sim ? "text-foreground/90" : "text-white/35")}>
                      {sim ? <Check className="mt-px size-3 shrink-0" style={{ color: a.cor }} /> : <Minus className="mt-px size-3 shrink-0" />}
                      <span>{r.nome}<span className="sr-only">{sim ? ": sim" : ": não"}</span></span>
                    </span>
                  )
                })}
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-[12px] leading-snug text-muted-foreground">
        {pausa ? "Resolução, cor, sombras e textos do painel mudam na hora; torcida, partículas e reflexos, na próxima corrida." : "Vale a partir da próxima corrida."}
        {toque && " No celular o retrovisor começa desligado em qualquer nível (ligue na pausa)."}
      </p>
      <div className="divide-y divide-white/10 border-t border-white/10">
        <Linha nome="Reflexo da chuva" dica="O asfalto molhado espelhando carros, postes e árvores (só no Alto). O Bonito pesa mais na placa; muda na hora.">
          <Seletor<EstiloReflexo>
            semRotulo nome="Reflexo da chuva" valor={o.reflexo} aoMudar={(reflexo) => aoMudar({ reflexo })} classeOpcao={OPCAO_COMPACTA}
            opcoes={[{ valor: "bonito", rotulo: "Bonito" }, { valor: "leve", rotulo: "Leve" }, { valor: "desligado", rotulo: "Desligado" }]}
          />
        </Linha>
        {(window.devicePixelRatio || 1) > 1 && (
          <Linha nome="Nitidez" dica={`A tela está em ${Math.round((window.devicePixelRatio || 1) * 100)}% no sistema. Nítida desenha em todos os pixels; Leve desenha 1 por pixel do sistema: um pouco menos nítida e bem mais leve na placa. Muda na hora.`}>
            <Seletor<Opcoes["nitidez"]>
              semRotulo nome="Nitidez" valor={o.nitidez} aoMudar={(nitidez) => aoMudar({ nitidez })} classeOpcao={OPCAO_COMPACTA}
              opcoes={[{ valor: "nativa", rotulo: "Nítida" }, { valor: "leve", rotulo: "Leve" }]}
            />
          </Linha>
        )}
        {!toque && (
          <Linha nome="Retrovisor" dica={o.retroModo === "tab" ? "Aparece depois de olhar para trás (Tab) e some sozinho." : "Sempre na tela (a tecla 1 liga e desliga)."}>
            <Seletor<Opcoes["retroModo"]>
              semRotulo nome="Retrovisor" valor={o.retroModo} aoMudar={(retroModo) => aoMudar({ retroModo })} classeOpcao={OPCAO_COMPACTA}
              opcoes={[{ valor: "sempre", rotulo: "Sempre" }, { valor: "tab", rotulo: "Depois do Tab" }]}
            />
          </Linha>
        )}
        {!toque && o.retroModo === "tab" && (
          <Faixa nome="Tempo do retrovisor" dica="Quanto ele fica na tela depois de soltar o Tab." v={o.retroSegundos} faixa={FAIXA_RETRO} passo={1} mostra={(v) => `${v} s`} aoMudar={(retroSegundos) => aoMudar({ retroSegundos })} />
        )}
        {!toque && (
          <Linha nome="FPS do retrovisor" dica="Quantas imagens por segundo o retrovisor tira. Livre acompanha o jogo (até o limite da tela); mais é mais liso e pesa mais na placa.">
            <Seletor<string>
              semRotulo nome="FPS do retrovisor" valor={String(o.retroQps)} aoMudar={(q) => aoMudar({ retroQps: Number(q) })} classeOpcao={OPCAO_COMPACTA}
              opcoes={QPS_RETRO.map((q) => ({ valor: String(q), rotulo: q ? String(q) : "Livre" }))}
            />
          </Linha>
        )}
        <Chave nome="Contador de FPS" dica="Os quadros por segundo no canto da tela." ligado={o.fps} aoMudar={(fps) => aoMudar({ fps })} />
      </div>
    </div>
  )
}
