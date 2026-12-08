import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Flag, Gamepad2, KeyRound, Keyboard, Paintbrush, Radio, Trophy, Users } from "lucide-react"
import { CARROS, CARRO_PADRAO, CLASSES } from "@/game/autodash/v4/carros"
import { type Escolhas, cartao, gravarEscolhas, hex, km, lerEscolhas, miniatura, recordeDrift, recordeTransito, tempo } from "@/game/autodash/v4/lobby"
import { CORRIDA, VOLTAS_CORRIDA } from "@/game/autodash/v4/corrida"
import { NOME_TRASEIRA, TRASEIRAS } from "@/game/autodash/v4/drift"
import { HORAS } from "@/game/autodash/v4/hora"
import { PISTAS } from "@/game/autodash/v4/pista"
import { NIVEIS, NOME_NIVEL, type Nivel } from "@/game/autodash/v4/ritmo"
import { POSICOES_LARGADA, QUANTOS_RIVAIS } from "@/game/autodash/v4/rivais"
import { CAMERAS } from "@/game/autodash/v4/salvos"
import { PINTURAS, lerVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { Comandos } from "./Comandos"
import { Controles } from "./Controles"
import { Garagem } from "./Garagem"
import { Janela } from "./Janela"
import { Bolinha } from "./Bolinha"
import { Recordes } from "./Recordes"
import { Seletor } from "./Seletor"

const AMBIENTE: Record<string, string> = { dia: "dia claro", serra: "morro · tarde", porto: "rua · noite", litoral: "praia · pôr do sol" }
/** Contra o relógio, os três níveis de rivais, o Trânsito (estudo 10-trafego.md) e o Drift (drift.ts). */
type Modo = Nivel | null | "transito" | "drift"
const NOME_LARGADA = { sorteio: "Sorteio", pole: "Pole", meio: "Meio", ultimo: "Último" } as const
const MODOS: Modo[] = [null, ...NIVEIS, "transito", "drift"]
const DICA_TRASEIRA = {
  presa: "Segura mais: sai de lado só com o freio de mão e gás firme. Para quem já pegou o jeito.",
  media: "O meio-termo, bom para começar: sai de lado no freio de mão e segura no gás.",
  solta: "Sai de lado com pouco; segurar é com você.",
} as const

/**
 * Lobby da V4 (estudo 03-lobby.md): uma tela, a última escolha já marcada e o foco em
 * CORRER. Cada troca grava na hora as chaves que o jogo lê (salvos.ts); CORRER grava de
 * novo e só então a página cria o jogo.
 */
export function Lobby({ aoCorrer, aoTutorial, aoArrancada }: { aoCorrer: () => void; aoTutorial?: () => void; aoArrancada?: () => void }) {
  const [e, setE] = useState<Escolhas>(lerEscolhas)
  const [janela, setJanela] = useState<"recordes" | "comandos" | "controles" | "garagem" | null>(null)
  const linhas = useRef<(HTMLElement | null)[]>([])
  const correr = useRef<HTMLButtonElement>(null)

  useEffect(() => { correr.current?.focus() }, [])
  // depois que o <dialog> fecha (ele devolve o foco a quem o abriu)
  const focarCorrer = () => setTimeout(() => correr.current?.focus(), 0)

  const mudar = (parcial: Partial<Escolhas>) => setE((a) => {
    const n = { ...a, ...parcial }
    if (parcial.carro && parcial.carro !== a.carro) n.pintura = lerVisual(parcial.carro).pintura
    gravarEscolhas(n)
    return n
  })
  const ir = () => { gravarEscolhas(e); aoCorrer() }

  const cartoes = useMemo(() => PISTAS.map((p) => ({ def: p, mini: miniatura(p), info: cartao(p.id, e.carro) })), [e.carro])
  const carro = CARROS.find((c) => c.id === e.carro) ?? CARRO_PADRAO
  const recTransito = useMemo(() => recordeTransito(e.pista, e.carro), [e.pista, e.carro])
  const recDrift = useMemo(() => recordeDrift(e.pista, e.carro), [e.pista, e.carro])
  /** Trânsito, Drift e pista livre andam sem rivais: os seletores dos rivais ficam desligados. */
  const semRivais = e.transito || e.drift || e.rivais === null
  const acerto = carro.acertos.find((a) => a.id === e.acerto) ?? carro.acertos[0]
  const pistaSempreNoite = PISTAS.find((p) => p.id === e.pista)?.ambiente === "porto"

  const trocarPista = (d: number) => {
    const i = PISTAS.findIndex((p) => p.id === e.pista)
    mudar({ pista: PISTAS[(i + d + PISTAS.length) % PISTAS.length].id })
  }
  /** ↑↓ move entre as linhas; Enter corre de qualquer linha. */
  const navegar = (k: number) => (ev: KeyboardEvent<HTMLElement>) => {
    const alvo = ev.key === "ArrowUp" ? k - 1 : ev.key === "ArrowDown" ? k + 1 : null
    if (alvo !== null) {
      ev.preventDefault()
      const l = linhas.current
      ;(alvo >= l.length ? correr.current : l[Math.max(0, alvo)])?.focus()
    } else if (ev.key === "Enter") { ev.preventDefault(); ir() }
  }
  const linha = (k: number) => (el: HTMLElement | null) => { linhas.current[k] = el }

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden font-sans text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-4 py-3 lg:px-6">
        <Flag className="size-5 text-red-400" />
        <h1 className="font-display text-[17px] font-bold">AutoDash 3D <span className="font-medium text-muted-foreground">· protótipo</span></h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Botao onClick={() => setJanela("garagem")}><Paintbrush className="size-4" /> Garagem</Botao>
          <Botao onClick={() => setJanela("comandos")}><Keyboard className="size-4" /> Como jogar</Botao>
          <Botao onClick={() => setJanela("controles")}><Gamepad2 className="size-4" /> Controles</Botao>
          <Botao onClick={() => setJanela("recordes")}><Trophy className="size-4" /> Recordes</Botao>
          {/* fase E (decisão C5): o desafio, a sonda e a sala moram na tela de amigos */}
          <Link to="/autodash/v4/amigos" className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500"><Users className="size-4" /> Amigos</Link>
          {/* sala ao vivo: com a API, a chave é o código; sem ela, convite por copiar e colar */}
          <Link to="/autodash/v4/sala" className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500"><Radio className="size-4" /> Criar sala</Link>
          <Link to="/autodash/v4/sala?entrar" className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500"><KeyRound className="size-4" /> Entrar com chave</Link>
          <Link to="/autodash" className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500">
            <ArrowLeft className="size-4" /> AutoDash
          </Link>
        </div>
      </header>

      {/* no PC a página tem a altura da janela: o que não cabe rola aqui, com o cabeçalho parado */}
      <main className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-cols-1 gap-x-8 gap-y-6 px-4 py-4 lg:grid-cols-[1.05fr_1fr] lg:overflow-y-auto lg:px-6">
        <section className="flex min-h-0 flex-col gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Pista</span>
          <div
            ref={linha(0)}
            role="radiogroup"
            aria-label="Pista"
            tabIndex={0}
            onKeyDown={(ev) => {
              if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); trocarPista(ev.key === "ArrowRight" ? 1 : -1) } else navegar(0)(ev)
            }}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 rounded-2xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500"
          >
            {cartoes.map(({ def, mini, info }) => {
              const ativa = def.id === e.pista
              return (
                <button
                  key={def.id}
                  type="button"
                  role="radio"
                  aria-checked={ativa}
                  tabIndex={-1}
                  onClick={() => mudar({ pista: def.id })}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border p-3 text-left transition-colors",
                    ativa ? "border-red-500/60 bg-red-500/10" : "border-border bg-surface hover:border-border-strong",
                  )}
                >
                  <svg viewBox={`-60 -60 ${mini.largura + 120} ${mini.altura + 120}`} className="h-28 w-full" aria-hidden>
                    <path d={mini.caminho} fill="none" stroke={ativa ? "#ef4444" : "var(--muted-foreground)"} strokeWidth={Math.max(mini.largura, mini.altura) / 45} strokeLinejoin="round" />
                  </svg>
                  <div>
                    <div className="font-display text-[15px] font-bold">{def.nome}</div>
                    <div className="text-[12px] text-muted-foreground">
                      {km(mini.comprimento)} · {AMBIENTE[def.ambiente ?? "dia"] ?? def.ambiente}{mini.desnivel > 1 ? ` · ${Math.round(mini.desnivel)} m de desnível` : " · plana"}
                    </div>
                  </div>
                  <div className="text-[13px]">
                    <div className="flex items-center gap-1.5 tabular-nums">
                      <Bolinha medalha={info.tem} />
                      {info.melhor === null ? <span className="text-muted-foreground">sem volta com o {carro.nome}</span> : (
                        <span>
                          <span className="font-semibold">{tempo(info.melhor)}</span>
                          {info.tem && <span className="text-muted-foreground"> · {info.tem}</span>}
                          {info.com && <span className="text-muted-foreground"> · {info.com}</span>}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-muted-foreground tabular-nums">
                      {info.proxima && info.alvo !== null
                        ? <>Meta {info.proxima} {tempo(info.alvo)}{info.falta !== null && <> · faltam {info.falta.toFixed(2).replace(".", ",")} s</>}</>
                        : info.tem === "ouro" ? "Ouro: o piloto automático ficou para trás" : "sem metas para este carro"}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          <Seletor
            ref={linha(1)}
            nome="Modo"
            valor={(e.transito ? "transito" : e.drift ? "drift" : e.rivais) as Modo}
            aoMudar={(v) => mudar(v === "transito" ? { transito: true, drift: false } : v === "drift" ? { transito: false, drift: true } : { transito: false, drift: false, rivais: v })}
            aoNavegar={navegar(1)}
            opcoes={MODOS.map((m) => ({ valor: m, rotulo: m === null ? "Contra o relógio" : m === "transito" ? "Trânsito" : m === "drift" ? "Drift" : `Rivais ${NOME_NIVEL[m]}` }))}
            dica={e.transito
              ? `3 voltas no meio de carros de rua: passe raspando e mais rápido para somar QUASE em combo; encostar zera o combo.${recTransito !== null ? ` Recorde: ${recTransito.toLocaleString("pt-BR")} pontos.` : ""}`
              : e.drift
              ? `3 voltas sozinho: ande de lado (freio de mão e gás) para somar pontos; a sequência entra quando o carro endireita, e muro, grama ou rodar perdem tudo. Sem controle de tração.${recDrift !== null ? ` Recorde: ${recDrift.toLocaleString("pt-BR")} pontos.` : ""}`
              : e.rivais === null ? "Pista livre: você, o cronômetro e o fantasma." : `${e.quantos} rivais, pedidos em tempo contra o seu recorde. A volta com toque também vale.`}
          />
          {/* corrida no jeito do kart (corrida.ts): classificação, grade e N voltas */}
          <Seletor
            ref={linha(2)}
            nome="Voltas"
            valor={e.voltas}
            aoMudar={(v) => mudar({ voltas: v })}
            aoNavegar={navegar(2)}
            opcoes={VOLTAS_CORRIDA.map((n) => ({ valor: n, rotulo: n ? `${n} voltas` : "Livre" }))}
            classeOpcao="px-2.5 py-1 text-[12px]"
            desligado={semRivais ? "Só com rivais." : undefined}
            dica={semRivais ? undefined : e.voltas
              ? `${CORRIDA.classificacao} voltas sozinho valem a classificação: a melhor válida põe você na grade. Depois, ${e.voltas} voltas; cada corte de caminho soma ${CORRIDA.penalidade} s.`
              : "Sem fim: os rivais andam enquanto você quiser."}
          />
          {/* grade parada (estudo 12): onde o jogador larga entre os rivais */}
          {e.drift ? (
            <Seletor
              ref={linha(3)}
              nome="Traseira (drift)"
              valor={e.traseira}
              aoMudar={(v) => mudar({ traseira: v })}
              aoNavegar={navegar(3)}
              opcoes={TRASEIRAS.map((t) => ({ valor: t, rotulo: NOME_TRASEIRA[t] }))}
              classeOpcao="px-2.5 py-1 text-[12px]"
              dica={DICA_TRASEIRA[e.traseira]}
            />
          ) : (
            <Seletor
              ref={linha(3)}
              nome="Largada"
              valor={e.largada}
              aoMudar={(v) => mudar({ largada: v })}
              aoNavegar={navegar(3)}
              opcoes={POSICOES_LARGADA.map((p) => ({ valor: p, rotulo: NOME_LARGADA[p] }))}
              classeOpcao="px-2.5 py-1 text-[12px]"
              desligado={semRivais ? "Só com rivais." : e.voltas ? "Na corrida, a classificação decide." : undefined}
              dica={semRivais || e.voltas ? undefined : "Todos largam parados na grade; ninguém sai antes do verde."}
            />
          )}
          <Seletor
            ref={linha(4)}
            nome="Rivais na pista"
            valor={e.quantos}
            aoMudar={(v) => mudar({ quantos: v })}
            aoNavegar={navegar(4)}
            opcoes={QUANTOS_RIVAIS.map((n) => ({ valor: n, rotulo: String(n) }))}
            classeOpcao="px-2.5 py-1 text-[12px]"
            desligado={semRivais ? "Só com rivais." : undefined}
          />
        </section>

        <section className="flex min-h-0 flex-col gap-2.5">
          <Seletor
            ref={linha(5)}
            nome="Carro"
            valor={e.carro}
            aoMudar={(v) => mudar({ carro: v })}
            aoNavegar={navegar(5)}
            opcoes={CARROS.map((c) => ({ valor: c.id, rotulo: <span className="font-display font-semibold">{c.nome}</span> }))}
            dica={`${CLASSES[carro.classe].nome} · ${carro.resumo}`}
          />
          <Seletor
            ref={linha(6)}
            nome="Acerto"
            valor={acerto.id}
            aoMudar={(v) => mudar({ acerto: v })}
            aoNavegar={navegar(6)}
            opcoes={carro.acertos.map((a) => ({ valor: a.id, rotulo: a.nome, titulo: a.resumo }))}
            classeOpcao="px-2.5 py-1 text-[12px]"
            dica={acerto.resumo}
          />
          <Seletor
            ref={linha(7)}
            nome="Pintura"
            valor={e.pintura}
            aoMudar={(v) => mudar({ pintura: v })}
            aoNavegar={navegar(7)}
            opcoes={PINTURAS.map((p, i) => ({
              valor: i,
              titulo: p.nome,
              rotulo: <span className="block size-5 rounded-full border border-black/30" style={{ background: hex(p.corpo), boxShadow: `inset -5px -5px 0 ${hex(p.detalhe)}` }}><span className="sr-only">{p.nome}</span></span>,
            }))}
            classeOpcao="rounded-full p-1"
            dica={<>{PINTURAS[e.pintura]?.nome} · rodas, acabamento e aerofólio na <button type="button" tabIndex={-1} onClick={() => setJanela("garagem")} className="underline underline-offset-2 hover:text-foreground">Garagem</button></>}
          />
          <Seletor
            ref={linha(8)}
            nome="Câmera"
            valor={e.camera}
            aoMudar={(v) => mudar({ camera: v })}
            aoNavegar={navegar(8)}
            opcoes={CAMERAS.map((c, i) => ({ valor: i, rotulo: c }))}
          />
          <Seletor
            ref={linha(9)}
            nome="Câmbio"
            valor={e.embreagem ? "embreagem" : e.sequencial ? "sequencial" : "automatico"}
            aoMudar={(v) => mudar({ sequencial: v !== "automatico", embreagem: v === "embreagem" })}
            aoNavegar={navegar(9)}
            opcoes={[{ valor: "automatico", rotulo: "Automático" }, { valor: "sequencial", rotulo: "Sequencial" }, { valor: "embreagem", rotulo: "Manual com embreagem" }]}
          />
          {/* hora e névoa (hora.ts): só desenho; recorde e medalha valem igual */}
          <Seletor
            ref={linha(10)}
            nome="Hora"
            valor={e.hora}
            aoMudar={(v) => mudar({ hora: v })}
            aoNavegar={navegar(10)}
            opcoes={HORAS.map((h) => ({ valor: h.id, rotulo: h.nome }))}
            classeOpcao="px-2.5 py-1 text-[12px]"
            desligado={pistaSempreNoite ? "A Rua do Porto é sempre à noite." : undefined}
          />
          <Seletor
            ref={linha(11)}
            nome="Névoa"
            valor={e.nevoa}
            aoMudar={(v) => mudar({ nevoa: v })}
            aoNavegar={navegar(11)}
            opcoes={[{ valor: false, rotulo: "Sem névoa" }, { valor: true, rotulo: "Névoa leve" }]}
            classeOpcao="px-2.5 py-1 text-[12px]"
            dica={e.nevoa ? "O fim das retas some na névoa; a física não muda." : undefined}
          />

          <div className="mt-auto flex flex-col items-stretch gap-2 pt-2">
            <button
              ref={correr}
              type="button"
              onClick={ir}
              onKeyDown={(ev) => {
                if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); trocarPista(ev.key === "ArrowRight" ? 1 : -1) }
                else if (ev.key === "ArrowUp") { ev.preventDefault(); linhas.current[linhas.current.length - 1]?.focus() }
              }}
              className="flex items-center justify-between rounded-2xl bg-red-600 px-6 py-4 text-white shadow-lg shadow-red-900/30 outline-none ring-offset-2 ring-offset-background transition-colors hover:bg-red-500 focus:ring-4 focus:ring-red-400"
            >
              <span className="font-display text-xl font-bold tracking-wide">CORRER</span>
              <span className="text-[13px] text-white/80">
                {PISTAS.find((p) => p.id === e.pista)?.nome} · <kbd className="font-mono">Enter</kbd>
              </span>
            </button>
            {/* os modos à parte (dono, 08/12: "os botões estão amontoados"): cartões lado a lado */}
            {(aoTutorial || aoArrancada) && (
              <div className="grid grid-cols-2 gap-2">
                {aoArrancada && (
                  <ModoExtra
                    titulo="Arrancada"
                    texto="402 m lado a lado com um rival"
                    cor="amber"
                    onClick={() => { gravarEscolhas(e); aoArrancada() }}
                  />
                )}
                {aoTutorial && (
                  <ModoExtra
                    titulo="Tutorial de drift"
                    texto="zerinho, entrar de lado e segurar"
                    cor="fuchsia"
                    onClick={() => { gravarEscolhas(e); aoTutorial() }}
                  />
                )}
              </div>
            )}
            <p className="text-center text-[12px] text-muted-foreground [@media(pointer:coarse)]:hidden">
              ↑ ↓ muda de linha · ← → muda a opção (em CORRER, a pista) · Enter corre · as teclas do jogo seguem valendo na corrida
            </p>
          </div>
        </section>
      </main>

      {janela === "garagem" && <Garagem carro={e.carro} aoFechar={() => { setJanela(null); setE(lerEscolhas()); focarCorrer() }} />}
      {janela === "recordes" && <Recordes aoFechar={() => { setJanela(null); focarCorrer() }} />}
      {janela === "controles" && (
        <Janela titulo="Controles" aoFechar={() => { setJanela(null); focarCorrer() }} className="w-[min(46rem,94vw)]">
          <Controles />
        </Janela>
      )}
      {janela === "comandos" && (
        <Janela titulo="Como jogar" aoFechar={() => { setJanela(null); focarCorrer() }} className="w-[min(44rem,94vw)]">
          <Comandos />
          <p className="mt-3 text-[12px] text-muted-foreground">Use teclado ou controle. No celular aparecem botões na tela: ◀ ▶ para virar, GÁS e FREIO, e pausa, câmera e resgate no alto.</p>
        </Janela>
      )}
    </div>
  )
}

/** Cartão de um modo à parte (arrancada, tutorial): título e uma linha, no carro escolhido. */
function ModoExtra({ titulo, texto, cor, onClick }: { titulo: string; texto: string; cor: "amber" | "fuchsia"; onClick: () => void }) {
  const tom = cor === "amber"
    ? "border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200"
    : "border-fuchsia-400/35 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-fuchsia-200"
  return (
    <button type="button" onClick={onClick} className={cn("flex flex-col items-start gap-0.5 rounded-xl border px-3.5 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-500", tom)}>
      <span className="font-display text-[15px] font-bold tracking-wide">{titulo}</span>
      <span className="text-[12px] text-foreground/70">{texto}</span>
    </button>
  )
}

function Botao({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-red-500">
      {children}
    </button>
  )
}
