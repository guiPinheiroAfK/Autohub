import { useState } from "react"
import { type DirecaoToque, type Graficos, type Opcoes as O, type TamanhoToque, gravarOpcoes, lerOpcoes } from "@/game/autodash/v4/opcoes"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

/** Volumes, gráficos e FPS e, no toque, a direção, o tamanho dos botões e a vibração: no lobby e na pausa. */
export function CamposOpcoes({ o, aoMudar, toque }: { o: O; aoMudar: (m: Partial<O>) => void; toque: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Volume nome="Volume" v={o.geral} aoMudar={(geral) => aoMudar({ geral })} />
      <Volume nome="Motores" v={o.motor} aoMudar={(motor) => aoMudar({ motor })} />
      <Volume nome="Efeitos" v={o.efeitos} aoMudar={(efeitos) => aoMudar({ efeitos })} />
      <Seletor<Graficos>
        nome="Gráficos" valor={o.graficos} aoMudar={(graficos) => aoMudar({ graficos })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: "auto", rotulo: "Automático" }, { valor: "completo", rotulo: "Completo" }, { valor: "leve", rotulo: "Leve" }]}
        dica={o.graficos === "leve" || (o.graficos === "auto" && toque)
          ? "Leve: sem retrovisor, um terço da torcida, HUD sem sombra e resolução menor. Torcida e resolução mudam na próxima corrida."
          : o.graficos === "auto" ? "Leve no celular e no tablet, completo no computador." : undefined}
      />
      <Seletor<boolean>
        nome="FPS" valor={o.fps} aoMudar={(fps) => aoMudar({ fps })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Escondido" }, { valor: true, rotulo: "No canto" }]}
      />
      {toque && (
        <>
          <Seletor<DirecaoToque>
            nome="Direção" valor={o.direcao} aoMudar={(direcao) => aoMudar({ direcao })} classeOpcao={OPCAO_COMPACTA}
            opcoes={[{ valor: "botoes", rotulo: "Setas" }, { valor: "volante", rotulo: "Volante" }, { valor: "inclinar", rotulo: "Inclinar" }]}
            dica={o.direcao === "inclinar" ? "Gire o celular como um volante." : o.direcao === "volante" ? "Encoste o dedo e arraste para o lado." : undefined}
          />
          <Seletor<TamanhoToque>
            nome="Botões" valor={o.tamanho} aoMudar={(tamanho) => aoMudar({ tamanho })} classeOpcao={OPCAO_COMPACTA}
            opcoes={[{ valor: "pequeno", rotulo: "Pequenos" }, { valor: "normal", rotulo: "Normais" }, { valor: "grande", rotulo: "Grandes" }]}
          />
          <Seletor<boolean>
            nome="Vibração" valor={o.vibrar} aoMudar={(vibrar) => aoMudar({ vibrar })} classeOpcao={OPCAO_COMPACTA}
            opcoes={[{ valor: true, rotulo: "Ligada" }, { valor: false, rotulo: "Desligada" }]}
          />
        </>
      )}
    </div>
  )
}

/** As mesmas opções fora da corrida (janela "Controles e som" do lobby). */
export function OpcoesDoAparelho({ toque }: { toque: boolean }) {
  const [o, setO] = useState<O>(lerOpcoes)
  return <CamposOpcoes o={o} toque={toque} aoMudar={(m) => { const n = { ...o, ...m }; setO(n); gravarOpcoes(n) }} />
}

function Volume({ nome, v, aoMudar }: { nome: string; v: number; aoMudar: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>
      <input
        type="range" min={0} max={100} step={5} value={Math.round(v * 100)} data-item
        onChange={(e) => aoMudar(Number(e.target.value) / 100)}
        className="h-6 w-full accent-red-600 outline-none focus-visible:ring-2 focus-visible:ring-red-500"
      />
      <span className="text-right text-[12px] tabular-nums text-muted-foreground">{Math.round(v * 100)}</span>
    </label>
  )
}
