import { useEffect, useMemo, useRef, useState } from "react"
import { PortaoDev } from "./autodash-v4/BloqueioDev"
import { Link } from "react-router-dom"
import { ArrowLeft, Eye, RotateCcw } from "lucide-react"
import { HZ, velocidade } from "@/game/autodash/v4/carro"
import { GARAGEM } from "@/game/autodash/v4/carros"
import { CHAVE_HORA, gravarHora } from "@/game/autodash/v4/hora"
import { ESTACOES, type Estacao, ajustarClima, climaDe } from "@/game/autodash/v4/clima"
import { EFEITOS, type Efeito, NOME_EFEITO } from "@/game/autodash/v4/efeitos"
import type { NivelGrafico } from "@/game/autodash/v4/graficos"
import { linhaGuardada, perfil } from "@/game/autodash/v4/linha"
import { novoMundo, passoMundo, resgatar } from "@/game/autodash/v4/mundo"
import { comandar, type Piloto } from "@/game/autodash/v4/piloto"
import { PISTAS, montarPista, pontoLateral, projetar } from "@/game/autodash/v4/pista"
import { Cena3D } from "@/game/autodash/v4/render3d"
import { visualDeFabrica } from "@/game/autodash/v4/visual"

/**
 * A comparação dos gráficos (dono, 28/12: "monta uma cena no preview comparando os gráficos pra eu
 * conseguir entender tudo que mudou, um carro andando normalmente, sem eu poder controlar o carro,
 * apenas a câmera"). A tela dividida: à esquerda o antes (os 6 efeitos do vídeo desligados), à
 * direita o depois, com uma chave por efeito. O carro anda sozinho (o piloto dos rivais, piloto.ts)
 * e as duas cenas desenham o mesmo carro no mesmo lugar; arrastar gira a câmera das duas juntas.
 *
 * O carro (o mundo) só recomeça ao trocar de pista; uma chave remonta só o lado DEPOIS, e os dois
 * canvases são sempre os mesmos (`destruir` mantém o contexto WebGL: remontar com canvas novo a
 * cada clique esgotava os contextos do navegador, e a página parava de trocar).
 */

const EFEITOS_TODOS = Object.keys(EFEITOS) as Efeito[]
const TEMPOS = [["seco", "Seco"], ["nublado", "Nublado"], ["chuva", "Chuva"], ["neve", "Neve"]] as const
const ESTACOES_CENA = ESTACOES.filter((e) => e.id !== "pista").map((e) => [e.id, e.nome] as const)
const NIVEIS: [NivelGrafico, string][] = [["baixo", "Baixo"], ["medio", "Médio"], ["alto", "Alto"]]
type Tempo = (typeof TEMPOS)[number][0]

/** Onde cada efeito aparece melhor: a dica e para onde o botão "ver" leva. */
/** A hora das duas metades: a da pista, ou a noite (os refletores só acendem de noite). */
type HoraDaCena = "pista" | "noite"
const ONDE: Record<Efeito, { dica: string; pista: string; tempo: Tempo; hora?: HoraDaCena; estacao?: Exclude<Estacao, "pista"> }> = {
  rayleigh: { dica: "os morros e o fundo, olhando longe", pista: "serra-longa", tempo: "seco" },
  encostas: { dica: "os barrancos íngremes do Planalto", pista: "planalto", tempo: "seco" },
  interiores: { dica: "as janelas dos prédios do Centro", pista: "centro", tempo: "seco" },
  raios: { dica: "olhando para o sol (Gráficos Alto); a lua no Quarto", pista: "serra-longa", tempo: "seco" },
  diamantes: { dica: "a chama azul do nitro, nas retas", pista: "internacional", tempo: "seco" },
  fitas: { dica: "na chuva, acima de 140 km/h", pista: "internacional", tempo: "chuva" },
  gotas: { dica: "na chuva, com a câmera de fora (Médio e Alto)", pista: "internacional", tempo: "chuva" },
  espelho: { dica: "o asfalto molhado espelhando carros e postes (Alto)", pista: "shibuya", tempo: "chuva" },
  nuvens: { dica: "o céu cinza e baixo na chuva e na neve", pista: "serra-longa", tempo: "chuva" },
  refletores: { dica: "o cone de luz dos postes, de noite e na chuva", pista: "internacional", tempo: "chuva", hora: "noite" },
  sol: { dica: "olhando para o sol: o disco, o halo e o horizonte claro", pista: "serra-longa", tempo: "seco" },
  mata: { dica: "bosques com clareira, três espécies, arbustos na borda (mais densa no Médio e no Alto)", pista: "internacional", tempo: "seco" },
  beira: { dica: "guard-rail triplo nas curvas, placas de freada 300/200/100; na Serra muretas de pedra, arrimo e o mirante", pista: "serra-longa", tempo: "seco" },
  montanhas: { dica: "cristas, vales, rocha, neve no inverno e a luz do sol nas faces", pista: "serra-longa", tempo: "seco" },
  estacoes: { dica: "na neve: brita coberta, folhosas e arbustos brancos, neve no guard-rail e nas muretas; na chuva, aço e pedra molhados", pista: "serra-longa", tempo: "neve" },
  nuvensLonge: { dica: "as nuvens de longe com o lado do sol claro, andando", pista: "proto-1", tempo: "seco" },
}

/** O carro que anda sozinho: o mundo e o piloto, só refeitos ao trocar de pista. */
function novoPasseio(idPista: string) {
  const def = PISTAS.find((p) => p.id === idPista) ?? PISTAS[0], p = montarPista(def)
  const carro = GARAGEM.find((c) => c.def.nitro) ?? GARAGEM[0]
  const w = novoMundo(p, carro.def)
  // o piloto dos rivais, sem pressa (85% do pneu), pela linha de corrida
  const t = linhaGuardada(p), v = perfil(t, carro.def, { fator: 0.85, semMotor: true })
  const piloto: Piloto = { trajeto: t, alvo: (_, j) => v[j] }
  // larga a um terço da volta, já na linha de corrida: na largada ficava no box da pit lane e a
  // equipe segurava o carro (o "parado" resgatava a cada 3 s e a câmera pulava)
  const i = Math.floor(p.n / 3), q = pontoLateral(p, i, t.n[i])
  w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[i]; w.proj = projetar(p, q.x, q.y, i)
  return { w, piloto, idCarro: carro.id }
}

export default function AutoDashV4GraficosPage() {
  return <PortaoDev precisa="ligado"><Pagina /></PortaoDev>
}

function Pagina() {
  const [pista, setPista] = useState("serra-longa")
  const [tempo, setTempoCru] = useState<Tempo>("seco")
  const [estacao, setEstacaoCru] = useState<Exclude<Estacao, "pista">>("verao")
  // neve só no inverno (clima.ts ajustarClima): escolher neve põe o inverno; sair do inverno volta ao seco
  const setTempo = (t: Tempo) => { const c = ajustarClima({ estacao, tempo }, { tempo: t }); setTempoCru(c.tempo as Tempo); setEstacaoCru(c.estacao as typeof estacao) }
  const setEstacao = (e: typeof estacao) => { const c = ajustarClima({ estacao, tempo }, { estacao: e }); setTempoCru(c.tempo as Tempo); setEstacaoCru(e) }
  const [hora, setHora] = useState<HoraDaCena>("pista")
  const [nivel, setNivel] = useState<NivelGrafico>("alto")
  const [ligados, setLigados] = useState<Set<Efeito>>(() => new Set(EFEITOS_TODOS))
  const [kmh, setKmh] = useState(0)
  const [montando, setMontando] = useState<[boolean, boolean]>([true, true])
  const caixas = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  // os dois canvases, os mesmos a vida toda da página
  const [telas] = useState(() => [0, 1].map(() => { const c = document.createElement("canvas"); c.className = "absolute inset-0 h-full w-full"; return c }))
  const cenas = useRef<(Cena3D | null)[]>([null, null])
  const atras = useRef(0)
  const passeio = useMemo(() => novoPasseio(pista), [pista])
  // só no dev: as fotos de teste giram a câmera por aqui
  if (import.meta.env.DEV) (globalThis as { __graficos?: unknown }).__graficos = { cenas, passeio }

  // pôr os canvases nas caixas e medir
  useEffect(() => {
    const cx = caixas.map((c) => c.current!)
    cx.forEach((c, k) => c.prepend(telas[k]))
    const medir = () => cx.forEach((c, k) => cenas.current[k]?.tamanho(c.clientWidth, c.clientHeight))
    const ro = new ResizeObserver(medir)
    for (const c of cx) ro.observe(c)
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Monta o lado `k` com os efeitos de `com` (os outros desligados só durante a montagem). */
  const montarLado = (k: 0 | 1, com: ReadonlySet<Efeito>) => {
    setMontando((m) => (k === 0 ? [true, m[1]] : [m[0], true]))
    let feito = false, cena: Cena3D | null = null
    // um respiro para o "Montando…" aparecer antes da montagem (ela trava a página um instante)
    const id = window.setTimeout(() => {
      const antes = { ...EFEITOS }
      for (const e of EFEITOS_TODOS) EFEITOS[e] = com.has(e)
      try {
        cenas.current[k]?.destruir()
        const visual = { ...visualDeFabrica(passeio.idCarro), asa: 0 }
        // a hora da página sem mexer na do jogador: a cena lê a gravada só ao montar
        const horaAntes = localStorage.getItem(CHAVE_HORA)
        if (hora === "noite") gravarHora("noite")
        try { cena = new Cena3D(telas[k], passeio.w.pista, passeio.w.carro.def, visual, climaDe(estacao, tempo), nivel) }
        finally { if (horaAntes === null) localStorage.removeItem(CHAVE_HORA); else localStorage.setItem(CHAVE_HORA, horaAntes) }
        cena.orbitaLivre = true; cena.retrovisorLigado = false
        const outra = cenas.current[k === 0 ? 1 : 0]
        if (outra) cena.orbita = outra.orbita // a mesma câmera da outra metade
        cena.corte(passeio.w.carro.psi) // a câmera nasce atrás do carro (sem correr da largada até ele)
        const c = caixas[k].current
        if (c) cena.tamanho(c.clientWidth, c.clientHeight)
        cenas.current[k] = cena
      } finally { Object.assign(EFEITOS, antes) }
      feito = true
      setMontando((m) => (k === 0 ? [false, m[1]] : [m[0], false]))
    }, 30)
    return () => { window.clearTimeout(id); if (feito && cena && cenas.current[k] === cena) { cena.destruir(); cenas.current[k] = null } }
  }

  // o ANTES não depende das chaves; o DEPOIS sim
  useEffect(() => montarLado(0, new Set()), [passeio, tempo, estacao, hora, nivel]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => montarLado(1, ligados), [passeio, tempo, estacao, hora, nivel, ligados]) // eslint-disable-line react-hooks/exhaustive-deps

  // o carro anda e as duas cenas desenham
  useEffect(() => {
    const { w, piloto } = passeio, p = w.pista
    let ultimo = performance.now(), sobra = 0, parado = 0, quadro = 0, vivo = true
    const passo = (agora: number) => {
      if (!vivo) return
      const dt = Math.min(0.1, (agora - ultimo) / 1000); ultimo = agora
      sobra += dt
      while (sobra >= 1 / HZ) { passoMundo(w, comandar(w, piloto)); sobra -= 1 / HZ }
      w.box.troca = 0 // nada de parada no box aqui
      const c = w.carro
      // o nitro (só no desenho) acende nas retas rápidas: a chama azul e os diamantes
      c.nitroAceso = Math.abs(p.k[w.proj.i]) < 1 / 500 && velocidade(c) > 25
      parado = velocidade(c) < 1 ? parado + dt : 0
      if (parado > 4 || c.queda != null) { resgatar(w); parado = 0 }
      const solta = atras.current > agora
      for (const cn of cenas.current) if (cn) { cn.orbitaLivre = !solta; cn.desenhar(c, false, null, dt, w.proj.i) }
      if (++quadro % 15 === 0) setKmh(Math.round(velocidade(c) * 3.6))
      requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
    return () => { vivo = false }
  }, [passeio])

  // ao sair da página: solta as cenas (o contexto vai com o canvas)
  useEffect(() => () => { for (const cn of cenas.current) cn?.destruir(); cenas.current = [null, null] }, [])

  // arrastar (mouse ou dedo) gira a câmera das duas cenas juntas
  const arrasto = useRef<{ x: number; y: number } | null>(null)
  const descer = (e: React.PointerEvent) => { arrasto.current = { x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current
    if (!a) return
    for (const cn of cenas.current) cn?.girarLivre(e.clientX - a.x, e.clientY - a.y)
    arrasto.current = { x: e.clientX, y: e.clientY }
  }
  const subir = () => { arrasto.current = null }
  const alternar = (k: Efeito) => setLigados((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const ver = (k: Efeito) => { setPista(ONDE[k].pista); setTempoCru(ONDE[k].tempo); setEstacaoCru(ONDE[k].tempo === "neve" ? "inverno" : ONDE[k].estacao ?? "verao"); setHora(ONDE[k].hora ?? "pista"); setLigados(new Set(EFEITOS_TODOS)) }

  const seletor = "rounded-md border border-white/15 bg-black/60 px-2 py-1 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-red-500"
  const tela = "relative min-h-0 flex-1 touch-none select-none"
  const aviso = (k: 0 | 1) => montando[k] && <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/40 text-sm text-white/80">Montando a cena…</span>
  return (
    <div className="fixed inset-0 flex flex-col bg-black text-white">
      <header className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-xs">
        <Link to="/autodash/v4" className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-white/10"><ArrowLeft size={14} /> Voltar</Link>
        <strong className="mr-2 text-sm">Comparação dos gráficos</strong>
        <select className={seletor} value={pista} onChange={(e) => setPista(e.target.value)} aria-label="Pista">
          {PISTAS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <select className={seletor} value={tempo} onChange={(e) => setTempo(e.target.value as Tempo)} aria-label="Tempo">
          {TEMPOS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
        <select className={seletor} value={estacao} onChange={(e) => setEstacao(e.target.value as typeof estacao)} aria-label="Estação">
          {ESTACOES_CENA.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
        <select className={seletor} value={hora} onChange={(e) => setHora(e.target.value as HoraDaCena)} aria-label="Hora">
          <option value="pista">Hora da pista</option>
          <option value="noite">Noite</option>
        </select>
        <select className={seletor} value={nivel} onChange={(e) => setNivel(e.target.value as NivelGrafico)} aria-label="Gráficos">
          {NIVEIS.map(([id, nome]) => <option key={id} value={id}>Gráficos {nome}</option>)}
        </select>
        <button className={`${seletor} inline-flex items-center gap-1`} onClick={() => { atras.current = performance.now() + 1500 }}><RotateCcw size={12} /> Câmera atrás do carro</button>
        <span className="ml-auto tabular-nums text-white/70">{kmh} km/h · arraste para girar a câmera</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row" onPointerDown={descer} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir}>
        <div ref={caixas[0]} className={tela}>
          <span className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-black/60 px-2 py-0.5 text-xs font-bold">ANTES</span>
          {aviso(0)}
        </div>
        <div className="h-px w-full bg-white/20 md:h-full md:w-px" />
        <div ref={caixas[1]} className={tela}>
          <span className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-red-600/80 px-2 py-0.5 text-xs font-bold">DEPOIS</span>
          {aviso(1)}
        </div>
      </div>
      <footer className="flex flex-wrap gap-1.5 border-t border-white/10 px-3 py-2">
        {EFEITOS_TODOS.map((k) => (
          <div key={k} className={`flex items-stretch overflow-hidden rounded-md border text-[11px] leading-tight ${ligados.has(k) ? "border-red-500 bg-red-600/25" : "border-white/15 bg-white/5 text-white/60"}`}>
            <button onClick={() => alternar(k)} aria-pressed={ligados.has(k)} className="px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-red-500">
              <span className="block font-semibold">{ligados.has(k) ? "● " : "○ "}{NOME_EFEITO[k]}</span>
              <span className="block text-white/55">{ONDE[k].dica}</span>
            </button>
            <button onClick={() => ver(k)} title="Ir para onde aparece melhor" className="border-l border-white/15 px-2 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-red-500"><Eye size={13} /><span className="sr-only">Ver</span></button>
          </div>
        ))}
      </footer>
    </div>
  )
}
