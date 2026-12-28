import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, RotateCcw } from "lucide-react"
import { type Carro, HZ, velocidade } from "@/game/autodash/v4/carro"
import { GARAGEM } from "@/game/autodash/v4/carros"
import { climaDe } from "@/game/autodash/v4/clima"
import { EFEITOS, type Efeito, NOME_EFEITO } from "@/game/autodash/v4/efeitos"
import type { NivelGrafico } from "@/game/autodash/v4/graficos"
import { linhaGuardada, perfil } from "@/game/autodash/v4/linha"
import { type Mundo, novoMundo, passoMundo, resgatar } from "@/game/autodash/v4/mundo"
import { comandar, type Piloto } from "@/game/autodash/v4/piloto"
import { PISTAS, montarPista, pontoLateral, projetar } from "@/game/autodash/v4/pista"
import { Cena3D } from "@/game/autodash/v4/render3d"
import { visualDeFabrica } from "@/game/autodash/v4/visual"

/**
 * A comparação dos gráficos (dono, 28/12: "monta uma cena no preview comparando os gráficos pra eu
 * conseguir entender tudo que mudou, um carro andando normalmente, sem eu poder controlar o carro,
 * apenas a câmera"). A tela dividida: à esquerda o antes (os 6 efeitos do vídeo desligados), à
 * direita o depois, com uma chave por efeito para ver cada um sozinho. O carro anda sozinho (o
 * piloto dos rivais, piloto.ts) e as duas cenas desenham o mesmo carro, no mesmo lugar; arrastar
 * gira a câmera das duas juntas. Trocar a pista, o tempo, o nível ou uma chave remonta as cenas.
 */

const EFEITOS_TODOS = Object.keys(EFEITOS) as Efeito[]
const TEMPOS = [["seco", "Seco"], ["chuva", "Chuva"], ["neve", "Neve"]] as const
const NIVEIS: [NivelGrafico, string][] = [["baixo", "Baixo"], ["medio", "Médio"], ["alto", "Alto"]]
/** Onde cada efeito aparece melhor (a dica embaixo da chave). */
const ONDE: Record<Efeito, string> = {
  rayleigh: "pistas abertas, olhando longe",
  encostas: "Planalto e Serra, nos barrancos",
  interiores: "Centro, Shibuya e Garagem",
  raios: "Quarto (lua e abajur) e pôr do sol da Serra",
  diamantes: "nas retas, no escape (nitro)",
  fitas: "na chuva, acima de 140 km/h",
}

type Tempo = (typeof TEMPOS)[number][0]

/** Monta uma cena com os efeitos ligados que `ligados` diz (os outros desligados só durante a montagem). */
function montarCena(canvas: HTMLCanvasElement, w: Mundo, idCarro: string, tempo: Tempo, nivel: NivelGrafico, ligados: ReadonlySet<Efeito>) {
  const antes = { ...EFEITOS }
  for (const k of EFEITOS_TODOS) EFEITOS[k] = ligados.has(k)
  try {
    const visual = { ...visualDeFabrica(idCarro), asa: 0 }
    const c = new Cena3D(canvas, w.pista, w.carro.def, visual, climaDe("pista", tempo), nivel)
    c.orbitaLivre = true
    c.retrovisorLigado = false
    return c
  } finally { Object.assign(EFEITOS, antes) }
}

export default function AutoDashV4GraficosPage() {
  const [pista, setPista] = useState("planalto")
  const [tempo, setTempo] = useState<Tempo>("seco")
  const [nivel, setNivel] = useState<NivelGrafico>("alto")
  const [ligados, setLigados] = useState<Set<Efeito>>(() => new Set(EFEITOS_TODOS))
  const [kmh, setKmh] = useState(0)
  const esq = useRef<HTMLDivElement>(null), dir = useRef<HTMLDivElement>(null)
  const cenas = useRef<Cena3D[]>([])
  const atras = useRef(0)

  useEffect(() => {
    const def = PISTAS.find((p) => p.id === pista) ?? PISTAS[0], p = montarPista(def)
    const carro = GARAGEM.find((c) => c.def.nitro) ?? GARAGEM[0]
    const w = novoMundo(p, carro.def)
    // o piloto dos rivais, sem pressa (85% do pneu), pela linha de corrida
    const t = linhaGuardada(p), v = perfil(t, carro.def, { fator: 0.85, semMotor: true })
    const piloto: Piloto = { trajeto: t, alvo: (_, j) => v[j] }
    const q = pontoLateral(p, 0, t.n[0]); w.carro.x = q.x; w.carro.y = q.y; w.carro.psi = p.rumo[0]; w.proj = projetar(p, q.x, q.y, 0)
    if (!esq.current || !dir.current) return
    // um canvas novo a cada montagem: o `encerrar` da anterior devolve o contexto WebGL do canvas velho
    const caixas = [esq.current, dir.current], telas = caixas.map((cx) => {
      const cv = document.createElement("canvas"); cv.className = "absolute inset-0 h-full w-full"; cx.prepend(cv); return cv
    })
    const lista = [montarCena(telas[0], w, carro.id, tempo, nivel, new Set()), montarCena(telas[1], w, carro.id, tempo, nivel, ligados)]
    cenas.current = lista
    const medir = () => { caixas.forEach((cx, k) => lista[k].tamanho(cx.clientWidth, cx.clientHeight)) }
    medir()
    const ro = new ResizeObserver(medir)
    for (const cx of caixas) ro.observe(cx)
    let ultimo = performance.now(), sobra = 0, parado = 0, quadro = 0, vivo = true
    const passo = (agora: number) => {
      if (!vivo) return
      const dt = Math.min(0.1, (agora - ultimo) / 1000); ultimo = agora
      sobra += dt
      const c: Carro = w.carro
      while (sobra >= 1 / HZ) {
        passoMundo(w, comandar(w, piloto))
        sobra -= 1 / HZ
      }
      // o nitro (só no desenho) acende nas retas com o pé no fundo: a chama azul e os diamantes
      c.nitroAceso = Math.abs(p.k[w.proj.i]) < 1 / 500 && velocidade(c) > 25
      parado = velocidade(c) < 1 ? parado + dt : 0
      if (parado > 3 || c.queda != null) { resgatar(w); parado = 0 }
      // "Voltar para trás": a órbita solta por um instante e a câmera volta sozinha
      const solta = atras.current > agora
      for (const cn of lista) { cn.orbitaLivre = !solta; cn.desenhar(c, false, null, dt, w.proj.i) }
      if (++quadro % 15 === 0) setKmh(Math.round(velocidade(c) * 3.6))
      requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
    return () => { vivo = false; ro.disconnect(); for (const cn of lista) cn.encerrar(); for (const cv of telas) cv.remove(); cenas.current = [] }
  }, [pista, tempo, nivel, ligados])

  // arrastar (mouse ou dedo) gira a câmera das duas cenas juntas
  const arrasto = useRef<{ x: number; y: number } | null>(null)
  const descer = (e: React.PointerEvent) => { arrasto.current = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId) }
  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current
    if (!a) return
    for (const cn of cenas.current) cn.girarLivre(e.clientX - a.x, e.clientY - a.y)
    arrasto.current = { x: e.clientX, y: e.clientY }
  }
  const subir = () => { arrasto.current = null }
  const alternar = (k: Efeito) => setLigados((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })

  const seletor = "rounded-md border border-white/15 bg-black/60 px-2 py-1 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-red-500"
  const tela = "relative min-h-0 flex-1 touch-none select-none"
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
        <select className={seletor} value={nivel} onChange={(e) => setNivel(e.target.value as NivelGrafico)} aria-label="Gráficos">
          {NIVEIS.map(([id, nome]) => <option key={id} value={id}>Gráficos {nome}</option>)}
        </select>
        <button className={`${seletor} inline-flex items-center gap-1`} onClick={() => { atras.current = performance.now() + 1500 }}><RotateCcw size={12} /> Câmera atrás do carro</button>
        <span className="ml-auto tabular-nums text-white/70">{kmh} km/h · arraste para girar a câmera</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row" onPointerDown={descer} onPointerMove={mover} onPointerUp={subir} onPointerCancel={subir}>
        <div ref={esq} className={tela}>
          <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs font-bold">ANTES</span>
        </div>
        <div className="h-px w-full bg-white/20 md:h-full md:w-px" />
        <div ref={dir} className={tela}>
          <span className="pointer-events-none absolute left-2 top-2 rounded bg-red-600/80 px-2 py-0.5 text-xs font-bold">DEPOIS</span>
        </div>
      </div>
      <footer className="flex flex-wrap gap-1.5 border-t border-white/10 px-3 py-2">
        {EFEITOS_TODOS.map((k) => (
          <button key={k} onClick={() => alternar(k)} aria-pressed={ligados.has(k)} title={`Aparece melhor em: ${ONDE[k]}`}
            className={`rounded-md border px-2 py-1 text-left text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${ligados.has(k) ? "border-red-500 bg-red-600/25" : "border-white/15 bg-white/5 text-white/60"}`}>
            <span className="block font-semibold">{ligados.has(k) ? "● " : "○ "}{NOME_EFEITO[k]}</span>
            <span className="block text-white/55">{ONDE[k]}</span>
          </button>
        ))}
      </footer>
    </div>
  )
}
