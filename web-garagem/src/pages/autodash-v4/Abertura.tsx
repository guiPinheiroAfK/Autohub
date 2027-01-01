import { useEffect, useRef, useState } from "react"
import { type Abertura as Filme, ELENCO, ROTEIRO, marcarAberturaVista } from "@/game/autodash/v4/abertura"
import { aparelhoDeToque, emPreview, lerOpcoes } from "@/game/autodash/v4/opcoes"
import { nivelDe } from "@/game/autodash/v4/graficos"
import { MusicaDaAbertura, carregarFaixasDaAbertura } from "@/game/autodash/v4/musica-abertura"
import { CHAVE_MUDO, ler } from "@/game/autodash/v4/salvos"

/**
 * A abertura de Shibuya (estudo 22; abertura.ts): na primeira vez que a V4 abre, e depois pelo
 * botão "Ver a abertura" em Configurações. Tela cheia, faixas de cinema, o letreiro de cada
 * carro na tomada dele e o nome do jogo no fim. Só o Tab (ou o botão Pular) pula. O 3D só é
 * baixado aqui; sem WebGL, a abertura some sozinha e o lobby segue.
 *
 * O navegador só toca som depois de um gesto: quem chegou clicando já fez um (o filme começa
 * com som); quem abriu o endereço direto vê "toque para começar" (o toque liga o som e o filme).
 * Por cima dos motores, o metal da abertura (uma gravação, musica-abertura.ts), guiado pelo tempo
 * do filme; a faixa começa a baixar assim que a abertura monta, antes do gesto.
 *
 * `aula` (a primeira vez, aula-abertura.ts): depois do nome do jogo a câmera mergulha até o TAIFU
 * (abertura.ts MERGULHO) e a tela escurece com um rastro de neon; a página abre a aula do preto.
 */
export function Abertura({ aoFim, aula = false }: { aoFim: () => void; aula?: boolean }) {
  // o canvas nasce dentro do efeito, um por montagem: no modo estrito do React o efeito roda duas vezes,
  // e o `fechar` da primeira (forceContextLoss) matava o contexto do canvas que a segunda usava (tela branca)
  const palco = useRef<HTMLDivElement>(null)
  const filme = useRef<Filme | null>(null)
  const musica = useRef<MusicaDaAbertura | null>(null)
  const fim = useRef(aoFim)
  fim.current = aoFim
  const aulaRef = useRef(aula)
  // "carregando" → "espera" (sem gesto ainda: toque para começar) → "rodando" → "saindo"
  const [fase, setFase] = useState<"carregando" | "espera" | "rodando" | "saindo">("carregando")
  const [tomada, setTomada] = useState(0)
  const [titulo, setTitulo] = useState(0)
  const [mergulho, setMergulho] = useState(0)
  const faseRef = useRef(fase)
  faseRef.current = fase
  // o contador de FPS (Opções → Gráficos, ou a tecla 9): escrito direto no texto, sem render do React
  const fpsRef = useRef<HTMLDivElement>(null)
  const fpsLigado = useRef(lerOpcoes().fps || emPreview())
  // o medidor F4 (medidor-fps.ts), como no jogo: só no preview e no dev; enquanto mede, o filme
  // recomeça no fim em vez de sair (dono, 31/12: "precisamos de uma tabela para medir a abertura")
  const medidor = useRef<import("@/game/autodash/v4/medidor-fps").MedidorFps | null>(null)
  const pixel = useRef(new Uint8Array(4))

  useEffect(() => {
    let vivo = true, raf = 0, antes = 0
    // a janela do contador: quadros, soma dos intervalos e do tempo de desenhar (ms), meio segundo por vez
    let nQ = 0, somaIntervalo = 0, somaCusto = 0
    void carregarFaixasDaAbertura() // já baixando enquanto o 3D carrega (sem rede, a partitura sintetizada toca)
    // no máximo o Médio (dono, 31/12): no F4 do filme o Alto custava ~3 ms a mais de placa, e na
    // tela os dois ficam praticamente iguais
    const o = lerOpcoes(), escolhido = nivelDe(o, aparelhoDeToque()), nivel = escolhido === "alto" ? "medio" : escolhido
    const ajustar = () => filme.current?.tamanho(Math.max(320, innerWidth), Math.max(180, innerHeight))
    const quadro = (t: number) => {
      const f = filme.current
      if (!vivo || !f) return
      const dt = antes ? (t - antes) / 1000 : 1 / 60
      if (antes) { nQ++; somaIntervalo += t - antes }
      antes = t
      const t0 = performance.now()
      if (faseRef.current === "rodando" || faseRef.current === "saindo") {
        const q = f.quadro(dt)
        somaCusto += performance.now() - t0
        musica.current?.em(q.t)
        setTomada(q.k)
        setTitulo(Math.round(q.titulo * 20) / 20)
        setMergulho(Math.round(q.mergulho * 20) / 20)
        const m = medidor.current
        if (m) {
          // o quadro espera a placa (1 pixel lido da tela): cpu antes, cpu + placa depois (como em jogo.ts)
          const cpu = performance.now() - t0, r = f.pecasDoMedidor().cena.renderer, gl = r.getContext()
          r.setRenderTarget(null)
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel.current)
          if (!m.quadro(cpu, performance.now() - t0, r.info.render.calls)) medidor.current = null
          if (q.fim || q.mergulho > 0) f.reiniciar()
        } else if (q.fim && faseRef.current === "rodando") sair(true)
      }
      const el = fpsRef.current
      if (el) {
        el.style.display = fpsLigado.current ? "block" : "none"
        if (somaIntervalo >= 500 && nQ) {
          el.textContent = `${Math.round(1000 * nQ / somaIntervalo)} fps · ${(somaIntervalo / nQ).toFixed(1)} ms/quadro · ${(somaCusto / nQ).toFixed(1)} ms jogo`
          nQ = 0; somaIntervalo = 0; somaCusto = 0
        }
      }
      raf = requestAnimationFrame(quadro)
    }
    const canvas = document.createElement("canvas")
    canvas.className = "absolute inset-0 h-full w-full"
    palco.current?.appendChild(canvas)
    import("@/game/autodash/v4/abertura")
      .then(({ Abertura: A }) => A.abrir(canvas, nivel))
      .then((f) => {
        if (!vivo) { f.fechar(); return }
        filme.current = f
        if (import.meta.env.DEV) (globalThis as { __abertura?: unknown }).__abertura = f
        f.mergulhar = aulaRef.current
        ajustar()
        // o primeiro quadro já desenhado (a cidade parada) por baixo do "toque para começar"
        f.quadro(0)
        const gesto = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false
        if (gesto) comecar()
        else setFase("espera")
        raf = requestAnimationFrame(quadro)
      })
      .catch(() => { marcarAberturaVista(); fim.current() }) // sem WebGL: o lobby segue sem abertura
    addEventListener("resize", ajustar)
    return () => {
      vivo = false
      cancelAnimationFrame(raf)
      removeEventListener("resize", ajustar)
      filme.current?.fechar(); filme.current = null
      // o acorde final ainda soa uns instantes por cima do lobby, morrendo, e aí o contexto fecha
      const m = musica.current
      musica.current = null
      if (m) { m.calar(1.2); setTimeout(() => m.fechar(), 1300) }
      canvas.remove()
    }
    // a abertura monta uma vez (comecar e sair só leem refs)
  }, [])

  const comecar = () => {
    const f = filme.current
    if (!f) return
    const o = lerOpcoes()
    const mudo = ler(CHAVE_MUDO) === "1"
    f.ligarSom(o, mudo)
    if (!mudo && !musica.current) {
      // no gesto (o navegador só toca depois de um); sem Web Audio, segue sem música
      try { const m = new MusicaDaAbertura(); m.tocar((o.geral ?? 1) * (o.musica ?? 1) * 0.75); musica.current = m } catch { /* mudo */ }
    }
    marcarAberturaVista() // visto ao começar: se a aba fechar no meio, não volta a abrir sozinha
    setFase("rodando")
  }
  const alternarMedidor = () => {
    const f = filme.current
    if (!f) return
    if (medidor.current) { medidor.current.parar(); medidor.current = null; return }
    void import("@/game/autodash/v4/medidor-fps").then(({ MedidorFps, casosDoMedidor }) => {
      if (!filme.current || medidor.current) return
      const p = f.pecasDoMedidor(), c = p.cena
      let nivel = c.nivelGrafico
      const ajustar = () => f.tamanho(Math.max(320, innerWidth), Math.max(180, innerHeight))
      const alvo = {
        cena: c, toque: aparelhoDeToque(), nivel: () => nivel,
        trocarNivel: (n: typeof nivel) => { nivel = n; c.aplicarNivel(n); ajustar() },
        ajustar, semHud: () => {}, semDesenho: (v: boolean) => { f.semDesenho = v }, buracos: p.buracos,
      }
      // sem o que a abertura não tem (HUD, retrovisor) e sem o acabamento desligado sozinho (no
      // filme ele trava o quadro: o Baixo inteiro já mede a cena sem ele)
      const casos = casosDoMedidor(alvo).filter((k) => !/HUD|retrovisor|acabamento/.test(k.nome))
      // os quatro carros (o herói junto) e a fumaça do drift: o que entra na tela junto com eles
      const esconde = (nome: string, l: typeof p.carros) => { if (l.length) casos.splice(casos.length - 1, 0, { nome: `${nome} (${l.length})`, liga: () => { c.ocultos = l }, desliga: () => { c.ocultos = [] } }) }
      esconde("sem os carros, herói junto", p.carros)
      esconde("sem fumaça e partículas", p.fumaca)
      // quatro rodadas: cada tomada do filme pesa diferente, e mais rodadas misturam as tomadas
      medidor.current = new MedidorFps(alvo, casos, 4)
    })
  }
  /** `natural`: o filme chegou ao fim (a música termina sozinha, soando); senão o jogador pulou. */
  const sair = (natural = false) => {
    if (faseRef.current === "saindo") return
    setFase("saindo")
    filme.current?.calar()
    if (!natural) musica.current?.calar(0.6)
    setTimeout(() => fim.current(), 600)
  }

  // na espera, qualquer tecla, clique ou toque começa; rodando, só o Tab (ou o botão Pular, no toque)
  // pula (dono, 27/12: "só um botão pula a animação: TAB, senão não dá pra mexer em nada")
  useEffect(() => {
    const tecla = (e: KeyboardEvent | PointerEvent) => {
      if ("key" in e && (e.key === "Shift" || e.key === "Control" || e.key === "Alt" || e.key === "Meta")) return
      if ("key" in e && e.key === "9" && faseRef.current !== "espera") { fpsLigado.current = !fpsLigado.current; return } // o contador, como no jogo
      if ("key" in e && e.key === "F4" && !e.repeat && faseRef.current === "rodando" && (import.meta.env.DEV || emPreview())) { e.preventDefault(); alternarMedidor(); return }
      if (faseRef.current === "espera") { e.preventDefault(); comecar() }
      else if (faseRef.current === "rodando" && "key" in e && e.key === "Tab") { e.preventDefault(); sair() }
    }
    addEventListener("keydown", tecla)
    addEventListener("pointerdown", tecla)
    return () => { removeEventListener("keydown", tecla); removeEventListener("pointerdown", tecla) }
  }, [])

  const tm = ROTEIRO[tomada], quem = tm?.letreiro ? ELENCO[tm.alvo] : null
  const primeira = fase === "rodando" && tomada === 0
  return (
    <div
      className="fixed inset-0 z-[100] select-none overflow-hidden bg-black text-white"
      style={{ touchAction: "none" }}
      role="dialog"
      aria-label="Abertura do AutoDash: corrida de noite em Shibuya"
    >
      <div ref={palco} className="absolute inset-0" />
      <div ref={fpsRef} className="pointer-events-none absolute left-3 top-[9.5vh] z-10 font-mono text-xs font-bold tabular-nums text-lime-400" style={{ display: "none" }} />
      {/* as faixas de cinema */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[9vh] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[9vh] bg-black" />

      {/* a hora e o lugar, na primeira tomada */}
      <div className="pointer-events-none absolute left-[6vw] top-[13vh] font-mono text-[clamp(11px,1.6vw,16px)] tracking-[0.35em] text-white/80 transition-opacity duration-700" style={{ opacity: primeira ? 1 : 0 }}>
        TÓQUIO · SHIBUYA · 02:47
      </div>

      {/* o letreiro do carro da tomada */}
      <div key={tomada} className="pointer-events-none absolute bottom-[13vh] left-[6vw] animate-[abertura-letreiro_3s_ease-out_both]" style={{ display: quem && fase !== "espera" ? "block" : "none" }}>
        <div className="h-[3px] w-16 bg-[#22e2ff] shadow-[0_0_12px_#22e2ff]" />
        <div className="mt-2 text-[clamp(26px,5vw,56px)] font-black italic leading-none tracking-tight" style={{ textShadow: "0 0 18px rgba(255,63,191,.65)" }}>{quem?.nome}</div>
        <div className="mt-1 text-[clamp(11px,1.5vw,15px)] uppercase tracking-[0.2em] text-white/75">{quem?.linha}</div>
      </div>

      {/* o nome do jogo, no fim. Cada um numa camada própria (dono, 31/12: "quando sobe o AutoDash
          tá dando uma boa lagada"): o brilho em volta das letras é um desfoque de até 110 px, e a
          opacidade e o zoom mudando a cada quadro faziam o navegador repintar esse desfoque na tela
          cheia; numa camada própria ele é pintado uma vez e só composto */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" style={{ opacity: titulo, willChange: "opacity", visibility: titulo > 0 ? "visible" : "hidden" }}>
        <div
          className="text-[clamp(44px,11vw,150px)] font-black italic leading-none tracking-tight"
          style={{ color: "#fff", textShadow: "0 0 8px #fff, 0 0 26px #ff3fbf, 0 0 60px #ff3fbf, 0 0 110px #22e2ff", transform: `scale(${1.08 - 0.08 * titulo})`, willChange: "transform" }}
        >
          AUTODASH
        </div>
        <div className="mt-3 text-[clamp(12px,2vw,20px)] font-semibold uppercase tracking-[0.6em] text-[#9ff5ff]" style={{ textShadow: "0 0 12px #22e2ff" }}>noite de neon</div>
      </div>

      {fase === "carregando" && <div className="absolute inset-0 flex items-center justify-center text-[13px] tracking-[0.3em] text-white/60">CARREGANDO TÓQUIO…</div>}
      {fase === "espera" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55">
          <div className="text-[clamp(18px,3vw,28px)] font-bold tracking-[0.2em]">TOQUE PARA COMEÇAR</div>
          <div className="text-[12px] text-white/60">ou aperte qualquer tecla · com som</div>
        </div>
      )}
      {fase === "rodando" && (
        <button
          type="button"
          onClick={() => sair()}
          className="absolute bottom-[3vh] right-[4vw] z-40 rounded-full border border-white/25 bg-black/40 px-3 py-1.5 text-[11px] uppercase tracking-[0.2em] text-white/70 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[#22e2ff]"
          aria-label="Pular a abertura (Tab)"
        >
          Pular · Tab
        </button>
      )}
      <style>{"@keyframes abertura-letreiro{0%{opacity:0;transform:translateX(-24px)}12%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0}}"}</style>
      {/* o mergulho até o TAIFU (só quando a aula vem depois): o neon fecha das bordas para o meio */}
      {aula && mergulho > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-30"
          style={{ opacity: mergulho, background: `radial-gradient(ellipse at 50% 58%, transparent ${Math.round(62 - 40 * mergulho)}%, rgba(255,63,191,.35) ${Math.round(74 - 40 * mergulho)}%, rgba(34,226,255,.25) ${Math.round(82 - 36 * mergulho)}%, #000 ${Math.round(100 - 30 * mergulho)}%)` }}
        />
      )}
      {/* a saída: escurece para o preto (dono, 26/12: "não essa tela branca"); o lobby nasce do preto */}
      <div className="pointer-events-none absolute inset-0 z-50 bg-black transition-opacity duration-500" style={{ opacity: fase === "saindo" ? 1 : 0 }} />
    </div>
  )
}
