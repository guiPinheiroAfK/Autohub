import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { AlertTriangle, CircleDot, HardHat, Paintbrush, Sticker, Wrench } from "lucide-react"
import { leituraPintura } from "@/game/autodash/cosmetic/contraste"
import { CARRO_PADRAO, GARAGEM } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import { PELES, type VisualPiloto, lerPiloto, salvarPiloto } from "@/game/autodash/v4/traje"
import { ACABAMENTOS, ADESIVOS, AROS, ASAS, CAPOS, CORES_ARO, CREDITOS_MALHA, EQUIPES, FORMAS, KITS, NUMEROS, PINTURAS, PRONTOS, type VisualCarro, coresDe, equipeDe, lerVisual, salvarVisual } from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { NomeCarro } from "./FichaCarro"
import { Janela } from "./Janela"
import { PreviaCarro } from "./PreviaCarro"
import { BOTAO_FORTE } from "./estilo"
import { Seletor } from "./Seletor"

const Bola = ({ cor, nome }: { cor: number; nome: string }) => (
  <span className="block size-5 rounded-full border border-black/30" style={{ background: hex(cor) }}><span className="sr-only">{nome}</span></span>
)

const ABAS = [
  { id: "pintura", nome: "Pintura", Icone: Paintbrush },
  { id: "rodas", nome: "Rodas", Icone: CircleDot },
  { id: "carroceria", nome: "Carroceria", Icone: Wrench },
  { id: "adesivos", nome: "Adesivos", Icone: Sticker },
  { id: "piloto", nome: "Piloto", Icone: HardHat },
] as const
type Aba = (typeof ABAS)[number]["id"]

/** Uma linha da aba: o seletor já com o ref e a navegação dela. */
type Linha = (ref: (el: HTMLElement | null) => void, aoNavegar: (ev: KeyboardEvent<HTMLElement>) => void) => ReactNode

/**
 * Garagem (estudo 02, passo 3; 11/12, lobby novo): o carro grande no palco e a receita em
 * quatro abas, como numa oficina de jogo de corrida. Cada troca grava na hora (visual.ts) e o
 * carro da prévia é remontado. Nada daqui muda a física (decisão C2).
 * Teclado: a fila das abas é a primeira linha (← → troca a aba), ↑ ↓ anda nas linhas da aba,
 * Enter fecha.
 */
export function Garagem({ carro: idCarro, aoFechar }: { carro: string; aoFechar: () => void }) {
  const carro = GARAGEM.find((c) => c.id === idCarro) ?? CARRO_PADRAO
  const [v, setV] = useState<VisualCarro>(() => lerVisual(carro.id))
  const [aba, setAba] = useState<Aba>("pintura")
  // o traje é do jogador, não do carro (traje.ts): vale em qualquer carro
  const [piloto, setPiloto] = useState<VisualPiloto>(() => lerPiloto())
  const vestir = (p: Partial<VisualPiloto>) => setPiloto((a) => {
    const n = { ...a, ...p }
    salvarPiloto(n)
    return n
  })
  const linhas = useRef<(HTMLElement | null)[]>([])
  const pronto = useRef<HTMLButtonElement>(null)

  useEffect(() => { linhas.current[0]?.focus() }, [])

  const mudar = (p: Partial<VisualCarro>) => setV((a) => {
    const n = { ...a, ...p }
    salvarVisual(carro.id, n)
    return n
  })

  const equipe = equipeDe(v)
  const corpo = coresDe(v).corpo
  const contraste = leituraPintura(hex(corpo), 1)
  const prontoAtual = PRONTOS.findIndex((p) => (Object.keys(p.visual) as (keyof typeof p.visual)[]).every((k) => p.visual[k] === v[k]))

  const conteudo: Record<Aba, Linha[]> = {
    pintura: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Prontos" valor={prontoAtual}
        aoMudar={(i) => { if (i >= 0) mudar(PRONTOS[i].visual) }}
        opcoes={PRONTOS.map((p, i) => ({ valor: i, rotulo: p.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Equipe" valor={v.equipe} aoMudar={(i) => mudar({ equipe: i })}
        opcoes={[
          { valor: -1, rotulo: "Nenhuma" },
          ...EQUIPES.map((q, i) => ({ valor: i, titulo: q.nome, rotulo: <span className="inline-flex items-center gap-1.5"><Bola cor={q.corpo} nome="" /><Bola cor={q.detalhe} nome="" />{q.nome}</span> })),
        ]}
        dica={equipe ? `${equipe.nome} · patrocínio: ${equipe.patrocinios.join(" e ")}. A equipe manda nas cores e na lateral.` : "Pinturas de equipe, como na F1 (todas inventadas)"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Cor" valor={v.pintura} aoMudar={(i) => mudar({ pintura: i, equipe: -1 })}
        classeOpcao="rounded-full p-1"
        opcoes={PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> }))}
        dica={contraste.nota === "some" || contraste.nota === "fraca"
          ? <span className="inline-flex items-center gap-1 text-amber"><AlertTriangle className="size-3.5" /> {equipe?.nome ?? PINTURAS[v.pintura].nome}: {contraste.nota === "some" ? "quase some" : "pouco contraste"} contra o asfalto ({contraste.razao.toFixed(1).replace(".", ",")}:1); as lanternas e a sombra ajudam</span>
          : `${equipe ? `Cor da ${equipe.nome}` : PINTURAS[v.pintura].nome} · V troca a cor na pista`} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Detalhe" valor={v.detalhe} aoMudar={(i) => mudar({ detalhe: i, equipe: -1 })}
        classeOpcao="rounded-full p-1"
        opcoes={[
          { valor: -1, titulo: "O par da cor", rotulo: <span className="block px-1.5 text-[11px] leading-5">par</span> },
          ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
        ]}
        dica="Faixa, asa e retrovisores" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Acabamento" valor={v.acabamento} aoMudar={(a) => mudar({ acabamento: a })}
        opcoes={ACABAMENTOS.map((a) => ({ valor: a.id, rotulo: a.nome }))} />,
    ],
    rodas: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Rodas" valor={v.aro} aoMudar={(i) => mudar({ aro: i })}
        opcoes={AROS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Cor do aro" valor={v.corAro} aoMudar={(i) => mudar({ corAro: i })}
        classeOpcao="rounded-full p-1"
        opcoes={CORES_ARO.map((c, i) => ({ valor: i, titulo: c.nome, rotulo: <Bola cor={c.cor} nome={c.nome} /> }))}
        dica={CORES_ARO[v.corAro].nome} />,
    ],
    carroceria: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Aerofólio" valor={v.asa} aoMudar={(i) => mudar({ asa: i })}
        opcoes={ASAS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Bodykit" valor={v.kit} aoMudar={(i) => mudar({ kit: i })}
        opcoes={KITS.map((k, i) => ({ valor: i, rotulo: k.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Capô" valor={v.capo} aoMudar={(i) => mudar({ capo: i })}
        opcoes={CAPOS.map((c, i) => ({ valor: i, rotulo: c.nome }))} />,
    ],
    adesivos: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Adesivo" valor={v.adesivo} aoMudar={(i) => mudar({ adesivo: i, equipe: -1 })}
        opcoes={ADESIVOS.map((a, i) => ({ valor: i, rotulo: a.nome }))} dica="Na cor do detalhe (as chamas têm as delas)" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Número" valor={(NUMEROS as readonly number[]).includes(v.numero) ? v.numero : 0} aoMudar={(n) => mudar({ numero: n })}
        classeOpcao="min-w-8 justify-center"
        opcoes={NUMEROS.map((n) => ({ valor: n as number, rotulo: n ? String(n) : "Sem" }))} />,
    ],
    piloto: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Macacão" valor={piloto.macacao} aoMudar={(i) => vestir({ macacao: i })}
        classeOpcao="rounded-full p-1"
        opcoes={[
          { valor: -1, titulo: "A cor do carro", rotulo: <span className="block px-1.5 text-[11px] leading-5">carro</span> },
          ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
        ]}
        dica={piloto.macacao >= 0 ? `${PINTURAS[piloto.macacao].nome} · o boné vai na cor do detalhe` : "De fábrica: na cor do carro, com o boné na do detalhe"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Pele" valor={piloto.pele} aoMudar={(i) => vestir({ pele: i })}
        classeOpcao="rounded-full p-1"
        opcoes={PELES.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.cor} nome={p.nome} /> }))}
        dica={`${PELES[piloto.pele].nome} · o piloto está ao lado do carro, e sobe assim no pódio`} />,
    ],
  }
  const atuais = conteudo[aba]
  // a linha 0 é a fila das abas; as da aba vêm depois; PRONTO fecha a fila
  const total = atuais.length + 1
  const navegar = (k: number) => (ev: KeyboardEvent<HTMLElement>) => {
    const alvo = ev.key === "ArrowUp" ? k - 1 : ev.key === "ArrowDown" ? k + 1 : null
    if (alvo !== null) {
      ev.preventDefault()
      ;(alvo >= total ? pronto.current : linhas.current[Math.max(0, alvo)])?.focus()
    } else if (ev.key === "Enter") { ev.preventDefault(); aoFechar() }
  }
  const linha = (k: number) => (el: HTMLElement | null) => { linhas.current[k] = el }
  const trocarAba = (d: number) => {
    const i = ABAS.findIndex((a) => a.id === aba)
    setAba(ABAS[(i + d + ABAS.length) % ABAS.length].id)
  }

  return (
    <Janela titulo={<>Garagem <span className="font-medium text-muted-foreground">· {carro.nome}</span></>} aoFechar={aoFechar} className="w-[min(84rem,97vw)]">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-2xl ring-1 ring-border">
            <PreviaCarro def={carro.def} visual={v} piloto={piloto} rotulo={`Prévia do ${carro.nome} girando`} className="aspect-[16/10] rounded-none" />
            <NomeCarro carro={carro} className="pointer-events-none absolute left-0 top-0 p-4 sm:p-5" />
          </div>
          <p className="text-[12px] text-muted-foreground">Arraste para girar. Só o desenho muda: a física do carro é a mesma.</p>
          <CreditoDaMalha forma={v.forma} />
        </div>

        <div className="flex min-h-0 flex-col gap-3">
          <div
            ref={linha(0)}
            role="tablist"
            aria-label="Partes do carro"
            tabIndex={0}
            onKeyDown={(ev) => {
              if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); trocarAba(ev.key === "ArrowRight" ? 1 : -1) } else navegar(0)(ev)
            }}
            className="grid grid-cols-5 gap-1 rounded-xl bg-surface-2 p-1 outline-none ring-1 ring-inset ring-border ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500"
          >
            {ABAS.map((a) => {
              const ativa = a.id === aba
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  tabIndex={-1}
                  onClick={() => setAba(a.id)}
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-[10.5px] font-semibold tracking-tight transition sm:px-2 sm:text-[12px] sm:tracking-normal",
                    ativa ? "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-md shadow-red-950/40" : "text-muted-foreground hover:bg-surface hover:text-foreground",
                  )}
                >
                  <a.Icone className="size-4" />
                  {a.nome}
                </button>
              )
            })}
          </div>

          <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)!.nome} className="flex flex-col gap-2 pr-1 lg:max-h-[min(34rem,62vh)] lg:overflow-y-auto">
            {atuais.map((f, i) => <div key={`${aba}-${i}`}>{f(linha(i + 1), navegar(i + 1))}</div>)}
          </div>

          <button
            ref={pronto}
            type="button"
            onClick={aoFechar}
            onKeyDown={(ev) => { if (ev.key === "ArrowUp") { ev.preventDefault(); linhas.current[atuais.length]?.focus() } }}
            className={cn(BOTAO_FORTE, "mt-auto justify-center py-2.5 ring-offset-2 ring-offset-background focus:ring-4 focus:ring-red-400")}
          >
            PRONTO <span className="ml-2 text-[12px] font-normal text-white/80">Enter · fica salvo</span>
          </button>
        </div>
      </div>
    </Janela>
  )
}

/** O crédito do modelo 3D, quando a carroceria vem de uma malha pronta (licença CC BY). */
function CreditoDaMalha({ forma }: { forma: string }) {
  const id = FORMAS.find((f) => f.id === forma)?.malha
  const c = id ? CREDITOS_MALHA[id] : undefined
  if (!c) return null
  return (
    <p className="text-[11px] text-muted-foreground">
      Carroceria baseada em <a className="underline" href={c.url} target="_blank" rel="noreferrer">“{c.obra}”</a>, de {c.autor},{" "}
      <a className="underline" href={c.urlLicenca} target="_blank" rel="noreferrer">{c.licenca}</a> (sem marca, adaptada ao jogo).
    </p>
  )
}
