import { type KeyboardEvent, type ReactNode, type Ref, useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, Car, CircleDot, Flag, Gauge, HardHat, Paintbrush, RotateCcw, Sparkles, Sticker, Undo2, Wrench, Zap } from "lucide-react"
import { leituraPintura } from "@/game/autodash/cosmetic/contraste"
import { CARRO_PADRAO, GARAGEM } from "@/game/autodash/v4/carros"
import { hex } from "@/game/autodash/v4/lobby"
import { AJUSTES_FINOS, type Preparacao, fichaDoCarro, gravarPreparacao, lerPreparacao, preparar, temPreparacao } from "@/game/autodash/v4/preparacao"
import { PELES, type VisualPiloto, lerPiloto, salvarPiloto } from "@/game/autodash/v4/traje"
import {
  ACABAMENTOS, ADESIVOS, ALARGADORES, ALTURAS, AROS, ASAS, CAPOS, CORES_ARO, CORES_PINCA, CREDITOS_MALHA, DIFUSORES, ENVELOPES, EQUIPES, ESTETICA19_PADRAO, EXTRAS, FAROIS, FORMAS,
  FUMACAS, KITS, LETRAS_PNEU, NEONS, NUMEROS, ORDEM_VIDROS, PAINEIS, PARABRISAS, PARACHOQUES, PINTURAS, PLACA_MAX, PONTEIRAS, PRONTOS, SAIAS, SPLITTERS, TAMANHOS_ARO, VIDROS,
  type VisualCarro, coresDe, equipeDe, estetica19, lerVisual, limparPlaca, salvarVisual, visualDeFabrica,
} from "@/game/autodash/v4/visual"
import { cn } from "@/lib/utils"
import { NomeCarro } from "./FichaCarro"
import { Janela } from "./Janela"
import { PreviaCarro } from "./PreviaCarro"
import { BOTAO_FORTE } from "./estilo"
import { Seletor } from "./Seletor"
import { EfeitoDaPeca, MiniDino } from "./MecanicaPrep"
import { SECOES_MECANICA, grupoDe } from "@/game/autodash/v4/medir-pecas"

const Bola = ({ cor, nome }: { cor: number; nome: string }) => (
  <span className="block size-5 rounded-full border border-black/30" style={{ background: hex(cor) }}><span className="sr-only">{nome}</span></span>
)

/**
 * As abas (estudo 14-estetica.md, 16/12: a garagem "fica um pouco confusa"). Antes, os prontos e
 * a equipe ficavam dentro da Pintura e mudavam coisas de outras abas sem avisar. Agora o Estilo
 * (receitas inteiras e equipe) vem primeiro, e as outras abas são só peças.
 */
const ABAS = [
  { id: "estilo", nome: "Estilo", Icone: Sparkles },
  { id: "pintura", nome: "Pintura", Icone: Paintbrush },
  { id: "rodas", nome: "Rodas", Icone: CircleDot },
  { id: "pecas", nome: "Peças", Icone: Wrench },
  { id: "decoracao", nome: "Decoração", Icone: Sticker },
  // estudo 19: o neon, a fumaça do pneu, as ponteiras e a placa
  { id: "efeitos", nome: "Efeitos", Icone: Zap },
  { id: "piloto", nome: "Piloto", Icone: HardHat },
  { id: "mecanica", nome: "Mecânica", Icone: Gauge },
] as const
type Aba = (typeof ABAS)[number]["id"]

/** Uma linha da aba: o seletor já com o ref e a navegação dela. */
type Linha = (ref: (el: HTMLElement | null) => void, aoNavegar: (ev: KeyboardEvent<HTMLElement>) => void) => ReactNode

/** O pronto que bate com a receita inteira, ou -1 (personalizado). */
const prontoDe = (v: VisualCarro) => PRONTOS.findIndex((p) => (Object.keys(p.visual) as (keyof typeof p.visual)[]).every((k) => p.visual[k] === v[k]))

/**
 * Garagem (estudo 02, passo 3; 11/12, lobby novo; 16/12, estudo 14): o carro grande no palco e a
 * receita em seis abas (a do piloto é do jogador). Cada troca grava na hora (visual.ts) e o carro da prévia é remontado;
 * Desfazer volta uma troca e De fábrica volta o carro inteiro. Só a aba Mecânica mexe na física
 * (preparacao.ts): o resto é desenho (C2).
 * Teclado: a fila das abas é a primeira linha (← → troca a aba), ↑ ↓ anda nas linhas da aba,
 * Enter fecha. `semMecanica` esconde a aba Mecânica (a oficina do sorteio, onde a mecânica é paga lá).
 */
export function Garagem({ carro: idCarro, aoFechar, semMecanica = false }: { carro: string; aoFechar: () => void; semMecanica?: boolean }) {
  const abas = semMecanica ? ABAS.filter((a) => a.id !== "mecanica") : ABAS
  const carro = GARAGEM.find((c) => c.id === idCarro) ?? CARRO_PADRAO
  const [v, setV] = useState<VisualCarro>(() => lerVisual(carro.id))
  const [aba, setAba] = useState<Aba>("estilo")
  // o traje é do jogador, não do carro (traje.ts): vale em qualquer carro
  const [piloto, setPiloto] = useState<VisualPiloto>(() => lerPiloto())
  const vestir = (p: Partial<VisualPiloto>) => setPiloto((a) => {
    const n = { ...a, ...p }
    salvarPiloto(n)
    return n
  })
  const historico = useRef<VisualCarro[]>([])
  const [, setVersao] = useState(0)
  const linhas = useRef<(HTMLElement | null)[]>([])
  const pronto = useRef<HTMLButtonElement>(null)

  useEffect(() => { linhas.current[0]?.focus() }, [])

  const gravar = (n: VisualCarro) => { salvarVisual(carro.id, n); setV(n) }
  const mudar = (p: Partial<VisualCarro>) => {
    const n = { ...v, ...p }
    if ((Object.keys(p) as (keyof VisualCarro)[]).every((k) => v[k] === n[k])) return
    historico.current = [...historico.current.slice(-29), v]
    gravar(n)
  }
  const desfazer = () => {
    const a = historico.current.pop()
    if (a) { gravar(a); setVersao((x) => x + 1) }
  }
  // (os campos do estudo 19 vão junto: o de fábrica deles não está na receita de fábrica)
  const deFabrica = () => mudar({ ...visualDeFabrica(carro.id), ...ESTETICA19_PADRAO })
  /** Um estilo pronto troca o carro inteiro: o que ele não diz volta ao de fábrica (estudo 19). */
  const usarPronto = (i: number) => mudar({ ...ESTETICA19_PADRAO, ...PRONTOS[i].visual })
  const e19 = estetica19(v)

  const equipe = equipeDe(v)
  const corpo = coresDe(v).corpo
  const contraste = leituraPintura(hex(corpo), 1)
  const prontoAtual = prontoDe(v)
  const disciplinas = PRONTOS.map((p, i) => ({ p, i })).filter(({ p }) => p.disciplina)
  const outros = PRONTOS.map((p, i) => ({ p, i })).filter(({ p }) => !p.disciplina)

  const avisoEquipe = equipe && (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[12px] text-amber ring-1 ring-inset ring-amber-500/30">
      <Flag className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">Pintura da <b>{equipe.nome}</b>: a cor, o detalhe e o desenho da lateral vêm da equipe. Trocar a cor ou o adesivo tira a equipe.</span>
      <button type="button" onClick={() => mudar({ equipe: -1 })} className="rounded-lg bg-surface-2 px-2 py-1 font-semibold text-foreground ring-1 ring-inset ring-border hover:bg-surface">Tirar a equipe</button>
    </div>
  )

  // a preparação mecânica (preparacao.ts, 23/12): vale fora da sala; a ficha mostra o efeito
  const [prep, setPrep] = useState<Preparacao>(() => lerPreparacao(carro.id))
  const preparar1 = (p: Partial<Preparacao>) => setPrep((a) => {
    const n = { ...a, ...p }
    gravarPreparacao(carro.id, n)
    return n
  })
  const defAgora = useMemo(() => preparar(carro.def, prep), [carro, prep])
  const fichas = useMemo(() => ({ fabrica: fichaDoCarro(carro.def), agora: fichaDoCarro(defAgora) }), [carro, defAgora])
  /** O título da seção em cima da primeira linha dela (a aba Mecânica, em seções). */
  const secao = (nome: string) => <h3 className="mb-1 mt-2 border-b border-border pb-1 text-[12px] font-bold uppercase tracking-[0.14em] text-foreground">{nome}</h3>
  const conteudo: Record<Aba, Linha[]> = {
    estilo: [
      (ref, nav) => <Cartoes ref={ref} aoNavegar={nav} nome="Disciplinas" valor={prontoAtual} aoMudar={usarPronto}
        opcoes={disciplinas.map(({ p, i }) => ({ valor: i, nome: p.nome, tag: p.disciplina!, dica: p.dica, cores: [PINTURAS[p.visual.pintura].corpo, p.visual.detalhe >= 0 ? PINTURAS[p.visual.detalhe].corpo : PINTURAS[p.visual.pintura].detalhe] }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Prontos" valor={prontoAtual} aoMudar={usarPronto}
        opcoes={outros.map(({ p, i }) => ({ valor: i, rotulo: p.nome }))}
        dica="Um estilo troca o carro inteiro (pintura, rodas, peças e decoração). Desfazer volta." />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Equipe" valor={v.equipe} aoMudar={(i) => mudar({ equipe: i })}
        opcoes={[
          { valor: -1, rotulo: "Nenhuma" },
          ...EQUIPES.map((q, i) => ({ valor: i, titulo: q.nome, rotulo: <span className="inline-flex items-center gap-1.5"><Bola cor={q.corpo} nome="" /><Bola cor={q.detalhe} nome="" />{q.nome}</span> })),
        ]}
        dica={equipe ? `${equipe.nome} · patrocínio: ${equipe.patrocinios.join(" e ")}` : "Pinturas de equipe, como na F1 (todas inventadas). A equipe manda nas cores e na lateral."} />,
    ],
    pintura: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Cor" valor={equipe ? -2 : v.pintura} aoMudar={(i) => mudar({ pintura: i, equipe: -1 })}
        classeOpcao="rounded-full p-1"
        opcoes={PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> }))}
        dica={contraste.nota === "some" || contraste.nota === "fraca"
          ? <span className="inline-flex items-center gap-1 text-amber"><AlertTriangle className="size-3.5" /> {equipe?.nome ?? PINTURAS[v.pintura].nome}: {contraste.nota === "some" ? "quase some" : "pouco contraste"} contra o asfalto ({contraste.razao.toFixed(1).replace(".", ",")}:1); as lanternas e a sombra ajudam</span>
          : `${equipe ? `Cor da ${equipe.nome}` : PINTURAS[v.pintura].nome} · V troca a cor na pista`} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Detalhe" valor={equipe ? -2 : v.detalhe} aoMudar={(i) => mudar({ detalhe: i, equipe: -1 })}
        classeOpcao="rounded-full p-1"
        opcoes={[
          { valor: -1, titulo: "O par da cor", rotulo: <span className="block px-1.5 text-[11px] leading-5">par</span> },
          ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
        ]}
        dica="Faixas, asa, retrovisores e a faixa do para-brisa" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Acabamento" valor={v.acabamento} aoMudar={(a) => mudar({ acabamento: a })}
        opcoes={ACABAMENTOS.map((a) => ({ valor: a.id, rotulo: a.nome }))}
        dica={({ perolizado: "Muda de tom com o ângulo, como o branco perolado", cromo: "Quase um espelho: reflete o céu e a pista", flocos: "Pontinhos que brilham contra a luz", fosco: "Sem reflexo, como o envelopamento fosco" } as Record<string, string>)[v.acabamento]} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Teto" valor={e19.pinturaTeto} aoMudar={(i) => mudar({ pinturaTeto: i })}
        classeOpcao="rounded-full p-1"
        opcoes={[
          { valor: -1, titulo: "Na cor do carro", rotulo: <span className="block px-1.5 text-[11px] leading-5">igual</span> },
          ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
        ]}
        dica={e19.pinturaTeto >= 0 ? `Duas cores: o teto ${PINTURAS[e19.pinturaTeto].nome.toLowerCase()}, das janelas para cima` : "Duas cores: o teto numa cor, o corpo na outra"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Envelope" valor={e19.envelope} aoMudar={(i) => mudar({ envelope: i })}
        opcoes={ENVELOPES.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica="O envelopamento cobre a lataria por cima da pintura" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Cor do envelope" valor={e19.envelope ? e19.corEnvelope : -2} aoMudar={(i) => mudar({ corEnvelope: i })}
        classeOpcao="rounded-full p-1"
        desligado={e19.envelope ? undefined : "Escolha um envelope para ver a cor dele"}
        opcoes={[
          { valor: -1, titulo: "A do desenho", rotulo: <span className="block px-1.5 text-[11px] leading-5">dele</span> },
          ...PINTURAS.map((p, i) => ({ valor: i, titulo: p.nome, rotulo: <Bola cor={p.corpo} nome={p.nome} /> })),
        ]} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Vidros" valor={v.vidro} aoMudar={(i) => mudar({ vidro: i })}
        opcoes={ORDEM_VIDROS.map((i) => ({ valor: i as number, rotulo: VIDROS[i].nome }))} dica="Do mais claro ao mais escuro" />,
    ],
    rodas: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Rodas" valor={v.aro} aoMudar={(i) => mudar({ aro: i })}
        opcoes={AROS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Cor do aro" valor={v.corAro} aoMudar={(i) => mudar({ corAro: i })}
        classeOpcao="rounded-full p-1"
        opcoes={CORES_ARO.map((c, i) => ({ valor: i, titulo: c.nome, rotulo: <Bola cor={c.cor} nome={c.nome} /> }))}
        dica={CORES_ARO[v.corAro].nome} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Tamanho" valor={e19.tamanhoAro} aoMudar={(i) => mudar({ tamanhoAro: i })}
        opcoes={TAMANHOS_ARO.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica="Aro maior, pneu de perfil mais baixo (a roda é a mesma)" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Pinça" valor={e19.corPinca} aoMudar={(i) => mudar({ corPinca: i })}
        classeOpcao="rounded-full p-1"
        opcoes={CORES_PINCA.map((c, i) => ({ valor: i, titulo: c.nome, rotulo: c.cor === null ? <span className="block px-1.5 text-[11px] leading-5">fábrica</span> : <Bola cor={c.cor} nome={c.nome} /> }))}
        dica={e19.corPinca ? `Pinça do freio ${CORES_PINCA[e19.corPinca].nome.toLowerCase()}, atrás dos raios` : AROS[v.aro].pinca ? "A pinça grafite aparece com estas rodas" : "A pinça do freio atrás dos raios"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Letras no pneu" valor={v.letraPneu} aoMudar={(i) => mudar({ letraPneu: i })}
        opcoes={LETRAS_PNEU.map((x, i) => ({ valor: i, rotulo: x.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Altura" valor={v.altura} aoMudar={(i) => mudar({ altura: i })}
        opcoes={ALTURAS.map((x, i) => ({ valor: i, rotulo: x.nome }))}
        dica={["A suspensão de fábrica", "Mais baixo, quase sem cambagem", "Bem baixo e com as rodas tombadas, como no drift", "Mais alto, com folga no para-lama, como no rali"][v.altura]} />,
    ],
    pecas: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Aerofólio" valor={v.asa} aoMudar={(i) => mudar({ asa: i })}
        opcoes={ASAS.map((a, i) => ({ valor: i, rotulo: a.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Bodykit" valor={v.kit} aoMudar={(i) => mudar({ kit: i })}
        opcoes={KITS.map((k, i) => ({ valor: i, rotulo: k.nome }))} dica="O kit inteiro; abaixo, troque peça por peça" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Para-choque" valor={e19.parachoque} aoMudar={(i) => mudar({ parachoque: i })}
        opcoes={PARACHOQUES.map((x, i) => ({ valor: i, rotulo: x.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Saias" valor={e19.saias} aoMudar={(i) => mudar({ saias: i })}
        opcoes={SAIAS.map((x, i) => ({ valor: i, rotulo: x.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Widebody" valor={e19.alargador} aoMudar={(i) => mudar({ alargador: i })}
        opcoes={ALARGADORES.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica="Os para-lamas alargados" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Splitter" valor={e19.splitter} aoMudar={(i) => mudar({ splitter: i })}
        opcoes={SPLITTERS.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica="A lâmina de carbono por baixo do para-choque" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Difusor" valor={e19.difusor} aoMudar={(i) => mudar({ difusor: i })}
        opcoes={DIFUSORES.map((x, i) => ({ valor: i, rotulo: x.nome }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Capô" valor={v.capo} aoMudar={(i) => mudar({ capo: i })}
        opcoes={CAPOS.map((c, i) => ({ valor: i, rotulo: c.nome }))} />,
      (ref, nav) => <Alternar ref={ref} aoNavegar={nav} nome="Extras" bits={v.extras} aoMudar={(b) => mudar({ extras: b })}
        opcoes={EXTRAS.map((e) => ({ bit: e.bit, nome: e.nome, dica: e.dica }))} />,
    ],
    decoracao: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Adesivo" valor={equipe ? -2 : v.adesivo} aoMudar={(i) => mudar({ adesivo: i, equipe: -1 })}
        opcoes={ADESIVOS.map((a, i) => ({ valor: i, rotulo: a.nome }))} dica={equipe ? "Com equipe, a lateral é a dela" : "Na cor do detalhe (as chamas têm as delas)"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Número" valor={(NUMEROS as readonly number[]).includes(v.numero) ? v.numero : 0} aoMudar={(n) => mudar({ numero: n })}
        classeOpcao="min-w-8 justify-center"
        opcoes={NUMEROS.map((n) => ({ valor: n as number, rotulo: n ? String(n) : "Sem" }))} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Painel do número" valor={v.painel} aoMudar={(i) => mudar({ painel: i })}
        opcoes={PAINEIS.map((x, i) => ({ valor: i, rotulo: <span className="inline-flex items-center gap-1.5">{x.fundo >= 0 && <span className="block size-3 rounded-sm border border-black/30" style={{ background: hex(x.fundo) }} />}{x.nome}</span> }))}
        dica={v.numero ? ["Círculo branco na porta", "Vermelho da Hypercar (Le Mans)", "Azul dos protótipos (LMP2)", "Laranja dos GT", "Placa de porta do rali, e o número no teto", "O número grande da stock car, e no teto"][v.painel] : "Escolha um número para ver o painel"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Para-brisa" valor={v.parabrisa} aoMudar={(i) => mudar({ parabrisa: i })}
        opcoes={PARABRISAS.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica="A faixa no alto do para-brisa, de GT e de rali" />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Faróis" valor={v.farol} aoMudar={(i) => mudar({ farol: i })}
        opcoes={FAROIS.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica={v.farol === 1 ? "O amarelo dos GT franceses e dos ralis antigos" : undefined} />,
    ],
    efeitos: [
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Neon" valor={e19.neon} aoMudar={(i) => mudar({ neon: i })}
        classeOpcao="rounded-full p-1"
        opcoes={NEONS.map((n, i) => ({ valor: i, titulo: n.nome, rotulo: n.cor === null ? <span className="block px-1.5 text-[11px] leading-5">sem</span> : <Bola cor={n.cor} nome={n.nome} /> }))}
        dica={e19.neon ? `Neon ${NEONS[e19.neon].nome.toLowerCase()} embaixo do carro · a lâmpada da prévia apaga a oficina` : "A luz embaixo do carro, que pinta o chão"} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Fumaça" valor={e19.fumaca} aoMudar={(i) => mudar({ fumaca: i })}
        classeOpcao="rounded-full p-1"
        opcoes={FUMACAS.map((f, i) => ({ valor: i, titulo: f.nome, rotulo: <Bola cor={f.cor ? (Math.round(f.cor[0] * 255) << 16) | (Math.round(f.cor[1] * 255) << 8) | Math.round(f.cor[2] * 255) : 0xeeeeee} nome={f.nome} /> }))}
        dica={`Fumaça do pneu ${FUMACAS[e19.fumaca].nome.toLowerCase()} no burnout e na derrapagem`} />,
      (ref, nav) => <Seletor ref={ref} aoNavegar={nav} nome="Ponteiras" valor={e19.ponteiras} aoMudar={(i) => mudar({ ponteiras: i })}
        opcoes={PONTEIRAS.map((x, i) => ({ valor: i, rotulo: x.nome }))} dica={e19.ponteiras ? "As ponteiras cromadas no lugar dos canos; a chama sai delas" : "Os escapamentos do modelo"} />,
      (ref, nav) => <CampoPlaca ref={ref} aoNavegar={nav} valor={e19.placa} aoMudar={(t) => mudar({ placa: t })} />,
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
    // estudo 19, frente 4: em seções, cada peça com o efeito dela sozinha no carro de fábrica, medido
    // (medir-pecas.ts: a ficha, a máxima, o dinamômetro e uma volta do piloto)
    mecanica: [
      ...SECOES_MECANICA.flatMap((sc) => sc.grupos.map((chave, j): Linha => (ref, nav) => {
        const g = grupoDe(chave), k = prep[chave] ?? 0
        return (
          <>
            {j === 0 && secao(sc.nome)}
            <Seletor ref={ref} aoNavegar={nav} nome={g.nome} valor={k} aoMudar={(i) => preparar1({ [chave]: i })}
              opcoes={g.pecas.map((x, i) => ({ valor: i, rotulo: x.nome, titulo: x.resumo }))}
              dica={<>{g.pecas[k].resumo}<EfeitoDaPeca base={carro.def} grupo={chave} k={k} /></>} />
          </>
        )
      })),
      // o acerto fino (preparacao.ts AJUSTES_FINOS): passos em volta do de fábrica, de graça
      ...AJUSTES_FINOS.map((a, j): Linha => (ref, nav) => (
        <>
          {j === 0 && secao("Acerto fino")}
          <Seletor ref={ref} aoNavegar={nav} nome={a.nome} valor={prep[a.chave] ?? 0} aoMudar={(i) => preparar1({ [a.chave]: i })}
            classeOpcao="min-w-7 justify-center px-2 py-1 text-[12px]"
            opcoes={Array.from({ length: 2 * a.max + 1 }, (_, k) => k - a.max).map((n) => ({ valor: n, rotulo: n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0" }))}
            dica={a.dica(prep[a.chave] ?? 0)} />
        </>
      )),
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
    const i = abas.findIndex((a) => a.id === aba)
    setAba(abas[(i + d + abas.length) % abas.length].id)
  }
  const nomeEstilo = prontoAtual >= 0 ? PRONTOS[prontoAtual].nome : equipe ? equipe.nome : "Personalizado"

  return (
    <Janela titulo={<>Garagem <span className="font-medium text-muted-foreground">· {carro.nome}</span></>} aoFechar={aoFechar} className="w-[min(84rem,97vw)]">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-2xl ring-1 ring-border">
            <PreviaCarro def={carro.def} visual={v} piloto={piloto} controles rotulo={`Prévia do ${carro.nome} girando`} className="aspect-[16/10] rounded-none" />
            <NomeCarro carro={carro} className="pointer-events-none absolute left-0 top-0 p-4 sm:p-5" />
            <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur">
              <Car className="size-3.5" /> {nomeEstilo}
            </span>
          </div>
          <p className="text-[12px] text-muted-foreground">Arraste para girar; pinça, roda do mouse ou + e − para o zoom. {aba === "mecanica" ? "A mecânica muda a física do carro (fora da sala)." : "Só o desenho muda: a física do carro é a mesma."}</p>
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
            className={cn("grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1 outline-none ring-1 ring-inset ring-border ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500", semMecanica ? "sm:grid-cols-7" : "sm:grid-cols-8")}
          >
            {abas.map((a) => {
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
                    "flex min-w-0 flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-[10px] font-semibold tracking-tight transition sm:px-1 sm:text-[11px]",
                    ativa ? "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-md shadow-red-950/40" : "text-muted-foreground hover:bg-surface hover:text-foreground",
                  )}
                >
                  <a.Icone className="size-4" />
                  {a.nome}
                </button>
              )
            })}
          </div>

          <div role="tabpanel" aria-label={ABAS.find((a) => a.id === aba)!.nome} className="flex flex-col gap-2 pr-1 lg:max-h-[min(34rem,58vh)] lg:overflow-y-auto">
            {(aba === "pintura" || aba === "decoracao" || aba === "estilo") && avisoEquipe}
            {aba === "mecanica" && <FichaPrep fabrica={fichas.fabrica} agora={fichas.agora} preparado={temPreparacao(prep)} />}
            {aba === "mecanica" && <MiniDino fabrica={carro.def} agora={defAgora} />}
            {aba === "mecanica" && <p className="text-[11px] text-muted-foreground">Embaixo de cada peça: o efeito dela sozinha no carro de fábrica, medido (a volta é a do piloto de teste no Autódromo de Teste). Verde ganha, laranja perde.</p>}
            {atuais.map((f, i) => <div key={`${aba}-${i}`}>{f(linha(i + 1), navegar(i + 1))}</div>)}
          </div>

          <div className="mt-auto flex flex-col gap-2">
            <div className="flex gap-2">
              <button type="button" onClick={desfazer} disabled={!historico.current.length}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-[13px] font-semibold ring-1 ring-inset ring-border transition hover:bg-surface disabled:opacity-40">
                <Undo2 className="size-4" /> Desfazer
              </button>
              <button type="button" onClick={deFabrica}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-[13px] font-semibold ring-1 ring-inset ring-border transition hover:bg-surface">
                <RotateCcw className="size-4" /> De fábrica
              </button>
            </div>
            <button
              ref={pronto}
              type="button"
              onClick={aoFechar}
              onKeyDown={(ev) => { if (ev.key === "ArrowUp") { ev.preventDefault(); linhas.current[atuais.length]?.focus() } }}
              className={cn(BOTAO_FORTE, "justify-center py-2.5 ring-offset-2 ring-offset-background focus:ring-4 focus:ring-red-400")}
            >
              PRONTO <span className="ml-2 text-[12px] font-normal text-white/80">Enter · fica salvo</span>
            </button>
          </div>
        </div>
      </div>
    </Janela>
  )
}

/**
 * Os estilos por disciplina em cartões (nome, categoria, o que o identifica e as duas cores): uma
 * linha só para o teclado, como o Seletor (←→ troca, ↑↓ e Enter vão para a página).
 */
function Cartoes({ nome, opcoes, valor, aoMudar, aoNavegar, ref }: {
  nome: string; valor: number; aoMudar: (v: number) => void; aoNavegar: (e: KeyboardEvent<HTMLElement>) => void; ref?: Ref<HTMLDivElement>
  opcoes: { valor: number; nome: string; tag: string; dica: string; cores: number[] }[]
}) {
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      const i = opcoes.findIndex((o) => o.valor === valor), d = e.key === "ArrowRight" ? 1 : -1
      aoMudar(opcoes[(Math.max(i, d > 0 ? -1 : 0) + d + opcoes.length) % opcoes.length].valor)
      return
    }
    aoNavegar(e)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>
      <div ref={ref} role="radiogroup" aria-label={nome} tabIndex={0} onKeyDown={tecla}
        className="grid grid-cols-2 gap-1.5 rounded-xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500 sm:grid-cols-3">
        {opcoes.map((o) => {
          const ativa = o.valor === valor
          return (
            <button key={o.valor} type="button" role="radio" aria-checked={ativa} tabIndex={-1} onClick={() => aoMudar(o.valor)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-xl px-3 py-2 text-left ring-1 ring-inset transition",
                ativa ? "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-md shadow-red-950/40 ring-white/15" : "bg-surface-2 ring-border hover:bg-surface",
              )}>
              <span className="flex w-full items-center gap-1.5">
                {o.cores.map((c, k) => <span key={k} className="block size-3 rounded-full border border-black/30" style={{ background: hex(c) }} />)}
                <span className={cn("ml-auto text-[10px] font-semibold uppercase tracking-wider", ativa ? "text-white/80" : "text-faint-foreground")}>{o.tag}</span>
              </span>
              <span className="text-[13px] font-bold leading-tight">{o.nome}</span>
              <span className={cn("text-[11px] leading-snug", ativa ? "text-white/85" : "text-muted-foreground")}>{o.dica}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Peças que podem ir juntas (EXTRAS): botões que ligam e desligam. Uma linha só para o teclado:
 * ←→ anda entre as peças, Espaço liga ou desliga a marcada.
 */
function Alternar({ nome, opcoes, bits, aoMudar, aoNavegar, ref }: {
  nome: string; bits: number; aoMudar: (b: number) => void; aoNavegar: (e: KeyboardEvent<HTMLElement>) => void; ref?: Ref<HTMLDivElement>
  opcoes: { bit: number; nome: string; dica: string }[]
}) {
  const [cursor, setCursor] = useState(0)
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setCursor((c) => (c + (e.key === "ArrowRight" ? 1 : -1) + opcoes.length) % opcoes.length); return }
    if (e.key === " ") { e.preventDefault(); aoMudar(bits ^ opcoes[cursor].bit); return }
    aoNavegar(e)
  }
  const marcada = opcoes[cursor]
  return (
    <div className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">{nome}</span>
      <div ref={ref} role="group" aria-label={nome} tabIndex={0} onKeyDown={tecla}
        className="group min-w-0 rounded-xl p-1 outline-none ring-offset-2 ring-offset-background focus:ring-2 focus:ring-red-500">
        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border">
          {opcoes.map((o, i) => {
            const ligada = (bits & o.bit) !== 0
            return (
              <button key={o.bit} type="button" aria-pressed={ligada} tabIndex={-1} title={o.dica}
                onClick={() => { setCursor(i); aoMudar(bits ^ o.bit) }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[13px] font-medium transition pointer-coarse:min-h-11",
                  ligada ? "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-md shadow-red-950/40 ring-1 ring-inset ring-white/15" : "text-muted-foreground hover:bg-surface hover:text-foreground",
                  i === cursor && "group-focus:outline group-focus:outline-2 group-focus:outline-offset-1 group-focus:outline-red-400",
                )}>
                {ligada ? "✓ " : ""}{o.nome}
              </button>
            )
          })}
        </div>
        <p className="mt-1 px-1 text-[11px] text-muted-foreground">{marcada.nome}: {marcada.dica}. Vários juntos; Espaço liga e desliga.</p>
      </div>
    </div>
  )
}

const s1 = (t: number | null) => t === null || Number.isNaN(t) ? "—" : `${t.toFixed(1).replace(".", ",")} s`

/** A ficha da preparação: o carro de fábrica e o de agora, e onde a preparação vale. */
export function FichaPrep({ fabrica, agora, preparado, nota }: { fabrica: ReturnType<typeof fichaDoCarro>; agora: ReturnType<typeof fichaDoCarro>; preparado: boolean; nota?: string }) {
  const linhas: [string, string, string][] = [
    ["0–100 km/h", s1(fabrica.zeroCem), s1(agora.zeroCem)],
    ["0–200 km/h", s1(fabrica.zeroDuzentos), s1(agora.zeroDuzentos)],
    ["100–0 km/h", `${Math.round(fabrica.freio)} m`, `${Math.round(agora.freio)} m`],
  ]
  return (
    <div className="rounded-xl bg-surface-2 p-3 text-[13px] ring-1 ring-inset ring-border">
      <table className="w-full tabular-nums">
        <thead><tr className="text-left text-[11px] uppercase text-muted-foreground"><th className="font-semibold">Ficha</th><th className="font-semibold">De fábrica</th><th className="font-semibold">Assim</th></tr></thead>
        <tbody>{linhas.map(([n, a, b]) => <tr key={n}><td>{n}</td><td>{a}</td><td className={cn(b !== a && "font-semibold text-green")}>{b}</td></tr>)}</tbody>
      </table>
      <p className="mt-2 text-[12px] text-muted-foreground">
        {nota ?? (preparado ? "Vale no solo (corrida, relógio, arrancada, drift, trânsito). Na sala e no desafio todos correm no carro de fábrica. Os recordes ficam à parte, e a volta não dá medalha." : "Tudo original: o carro de fábrica, com recordes e medalhas.")}
      </p>
    </div>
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

/**
 * A placa (estudo 19): até 7 letras e números, no desenho da do Mercosul, atrás e na frente do
 * carro. Vazia, sem placa (como sempre foi). ↑ ↓ e Enter navegam como nas outras linhas; ← →
 * andam no texto.
 */
function CampoPlaca({ valor, aoMudar, aoNavegar, ref }: { valor: string; aoMudar: (t: string) => void; aoNavegar: (e: KeyboardEvent<HTMLElement>) => void; ref?: Ref<HTMLInputElement> }) {
  // uma placa no padrão: três letras, um número, uma letra e dois números
  const sortear = () => {
    const L = () => String.fromCharCode(65 + Math.floor(Math.random() * 26)), N = () => String(Math.floor(Math.random() * 10))
    aoMudar(L() + L() + L() + N() + L() + N() + N())
  }
  const botao = "rounded-lg bg-surface-2 px-3 py-1.5 text-[12px] font-semibold ring-1 ring-inset ring-border transition hover:bg-surface pointer-coarse:min-h-11"
  return (
    <div className="grid grid-cols-1 items-center gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-3">
      <label htmlFor="placa-garagem" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint-foreground">Placa</label>
      <div className="flex min-w-0 flex-wrap items-center gap-2 p-1">
        <input
          id="placa-garagem"
          ref={ref}
          value={valor}
          maxLength={PLACA_MAX}
          placeholder="SEM PLACA"
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          onChange={(e) => aoMudar(limparPlaca(e.target.value))}
          onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "Enter") aoNavegar(e) }}
          className="w-36 rounded-lg border-2 border-neutral-800 bg-white px-2 py-1 text-center font-mono text-[15px] font-bold tracking-[0.2em] text-neutral-900 uppercase shadow-[inset_0_6px_0_#1f4fae] outline-none placeholder:text-[11px] placeholder:tracking-normal placeholder:text-neutral-400 focus:ring-2 focus:ring-red-500 pointer-coarse:min-h-11"
        />
        <button type="button" onClick={sortear} className={botao}>Sortear</button>
        <button type="button" onClick={() => aoMudar("")} disabled={!valor} className={cn(botao, "disabled:opacity-40")}>Sem placa</button>
      </div>
    </div>
  )
}
