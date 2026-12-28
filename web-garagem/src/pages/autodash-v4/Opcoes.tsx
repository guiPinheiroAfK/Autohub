import { useContext, useState } from "react"
import { type DirecaoToque, FAIXA_SENSIBILIDADE as F, type Graficos, type Opcoes as O, type TamanhoToque, gravarOpcoes, lerOpcoes } from "@/game/autodash/v4/opcoes"
import { NIVEIS, NOME_NIVEL, type NivelGrafico, nivelDe } from "@/game/autodash/v4/graficos"
import { cn } from "@/lib/utils"
import { SeletorNeon } from "./estilo"
import { OPCAO_COMPACTA, Seletor } from "./Seletor"

/** Avisa quem toca (a música do lobby) que as opções mudaram, para o volume acompanhar na hora. */
export const OPCOES_MUDARAM = "autodash-v4-opcoes"

/** O que cada nível liga, pela tabela (graficos.ts `NIVEIS`): a dica do seletor de gráficos. */
function resumoDoNivel(n: NivelGrafico): string {
  const c = NIVEIS[n], tem: string[] = []
  if (c.posProcesso) tem.push("cor de cinema")
  if (c.reflexoPx) tem.push("reflexos do cenário")
  if (c.sombras) tem.push("sombras reais")
  if (c.borrao) tem.push("desfoque de velocidade")
  tem.push(c.torcida >= 1 ? "torcida completa" : "um terço da torcida")
  tem.push(c.retrovisor ? "retrovisor" : "sem retrovisor")
  return `${NOME_NIVEL[n]}: ${tem.join(", ")}.`
}
function dicaGraficos(g: Graficos, toque: boolean): string {
  const n = nivelDe({ graficos: g }, toque)
  const resumo = resumoDoNivel(n)
  return g === "auto" ? `Agora: ${resumo} Torcida, partículas e reflexos mudam na próxima corrida.` : `${resumo} Torcida, partículas e reflexos mudam na próxima corrida.`
}

/** Volumes, gráficos e FPS e, no toque, a direção, o tamanho dos botões e a vibração: no lobby e na pausa. */
export function CamposOpcoes({ o, aoMudar, toque }: { o: O; aoMudar: (m: Partial<O>) => void; toque: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Volume nome="Volume" v={o.geral} aoMudar={(geral) => aoMudar({ geral })} />
      <Volume nome="Motores" v={o.motor} aoMudar={(motor) => aoMudar({ motor })} />
      <Volume nome="Efeitos" v={o.efeitos} aoMudar={(efeitos) => aoMudar({ efeitos })} />
      <Volume nome="Música" v={o.musica} aoMudar={(musica) => aoMudar({ musica })} />
      <Seletor<Graficos>
        nome="Gráficos" valor={o.graficos} aoMudar={(graficos) => aoMudar({ graficos })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: "auto", rotulo: "Automático" }, { valor: "baixo", rotulo: "Baixo" }, { valor: "medio", rotulo: "Médio" }, { valor: "alto", rotulo: "Alto" }]}
        dica={dicaGraficos(o.graficos, toque)}
      />
      <Faixa nome="Sensibilidade" dica="direção" v={o.sensibilidade} faixa={F.sensibilidade} passo={0.05} mostra={(v) => `${Math.round(v * 100)}%`} aoMudar={(sensibilidade) => aoMudar({ sensibilidade })} />
      <Faixa nome="Zona morta" v={o.zonaMorta} faixa={F.zonaMorta} passo={0.01} mostra={(v) => `${Math.round(v * 100)}%`} aoMudar={(zonaMorta) => aoMudar({ zonaMorta })} />
      <Faixa nome="Analógico" dica="fino no meio" v={o.curva} faixa={F.curva} passo={0.1} mostra={(v) => v.toFixed(1)} aoMudar={(curva) => aoMudar({ curva })} />
      <Faixa nome="Gatilhos" dica="fino no começo" v={o.gatilho} faixa={F.gatilho} passo={0.1} mostra={(v) => v.toFixed(1)} aoMudar={(gatilho) => aoMudar({ gatilho })} />
      <Seletor<boolean>
        nome="FPS" valor={o.fps} aoMudar={(fps) => aoMudar({ fps })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Escondido" }, { valor: true, rotulo: "No canto" }]}
      />
      {/* acessibilidade (pacote 3) */}
      <Seletor<boolean>
        nome="Câmera" valor={o.calma} aoMudar={(calma) => aoMudar({ calma })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Viva" }, { valor: true, rotulo: "Calma" }]}
        dica={o.calma ? "Sem tremida, sem inclinar nas curvas e sem abrir a visão com a velocidade." : undefined}
      />
      <Seletor<boolean>
        nome="Letras" valor={o.contraste} aoMudar={(contraste) => aoMudar({ contraste })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Normais" }, { valor: true, rotulo: "Contorno" }]}
      />
      <Seletor<boolean>
        nome="Cores" valor={o.daltonico} aoMudar={(daltonico) => aoMudar({ daltonico })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Padrão" }, { valor: true, rotulo: "Daltônico" }]}
        dica={o.daltonico ? "Azul no lugar do verde e laranja no lugar do vermelho." : undefined}
      />
      <Seletor<boolean>
        nome="Legendas" valor={o.legendas} aoMudar={(legendas) => aoMudar({ legendas })} classeOpcao={OPCAO_COMPACTA}
        opcoes={[{ valor: false, rotulo: "Sem" }, { valor: true, rotulo: "Sons escritos" }]}
        dica={o.legendas ? "Posição, última volta, infração, buzina, sirene, box e batida aparecem escritos." : undefined}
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
  // no lobby, o acento ciano do lobby (dono, 26/12: "essas opções em vermelho com lobby roxo"); na pausa, o vermelho
  return <SeletorNeon.Provider value={true}><CamposOpcoes o={o} toque={toque} aoMudar={(m) => { const n = { ...o, ...m }; setO(n); gravarOpcoes(n); dispatchEvent(new Event(OPCOES_MUDARAM)) }} /></SeletorNeon.Provider>
}

/** Uma faixa de ajuste (sensibilidade): mínimo e máximo, o passo e como mostrar o número. */
function Faixa({ nome, dica, v, faixa: [min, max], passo, mostra, aoMudar }: { nome: string; dica?: string; v: number; faixa: readonly [number, number]; passo: number; mostra: (v: number) => string; aoMudar: (v: number) => void }) {
  const neon = useContext(SeletorNeon)
  return (
    <label className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3" title={dica}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>
      <input
        type="range" min={min} max={max} step={passo} value={v} data-item aria-label={dica ? `${nome} (${dica})` : nome}
        onChange={(e) => aoMudar(Number(e.target.value))}
        className={cn("h-6 w-full outline-none focus-visible:ring-2", neon ? "accent-[#3fa9bb] focus-visible:ring-[#22e2ff]" : "accent-red-600 focus-visible:ring-red-500")}
      />
      <span className="text-right text-[12px] tabular-nums text-muted-foreground">{mostra(v)}</span>
    </label>
  )
}

function Volume({ nome, v, aoMudar }: { nome: string; v: number; aoMudar: (v: number) => void }) {
  const neon = useContext(SeletorNeon)
  return (
    <label className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>
      <input
        type="range" min={0} max={100} step={5} value={Math.round(v * 100)} data-item
        onChange={(e) => aoMudar(Number(e.target.value) / 100)}
        className={cn("h-6 w-full outline-none focus-visible:ring-2", neon ? "accent-[#3fa9bb] focus-visible:ring-[#22e2ff]" : "accent-red-600 focus-visible:ring-red-500")}
      />
      <span className="text-right text-[12px] tabular-nums text-muted-foreground">{Math.round(v * 100)}</span>
    </label>
  )
}
