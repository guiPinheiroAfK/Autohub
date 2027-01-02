// A tela de Configurações em abas, no lobby e na pausa. Teclado e controle: ←→ troca de aba
// quando o foco está nelas, Enter ou ↓ entra, ↑↓ anda pelas linhas (↑ na primeira volta às abas).
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react"
import { Accessibility, Flag, Gamepad2, MonitorCog, Volume2, Wrench } from "lucide-react"
import type { NivelGrafico } from "@/game/autodash/v4/graficos"
import { type DirecaoToque, FAIXA_SENSIBILIDADE as F, type Opcoes, type TamanhoToque } from "@/game/autodash/v4/opcoes"
import { cn } from "@/lib/utils"
import { OPCAO_COMPACTA, Seletor } from "../Seletor"
import { AbaGraficos } from "./AbaGraficos"
import { useAcento } from "./acento"
import { Chave, Faixa, Linha } from "./comum"

type Aba = "graficos" | "som" | "controles" | "acessibilidade" | "dev" | "jogo"
const ABAS: { id: Aba; nome: string; Icone: typeof Flag }[] = [
  { id: "graficos", nome: "Gráficos", Icone: MonitorCog },
  { id: "som", nome: "Som", Icone: Volume2 },
  { id: "controles", nome: "Controles", Icone: Gamepad2 },
  { id: "acessibilidade", nome: "Acessibilidade", Icone: Accessibility },
  { id: "dev", nome: "Desenvolvedor", Icone: Wrench },
  { id: "jogo", nome: "Jogo", Icone: Flag },
]
const FOCAVEIS = '[data-linha], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select, [tabindex="0"]'
const CHAVE_ABA = "autodash_v4_aba_opcoes"
const lembrada = (c: string): string | null => { try { return sessionStorage.getItem(`${CHAVE_ABA}_${c}`) } catch { return null } }
const lembrar = (c: string, a: Aba) => { try { sessionStorage.setItem(`${CHAVE_ABA}_${c}`, a) } catch { /* sem armazenamento */ } }

export interface PainelProps {
  o: Opcoes
  aoMudar: (m: Partial<Opcoes>) => void
  toque: boolean
  contexto: "lobby" | "pausa"
  /**
   * `jogo`: a aba da corrida (só na pausa); `controles`: o remapeamento; `rodape`: no fim da aba;
   * `dev`: o que o modo desenvolvedor abre daqui (o tour das novidades, no lobby).
   */
  extras?: { jogo?: ReactNode; controles?: ReactNode; rodape?: ReactNode; dev?: ReactNode }
  fps?: number | null
  nivel?: NivelGrafico
  baixou?: boolean
  className?: string
}

export function PainelOpcoes({ o, aoMudar, toque, contexto, extras, fps, nivel, baixou, className }: PainelProps) {
  const a = useAcento()
  const abas = ABAS.filter((b) => b.id !== "jogo" || extras?.jogo)
  const [escolhida, setAba] = useState<string>(() => lembrada(contexto) ?? (extras?.jogo ? "jogo" : "graficos"))
  const aba = abas.find((b) => b.id === escolhida)?.id ?? abas[0].id
  const lista = useRef<HTMLDivElement>(null), conteudo = useRef<HTMLDivElement>(null)
  const trocar = (n: Aba) => { setAba(n); lembrar(contexto, n) }
  const linhas = () => [...(conteudo.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])].filter((e) => e.getClientRects().length > 0)
  const entrar = () => setTimeout(() => linhas()[0]?.focus())
  const focarAba = (n: Aba) => lista.current?.querySelector<HTMLElement>(`[data-aba="${n}"]`)?.focus()

  const nasAbas = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      const i = abas.findIndex((b) => b.id === aba) + (e.key === "ArrowRight" ? 1 : -1)
      const n = abas[(i + abas.length) % abas.length].id
      trocar(n); focarAba(n)
    } else if (e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); entrar() }
    else if (e.key === "ArrowUp") e.preventDefault()
  }
  const nasLinhas = (e: KeyboardEvent) => {
    if (e.defaultPrevented || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return
    const l = linhas(), i = l.indexOf(e.target as HTMLElement)
    if (i < 0) return
    e.preventDefault() // na faixa, ↑↓ muda de linha; o valor é no ←→
    if (e.key === "ArrowUp" && i === 0) focarAba(aba)
    else l[Math.max(0, Math.min(l.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))].focus()
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-2 sm:flex-row sm:gap-4 [@media(max-height:430px)]:sm:gap-2", className)}>
      <div
        ref={lista} role="tablist" aria-label="Seções" onKeyDown={nasAbas}
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 pb-1 [scrollbar-width:none] sm:w-40 sm:flex-col sm:overflow-x-visible sm:overflow-y-auto sm:border-r sm:border-b-0 sm:pr-2 sm:pb-0 [@media(max-height:430px)]:sm:w-[5.5rem] [@media(max-height:430px)]:sm:gap-0.5"
      >
        {abas.map(({ id, nome, Icone }) => {
          const ativa = id === aba
          return (
            <button
              key={id} type="button" role="tab" data-aba={id} data-foco={ativa || undefined} aria-selected={ativa} aria-controls="painel-opcoes" tabIndex={ativa ? 0 : -1}
              // o A do controle vira um clique sem ponteiro (detail 0): escolhe e entra na aba
              onClick={(e) => { trocar(id); if (e.detail === 0) entrar() }}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-semibold",
                // celular em pé: ícone em cima e as abas dividindo a largura, para caberem todas
                "max-sm:flex-auto max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:px-1 max-sm:py-1 max-sm:text-[10px]",
                "[@media(max-height:430px)]:sm:flex-col [@media(max-height:430px)]:sm:gap-0.5 [@media(max-height:430px)]:sm:px-0.5 [@media(max-height:430px)]:sm:py-1 [@media(max-height:430px)]:sm:text-[10px]",
                a.foco, "focus-visible:ring-offset-0! focus-visible:ring-inset",
                ativa ? a.escolhida : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
              )}
            >
              <Icone className="size-4 shrink-0" style={ativa ? { color: a.cor } : undefined} />
              {nome}
            </button>
          )
        })}
      </div>
      {/* a `key` volta a rolagem ao topo quando a aba muda */}
      <div key={aba} ref={conteudo} id="painel-opcoes" role="tabpanel" aria-label={ABAS.find((b) => b.id === aba)!.nome} onKeyDown={nasLinhas} className="min-h-0 min-w-0 flex-1 overflow-y-auto px-1 py-0.5 [overscroll-behavior:contain]">
        {aba === "graficos" && <AbaGraficos o={o} aoMudar={aoMudar} toque={toque} pausa={contexto === "pausa"} nivel={nivel} fps={fps} baixou={baixou} />}
        {aba === "som" && (
          <div className="divide-y divide-white/10">
            <Volume nome="Geral" dica="Tudo junto." v={o.geral} aoMudar={(geral) => aoMudar({ geral })} />
            <Volume nome="Motores" dica="O seu e o dos rivais." v={o.motor} aoMudar={(motor) => aoMudar({ motor })} />
            <Volume nome="Efeitos" dica="Pneus, batidas e avisos." v={o.efeitos} aoMudar={(efeitos) => aoMudar({ efeitos })} />
            <Volume nome="Música" dica="A do lobby e a da abertura." v={o.musica} aoMudar={(musica) => aoMudar({ musica })} />
          </div>
        )}
        {aba === "controles" && (
          <div className="divide-y divide-white/10">
            {toque && (
              <>
                <Linha nome="Direção" dica={o.direcao === "inclinar" ? "Gire o celular como um volante." : o.direcao === "volante" ? "Encoste o dedo e arraste para o lado." : "Dois botões de seta."}>
                  <Seletor<DirecaoToque>
                    semRotulo nome="Direção" valor={o.direcao} aoMudar={(direcao) => aoMudar({ direcao })} classeOpcao={OPCAO_COMPACTA}
                    opcoes={[{ valor: "botoes", rotulo: "Setas" }, { valor: "volante", rotulo: "Volante" }, { valor: "inclinar", rotulo: "Inclinar" }]}
                  />
                </Linha>
                <Linha nome="Botões" dica="O tamanho deles na tela.">
                  <Seletor<TamanhoToque>
                    semRotulo nome="Botões" valor={o.tamanho} aoMudar={(tamanho) => aoMudar({ tamanho })} classeOpcao={OPCAO_COMPACTA}
                    opcoes={[{ valor: "pequeno", rotulo: "Pequenos" }, { valor: "normal", rotulo: "Normais" }, { valor: "grande", rotulo: "Grandes" }]}
                  />
                </Linha>
                <Chave nome="Vibração" dica="Um tranco curto na batida." ligado={o.vibrar} aoMudar={(vibrar) => aoMudar({ vibrar })} />
              </>
            )}
            <Faixa nome="Sensibilidade" dica="Quão rápido a direção vira." v={o.sensibilidade} faixa={F.sensibilidade} passo={0.05} mostra={(v) => `${Math.round(v * 100)}%`} aoMudar={(sensibilidade) => aoMudar({ sensibilidade })} />
            <Faixa nome="Zona morta" dica="Folga do analógico no centro." v={o.zonaMorta} faixa={F.zonaMorta} passo={0.01} mostra={(v) => `${Math.round(v * 100)}%`} aoMudar={(zonaMorta) => aoMudar({ zonaMorta })} />
            <Faixa nome="Analógico" dica="Maior: mais fino no meio." v={o.curva} faixa={F.curva} passo={0.1} mostra={(v) => v.toFixed(1)} aoMudar={(curva) => aoMudar({ curva })} />
            <Faixa nome="Gatilhos" dica="Maior: mais fino no começo." v={o.gatilho} faixa={F.gatilho} passo={0.1} mostra={(v) => v.toFixed(1)} aoMudar={(gatilho) => aoMudar({ gatilho })} />
            {extras?.controles && <div className="overflow-x-auto pt-3">{extras.controles}</div>}
          </div>
        )}
        {aba === "acessibilidade" && (
          <div className="divide-y divide-white/10">
            <Chave nome="Câmera calma" dica="Sem tremida, sem inclinar nas curvas e sem abrir a visão com a velocidade." ligado={o.calma} aoMudar={(calma) => aoMudar({ calma })} />
            <Chave nome="Letras com contorno" dica="Contorno nas letras do painel da corrida." ligado={o.contraste} aoMudar={(contraste) => aoMudar({ contraste })} />
            <Chave nome="Cores para daltônico" dica="Azul no lugar do verde e laranja no lugar do vermelho." ligado={o.daltonico} aoMudar={(daltonico) => aoMudar({ daltonico })} />
            <Chave nome="Legendas" dica="Posição, última volta, infração, buzina, sirene, box e batida aparecem escritos." ligado={o.legendas} aoMudar={(legendas) => aoMudar({ legendas })} />
          </div>
        )}
        {aba === "dev" && (
          <div className="divide-y divide-white/10">
            <Chave nome="Modo desenvolvedor" dica="Libera as ferramentas de teste. Ligado, o online fica bloqueado." ligado={o.dev} aoMudar={(dev) => aoMudar({ dev })} />
            {o.dev && (
              <div className="flex flex-col gap-2 py-3 text-[12px] text-muted-foreground">
                <p>Na corrida (teclado):</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  {FERRAMENTAS_DEV.map(([k, t]) => (
                    <div key={k} className="contents"><dt className="font-mono text-foreground">{k}</dt><dd>{t}</dd></div>
                  ))}
                </dl>
                {contexto === "lobby" && (
                  <p className="flex flex-wrap gap-x-3 gap-y-1">
                    <a href="/autodash/v4/graficos" className="font-semibold text-foreground underline-offset-2 hover:underline">Estudo dos gráficos</a>
                    <a href="/autodash/v4/sonda" className="font-semibold text-foreground underline-offset-2 hover:underline">Sonda de conexão</a>
                  </p>
                )}
                {extras?.dev}
              </div>
            )}
          </div>
        )}
        {aba === "jogo" && <div className="divide-y divide-white/10">{extras?.jogo}</div>}
        {extras?.rodape && <div className="mt-3 border-t border-white/10 pt-3">{extras.rodape}</div>}
      </div>
    </div>
  )
}

/** As teclas que o modo desenvolvedor libera na corrida (jogo-entrada.ts). */
const FERRAMENTAS_DEV: [string, string][] = [
  ["F4", "medidor de FPS (também na abertura)"],
  ["F6", "barra do tour das novidades"],
  ["F7", "bancada do carro (as voltas não valem)"],
  ["F8", "vitrine das animações"],
  ["F9", "demonstração do bot (pista livre)"],
]

function Volume({ nome, dica, v, aoMudar }: { nome: string; dica: string; v: number; aoMudar: (v: number) => void }) {
  return <Faixa nome={nome} dica={dica} v={Math.round(v * 100)} faixa={[0, 100]} passo={5} mostra={String} aoMudar={(n) => aoMudar(n / 100)} />
}
